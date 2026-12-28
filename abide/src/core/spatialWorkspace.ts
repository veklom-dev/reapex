export type BoardTheme = "emerald" | "midnight" | "obsidian" | "steel";
export type WorkspaceMode = "studio" | "watch";
export type CapsuleSlot = "A" | "B";
export type WorkspacePackId =
  | "product-blueprint"
  | "ops-watch"
  | "payment-rails"
  | "ai-fleet";

export interface ChalkSticker {
  id: string;
  code: string;
  label: string;
  tag: string;
  accentColor: string;
  noteSnippet: string;
  x: number;
  y: number;
  tiltDeg: number;
  pinned?: boolean;
  slotView?: CapsuleSlot;
  minimized?: boolean;
  slotBTitle?: string;
  slotBDetail?: string;
  sparkValues?: number[];
  lockedInWatch?: boolean;
}

export interface SketchStroke {
  id: string;
  points: { x: number; y: number }[];
  color: string;
}

export interface WorkspacePack {
  id: WorkspacePackId;
  name: string;
  subtitle: string;
  recommendedTheme: BoardTheme;
  starterNotes: string;
  stickers: ChalkSticker[];
}

export interface SerializedWorkspaceLayout {
  format: "veklom-spatial-workspace/v1";
  exportedAt: string;
  boardTheme: BoardTheme;
  workspaceMode: WorkspaceMode;
  stickers: ChalkSticker[];
  sketchedPairs: Array<[string, string]>;
  strokes: SketchStroke[];
  notes?: string;
}

export const DEFAULT_CHALKBOARD_TOOL: "pointer" | "chalk" = "chalk";
export const LONG_PRESS_GRAB_MS = 300;
export const STICKER_WIDTH = 198;
export const STICKER_HEIGHT = 82;
export const STICKER_MINIMIZED_HEIGHT = 34;
export const SNAP_DISTANCE_PX = 195;

export const BOARD_THEMES: Array<{
  id: BoardTheme;
  label: string;
  dot: string;
  cssClass: string;
}> = [
  { id: "emerald", label: "Drafting Green", dot: "#193326", cssClass: "theme-grid-bg" },
  { id: "midnight", label: "Midnight Slate", dot: "#0B1626", cssClass: "theme-grid-midnight" },
  { id: "obsidian", label: "Clean Obsidian", dot: "#09090B", cssClass: "theme-grid-obsidian" },
  { id: "steel", label: "Blueprint Steel", dot: "#16263A", cssClass: "theme-grid-steel" },
];

export const PENCIL_PALETTE = [
  { name: "Ocean Blue", hex: "#00D8F0" },
  { name: "Warm Gold", hex: "#E6D35C" },
  { name: "Mint Green", hex: "#34C759" },
  { name: "Bright Pink", hex: "#E03CC0" },
  { name: "Chalk White", hex: "#FFFFFF" },
];

export const CARD_ACCENTS = [
  { name: "Ocean Blue", hex: "#00D8F0" },
  { name: "Warm Gold", hex: "#E6D35C" },
  { name: "Mint Green", hex: "#34C759" },
  { name: "Bright Pink", hex: "#E03CC0" },
  { name: "Royal Violet", hex: "#9366FF" },
  { name: "Warm Amber", hex: "#C47B2B" },
];

