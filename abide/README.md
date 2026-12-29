# ReApex - `abide` (snapshot of Apex Blueprint)

> **Note:** this folder is a **2026-12-21 snapshot** of **Apex Blueprint by Veklom** (`VKLM-APEX-001`, `apex.veklom.com`, ABIDE). It is a different product from Apex Judge (`VKLM-REAPEX-001`, `reapex.veklom.com`). The maintained source lives in the standalone `veklom-dev/apex-blueprint` repository; treat this copy as a read-only reference used by the ReApex workspace.

See the root [README.md](../README.md) for the ReApex VGS-004 overview and [WORKSPACE_OVERVIEW.md](../WORKSPACE_OVERVIEW.md) for how the two apps fit together.

## Run Locally

1. Install dependencies: `npm install`
2. Set `GEMINI_API_KEY` (and optional Postgres/Redis credentials) in `.env.local`
3. Start development server: `npm run dev`
4. Type-check: `npm run lint`