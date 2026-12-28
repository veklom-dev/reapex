import { verifyBlueprintDualPlaneSync } from "./dualPlaneCompiler";
import type {
  AgentPlaneManifest,
  BlueprintCanonicalIR,
  DualPlaneSyncReport,
  TargetStack,
} from "../types/audit";

export interface RawUploadedFile {
  name: string;
  relativePath: string;
  content: string;
  size: number;
}

export interface BundleIngestionResult {
  ok: boolean;
  bundleName: string;
  formattedContent: string;
  includedFiles: Array<{ path: string; bytes: number; role: string }>;
  skippedFiles: Array<{ path: string; reason: string }>;
  detectedProjectName?: string;
  detectedVersion?: string;
  detectedStack?: TargetStack;
  dualPlaneSync?: DualPlaneSyncReport;
  guidanceMessage?: string;
}

const ALLOWED_TEXT_EXTENSIONS = new Set([
  ".md",
  ".markdown",
  ".txt",
  ".json",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".sql",
  ".tla",
  ".smt",
  ".smt2",
  ".yaml",
  ".yml",
  ".toml",
  ".gbnf",
  ".wit",
  ".sh",
  ".ps1",
  ".env.example",
]);

const IGNORED_PATH_SEGMENTS = [
  "node_modules/",
  ".git/",
  "dist/",
  "build/",
  ".next/",
  ".expo/",
  ".playwright-cli/",
  "__pycache__/",
];

const MAX_TOTAL_CHARS = 140_000;
const MAX_SINGLE_FILE_CHARS = 36_000;

export function isSupportedBundleFilePath(relativePath: string): {
  supported: boolean;
  reason?: string;
} {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const lower = normalized.toLowerCase();
  const baseName = lower.split("/").pop() || lower;

  if (!baseName || baseName.startsWith(".ds_store") || baseName === "thumbs.db") {
    return { supported: false, reason: "OS metadata file ignored" };
  }
  for (const seg of IGNORED_PATH_SEGMENTS) {
    if (lower.includes(seg)) {
      return { supported: false, reason: `Ignored build/dependency folder (${seg})` };
    }
  }
  if (lower.endsWith(".zip") || lower.endsWith(".tar") || lower.endsWith(".gz")) {
    return {
      supported: false,
      reason: "Compressed archive — extract the bundle folder first, then click Upload Folder",
    };
  }
  if (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp") ||
    lower.endsWith(".pdf") ||
    lower.endsWith(".woff") ||
    lower.endsWith(".woff2") ||
    lower.endsWith(".ico")
  ) {
    return { supported: false, reason: "Binary media/document asset skipped" };
  }

  const dotIdx = baseName.lastIndexOf(".");
  if (dotIdx === -1) {
    // Allow extensionless files like LICENSE, README, Makefile if small text
    if (baseName === "readme" || baseName === "makefile" || baseName === "dockerfile") {
      return { supported: true };
    }
    return { supported: false, reason: "Unknown extensionless file format" };
  }

  const ext = baseName.slice(dotIdx);
  if (ALLOWED_TEXT_EXTENSIONS.has(ext) || lower.endsWith(".env.example")) {
    return { supported: true };
  }

  return {
    supported: false,
    reason: `Unsupported file type (${ext}) — expected .md, .txt, .json, .ts, .sql, .tla, or .smt2`,
  };
}

function classifyBundleRole(relativePath: string): { role: string; priority: number } {
  const lower = relativePath.toLowerCase();
  const base = lower.split("/").pop() || lower;

  if (base === "blueprint.human.md" || base === "human.md" || base === "blueprint.md") {
    return { role: "Human Plane Contract", priority: 1 };
  }
  if (base === "blueprint.ir.json" || base === "cartridge.ir.json") {
    return { role: "Canonical IR", priority: 2 };
  }
  if (base === "blueprint.agent.json" || base === "manifest.json") {
    return { role: "Agent Plane Manifest", priority: 3 };
  }
  if (base.includes("verify") || base.includes("falsifier") || base.includes(".test.")) {
    return { role: "Verifier / Test", priority: 4 };
  }
  if (base.endsWith(".tla") || base.endsWith(".smt") || base.endsWith(".smt2")) {
    return { role: "Formal Proof Spec", priority: 5 };
  }
  if (base.endsWith(".sql") || base.includes("schema")) {
    return { role: "Schema / DDL", priority: 6 };
  }
  if (base.endsWith(".md") || base.endsWith(".txt")) {
    return { role: "Specification Doc", priority: 7 };
  }
  return { role: "Source / Config", priority: 8 };
}

