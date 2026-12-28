import test from "node:test";
import assert from "node:assert/strict";
import { ingestUploadedBundle, isSupportedBundleFilePath } from "./bundleIngestion";
import { compileDualPlanePackage } from "./dualPlaneCompiler";
import { runDeterministicAudit } from "./judgeEngine";
import { SAMPLE_BLUEPRINTS } from "./sampleBlueprints";

test("isSupportedBundleFilePath filters build dirs, images, and zip archives while accepting Apex bundle formats", () => {
  assert.equal(isSupportedBundleFilePath("apex-bundle/BLUEPRINT.human.md").supported, true);
  assert.equal(isSupportedBundleFilePath("apex-bundle/blueprint.ir.json").supported, true);
  assert.equal(isSupportedBundleFilePath("apex-bundle/proofs/invariants.tla").supported, true);
  assert.equal(isSupportedBundleFilePath("apex-bundle/schema.sql").supported, true);
  assert.equal(isSupportedBundleFilePath("apex-bundle/node_modules/pkg/index.js").supported, false);
  assert.equal(isSupportedBundleFilePath("apex-bundle/screenshot.png").supported, false);
  assert.equal(isSupportedBundleFilePath("apex-bundle.zip").supported, false);
});

test("ingestUploadedBundle extracts a full Two-Plane Apex Save Bundle folder and auto-verifies RFC-8785 sync", () => {
  const gold = SAMPLE_BLUEPRINTS[0];
  const report = runDeterministicAudit(
    {
      projectName: gold.projectName,
      sourceApp: gold.sourceApp,
      targetStack: gold.targetStack,
      artifactStage: gold.artifactStage,
      blueprintVersion: gold.blueprintVersion,
      blueprintContent: gold.content,
      auditMode: "deterministic-static",
    },
    "TEST-BUNDLE-01"
  );
  const pkg = compileDualPlanePackage(report);

  const irJson = JSON.stringify(pkg.canonicalIr, null, 2);
  const agentJson = JSON.stringify(pkg.agentManifest, null, 2);

  const result = ingestUploadedBundle([
    {
      name: "logo.png",
      relativePath: "veklom-save-bundle/assets/logo.png",
      content: "binary",
      size: 1200,
    },
    {
      name: "blueprint.verify.ts",
      relativePath: "veklom-save-bundle/blueprint.verify.ts",
      content: pkg.verifierScript,
      size: pkg.verifierScript.length,
    },
    {
      name: "BLUEPRINT.agent.json",
      relativePath: "veklom-save-bundle/BLUEPRINT.agent.json",
      content: agentJson,
      size: agentJson.length,
    },
    {
      name: "blueprint.ir.json",
      relativePath: "veklom-save-bundle/blueprint.ir.json",
      content: irJson,
      size: irJson.length,
    },
    {
      name: "BLUEPRINT.human.md",
      relativePath: "veklom-save-bundle/BLUEPRINT.human.md",
      content: pkg.humanMarkdown,
      size: pkg.humanMarkdown.length,
    },
  ]);

  assert.equal(result.ok, true);
  assert.equal(result.bundleName, "veklom-save-bundle");
  assert.equal(result.includedFiles.length, 4);
  assert.equal(result.skippedFiles.length, 1);
  // Prioritization places Human Plane first, Canonical IR second, Agent Manifest third
  assert.equal(result.includedFiles[0].role, "Human Plane Contract");
  assert.equal(result.includedFiles[1].role, "Canonical IR");
  assert.equal(result.includedFiles[2].role, "Agent Plane Manifest");
  assert.equal(result.detectedProjectName, gold.projectName);
  assert.equal(result.detectedStack, gold.targetStack);
  assert.equal(result.dualPlaneSync?.synced, true);
  assert.equal(result.dualPlaneSync?.fail_closed_gate, "PASS");
  assert.ok(result.formattedContent.includes("RFC-8785 Dual-Plane Sync Pre-Check: PASS"));
});

test("ingestUploadedBundle returns clear actionable format guidance for unextracted .zip archives", () => {
  const result = ingestUploadedBundle([
    {
      name: "apex-bundle.zip",
      relativePath: "apex-bundle.zip",
      content: "PK\u0003\u0004",
      size: 4096,
    },
  ]);

  assert.equal(result.ok, false);
  assert.ok(result.guidanceMessage?.includes("Unzip the Apex Blueprint bundle folder"));
});
