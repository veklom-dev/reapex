export function buildApexBlueprintSnippet(baseUrl: string, channelId: string): string {
  return `// Drop into Apex Blueprint to audit specs & plans independently (and auto-tweak on REJECT)
export async function submitToApexJudge(blueprint: {
  projectName: string;
  targetStack:
    | "react-native-expo"
    | "web-fullstack"
    | "systems-architecture"
    | "veklom-raft-api-mcp"
    | "spatial-kinetic-3d-ide";
  artifactStage: "design-spec" | "implementation-plan" | "code-implementation" | "agent-skill";
  blueprintVersion: string;
  blueprintContent: string;
  callbackWebhookUrl?: string;
}) {
  const response = await fetch("${baseUrl}/api/ota/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...blueprint,
      sourceApp: "Apex Blueprint",
      auditMode: "hybrid-ai",
      channelId: "${channelId}",
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: "Audit request failed" }));
    throw new Error(err.error || "Apex Judge request failed");
  }

  const report = await response.json();
  // Returns { verdict, specCompliance, totalScore, strengths, rationalizationFlags, remediationDirective, certificate }
  // Optional: POST ${baseUrl}/api/ota/tweak with { auditId: report.id } to generate a patched blueprint
  return report;
}`;
}

export function buildWindowsOtaListenerScript(baseUrl: string, channelId: string): string {
  return `# Apex Judge — Windows Over-The-Air (OTA) Desktop Notification Agent
# Save as apex-judge-ota.ps1 and run in PowerShell to receive instant Windows toast alerts
# whenever Apex Blueprint or an IDE finishes an independent audit.

$StreamUrl = "${baseUrl}/api/ota/stream?channel=${channelId}"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$Notify = New-Object System.Windows.Forms.NotifyIcon
$Notify.Icon = [System.Drawing.SystemIcons]::Information
$Notify.Visible = $true

Write-Host "Connected to Apex Judge OTA channel: ${channelId}"
Write-Host "Listening on $StreamUrl ..."

$Client = New-Object System.Net.Http.HttpClient
$Client.Timeout = [System.Threading.Timeout]::InfiniteTimeSpan
$Stream = $Client.GetStreamAsync($StreamUrl).Result
$Reader = New-Object System.IO.StreamReader($Stream)

while (-not $Reader.EndOfStream) {
    $Line = $Reader.ReadLine()
    if ($Line -like "data:*") {
        $JsonRaw = $Line.Substring(5).Trim()
        try {
            $Evt = $JsonRaw | ConvertFrom-Json
            if ($Evt.type -eq "audit.verdict") {
                $Title = "Apex Judge: $($Evt.verdict) ($($Evt.score)/100)"
                $Body  = "$($Evt.projectName) — $($Evt.message)"
                $Notify.ShowBalloonTip(6000, $Title, $Body, [System.Windows.Forms.ToolTipIcon]::Info)
                Write-Host "[$($Evt.timestamp)] $Title :: $Body"
            }
        } catch {}
    }
}`;
}

export function buildIdeGateCliSnippet(baseUrl: string, channelId: string): string {
  return `// apex-gate.mjs — Pre-Completion CI / Cursor / IDE Gate
// Exits with code 1 if Apex Judge scores below 90/100 or finds a Zero Tolerance blocker.
import fs from "node:fs";

const filePath = process.argv[2] || "./BLUEPRINT.md";
const content = fs.readFileSync(filePath, "utf8");

const res = await fetch("${baseUrl}/api/ota/audit", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    projectName: process.argv[3] || "Workspace Blueprint",
    sourceApp: "IDE Pre-Completion Gate",
    targetStack: "react-native-expo",
    artifactStage: process.argv[4] || "implementation-plan",
    blueprintVersion: "1.0.0",
    auditMode: "hybrid-ai",
    channelId: "${channelId}",
    blueprintContent: content,
  }),
});

const report = await res.json();
if (!res.ok) {
  console.error("Apex Judge error:", report.error);
  process.exit(1);
}

console.log(\`Verdict: \${report.verdict} (\${report.totalScore}/100 | \${report.specCompliance})\`);
if (report.verdict !== "PASS") {
  console.log("\\n--- RETURN TO AUTHORING AGENT ---\\n" + report.remediationDirective);
  process.exit(1);
}`;
}

export function buildCurlSnippet(baseUrl: string, channelId: string): string {
  return `curl -X POST "${baseUrl}/api/ota/audit" \\
  -H "Content-Type: application/json" \\
  -d '{
    "projectName": "Apex Blueprint Submission",
    "sourceApp": "Apex Blueprint",
    "targetStack": "systems-architecture",
    "artifactStage": "design-spec",
    "blueprintVersion": "1.0.0",
    "auditMode": "deterministic-static",
    "channelId": "${channelId}",
    "blueprintContent": "Architecture schema, isolated file boundaries, API contracts, Defense-in-Depth error states, WCAG accessibility, 60fps micro-interactions, performance budgets, and automated RED-GREEN TDD verification plan."
  }'`;
}