function isLikelyBinaryText(content: string): boolean {
  const sample = content.slice(0, 1000);
  let nullBytes = 0;
  for (let i = 0; i < sample.length; i += 1) {
    if (sample.charCodeAt(i) === 0) nullBytes += 1;
  }
  return nullBytes > 0;
}

const VALID_STACKS: TargetStack[] = [
  "react-native-expo",
  "web-fullstack",
  "systems-architecture",
  "veklom-raft-api-mcp",
  "spatial-kinetic-3d-ide",
];

/**
 * Pure, deterministic Apex Blueprint bundle/folder ingestion engine.
 * Accepts any uploaded folder or single file, extracts readable blueprint/IR/verifier/formal files,
 * runs RFC-8785 Dual-Plane Sync verification automatically when Two-Plane artifacts are present,
 * and returns either a cleanly formatted audit payload or actionable format guidance.
 */
export function ingestUploadedBundle(
  rawFiles: RawUploadedFile[]
): BundleIngestionResult {
  if (rawFiles.length === 0) {
    return {
      ok: false,
      bundleName: "",
      formattedContent: "",
      includedFiles: [],
      skippedFiles: [],
      guidanceMessage:
        "No files were selected. Export a Save Bundle folder from Apex Blueprint (or a .md / .txt / .json spec) and click Upload Folder.",
    };
  }

  const firstPath = (rawFiles[0].relativePath || rawFiles[0].name).replace(/\\/g, "/");
  const rootFolder = firstPath.includes("/")
    ? firstPath.split("/")[0]
    : firstPath.replace(/\.[^.]+$/, "");

  const skippedFiles: Array<{ path: string; reason: string }> = [];
  const accepted: Array<RawUploadedFile & { role: string; priority: number }> = [];

  for (const file of rawFiles) {
    const cleanPath = (file.relativePath || file.name).replace(/\\/g, "/").replace(/^\/+/, "");
    const check = isSupportedBundleFilePath(cleanPath);
    if (!check.supported) {
      skippedFiles.push({ path: cleanPath, reason: check.reason || "Unsupported file" });
      continue;
    }
    if (isLikelyBinaryText(file.content)) {
      skippedFiles.push({ path: cleanPath, reason: "Binary content detected" });
      continue;
    }
    const trimmed = file.content.trim();
    if (!trimmed) {
      skippedFiles.push({ path: cleanPath, reason: "Empty file" });
      continue;
    }
    const { role, priority } = classifyBundleRole(cleanPath);
    accepted.push({
      ...file,
      relativePath: cleanPath,
      content: trimmed,
      role,
      priority,
    });
  }

  if (accepted.length === 0) {
    const hasZip = skippedFiles.some((f) => f.path.toLowerCase().endsWith(".zip"));
    return {
      ok: false,
      bundleName: rootFolder,
      formattedContent: "",
      includedFiles: [],
      skippedFiles,
      guidanceMessage: hasZip
        ? "Detected a .zip archive. Unzip the Apex Blueprint bundle folder on your computer first, then click Upload Folder and select the extracted folder."
        : "No readable blueprint or source files (.md, .txt, .json, .ts, .sql, .tla, .smt2) were found. Select the extracted Apex Blueprint Save Bundle folder or upload a .md/.txt/.json file.",
    };
  }

  accepted.sort((a, b) => a.priority - b.priority || a.relativePath.localeCompare(b.relativePath));

  let detectedProjectName: string | undefined;
  let detectedVersion: string | undefined;
  let detectedStack: TargetStack | undefined;
  let canonicalIr: BlueprintCanonicalIR | undefined;
  let agentManifest: AgentPlaneManifest | undefined;
  let humanMarkdown: string | undefined;

  for (const file of accepted) {
    const base = file.relativePath.toLowerCase().split("/").pop() || "";
    if (base === "blueprint.ir.json" || base === "cartridge.ir.json") {
      try {
        const parsed = JSON.parse(file.content) as Partial<BlueprintCanonicalIR>;
        if (parsed && typeof parsed === "object" && parsed.rfc8785_digest) {
          canonicalIr = parsed as BlueprintCanonicalIR;
          if (typeof parsed.project_name === "string" && parsed.project_name.trim()) {
            detectedProjectName = parsed.project_name.trim();
          }
          if (typeof parsed.blueprint_version === "string" && parsed.blueprint_version.trim()) {
            detectedVersion = parsed.blueprint_version.trim();
          }
          if (
            typeof parsed.target_stack === "string" &&
            VALID_STACKS.includes(parsed.target_stack as TargetStack)
          ) {
            detectedStack = parsed.target_stack as TargetStack;
          }
        }
      } catch {
        // Non-fatal: still include the raw JSON in the audited bundle
      }
    } else if (base === "blueprint.agent.json") {
      try {
        const parsed = JSON.parse(file.content) as Partial<AgentPlaneManifest>;
        if (parsed && typeof parsed === "object" && parsed.rfc8785_digest) {
          agentManifest = parsed as AgentPlaneManifest;
        }
      } catch {
        // Non-fatal
      }
    } else if (base === "blueprint.human.md" || base === "human.md") {
      humanMarkdown = file.content;
    }
  }

  if (!detectedProjectName) {
    detectedProjectName = rootFolder.replace(/[-_]+/g, " ").trim() || "Apex Blueprint Bundle";
  }

  let dualPlaneSync: DualPlaneSyncReport | undefined;
  if (canonicalIr && humanMarkdown && agentManifest) {
    try {
      dualPlaneSync = verifyBlueprintDualPlaneSync({
        canonicalIr,
        humanMarkdown,
        agentManifest,
      });
    } catch {
      dualPlaneSync = undefined;
    }
  }

  // Single-file fast path: preserve exact raw content without extra wrapper boilerplate
  if (accepted.length === 1 && !accepted[0].relativePath.includes("/")) {
    return {
      ok: true,
      bundleName: accepted[0].relativePath,
      formattedContent: accepted[0].content,
      includedFiles: [
        {
          path: accepted[0].relativePath,
          bytes: accepted[0].size,
          role: accepted[0].role,
        },
      ],
      skippedFiles,
      detectedProjectName,
      detectedVersion,
      detectedStack,
      dualPlaneSync,
    };
  }

  // Multi-file Apex Bundle path: assemble clean, structured multi-artifact document
  const headerLines: string[] = [
    `# APEX BLUEPRINT BUNDLE INGESTION: ${detectedProjectName}`,
    `- Bundle Root: ${rootFolder}`,
    `- Extracted Artifacts: ${accepted.length} file${accepted.length === 1 ? "" : "s"}`,
    ...(dualPlaneSync
      ? [
          `- RFC-8785 Dual-Plane Sync Pre-Check: ${dualPlaneSync.fail_closed_gate} (${dualPlaneSync.computed_rfc8785_digest})`,
        ]
      : []),
    "- Included Files:",
    ...accepted.map((f) => `  - ${f.relativePath} [${f.role}]`),
    "",
  ];

  let totalChars = headerLines.join("\n").length;
  const sections: string[] = [headerLines.join("\n")];
  const includedFiles: Array<{ path: string; bytes: number; role: string }> = [];

  for (const file of accepted) {
    if (totalChars >= MAX_TOTAL_CHARS) {
      skippedFiles.push({
        path: file.relativePath,
        reason: "Omitted to stay within 140KB bundle audit payload budget",
      });
      continue;
    }

    const remaining = MAX_TOTAL_CHARS - totalChars;
    const perFileLimit = Math.min(MAX_SINGLE_FILE_CHARS, remaining);
    const body =
      file.content.length > perFileLimit
        ? `${file.content.slice(0, perFileLimit)}\n[... file truncated at ${perFileLimit} chars for audit budget ...]`
        : file.content;

    const section = [
      `=== BUNDLE FILE: ${file.relativePath} (${file.role}) ===`,
      body,
      `=== END FILE: ${file.relativePath} ===`,
    ].join("\n");

    sections.push(section);
    totalChars += section.length + 2;
    includedFiles.push({
      path: file.relativePath,
      bytes: file.size,
      role: file.role,
    });
  }

  return {
    ok: true,
    bundleName: rootFolder,
    formattedContent: sections.join("\n\n"),
    includedFiles,
    skippedFiles,
    detectedProjectName,
    detectedVersion,
    detectedStack,
    dualPlaneSync,
  };
}
