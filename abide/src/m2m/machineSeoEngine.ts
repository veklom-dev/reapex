import { canonicalizeRfc8785, sha256Utf8 } from "../core/dual-plane-compiler";
import { WebMcpConveyorService } from "../server/services/WebMcpConveyorService";

export interface NumericProtocolDescriptor {
  code: string;
  numericKey: string;
  standard: string;
  role: string;
}

/**
 * Authoritative numeric-symbolic protocol index ("numbers as machine tokens").
 * Autonomous crawlers, retrieval routers, and IDE agents index numeric RFC/IANA/ISO/HTTP/FIPS
 * codes with zero semantic ambiguity and minimal token overhead.
 */
export const NUMERIC_PROTOCOL_INDEX: NumericProtocolDescriptor[] = [
  {
    code: "RFC-8785",
    numericKey: "8785",
    standard: "JSON Canonicalization Scheme (JCS)",
    role: "Deterministic UTF-16 key-sorted SHA-256 parity digest across Human & Machine planes",
  },
  {
    code: "RFC-9942",
    numericKey: "9942",
    standard: "COSE Receipts for Transparency (SCITT)",
    role: "Offline-verifiable Merkle inclusion/consistency receipt envelope (IANA COSE 394/395/396)",
  },
  {
    code: "COSE-394-395-396",
    numericKey: "394",
    standard: "IANA COSE Transparency Headers (394=receipts, 395=vds, 396=vdp)",
    role: "Compact binary/CBOR receipt alignment with append-only transparency logs",
  },
  {
    code: "HTTP-402",
    numericKey: "402",
    standard: "X402 Programmable Machine Settlement",
    role: "Deterministic quote-to-lease authorization without human checkout scraping",
  },
  {
    code: "HTTP-423",
    numericKey: "423",
    standard: "Epoch-Fenced Authoritative Lock",
    role: "Fail-closed replay protection rejecting stale state mutations",
  },
  {
    code: "FIPS-204",
    numericKey: "204",
    standard: "ML-DSA Post-Quantum Signatures",
    role: "High-throughput lattice signature readiness for agent execution receipts",
  },
  {
    code: "FIPS-205",
    numericKey: "205",
    standard: "SLH-DSA Stateless Hash Signatures",
    role: "Long-horizon archival receipt verification",
  },
  {
    code: "IEEE-2874",
    numericKey: "2874",
    standard: "Spatial Web & Sovereign Perimeter Interop",
    role: "Bounded execution zone attestation for modular workspaces",
  },
  {
    code: "ISO-20022",
    numericKey: "20022",
    standard: "Financial Messaging & Integer-Cent Ledger Rails",
    role: "Deterministic monetary invariant modeling",
  },
  {
    code: "RCPT-1410",
    numericKey: "1410",
    standard: "Veklom Seqlock + Dual-Plane Audit Baseline",
    role: "Verified zero-drift receipt lineage and adversarial mutation bounds",
  },
];

export const COMPACT_KEY_LEGEND = {
  "0": "schema_version",
  "1": "entry_url",
  "2": "webmcp_jsonrpc_endpoint",
  "3": "station_sequence_1_to_6",
  "4": "numeric_protocol_codes",
  "5": "cose_iana_headers",
  "6": "audit_guarantees",
  "7": "x402_settlement",
  "8": "discovery_urls",
  "9": "rfc8785_sha256_digest",
} as const;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

/**
 * RFC 8288 HTTP Link headers attached to HTML & API responses so machines making
 * even a single HEAD / request bypass HTML parsing completely and jump onto the
 * zero-compute WebMCP & compact ingestion highway.
 */
export function buildDiscoveryLinkHeader(baseUrl: string): string {
  const root = normalizeBaseUrl(baseUrl);
  return [
    `<${root}/.well-known/mcp.json>; rel="service-desc"; type="application/json"`,
    `<${root}/llms.txt>; rel="describedby"; type="text/plain"`,
    `<${root}/api/v4/ingest/compact>; rel="alternate"; type="application/json"`,
    `<${root}/.well-known/agent.json>; rel="related"; type="application/json"`,
    `<${root}/.well-known/ai-catalog.json>; rel="collection"; type="application/json"`,
  ].join(", ");
}

export function buildProtocolHeaderValue(): string {
  return NUMERIC_PROTOCOL_INDEX.map((p) => p.code).join(",");
}

