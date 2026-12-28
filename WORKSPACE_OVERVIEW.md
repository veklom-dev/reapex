# ReApex (`reapex.veklom.com`) — Unified Workspace

Staged from `C:\Users\veklom\Downloads`:
- **`abide/`** — copied from `abide2 (1)` (latest, modified `2026-12-21 18:40`).
  - Core: `src/core/*` (`execution.ts`, `feasibilityGate.ts`, `m2m-verifier.ts`, `plan-ir.ts`, `vnp-auth.ts`, `zk-gateway.ts`, `fallback-downgrade.ts`)
  - M2M / Raft Slab: `src/m2m/RaftSlabFoundation.ts`, `src/m2m/webMcpBridge.ts`
  - CLI & Services: `src/cli/apex-cli.ts`, `src/services/*`, `src/db/*`
  - Stack: React 19, Vite 6, Tailwind v4, Express, Drizzle ORM (`pg`), BullMQ (`ioredis`), Zod, `@google/genai`
- **`apex-judge/`** — copied from `apex-judge (2)`.
  - UI: `AuditBench`, `OtaBridge`, `SekedGate`, `StandardsCharter`, `VerdictDossier`, `VerdictLedger`
  - Core: `src/lib/apexBlueprintClient.ts`, `src/lib/bundleIngestion.ts`, `src/lib/dualPlaneCompiler.ts`, `src/lib/exportBlueprint.ts`, `server.ts`
  - Stack: React 19, Vite 8, Tailwind v4, Express, `@google/genai`, TypeScript 7

## Next Steps
1. Open `C:\Users\veklom\.gemini\antigravity\scratch\reapex` as your active workspace.
2. Install dependencies inside `apex-judge/` (`npm install`) and `abide/` (`npm install`) when ready to build/run both from this unified workspace.
3. Configure `.env.local` in each app with `GEMINI_API_KEY` (and DB/Redis credentials for `abide/`).
4. Point `apex-judge`'s OTA endpoint (`apexBlueprintClient.ts`) to `abide`'s server URL (or deploy both behind `reapex.veklom.com`).
