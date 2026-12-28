import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidGradedAuditReport,
  OtaAuditListenerService,
  toOfficialScoreStatus,
  type OtaEventSourceLike,
  type OtaListenerSnapshot,
} from "./otaListenerService";
import { runDeterministicAudit } from "./judgeEngine";
import { SAMPLE_BLUEPRINTS } from "./sampleBlueprints";
import type { AuditReport } from "../types/audit";

class FakeEventSource implements OtaEventSourceLike {
  public onopen: ((ev: Event) => unknown) | null = null;
  public onerror: ((ev: Event) => unknown) | null = null;
  public closed = false;
  public readonly url: string;
  private readonly listeners = new Map<string, Set<(ev: MessageEvent) => void>>();

  constructor(url: string) {
    this.url = url;
  }

  public addEventListener(type: string, listener: (ev: MessageEvent) => void) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  public removeEventListener(type: string, listener: (ev: MessageEvent) => void) {
    this.listeners.get(type)?.delete(listener);
  }

  public emit(type: string, payload: unknown) {
    const handlers = this.listeners.get(type);
    if (!handlers) return;
    const msg = { data: JSON.stringify(payload) } as MessageEvent;
    for (const fn of handlers) {
      fn(msg);
    }
  }

  public triggerOpen() {
    this.onopen?.({} as Event);
  }

  public triggerError() {
    this.onerror?.({} as Event);
  }

  public close() {
    this.closed = true;
  }
}

function makeReport(index: 0 | 2, id: string, channelId = "apex-main"): AuditReport {
  const sample = SAMPLE_BLUEPRINTS[index];
  const report = runDeterministicAudit(
    {
      projectName: sample.projectName,
      sourceApp: "Apex Blueprint External",
      targetStack: sample.targetStack,
      artifactStage: sample.artifactStage,
      blueprintVersion: sample.blueprintVersion,
      auditMode: "deterministic-static",
      blueprintContent: sample.content,
      channelId,
    },
    id
  );
  return { ...report, id, channelId };
}

test("isValidGradedAuditReport and toOfficialScoreStatus validate and map reports", () => {
  const passReport = makeReport(0, "aud-pass-1");
  assert.equal(isValidGradedAuditReport(passReport), true);
  assert.equal(isValidGradedAuditReport({ id: "", totalScore: 95, verdict: "PASS" }), false);
  assert.equal(isValidGradedAuditReport(null), false);

  const status = toOfficialScoreStatus(passReport);
  assert.equal(status.auditId, "aud-pass-1");
  assert.equal(status.verdict, "PASS");
  assert.ok(status.score >= 90);
  assert.ok(status.certificateId?.startsWith("CERT-"));
});

test("OtaAuditListenerService receives live SSE audit.verdict, fetches full report, and updates official UI status", async () => {
  const initialReport = makeReport(0, "aud-seed-1");
  const incomingReport = makeReport(2, "aud-live-2");

  const reportsById = new Map<string, AuditReport>([
    [initialReport.id, initialReport],
    [incomingReport.id, incomingReport],
  ]);

  let activeSource: FakeEventSource | null = null;
  const receivedCallbacks: string[] = [];
  let latestSnapshot: OtaListenerSnapshot | null = null;

  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/api/audits")) {
      return new Response(
        JSON.stringify({ audits: [initialReport], recentEvents: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    const idMatch = url.match(/\/api\/audits\/([^/?]+)$/);
    if (idMatch) {
      const found = reportsById.get(decodeURIComponent(idMatch[1]));
      if (found) {
        return new Response(JSON.stringify(found), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
  };

  const service = new OtaAuditListenerService({
    baseUrl: "https://judge.example.com",
    channelId: "apex-main",
    mode: "auto",
    fetchImpl: mockFetch,
    createEventSource: (url) => {
      activeSource = new FakeEventSource(url);
      return activeSource;
    },
    onAuditReportReceived: (report) => {
      receivedCallbacks.push(report.id);
    },
  });

  const unsubscribe = service.subscribe((snap) => {
    latestSnapshot = snap;
  });

  service.start();
  await new Promise((r) => setTimeout(r, 20));

  assert.ok(activeSource !== null, "Expected EventSource to be created");
  (activeSource as FakeEventSource).triggerOpen();

  assert.equal(latestSnapshot!.connectionState, "live-sse");
  assert.equal(latestSnapshot!.activeTransport, "sse");
  // Initial hydration seeds status without double-firing onAuditReportReceived
  assert.equal(latestSnapshot!.officialStatus?.auditId, "aud-seed-1");
  assert.equal(receivedCallbacks.length, 0);

  // Now emit an external SSE verdict frame
  (activeSource as FakeEventSource).emit("audit.verdict", {
    id: "evt-verdict-2",
    type: "audit.verdict",
    channelId: "apex-main",
    auditId: incomingReport.id,
    projectName: incomingReport.projectName,
    verdict: incomingReport.verdict,
    score: incomingReport.totalScore,
    message: "External RN evaluation graded",
    timestamp: new Date().toISOString(),
  });

  await new Promise((r) => setTimeout(r, 25));

  assert.deepEqual(receivedCallbacks, ["aud-live-2"]);
  assert.equal(latestSnapshot!.officialStatus?.auditId, "aud-live-2");
  assert.equal(latestSnapshot!.officialStatus?.verdict, incomingReport.verdict);
  assert.equal(latestSnapshot!.officialStatus?.score, incomingReport.totalScore);
  assert.equal(latestSnapshot!.recentEvents[0]?.id, "evt-verdict-2");

  unsubscribe();
  service.stop();
  assert.equal((activeSource as FakeEventSource).closed, true);
  assert.equal(service.getSnapshot().connectionState, "idle");
});

test("OtaAuditListenerService falls back from SSE error to secure polling and deduplicates reports", async () => {
  const firstReport = makeReport(2, "aud-poll-1");
  const secondReport = makeReport(0, "aud-poll-2");
  let serverAudits: AuditReport[] = [firstReport];

  const sourceBox: { current?: FakeEventSource } = {};
  const receivedIds: string[] = [];

  const mockFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ audits: serverAudits, recentEvents: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  const service = new OtaAuditListenerService({
    baseUrl: "http://localhost:3000",
    channelId: "apex-main",
    mode: "auto",
    pollIntervalMs: 1500,
    fetchImpl: mockFetch,
    createEventSource: (url) => {
      sourceBox.current = new FakeEventSource(url);
      return sourceBox.current;
    },
    onAuditReportReceived: (report) => {
      receivedIds.push(report.id);
    },
  });

  service.start();
  await new Promise((r) => setTimeout(r, 20));

  // Simulate SSE failure -> should switch to polling automatically
  assert.ok(sourceBox.current, "Expected FakeEventSource to be initialized");
  sourceBox.current.triggerError();
  assert.equal(service.getSnapshot().activeTransport, "poll");
  assert.equal(service.getSnapshot().connectionState, "polling");

  // Server now has a new graded external report
  serverAudits = [secondReport, firstReport];
  await service.pollOnce();
  await service.pollOnce(); // Second poll with same newest ID should not double-notify

  assert.deepEqual(receivedIds, ["aud-poll-2"]);
  assert.equal(service.getSnapshot().officialStatus?.auditId, "aud-poll-2");
  assert.equal(service.getSnapshot().officialStatus?.verdict, "PASS");
  assert.ok(service.getSnapshot().pollCycles >= 3);

  service.stop();
});
