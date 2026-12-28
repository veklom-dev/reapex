import { validateEvaluationEndpointUrl } from "./apexBlueprintClient";
import type { AuditReport, OtaEvent, VerdictStatus } from "../types/audit";

export type OtaTransportMode = "auto" | "sse" | "poll";
export type OtaConnectionState = "idle" | "connecting" | "live-sse" | "polling" | "error";

export interface OtaOfficialScoreStatus {
  auditId: string;
  projectName: string;
  score: number;
  maxScore: number;
  minimumRequired: number;
  verdict: VerdictStatus;
  zeroTolerancePassed: boolean;
  certificateId: string | null;
  receivedAt: string;
  sourceApp: string;
}

export interface OtaListenerSnapshot {
  channelId: string;
  connectionState: OtaConnectionState;
  activeTransport: "sse" | "poll" | "none";
  officialStatus: OtaOfficialScoreStatus | null;
  latestReport: AuditReport | null;
  recentEvents: OtaEvent[];
  lastSyncAt: string | null;
  pollCycles: number;
  errorMessage: string | null;
}

export interface OtaEventSourceLike {
  onopen: ((ev: Event) => unknown) | null;
  onerror: ((ev: Event) => unknown) | null;
  addEventListener: (type: string, listener: (ev: MessageEvent) => void) => void;
  removeEventListener: (type: string, listener: (ev: MessageEvent) => void) => void;
  close: () => void;
}

export interface OtaListenerOptions {
  /** Base origin of the Apex Blueprint / Apex Judge server (e.g. window.location.origin) */
  baseUrl: string;
  /** OTA channel to listen on (default: "apex-main") */
  channelId?: string;
  /** "auto" opens SSE first and falls back to secure polling if SSE disconnects/unavailable */
  mode?: OtaTransportMode;
  /** Polling interval in milliseconds when polling is active (default: 8000) */
  pollIntervalMs?: number;
  /** Optional Bearer token sent on authenticated polling fetches (never logged) */
  authToken?: string;
  /** Allow plain HTTP strictly on localhost/127.0.0.1 for local development (default: true) */
  allowLocalHttp?: boolean;
  /** Optional custom fetch implementation (useful for tests or mobile polyfills) */
  fetchImpl?: typeof fetch;
  /** Optional custom EventSource factory (useful for tests or non-browser runtimes) */
  createEventSource?: (url: string) => OtaEventSourceLike;
  /** Callback invoked whenever a newly graded external/OTA AuditReport arrives */
  onAuditReportReceived?: (report: AuditReport, status: OtaOfficialScoreStatus) => void;
  /** Callback invoked on every raw OTA stream event */
  onOtaEvent?: (event: OtaEvent) => void;
}

const STREAM_EVENT_TYPES: OtaEvent["type"][] = [
  "bridge.connected",
  "audit.received",
  "audit.grading",
  "audit.verdict",
  "audit.tweaked",
  "seked.compiled",
  "webhook.dispatched",
  "bridge.ping",
];

function sanitizeChannelId(raw?: string): string {
  const cleaned = (raw || "apex-main").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "apex-main";
}

function normalizeBaseOrigin(rawUrl: string, allowLocalHttp: boolean): string {
  const validated = validateEvaluationEndpointUrl(rawUrl, { allowLocalHttp });
  const parsed = new URL(validated);
  return parsed.origin;
}

export function isValidGradedAuditReport(raw: unknown): raw is AuditReport {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const candidate = raw as Partial<AuditReport>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.projectName === "string" &&
    typeof candidate.totalScore === "number" &&
    Number.isFinite(candidate.totalScore) &&
    candidate.totalScore >= 0 &&
    candidate.totalScore <= 100 &&
    (candidate.verdict === "PASS" ||
      candidate.verdict === "REVISE" ||
      candidate.verdict === "REJECT")
  );
}

export function toOfficialScoreStatus(report: AuditReport): OtaOfficialScoreStatus {
  return {
    auditId: report.id,
    projectName: report.projectName,
    score: report.totalScore,
    maxScore: report.maxScore || 100,
    minimumRequired: report.minimumRequired || 90,
    verdict: report.verdict,
    zeroTolerancePassed: Boolean(report.zeroTolerancePassed),
    certificateId: report.certificate?.certificateId ?? null,
    receivedAt: report.createdAt || new Date().toISOString(),
    sourceApp: report.sourceApp || "Apex Blueprint",
  };
}

/**
 * Real-time OTA Listener Service for external Apex Blueprint evaluation payloads.
 * Uses live Server-Sent Events when available and seamlessly falls back to secure
 * interval polling so local UI status indicators always reflect the official quality score.
 */
export class OtaAuditListenerService {
  private readonly baseOrigin: string;
  private readonly channelId: string;
  private readonly mode: OtaTransportMode;
  private readonly pollIntervalMs: number;
  private readonly authToken?: string;
  private readonly fetchFn: typeof fetch;
  private readonly createEventSourceFn?: (url: string) => OtaEventSourceLike;
  private readonly onAuditReportReceived?: (
    report: AuditReport,
    status: OtaOfficialScoreStatus
  ) => void;
  private readonly onOtaEvent?: (event: OtaEvent) => void;