export const INITIAL_CHALK_STICKERS: ChalkSticker[] = [
  {
    id: "stk-payments",
    code: "STEP 1",
    label: "Instant Payments",
    tag: "CARD · SAFE",
    accentColor: "#00D8F0",
    noteSnippet: "Accept card payments with safe automatic payouts.",
    x: 24,
    y: 58,
    tiltDeg: -2.4,
    slotView: "A",
    slotBTitle: "Escrow & Split Rules",
    slotBDetail: "Integer-cent ledger, auto-hold window & instant payouts.",
    sparkValues: [42, 58, 66, 74, 88, 94],
    lockedInWatch: true,
  },
  {
    id: "stk-mobile",
    code: "STEP 2",
    label: "Web & Mobile",
    tag: "FAST APP",
    accentColor: "#E03CC0",
    noteSnippet: "Clean responsive web and mobile experience.",
    x: 38,
    y: 256,
    tiltDeg: 1.8,
    slotView: "A",
    slotBTitle: "Cross-Device Ergonomics",
    slotBDetail: "44px+ touch targets, calm layouts & offline recovery.",
    sparkValues: [55, 62, 70, 78, 86, 92],
  },
  {
    id: "stk-trust",
    code: "STEP 3",
    label: "Verified Trust",
    tag: "ID · REVIEWS",
    accentColor: "#9366FF",
    noteSnippet: "Identity check and two-way user ratings.",
    x: 22,
    y: 454,
    tiltDeg: -1.9,
    slotView: "A",
    slotBTitle: "Trust & Audit Trail",
    slotBDetail: "Role guardrails, verified ratings & tamper-evident receipts.",
    sparkValues: [60, 68, 72, 84, 91, 96],
    lockedInWatch: true,
  },
  {
    id: "stk-live",
    code: "STEP 4",
    label: "Live Tracking",
    tag: "REAL-TIME",
    accentColor: "#C47B2B",
    noteSnippet: "Live status updates and real-time notifications.",
    x: 1158,
    y: 62,
    tiltDeg: 2.2,
    slotView: "A",
    slotBTitle: "Glanceable Updates",
    slotBDetail: "Low-latency status changes with clear visual cues.",
    sparkValues: [48, 64, 59, 82, 87, 93],
  },
  {
    id: "stk-pricing",
    code: "STEP 5",
    label: "Pro Upgrades",
    tag: "REVENUE",
    accentColor: "#34C759",
    noteSnippet: "Core plan plus paid pro add-on packs for extra revenue.",
    x: 1144,
    y: 260,
    tiltDeg: -1.8,
    slotView: "A",
    slotBTitle: "Monetization Model",
    slotBDetail: "Free first preview, one-click Pro pass & team tiers.",
    sparkValues: [36, 49, 63, 76, 85, 95],
  },
  {
    id: "stk-scale",
    code: "STEP 6",
    label: "Growth Ready",
    tag: "RELIABLE",
    accentColor: "#E6D35C",
    noteSnippet: "Built to handle weekend traffic spikes smoothly.",
    x: 1160,
    y: 456,
    tiltDeg: 2.0,
    slotView: "A",
    slotBTitle: "Scale & Fail-Closed",
    slotBDetail: "Clean module boundaries, automated tests & safe rollbacks.",
    sparkValues: [64, 71, 79, 85, 90, 97],
  },
];

export const EXTRA_CARD_TEMPLATES: Array<
  Omit<ChalkSticker, "id" | "x" | "y" | "tiltDeg" | "pinned">
> = [
  {
    code: "EXTRA",
    label: "Smart Automation",
    tag: "TIME SAVER",
    accentColor: "#00D8F0",
    noteSnippet: "Automate repetitive customer intake and summaries.",
    slotView: "A",
    slotBTitle: "Background Automation",
    slotBDetail: "Auto-triage routine work and surface only real exceptions.",
    sparkValues: [45, 62, 74, 83, 91, 95],
  },
  {
    code: "EXTRA",
    label: "Monthly Plans",
    tag: "RECURRING",
    accentColor: "#E6D35C",
    noteSnippet: "Monthly subscription tiers with simple upgrade options.",
    slotView: "A",
    slotBTitle: "Predictable Billing",
    slotBDetail: "Prorated tier upgrades, invoices & renewal alerts.",
    sparkValues: [52, 58, 69, 77, 84, 90],
  },
  {
    code: "EXTRA",
    label: "City Launch",
    tag: "LOCAL FIRST",
    accentColor: "#34C759",
    noteSnippet: "Start focused in one city before expanding wider.",
    slotView: "A",
    slotBTitle: "Focused Rollout",
    slotBDetail: "Geo-fenced beta launch with fast regional playbooks.",
    sparkValues: [40, 56, 72, 81, 88, 92],
  },
  {
    code: "EXTRA",
    label: "Dispute Guard",
    tag: "PROTECTION",
    accentColor: "#E03CC0",
    noteSnippet: "Automatic protection window before releasing payouts.",
    slotView: "A",
    slotBTitle: "Custody & Hold Window",
    slotBDetail: "Short settlement hold, photo proof & one-click resolution.",
    sparkValues: [66, 73, 80, 86, 92, 96],
  },
];

