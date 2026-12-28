#!/usr/bin/env tsx
/**
 * Internal Apex Blueprint CLI (1:1 aligned with API v4 & Raft-Slab Modularity)
 * Usage examples:
 *   npm run cli -- catalog get
 *   npm run cli -- raft-slab get
 *   npm run cli -- conveyor get [sessionId]
 *   npm run cli -- trial get
 *   npm run cli -- receipt get <receiptId>
 */

const BASE_URL = (process.env.APEX_API_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");

async function requestJson(endpoint: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: res.status, ok: res.ok, data };
}

async function main() {
  const args = process.argv.slice(2);
  const resource = (args[0] || "catalog").toLowerCase();
  const action = (args[1] || "get").toLowerCase();
  const target = args[2];

  if (resource === "catalog" && action === "get") {
    const out = await requestJson("/api/v4/catalog");
    console.log(JSON.stringify(out.data, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  if (resource === "raft-slab" && action === "get") {
    const out = await requestJson("/api/v4/raft-slab");
    console.log(JSON.stringify(out.data, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  if (resource === "conveyor" && action === "get") {
    const endpoint = target ? `/api/v4/conveyor/${encodeURIComponent(target)}` : "/api/v4/conveyor";
    const out = await requestJson(endpoint);
    console.log(JSON.stringify(out.data, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  if (resource === "trial" && action === "get") {
    const out = await requestJson("/api/trial/status");
    console.log(JSON.stringify(out.data, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  if (resource === "receipt" && action === "get") {
    if (!target) {
      console.error("Usage: apex-cli receipt get <receiptId>");
      process.exit(1);
    }
    const out = await requestJson(`/api/v4/m2m/plan/receipt/${encodeURIComponent(target)}`);
    console.log(JSON.stringify(out.data, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  console.error(
    [
      "Apex Blueprint v4 CLI (Aligned 1:1 with API v4 GET endpoints)",
      "Commands:",
      "  catalog get            -> GET /api/v4/catalog",
      "  raft-slab get          -> GET /api/v4/raft-slab",
      "  conveyor get [id]      -> GET /api/v4/conveyor[:id]",
      "  trial get              -> GET /api/trial/status",
      "  receipt get <id>       -> GET /api/v4/m2m/plan/receipt/:id",
    ].join("\n")
  );
  process.exit(1);
}

main().catch((err) => {
  console.error("CLI execution failed:", err?.message || err);
  process.exit(1);
});
