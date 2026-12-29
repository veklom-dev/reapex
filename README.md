> **Apex Blueprint Snapshot Notice:** The `abide/` subdirectory in this repository is a paired **snapshot** of the Apex Blueprint engine integrated with `apex-judge/` and the shared `rcpt-1421` guard spine. The canonical standalone Apex Blueprint repository is [`https://github.com/veklom-dev/apex-blueprint`](https://github.com/veklom-dev/apex-blueprint).

<div align="center">

<img src="./assets/veklom-logo.png" alt="VEKLOM" width="240">

# Apex Judge

### Deterministic evaluation, dual-plane auditing, and compiled guard-spine runtime for `reapex.veklom.com`

**A VEKLOM Technology Product**

[Website](https://veklom.com/) |
[Overview](./WORKSPACE_OVERVIEW.md) |
[Manifest](./veklom.yaml) |
[Schema](./veklom.schema.json) |
[Security](./SECURITY.md) |
[Licensing](./LICENSE)

</div>

---

## 01. Corporate & Product Identity

| Field | Value |
|---|---|
| Legal Entity | Veklom Inc. |
| Jurisdiction | Canada |
| Corporate Statute | Canada Business Corporations Act (CBCA) |
| Product | Apex Judge (ReApex) |
| Product ID | VKLM-REAPEX-001 |
| Division | Verification & Execution Plane |
| Repository Type | Source (Staged Local Workspace) |
| Product Version | 0.1.0-draft |
| Documentation Version | VGS-004 v1.0.0-draft |
| Development Status | EXPERIMENTAL |
| Verification Status | PENDING (local unit tests passed; independent audit pending) |
| Ownership Status | PENDING_VERIFICATION |
| License | See [LICENSE](./LICENSE) (`PENDING_REVIEW`) |
| Maintainer | `PENDING` |
| Last Reviewed | 2026-12-28 |

Corporate identity verification:
- Legal name: Veklom Inc.
- Incorporation number: NOT DISCLOSED
- Corporate record reference: INTERNAL
- Verification date: PENDING

*Corporate identity does not establish ownership of every asset contained in this repository.*

---

## 02. Executive Overview

### What is Apex Judge?

Apex Judge combines two companion VEKLOM applications—`apex-judge` (OTA evaluation and dual-plane compiler) and `abide` (execution and verification plane)—with a shared compiled bitmask LUT guard spine (`shared/cartridges/rcpt-1421/`) for `reapex.veklom.com`. Both executor and judge consume the same canonical `cartridge.ir.json`, `Uint8Array[8]` lookup table (`guard.ts`), and `parityHash`, eliminating silent rule drift and short-circuiting of multi-violation bitmasks.

### Who is it for?
- VEKLOM internal engineering and verification operators
- Developers integrating deterministic guard cartridges with executors and judges
- Enterprise evaluators reviewing evidence-backed governance architecture

### Who is it not for?
- Production workloads expecting an independently certified or publicly published release

---

## 03. Problem, Solution & Differentiation

| Capability | VEKLOM Approach | Evidence |
|---|---|---|
| Multi-Violation Parity | Compiled `Uint8Array[8]` LUT accumulates all rule bits without short-circuiting (e.g., G2+G3 returns `bitmask: 6` instead of `2`). | [falsifier.test.ts](./shared/cartridges/rcpt-1421/falsifier.test.ts) |
| Zero-Breakage Rollout | Shadow-mode comparator (`runWithShadowGuard`) logs decision and bitmask diffs alongside legacy verdicts without overriding authority. | [shadow.ts](./shared/cartridges/rcpt-1421/shadow.ts) |
| Fail-Closed Schema Gate | Non-finite or missing required telemetry (`null`, `NaN`, `Infinity`) returns `0x80000000` (`BLOCK`), while optional metadata is ignored. | [guard.ts](./shared/cartridges/rcpt-1421/guard.ts) |

*No competitive superiority is implied without documented comparative testing.*

---

## 04. Capabilities & Maturity

| ID | Capability | Status | Evidence |
|---|---|---|---|
| VKLM-CAP-001 | Shared RCPT-1421 `Uint8Array[8]` LUT guard spine (`guard.ts`, `cartridge.ir.json`) | VERIFIED | [falsifier.test.ts](./shared/cartridges/rcpt-1421/falsifier.test.ts) (6/6 passed) |
| VKLM-CAP-002 | Shadow-mode drift comparator (`runWithShadowGuard`) | VERIFIED | [shadow.ts](./shared/cartridges/rcpt-1421/shadow.ts) |
| VKLM-CAP-003 | `abide` TypeScript type-check (`tsc --noEmit`) | VERIFIED | `abide2 (1)` exited code 0 |
| VKLM-CAP-004 | `apex-judge` dependency install & build | PLANNED | Pending `npm install` in `apex-judge/` |
| VKLM-CAP-005 | Cloudflare Workers deployment for `reapex.veklom.com` | PLANNED | Pending hosting mode selection |

*A `VERIFIED` designation reflects documented reproducible evidence within the specified test scope and does not constitute independent certification or production readiness.*

---

## 05. System Architecture & Trust Boundaries

| Component | Responsibility | Location |
|---|---|---|
| `apex-judge` | OTA evaluation, dual-plane compiler, verdict UI (Express, Vite 8, `@google/genai`) | [apex-judge/](./apex-judge/) |
| `abide` | Execution & verification plane (Express, Vite 6, Drizzle/`pg`, BullMQ/`ioredis`) | [abide/](./abide/) |
| `rcpt-1421` | Canonical IR, `Uint8Array[8]` LUT guard, shadow comparator, falsifier gate | [shared/cartridges/rcpt-1421/](./shared/cartridges/rcpt-1421/) |

- **Public / Discovery Metadata:** `README.md`, `veklom.yaml`, `veklom.schema.json` grant no execution authority or access to private source code.
- **Secrets & Keys:** Runtime credentials are excluded from version control and must be supplied via environment variables.

---

## 06. Product Boundaries & Limitations

| ID | Limitation | Impact | Mitigation |
|---|---|---|---|
| VKLM-LIM-001 | `apex-judge/` does not yet have `node_modules` installed in the staged workspace. | Cannot build `apex-judge` from the staged copy until installed. | Run `npm install` in `apex-judge/`. |
| VKLM-LIM-002 | GitHub repo creation (`veklom-dev/reapex`) returned HTTP 422 rate limit. | Local repo is staged and ready, not yet pushed to GitHub. | Retry creating `veklom-dev/reapex` once GitHub lifts the rate limit. |

---

## 07. System Requirements

| Requirement | Specification |
|---|---|
| Operating System | Windows 10/11 or Linux (x64) |
| Runtime | Node.js v22+ (native TypeScript test stripping verified on v22.23.5) |
| Storage | Local filesystem (`data/audits.json` for `apex-judge`; Postgres/Redis optional for `abide`) |

---

## 08. Installation & Downloads

```powershell
# Run the RCPT-1421 falsifier gate directly (no extra packages needed on Node v22+)
node --test "shared/cartridges/rcpt-1421/falsifier.test.ts"
```

---

## 09. Reproducibility & Evidence

1. Run `node --test "shared/cartridges/rcpt-1421/falsifier.test.ts"` from the workspace root.
2. Expected result: `6/6` tests pass (`exit code 0`).
3. Independent third-party verification status: **PENDING**.

---

## 10. Security & Privacy

- Vulnerability Reporting: See [SECURITY.md](./SECURITY.md).
- Regulatory Frameworks: PIPEDA and Quebec Law 25 are design considerations only; references do not constitute proof of compliance.

---

## 11. Intellectual Property & Licensing

Veklom Inc. identifies this repository as part of its technology portfolio. No patent protection or grant is implied unless explicitly documented. Repository licensing is `PENDING_REVIEW`; see [LICENSE](./LICENSE).

---

## 14. Machine & AI Discovery

- Manifest: [veklom.yaml](./veklom.yaml)
- JSON Schema: [veklom.schema.json](./veklom.schema.json)
- Discovery Boundary: Public metadata grants no execution authority, no access to private source code, and no permission to bypass authentication.

---

## 17. Roadmap

- **Released:** Staged `reapex` workspace, RCPT-1421 compiled bitmask LUT cartridge (`6/6` passing), VGS-004 manifest & schema.
- **In Progress:** Creating `veklom-dev/reapex` on GitHub (blocked by temporary HTTP 422 rate limit).
- **Planned:** `npm install` in `apex-judge/`, Cloudflare Workers deployment for `reapex.veklom.com`.

---

## 19. Federal Incorporation Disclaimer & Legal Notices

Veklom Inc. is identified as a Canadian corporation incorporated under the Canada Business Corporations Act. Federal incorporation does not constitute Government of Canada endorsement, regulatory certification, approval of software or security claims, patent protection, trademark registration, automatic IP transfer, or a guarantee of commercial or technical performance.

Copyright © 2026 Veklom Inc. All rights reserved except as expressly permitted by applicable licenses.

---

<div align="center">

**VEKLOM**  
*Where Cloud Meets Its Private Side.*  
Canadian Technology · Governed Execution · Sovereign Infrastructure  
[https://veklom.com](https://veklom.com) | Standard: VGS-004 v1.0.0-draft | Last Reviewed: 2026-12-28

</div>