export const WORKSPACE_PACKS: WorkspacePack[] = [
  {
    id: "product-blueprint",
    name: "Product Blueprint",
    subtitle: "Launch a consumer or B2B app from rough notes",
    recommendedTheme: "emerald",
    starterNotes:
      "Build a dog walking marketplace starting in Austin. Owners book walks, pay by card with a 15-minute dispute hold before walker payouts, track live GPS walks, and leave two-way ratings. Small team of 2 devs targeting an 8-week launch.",
    stickers: INITIAL_CHALK_STICKERS,
  },
  {
    id: "ops-watch",
    name: "Ops & Reliability Watch",
    subtitle: "Calm 6-hour watch shifts with instant incident clarity",
    recommendedTheme: "midnight",
    starterNotes:
      "Build an overnight SRE command workspace that ingests OpenTelemetry traces, maps live service dependencies, flags yellow/red latency anomalies visually, enforces one-click epoch-locked emergency stop & rollback, and compiles automated shift handover digests.",
    stickers: [
      {
        id: "ops-traces",
        code: "WATCH 1",
        label: "Live Traces",
        tag: "OTEL · FAST",
        accentColor: "#00D8F0",
        noteSnippet: "Stream OpenTelemetry traces with zero browser lag.",
        x: 24,
        y: 58,
        tiltDeg: -2.0,
        slotView: "A",
        slotBTitle: "Zero-Copy Trace Bus",
        slotBDetail: "Worker-buffered telemetry with crisp P99 spike preservation.",
        sparkValues: [82, 84, 79, 88, 91, 95],
        lockedInWatch: true,
      },
      {
        id: "ops-deps",
        code: "WATCH 2",
        label: "Service Map",
        tag: "TOPOLOGY",
        accentColor: "#9366FF",
        noteSnippet: "Visual dependency topology highlighting upstream bottlenecks.",
        x: 38,
        y: 256,
        tiltDeg: 1.6,
        slotView: "A",
        slotBTitle: "Blast-Radius View",
        slotBDetail: "Isolate failing services visually in under 5 seconds.",
        sparkValues: [74, 76, 80, 82, 85, 89],
      },
      {
        id: "ops-estop",
        code: "WATCH 3",
        label: "Emergency Stop",
        tag: "PINNED · SAFE",
        accentColor: "#E03CC0",
        noteSnippet: "Admin-pinned epoch-fenced emergency stop and rollback.",
        x: 22,
        y: 454,
        tiltDeg: -1.4,
        slotView: "A",
        slotBTitle: "Fail-Closed Override",
        slotBDetail: "Rejects stale commands (HTTP 423) and logs signed audit proofs.",
        sparkValues: [90, 92, 94, 96, 98, 99],
        lockedInWatch: true,
      },
      {
        id: "ops-sla",
        code: "WATCH 4",
        label: "Health Balance",
        tag: "SLA · 99.9%",
        accentColor: "#34C759",
        noteSnippet: "Visual health shape across latency, errors, and saturation.",
        x: 1158,
        y: 62,
        tiltDeg: 1.8,
        slotView: "A",
        slotBTitle: "Glanceable Stability",
        slotBDetail: "Green/amber/red ambient cues paired with explicit status text.",
        sparkValues: [88, 90, 89, 92, 94, 96],
      },
      {
        id: "ops-handover",
        code: "WATCH 5",
        label: "Shift Handover",
        tag: "4-6 HR RELAY",
        accentColor: "#E6D35C",
        noteSnippet: "Auto-compiled shift handover summary for global relays.",
        x: 1144,
        y: 260,
        tiltDeg: -1.6,
        slotView: "A",
        slotBTitle: "Relay Digest",
        slotBDetail: "Hands off open exceptions cleanly across APAC, EMEA & AMER.",
        sparkValues: [65, 72, 79, 85, 91, 94],
      },
      {
        id: "ops-audit",
        code: "WATCH 6",
        label: "Audit Receipts",
        tag: "VERIFIED",
        accentColor: "#C47B2B",
        noteSnippet: "Immutable decision and execution receipts for every override.",
        x: 1160,
        y: 456,
        tiltDeg: 1.9,
        slotView: "A",
        slotBTitle: "Tamper-Evident Log",
        slotBDetail: "Canonical RFC-8785 hash + signed receipt pair per action.",
        sparkValues: [85, 88, 91, 93, 96, 98],
      },
    ],
  },
  {
    id: "payment-rails",
    name: "Payment Rails Control",
    subtitle: "Settlement flow, escrow custody, and dispute guardrails",
    recommendedTheme: "steel",
    starterNotes:
      "Build a high-trust payment rails control platform monitoring ISO 20022 settlement feeds, enforcing integer-cent escrow custody with automated split verification, surfacing dispute holds visually, and outputting immutable cryptographic settlement receipts.",
    stickers: [
      {
        id: "pay-settle",
        code: "RAIL 1",
        label: "Settlement Feed",
        tag: "ISO 20022",
        accentColor: "#00D8F0",
        noteSnippet: "Monitor live ISO 20022 and card settlement throughput.",
        x: 24,
        y: 58,
        tiltDeg: -2.1,
        slotView: "A",
        slotBTitle: "Cleared Volume View",
        slotBDetail: "Real-time clearing queue with zero silent drops.",
        sparkValues: [68, 74, 81, 86, 92, 97],
        lockedInWatch: true,
      },
      {
        id: "pay-escrow",
        code: "RAIL 2",
        label: "Escrow Custody",
        tag: "INTEGER CENTS",
        accentColor: "#34C759",
        noteSnippet: "Strict integer-cent accounting with database balance checks.",
        x: 38,
        y: 256,
        tiltDeg: 1.7,
        slotView: "A",
        slotBTitle: "Zero Float Drift",
        slotBDetail: "All splits verified in BIGINT cents before payout release.",
        sparkValues: [84, 86, 89, 92, 95, 99],
        lockedInWatch: true,
      },
      {
        id: "pay-dispute",
        code: "RAIL 3",
        label: "Dispute Guard",
        tag: "HOLD WINDOW",
        accentColor: "#E03CC0",
        noteSnippet: "Automated hold window with instant exception triage.",
        x: 22,
        y: 454,
        tiltDeg: -1.8,
        slotView: "A",
        slotBTitle: "Exception Queue",
        slotBDetail: "Flags anomalies early and cuts manual review rates.",
        sparkValues: [54, 62, 70, 77, 86, 93],
      },
      {
        id: "pay-x402",
        code: "RAIL 4",
        label: "Machine Settlement",
        tag: "HTTP 402",
        accentColor: "#E6D35C",
        noteSnippet: "Automated per-call X402 pricing and entitlement leases.",
        x: 1158,
        y: 62,
        tiltDeg: 2.0,
        slotView: "A",
        slotBTitle: "Agent Commerce Rail",
        slotBDetail: "Clean quote-to-lease settlement for autonomous API clients.",
        sparkValues: [50, 61, 73, 82, 89, 95],
      },
      {
        id: "pay-comp",
        code: "RAIL 5",
        label: "Compliance Lock",
        tag: "AUDIT READY",
        accentColor: "#9366FF",
        noteSnippet: "Jurisdiction-aware rules and tamper-evident payout proofs.",
        x: 1144,
        y: 260,
        tiltDeg: -1.7,
        slotView: "A",
        slotBTitle: "Regulatory Proof",
        slotBDetail: "Retention-safe receipts with digest-only evidence references.",
        sparkValues: [78, 82, 85, 89, 93, 96],
      },
      {
        id: "pay-receipt",
        code: "RAIL 6",
        label: "Payout Receipts",
        tag: "SIGNED",
        accentColor: "#C47B2B",
        noteSnippet: "Notarized receipts linking authorization and execution.",
        x: 1160,
        y: 456,
        tiltDeg: 1.9,
        slotView: "A",
        slotBTitle: "Dual Receipt Chain",
        slotBDetail: "Binds approval decision to final settlement digest.",
        sparkValues: [76, 80, 84, 88, 93, 97],
      },
    ],
  },
  {
    id: "ai-fleet",
    name: "AI Fleet Command",
    subtitle: "Steer autonomous agents with clear guardrails and spend caps",
    recommendedTheme: "obsidian",
    starterNotes:
      "Build an AI agent fleet command center tracking token velocity, model latency, strict single-tool-per-station WebMCP pipelines, hard spend caps, human-in-the-loop escalation gates, and verifiable SCITT/COSE execution receipts.",
    stickers: [
      {
        id: "ai-velocity",
        code: "FLEET 1",
        label: "Agent Velocity",
        tag: "THROUGHPUT",
        accentColor: "#00D8F0",
        noteSnippet: "Track live agent completion speed and token efficiency.",
        x: 24,
        y: 58,
        tiltDeg: -2.2,
        slotView: "A",
        slotBTitle: "Zero-Waste Routing",
        slotBDetail: "Direct structured endpoints save agent compute and memory.",
        sparkValues: [58, 69, 76, 84, 91, 96],
      },
      {
        id: "ai-conveyor",
        code: "FLEET 2",
        label: "Step-Locked Tools",
        tag: "WEBMCP · 1:1",
        accentColor: "#34C759",
        noteSnippet: "Expose only the single tool needed at each pipeline step.",
        x: 38,
        y: 256,
        tiltDeg: 1.5,
        slotView: "A",
        slotBTitle: "Drive-Thru Pipeline",
        slotBDetail: "6 sequential stations — zero free-for-all tool sprawl.",
        sparkValues: [72, 78, 84, 89, 94, 98],
        lockedInWatch: true,
      },
      {
        id: "ai-spend",
        code: "FLEET 3",
        label: "Spend Limits",
        tag: "PINNED · CAP",
        accentColor: "#E6D35C",
        noteSnippet: "Hard per-run and per-fleet spend ceilings with auto-pause.",
        x: 22,
        y: 454,
        tiltDeg: -1.7,
        slotView: "A",
        slotBTitle: "Budget Guardrail",
        slotBDetail: "Admin-pinned limits prevent runaway autonomous costs.",
        sparkValues: [80, 82, 85, 88, 91, 95],
        lockedInWatch: true,
      },
      {
        id: "ai-escalate",
        code: "FLEET 4",
        label: "Human Escalation",
        tag: "OVERSIGHT",
        accentColor: "#E03CC0",
        noteSnippet: "Surface low-confidence decisions for instant human approval.",
        x: 1158,
        y: 62,
        tiltDeg: 1.9,
        slotView: "A",
        slotBTitle: "Anti-Bias Cueing",
        slotBDetail: "Shows confidence spread and evidence right next to choices.",
        sparkValues: [64, 70, 77, 83, 89, 93],
      },
      {
        id: "ai-sandbox",
        code: "FLEET 5",
        label: "Isolated Sandbox",
        tag: "ZERO LEAK",
        accentColor: "#9366FF",
        noteSnippet: "Run third-party agent modules inside strict capability bounds.",
        x: 1144,
        y: 260,
        tiltDeg: -1.6,
        slotView: "A",
        slotBTitle: "Capability Fence",
        slotBDetail: "Immutable manifest locks permitted inputs and outputs.",
        sparkValues: [75, 79, 84, 88, 92, 97],
      },
      {
        id: "ai-receipt",
        code: "FLEET 6",
        label: "Notarized Trail",
        tag: "SCITT · COSE",
        accentColor: "#C47B2B",
        noteSnippet: "Service-signed receipts proving every autonomous action.",
        x: 1160,
        y: 456,
        tiltDeg: 2.1,
        slotView: "A",
        slotBTitle: "Inverted Trust Proof",
        slotBDetail: "Receiving service signs the receipt so agents cannot self-grade.",
        sparkValues: [82, 86, 90, 93, 96, 99],
      },
    ],
  },
];