  private readonly subscribers = new Set<(snapshot: OtaListenerSnapshot) => void>();
  private readonly seenAuditIds = new Set<string>();
  private readonly seenEventIds = new Set<string>();

  private eventSource: OtaEventSourceLike | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private activeController: AbortController | null = null;
  private running = false;
  private sseListenerRef: ((ev: MessageEvent) => void) | null = null;

  private snapshot: OtaListenerSnapshot;

  constructor(options: OtaListenerOptions) {
    this.baseOrigin = normalizeBaseOrigin(
      options.baseUrl,
      options.allowLocalHttp ?? true
    );
    this.channelId = sanitizeChannelId(options.channelId);
    this.mode = options.mode ?? "auto";
    this.pollIntervalMs = Math.max(1500, options.pollIntervalMs ?? 8000);
    this.authToken = options.authToken?.trim() || undefined;
    this.fetchFn =
      options.fetchImpl ??
      (typeof globalThis.fetch === "function"
        ? (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init)
        : (undefined as unknown as typeof fetch));
    this.createEventSourceFn =
      options.createEventSource ??
      (typeof globalThis.EventSource === "function"
        ? (url: string) => new globalThis.EventSource(url) as unknown as OtaEventSourceLike
        : undefined);
    this.onAuditReportReceived = options.onAuditReportReceived;
    this.onOtaEvent = options.onOtaEvent;

    this.snapshot = {
      channelId: this.channelId,
      connectionState: "idle",
      activeTransport: "none",
      officialStatus: null,
      latestReport: null,
      recentEvents: [],
      lastSyncAt: null,
      pollCycles: 0,
      errorMessage: null,
    };
  }

  public getSnapshot(): OtaListenerSnapshot {
    return {
      ...this.snapshot,
      recentEvents: [...this.snapshot.recentEvents],
    };
  }