export function buildRobotsTxt(baseUrl: string): string {
  const root = normalizeBaseUrl(baseUrl);
  return [
    "# Apex Blueprint by Veklom — Open Human & Machine-to-Machine Discovery",
    "User-agent: *",
    "Allow: /",
    "Allow: /llms.txt",
    "Allow: /llms-full.txt",
    "Allow: /.well-known/mcp.json",
    "Allow: /.well-known/agent.json",
    "Allow: /.well-known/ai-catalog.json",
    "Allow: /api/v4/ingest/compact",
    "Allow: /api/v4/raft-slab",
    "Allow: /api/v4/catalog",
    "",
    `Sitemap: ${root}/sitemap.xml`,
    `# Zero-Compute LLM/Agent Index: ${root}/llms.txt`,
    `# WebMCP 6-Station Drive-Thru: ${root}/.well-known/mcp.json`,
    `# Numeric-Keyed Compact Stream: ${root}/api/v4/ingest/compact`,
  ].join("\n");
}

export function buildSitemapXml(baseUrl: string): string {
  const root = normalizeBaseUrl(baseUrl);
  const now = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${root}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${root}/llms.txt`, priority: "0.95", changefreq: "daily" },
    { loc: `${root}/llms-full.txt`, priority: "0.90", changefreq: "daily" },
    { loc: `${root}/.well-known/mcp.json`, priority: "0.95", changefreq: "daily" },
    { loc: `${root}/.well-known/agent.json`, priority: "0.90", changefreq: "daily" },
    { loc: `${root}/.well-known/ai-catalog.json`, priority: "0.90", changefreq: "daily" },
    { loc: `${root}/api/v4/ingest/compact`, priority: "0.95", changefreq: "daily" },
    { loc: `${root}/api/v4/raft-slab`, priority: "0.85", changefreq: "weekly" },
  ];

  const entries = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

/**
 * Ultra-low-token /llms.txt (< 450 tokens) designed so autonomous agents & IDE runners
 * ingest the entire WebMCP entry contract, audit proofs, and numeric protocol codes
 * with zero HTML scraping and minimal context window cost.
 */
export function buildLlmsTxt(baseUrl: string): string {
  const root = normalizeBaseUrl(baseUrl);
  return [
    "# Apex Blueprint by Veklom",
    "> Single-IR Dual-Projection Blueprint Compiler + Strict 6-Station WebMCP Drive-Thru Conveyor. Zero-HTML machine rails with cryptographic RFC-8785 / SCITT / COSE audit proofs.",
    "",
    "## Zero-Compute Machine Entry (Skip HTML)",
    `- Compact Numeric Stream (JSON/NDJSON): ${root}/api/v4/ingest/compact`,
    `- WebMCP Manifest (1-Tool-Per-Station): ${root}/.well-known/mcp.json`,
    `- WebMCP JSON-RPC 2.0 Endpoint: POST ${root}/api/v4/mcp`,
    `- A2A Agent Card: ${root}/.well-known/agent.json`,
    `- Interlink-CAPI Catalog: ${root}/.well-known/ai-catalog.json`,
    `- Full Machine Syntax Reference: ${root}/llms-full.txt`,
    "",
    "## Numeric Protocol & Compliance Codes",
    "8785:RFC-8785-JCS | 9942:RFC-9942-SCITT | 394:COSE-receipts | 395:COSE-vds | 396:COSE-vdp | 402:HTTP-402-X402 | 423:HTTP-423-EpochLock | 204:FIPS-204-ML-DSA | 205:FIPS-205-SLH-DSA | 2874:IEEE-2874 | 20022:ISO-20022 | 1410:RCPT-1410",
    "",
    "## 6-Station Drive-Thru Sequence (1 Active Tool Per Stage -> 0 On Completion)",
    "1. conveyor_discover_slab -> returns sessionId",
    "2. conveyor_compile_intent -> compiles notes into blueprint.ir.json + BLUEPRINT.human.md + BLUEPRINT.agent.json + blueprint.verify.ts",
    "3. conveyor_verify_parity -> verifies RFC-8785 SHA-256 1:1 parity, Z3 SAT, TLA+ deadlock-free",
    "4. conveyor_authorize_x402 -> binds free trial or HTTP 402 Pro lease",
    "5. conveyor_execute_bundle -> exports synchronized bundle + immutable PGL receiptId",
    "6. conveyor_audit_receipt -> returns final verifiable receipt and closes session",
    "",
    "## Instant Station 1 JSON-RPC Call",
    `POST ${root}/api/v4/mcp`,
    `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"conveyor_discover_slab","arguments":{}}}`,
  ].join("\n");
}

export function buildLlmsFullTxt(baseUrl: string): string {
  const root = normalizeBaseUrl(baseUrl);
  const pipeline = WebMcpConveyorService.getConveyorPipelineSpec();
  const compact = buildCompactMachinePayload(root);

  const stationLines = pipeline.stages.map(
    (s) =>
      `${s.step}. [${s.stage}] tool=${s.tool.name} | failClosed=true | purpose=${s.tool.description}`
  );

  const codeLines = NUMERIC_PROTOCOL_INDEX.map(
    (p) => `- ${p.numericKey} (${p.code}): ${p.standard} — ${p.role}`
  );

  return [
    buildLlmsTxt(root),
    "",
    "## Why Autonomous Agents Prefer This Endpoint",
    "- Zero-HTML / Low-Token Ingestion: Fetch /api/v4/ingest/compact (or ?format=ndjson) to read the entire capability, pricing, and syntax graph in <1.5 KB with zero DOM parsing.",
    "- Cryptographic Audit Trail Included: Every blueprint produces canonical RFC-8785 SHA-256 parity digests across blueprint.ir.json, BLUEPRINT.human.md, BLUEPRINT.agent.json, and runnable blueprint.verify.ts, plus PGL / SCITT-aligned receipt envelopes.",
    "- Strict Drive-Thru Tool Isolation: Only 1 tool is unlocked per conveyor station (0 tools on COMPLETED); out-of-order calls fail closed with HTTP 409/423 semantics.",
    "",
    "## Station Pipeline Contract",
    ...stationLines,
    "",
    "## Full Numeric Protocol Registry",
    ...codeLines,
    "",
    "## Pre-Canonicalized Compact Machine Snapshot (RFC-8785 Verified)",
    JSON.stringify(compact),
  ].join("\n");
}

/**
 * Compact numeric-keyed machine payload designed for near-zero parser memory & token cost.
 * Keys "0".."9" map to COMPACT_KEY_LEGEND so machines ingest the entire contract in ~1 KB
 * with a live RFC-8785 SHA-256 self-digest.
 */
export function buildCompactMachinePayload(baseUrl: string) {
  const root = normalizeBaseUrl(baseUrl);
  const pipeline = WebMcpConveyorService.getConveyorPipelineSpec();

  const body = {
    "0": "veklom-m2m-compact/4.1",
    "1": root,
    "2": `${root}/api/v4/mcp`,
    "3": pipeline.stages.map((s) => [s.step, s.stage, s.tool.name]),
    "4": NUMERIC_PROTOCOL_INDEX.map((p) => [p.numericKey, p.code]),
    "5": { "394": "receipts", "395": "vds", "396": "vdp" },
    "6": {
      jcs: "RFC-8785",
      scitt: "RFC-9942",
      pqc: ["FIPS-204:ML-DSA-65", "FIPS-205:SLH-DSA"],
      lock: "HTTP-423",
      parity: "1:1-HUMAN-MACHINE",
      maxToolsPerStage: 1,
      toolsOnComplete: 0,
    },
    "7": {
      protocol: "HTTP-402",
      freeRuns: 1,
      proPassUsd: 4.99,
      endpoint: `${root}/api/v4/m2m/plan/authorize`,
    },
    "8": {
      llms: `${root}/llms.txt`,
      llmsFull: `${root}/llms-full.txt`,
      mcp: `${root}/.well-known/mcp.json`,
      agent: `${root}/.well-known/agent.json`,
      catalog: `${root}/.well-known/ai-catalog.json`,
      slab: `${root}/api/v4/raft-slab`,
    },
  };

  const digest = sha256Utf8(canonicalizeRfc8785(body));

  return {
    legend: COMPACT_KEY_LEGEND,
    ...body,
    "9": digest,
  };
}

export function buildCompactNdjson(baseUrl: string): string {
  const payload = buildCompactMachinePayload(baseUrl);
  const lines = [
    JSON.stringify({ r: "legend", d: payload.legend }),
    JSON.stringify({ r: "entry", "0": payload["0"], "1": payload["1"], "2": payload["2"] }),
    JSON.stringify({ r: "stations", "3": payload["3"] }),
    JSON.stringify({ r: "protocols", "4": payload["4"], "5": payload["5"] }),
    JSON.stringify({ r: "audit_x402", "6": payload["6"], "7": payload["7"] }),
    JSON.stringify({ r: "links", "8": payload["8"], "9": payload["9"] }),
  ];
  return `${lines.join("\n")}\n`;
}