export function getBoardThemeClass(theme: BoardTheme): string {
  return (
    BOARD_THEMES.find((t) => t.id === theme)?.cssClass || "theme-grid-bg"
  );
}

export function toggleCapsuleSlot(
  stickers: ChalkSticker[],
  stickerId: string
): ChalkSticker[] {
  return stickers.map((st) =>
    st.id === stickerId
      ? { ...st, slotView: st.slotView === "B" ? "A" : "B" }
      : st
  );
}

export function toggleCapsuleMinimized(
  stickers: ChalkSticker[],
  stickerId: string
): ChalkSticker[] {
  return stickers.map((st) =>
    st.id === stickerId ? { ...st, minimized: !st.minimized } : st
  );
}

export function cloneCapsule(
  stickers: ChalkSticker[],
  stickerId: string,
  newId?: string
): ChalkSticker[] {
  const source = stickers.find((st) => st.id === stickerId);
  if (!source) return stickers;
  const copy: ChalkSticker = {
    ...source,
    id: newId || `stk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    x: source.x + 28,
    y: source.y + 28,
    pinned: false,
    slotView: source.slotView === "A" ? "B" : "A",
  };
  return [...stickers, copy];
}

export function isCapsuleProtected(
  sticker: ChalkSticker,
  mode: WorkspaceMode
): boolean {
  return Boolean(sticker.pinned || (mode === "watch" && sticker.lockedInWatch));
}

export function serializeWorkspaceSnapshot(params: {
  boardTheme: BoardTheme;
  workspaceMode: WorkspaceMode;
  stickers: ChalkSticker[];
  sketchedPairs: Array<[string, string]>;
  strokes: SketchStroke[];
  notes?: string;
}): string {
  const payload: SerializedWorkspaceLayout = {
    format: "veklom-spatial-workspace/v1",
    exportedAt: new Date().toISOString(),
    boardTheme: params.boardTheme,
    workspaceMode: params.workspaceMode,
    stickers: params.stickers,
    sketchedPairs: params.sketchedPairs,
    strokes: params.strokes,
    ...(params.notes !== undefined ? { notes: params.notes } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceSnapshot(
  rawJson: string
): SerializedWorkspaceLayout | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.format !== "veklom-spatial-workspace/v1" ||
      !Array.isArray(parsed.stickers)
    ) {
      return null;
    }
    const validThemes: BoardTheme[] = ["emerald", "midnight", "obsidian", "steel"];
    const boardTheme: BoardTheme = validThemes.includes(parsed.boardTheme)
      ? parsed.boardTheme
      : "emerald";
    const workspaceMode: WorkspaceMode =
      parsed.workspaceMode === "watch" ? "watch" : "studio";
    const stickers: ChalkSticker[] = parsed.stickers
      .filter(
        (s: any) =>
          s &&
          typeof s.id === "string" &&
          typeof s.label === "string" &&
          typeof s.x === "number" &&
          typeof s.y === "number"
      )
      .map((s: any) => ({
        id: s.id,
        code: typeof s.code === "string" ? s.code : "CARD",
        label: s.label,
        tag: typeof s.tag === "string" ? s.tag : "MODULE",
        accentColor: typeof s.accentColor === "string" ? s.accentColor : "#00D8F0",
        noteSnippet: typeof s.noteSnippet === "string" ? s.noteSnippet : s.label,
        x: s.x,
        y: s.y,
        tiltDeg: typeof s.tiltDeg === "number" ? s.tiltDeg : 0,
        pinned: Boolean(s.pinned),
        slotView: s.slotView === "B" ? "B" : "A",
        minimized: Boolean(s.minimized),
        slotBTitle: typeof s.slotBTitle === "string" ? s.slotBTitle : undefined,
        slotBDetail: typeof s.slotBDetail === "string" ? s.slotBDetail : undefined,
        sparkValues: Array.isArray(s.sparkValues) ? s.sparkValues : undefined,
        lockedInWatch: Boolean(s.lockedInWatch),
      }));

    if (stickers.length === 0) return null;

    const sketchedPairs: Array<[string, string]> = Array.isArray(parsed.sketchedPairs)
      ? parsed.sketchedPairs.filter(
          (p: any): p is [string, string] =>
            Array.isArray(p) &&
            p.length === 2 &&
            typeof p[0] === "string" &&
            typeof p[1] === "string"
        )
      : [];

    const strokes: SketchStroke[] = Array.isArray(parsed.strokes)
      ? parsed.strokes.filter(
          (st: any) =>
            st &&
            typeof st.id === "string" &&
            typeof st.color === "string" &&
            Array.isArray(st.points)
        )
      : [];

    return {
      format: "veklom-spatial-workspace/v1",
      exportedAt:
        typeof parsed.exportedAt === "string"
          ? parsed.exportedAt
          : new Date().toISOString(),
      boardTheme,
      workspaceMode,
      stickers,
      sketchedPairs,
      strokes,
      notes: typeof parsed.notes === "string" ? parsed.notes : undefined,
    };
  } catch {
    return null;
  }
}