  public subscribe(listener: (snapshot: OtaListenerSnapshot) => void): () => void {
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  private emitSnapshot(patch: Partial<OtaListenerSnapshot>) {
    this.snapshot = {
      ...this.snapshot,
      ...patch,
    };
    const copy = this.getSnapshot();
    for (const listener of this.subscribers) {
      listener(copy);
    }
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`;
    }
    return headers;
  }

  public ingestReport(report: AuditReport, notifyCallback = false) {
    if (!isValidGradedAuditReport(report)) return;
    this.recordIncomingReport(report, notifyCallback);
  }

  private recordIncomingReport(report: AuditReport, notifyCallback: boolean) {
    const isNew = !this.seenAuditIds.has(report.id);
    this.seenAuditIds.add(report.id);

    const officialStatus = toOfficialScoreStatus(report);
    const shouldReplaceLatest =
      !this.snapshot.latestReport ||
      isNew ||
      report.id === this.snapshot.latestReport.id ||
      new Date(report.createdAt).getTime() >=
        new Date(this.snapshot.latestReport.createdAt).getTime();

    if (shouldReplaceLatest) {
      this.emitSnapshot({
        officialStatus,
        latestReport: report,
        lastSyncAt: new Date().toISOString(),
        errorMessage: null,
      });
    }

    if (isNew && notifyCallback) {
      this.onAuditReportReceived?.(report, officialStatus);
    }
  }

  private recordEvent(event: OtaEvent) {
    if (this.seenEventIds.has(event.id)) return;
    this.seenEventIds.add(event.id);
    const nextEvents = [event, ...this.snapshot.recentEvents].slice(0, 40);
    this.emitSnapshot({
      recentEvents: nextEvents,
      lastSyncAt: new Date().toISOString(),
    });
    this.onOtaEvent?.(event);
  }

  /**
   * Securely polls /api/audits for graded external evaluation payloads matching the active channel.
   */
  public async pollOnce(options?: { suppressNewCallback?: boolean }): Promise<AuditReport | null> {
    if (typeof this.fetchFn !== "function") {
      this.emitSnapshot({
        connectionState: "error",
        errorMessage: "Fetch API is unavailable for OTA polling.",
      });
      return null;
    }

    this.activeController?.abort();
    const controller = new AbortController();
    this.activeController = controller;

    try {
      const response = await this.fetchFn(`${this.baseOrigin}/api/audits`, {
        method: "GET",
        headers: this.buildHeaders(),
        signal: controller.signal,
      });
      if (!response.ok) {
        this.emitSnapshot({
          errorMessage: `OTA poll returned HTTP ${response.status}.`,
        });
        return null;
      }

      const payload = (await response.json()) as {
        audits?: unknown[];
        recentEvents?: unknown[];
      };

      const validAudits = Array.isArray(payload.audits)
        ? payload.audits.filter(isValidGradedAuditReport)
        : [];
      const channelAudits = validAudits.filter(
        (a) => this.channelId === "*" || !a.channelId || a.channelId === this.channelId
      );

      if (Array.isArray(payload.recentEvents)) {
        for (const evt of payload.recentEvents as OtaEvent[]) {
          if (evt && typeof evt.id === "string" && typeof evt.type === "string") {
            if (!this.seenEventIds.has(evt.id)) {
              this.seenEventIds.add(evt.id);
              this.snapshot.recentEvents = [
                ...this.snapshot.recentEvents,
                evt,
              ].slice(0, 40);
            }
          }
        }
      }

      const newest = channelAudits[0] ?? validAudits[0] ?? null;
      if (newest) {
        // Seed older IDs on initial hydration so only genuinely new arrivals trigger alerts
        if (options?.suppressNewCallback) {
          for (const item of validAudits) {
            this.seenAuditIds.add(item.id);
          }
        }
        this.recordIncomingReport(newest, !options?.suppressNewCallback);
      }

      this.emitSnapshot({
        pollCycles: this.snapshot.pollCycles + 1,
        lastSyncAt: new Date().toISOString(),
        errorMessage: null,
        connectionState:
          this.snapshot.activeTransport === "sse"
            ? this.snapshot.connectionState
            : "polling",
      });

      return newest;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return null;
      }
      this.emitSnapshot({
        connectionState:
          this.snapshot.activeTransport === "sse" ? "live-sse" : "error",
        errorMessage:
          err instanceof Error ? err.message : "Failed to poll Apex Blueprint OTA endpoint.",
      });
      return null;
    }
  }

  private async fetchReportById(auditId: string): Promise<AuditReport | null> {
    if (typeof this.fetchFn !== "function") return null;
    try {
      const response = await this.fetchFn(
        `${this.baseOrigin}/api/audits/${encodeURIComponent(auditId)}`,
        {
          method: "GET",
          headers: this.buildHeaders(),
        }
      );
      if (!response.ok) return null;
      const raw = await response.json();
      return isValidGradedAuditReport(raw) ? raw : null;
    } catch {
      return null;
    }
  }

  private startPollingLoop() {
    if (this.pollTimer || !this.running) return;
    this.emitSnapshot({
      connectionState: "polling",
      activeTransport: "poll",
    });
    this.pollTimer = setInterval(() => {
      void this.pollOnce();
    }, this.pollIntervalMs);
  }

  private stopPollingLoop() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private startSseStream() {
    if (!this.createEventSourceFn) {
      this.startPollingLoop();
      return;
    }

    const streamUrl = `${this.baseOrigin}/api/ota/stream?channel=${encodeURIComponent(
      this.channelId
    )}`;
    this.emitSnapshot({
      connectionState: "connecting",
      activeTransport: "sse",
      errorMessage: null,
    });

    const source = this.createEventSourceFn(streamUrl);
    this.eventSource = source;

    const handleMessage = (rawEvent: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(rawEvent.data)) as OtaEvent;
        if (!parsed || typeof parsed.id !== "string" || typeof parsed.type !== "string") {
          return;
        }
        this.recordEvent(parsed);

        if (parsed.type === "audit.verdict") {
          if (parsed.auditId) {
            void this.fetchReportById(parsed.auditId).then((fullReport) => {
              if (fullReport) {
                this.recordIncomingReport(fullReport, true);
              } else {
                void this.pollOnce();
              }
            });
          } else {
            void this.pollOnce();
          }
        }
      } catch {
        // Ignore malformed SSE frames safely
      }
    };

    this.sseListenerRef = handleMessage;
    for (const evtType of STREAM_EVENT_TYPES) {
      source.addEventListener(evtType, handleMessage);
    }

    source.onopen = () => {
      this.stopPollingLoop();
      this.emitSnapshot({
        connectionState: "live-sse",
        activeTransport: "sse",
        errorMessage: null,
      });
    };

    source.onerror = () => {
      if (!this.running) return;
      if (this.mode === "auto") {
        // Seamlessly fall back to secure interval polling if SSE drops
        this.startPollingLoop();
      } else {
        this.emitSnapshot({
          connectionState: "error",
          errorMessage: "OTA SSE stream interrupted; attempting reconnect.",
        });
      }
    };
  }

  public start() {
    if (this.running) return;
    this.running = true;

    // Initial hydration seeds existing verdicts without double-firing alerts
    void this.pollOnce({ suppressNewCallback: true });

    if (this.mode === "poll") {
      this.startPollingLoop();
    } else {
      this.startSseStream();
    }
  }

  public stop() {
    this.running = false;
    this.stopPollingLoop();
    this.activeController?.abort();
    this.activeController = null;

    if (this.eventSource) {
      if (this.sseListenerRef) {
        for (const evtType of STREAM_EVENT_TYPES) {
          this.eventSource.removeEventListener(evtType, this.sseListenerRef);
        }
      }
      this.eventSource.close();
      this.eventSource = null;
      this.sseListenerRef = null;
    }

    this.emitSnapshot({
      connectionState: "idle",
      activeTransport: "none",
    });
  }
}