export function buildWebMcpPipelineSnippet(baseUrl: string): string {
  return `// Fast-Lane Scoped WebMCP Client (In & Out — Zero Free-For-All)
// Discovery Manifest: ${baseUrl}/.well-known/mcp.json
// JSON-RPC 2.0 Endpoint: ${baseUrl}/api/mcp
async function mcpCall(method: string, params: Record<string, unknown>, leaseToken?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (leaseToken) headers["X-Apex-Lease-Token"] = leaseToken;
  const res = await fetch("${baseUrl}/api/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
  });
  return res.json();
}

// 1. INTAKE WINDOW: Open single-job scoped lease (only intake tools are visible)
const opened = await mcpCall("tools/call", {
  name: "apex_session_open",
  arguments: { agent_id: "cursor-worker-01", intent: "audit_and_compile" },
});
const leaseToken = opened.result.structuredContent.lease_token;

// 2. AUDIT WINDOW: Submit blueprint (auto-advances to PICKUP on PASS or REMEDIATE on REJECT)
const graded = await mcpCall("tools/call", {
  name: "apex_submit_audit",
  arguments: {
    project_name: "My Production Spec",
    target_stack: "react-native-expo",
    artifact_stage: "design-spec",
    audit_mode: "hybrid-ai",
    blueprint_content: "...your blueprint...",
  },
}, leaseToken);

// 3. PICKUP WINDOW (PASS only): Retrieve RFC-8785 synced Dual-Plane bundle & close lease
if (graded.result.structuredContent.verdict === "PASS") {
  const bundle = await mcpCall("tools/call", {
    name: "apex_compile_dual_plane",
    arguments: {},
  }, leaseToken);
  // bundle.result.structuredContent contains:
  // blueprint_ir_json, blueprint_human_md, blueprint_agent_json, blueprint_verify_ts, sync_report
  await mcpCall("tools/call", { name: "apex_session_close", arguments: {} }, leaseToken);
}`;
}

export function buildRnCommModuleSnippet(baseUrl: string, channelId: string): string {
  return `// Apex Blueprint Communication Module (TypeScript — React Native / Expo)
// Securely filters forbidden/secret files, redacts inline keys, computes RFC-8785 SHA-256 digest,
// submits to ${baseUrl}/api/ota/audit, and returns a Pass Certificate or Improvement Checklist.
import { submitReactNativeAppForAudit } from "./src/lib/apexBlueprintClient";

export async function evaluateReactNativeRelease(
  projectName: string,
  sourceFiles: Array<{ path: string; content: string }>,
  authToken?: string
) {
  const { bundle, outcome } = await submitReactNativeAppForAudit({
    endpointUrl: "${baseUrl}/api/ota/audit",
    projectName,
    blueprintVersion: "1.0.0",
    targetStack: "react-native-expo",
    artifactStage: "code-implementation",
    auditMode: "hybrid-ai",
    channelId: "${channelId}",
    authToken,
    files: sourceFiles,
    timeoutMs: 30_000,
  });

  if (outcome.status === "CERTIFIED_PASS") {
    return {
      approved: true as const,
      score: outcome.score,
      certificate: outcome.certificate,
      packageDigest: bundle.packageDigest,
      redactedSecrets: bundle.totalRedactedSecrets,
    };
  }

  return {
    approved: false as const,
    score: outcome.score,
    verdict: outcome.verdict,
    errorChecklist: outcome.errorChecklist,
    categoryDeficits: outcome.categoryDeficits,
    remediationDirective: outcome.remediationDirective,
  };
}`;
}

export function buildOtaListenerSnippet(baseUrl: string, channelId: string): string {
  return `// Apex Blueprint OTA Listener Service (SSE with Automatic Secure Polling Fallback)
// Listens for graded evaluation payloads and updates local UI status indicators in real time.
import {
  OtaAuditListenerService,
  type OtaListenerSnapshot,
} from "./src/lib/otaListenerService";

export function startOfficialScoreListener(
  onStatusUpdate: (snapshot: OtaListenerSnapshot) => void,
  authToken?: string
) {
  const listener = new OtaAuditListenerService({
    baseUrl: "${baseUrl}",
    channelId: "${channelId}",
    mode: "auto", // Live SSE stream + automatic secure polling fallback
    pollIntervalMs: 8000,
    authToken,
    onAuditReportReceived: (report, officialStatus) => {
      // Trigger local UI badge, notification, or gate lock when a new verdict lands
      void report;
      void officialStatus;
    },
  });

  const unsubscribe = listener.subscribe(onStatusUpdate);
  listener.start();

  return () => {
    unsubscribe();
    listener.stop();
  };
}`;
}


