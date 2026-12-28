import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_THEMES,
  DEFAULT_CHALKBOARD_TOOL,
  INITIAL_CHALK_STICKERS,
  LONG_PRESS_GRAB_MS,
  WORKSPACE_PACKS,
  cloneCapsule,
  getBoardThemeClass,
  isCapsuleProtected,
  parseWorkspaceSnapshot,
  serializeWorkspaceSnapshot,
  toggleCapsuleMinimized,
  toggleCapsuleSlot,
} from "../core/spatialWorkspace";
import {
  NUMERIC_PROTOCOL_INDEX,
  buildCompactMachinePayload,
  buildCompactNdjson,
  buildDiscoveryLinkHeader,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
} from "../m2m/machineSeoEngine";

describe("Spatial Modular Command Workspace", () => {
  it("starts with 3D Pencil as the default tool and supports 4 pure-CSS drafting grids", () => {
    assert.equal(DEFAULT_CHALKBOARD_TOOL, "chalk");
    assert.equal(LONG_PRESS_GRAB_MS, 300);
    assert.equal(BOARD_THEMES.length, 4);
    assert.equal(getBoardThemeClass("steel"), "theme-grid-steel");
    assert.equal(getBoardThemeClass("emerald"), "theme-grid-bg");
  });

  it("flips capsules in place between Slot A and Slot B, minimizes, and clones for A/B comparison", () => {
    const flipped = toggleCapsuleSlot(INITIAL_CHALK_STICKERS, "stk-payments");
    assert.equal(flipped.find((s) => s.id === "stk-payments")?.slotView, "B");

    const minimized = toggleCapsuleMinimized(flipped, "stk-payments");
    assert.equal(minimized.find((s) => s.id === "stk-payments")?.minimized, true);

    const cloned = cloneCapsule(INITIAL_CHALK_STICKERS, "stk-payments", "stk-payments-clone");
    assert.equal(cloned.length, INITIAL_CHALK_STICKERS.length + 1);
    const copy = cloned.find((s) => s.id === "stk-payments-clone");
    assert.ok(copy);
    assert.equal(copy.slotView, "B");
    assert.equal(copy.pinned, false);
  });

  it("enforces Watch Mode protection on core capsules while allowing open editing in Studio Mode", () => {
    const coreCard = INITIAL_CHALK_STICKERS.find((s) => s.id === "stk-payments")!;
    assert.equal(isCapsuleProtected(coreCard, "studio"), false);
    assert.equal(isCapsuleProtected(coreCard, "watch"), true);
    assert.equal(WORKSPACE_PACKS.length, 4);
  });

  it("round-trips workspace layout snapshots cleanly as lightweight JSON", () => {
    const json = serializeWorkspaceSnapshot({
      boardTheme: "steel",
      workspaceMode: "watch",
      stickers: INITIAL_CHALK_STICKERS,
      sketchedPairs: [["stk-payments", "stk-mobile"]],
      strokes: [{ id: "s1", color: "#00D8F0", points: [{ x: 10, y: 20 }, { x: 40, y: 50 }] }],
      notes: "Test spatial blueprint",
    });

    const parsed = parseWorkspaceSnapshot(json);
    assert.ok(parsed);
    assert.equal(parsed.boardTheme, "steel");
    assert.equal(parsed.workspaceMode, "watch");
    assert.equal(parsed.stickers.length, INITIAL_CHALK_STICKERS.length);
    assert.equal(parsed.sketchedPairs.length, 1);
    assert.equal(parsed.notes, "Test spatial blueprint");
    assert.equal(parseWorkspaceSnapshot("{invalid"), null);
  });
});

describe("Zero-Compute Machine SEO & Numeric-Symbolic Discovery", () => {
  const baseUrl = "https://blueprint.veklom.ai";

  it("emits RFC 8288 discovery links, robots.txt, sitemap.xml, and compact /llms.txt", () => {
    const linkHeader = buildDiscoveryLinkHeader(baseUrl);
    assert.ok(linkHeader.includes("/.well-known/mcp.json"));
    assert.ok(linkHeader.includes("/llms.txt"));
    assert.ok(linkHeader.includes("/api/v4/ingest/compact"));

    const robots = buildRobotsTxt(baseUrl);
    assert.ok(robots.includes("Allow: /llms.txt"));
    assert.ok(robots.includes(`Sitemap: ${baseUrl}/sitemap.xml`));

    const sitemap = buildSitemapXml(baseUrl);
    assert.ok(sitemap.includes("<urlset"));
    assert.ok(sitemap.includes(`${baseUrl}/api/v4/ingest/compact`));

    const llms = buildLlmsTxt(baseUrl);
    assert.ok(llms.includes("8785:RFC-8785-JCS"));
    assert.ok(llms.includes("9942:RFC-9942-SCITT"));
    assert.ok(llms.includes("conveyor_discover_slab"));
    assert.ok(llms.length < 2200, "llms.txt should remain compact and low-token");

    const llmsFull = buildLlmsFullTxt(baseUrl);
    assert.ok(llmsFull.includes("Pre-Canonicalized Compact Machine Snapshot"));
  });

  it("builds deterministic numeric-keyed compact JSON and valid NDJSON streams with RFC-8785 digest", () => {
    const payloadA = buildCompactMachinePayload(baseUrl);
    const payloadB = buildCompactMachinePayload(baseUrl);
    assert.equal(payloadA["9"], payloadB["9"]);
    assert.equal(payloadA["9"].length, 64);
    assert.equal(payloadA["3"].length, 6);
    assert.equal(payloadA["5"]["394"], "receipts");
    assert.equal(payloadA["5"]["395"], "vds");
    assert.equal(payloadA["5"]["396"], "vdp");
    assert.equal(NUMERIC_PROTOCOL_INDEX.some((p) => p.numericKey === "8785"), true);

    const ndjson = buildCompactNdjson(baseUrl).trim().split("\n");
    assert.equal(ndjson.length, 6);
    for (const line of ndjson) {
      assert.doesNotThrow(() => JSON.parse(line));
    }
  });
});
