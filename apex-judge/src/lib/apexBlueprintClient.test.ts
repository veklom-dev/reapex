import test from "node:test";
import assert from "node:assert/strict";
import {
  packageReactNativeSource,
  parseAuditEvaluationResponse,
  redactSourceSecrets,
  submitReactNativeAppForAudit,
  validateEvaluationEndpointUrl,
} from "./apexBlueprintClient";
import { runDeterministicAudit } from "./judgeEngine";
import { SAMPLE_BLUEPRINTS } from "./sampleBlueprints";

test("validateEvaluationEndpointUrl accepts HTTPS and local dev HTTP and normalizes bare origin", () => {
  assert.equal(
    validateEvaluationEndpointUrl("https://judge.example.com"),
    "https://judge.example.com/api/ota/audit"
  );
  assert.equal(
    validateEvaluationEndpointUrl("https://judge.example.com/custom/audit"),
    "https://judge.example.com/custom/audit"
  );
  assert.equal(
    validateEvaluationEndpointUrl("http://localhost:3000"),
    "http://localhost:3000/api/ota/audit"
  );
  assert.equal(
    validateEvaluationEndpointUrl("http://127.0.0.1:3000/api/ota/audit"),
    "http://127.0.0.1:3000/api/ota/audit"
  );
});

test("validateEvaluationEndpointUrl rejects remote plain HTTP, unsafe schemes, credentials, and metadata hosts", () => {
  assert.throws(
    () => validateEvaluationEndpointUrl("http://remote-judge.example.com/api/ota/audit"),
    /Plain HTTP evaluation endpoints/
  );
  assert.throws(
    () => validateEvaluationEndpointUrl("http://localhost:3000", { allowLocalHttp: false }),
    /Plain HTTP evaluation endpoints/
  );
  assert.throws(
    () => validateEvaluationEndpointUrl("javascript:alert(1)"),
    /Unsupported endpoint protocol/
  );
  assert.throws(
    () => validateEvaluationEndpointUrl("https://user:pass@judge.example.com/api/ota/audit"),
    /Do not embed credentials/
  );
  assert.throws(
    () => validateEvaluationEndpointUrl("http://169.254.169.254/latest/meta-data"),
    /Blocked metadata address/
  );
});

test("redactSourceSecrets redacts inline tokens, key assignments, and private key blocks", () => {
  const synthGoogle = ["AIza", "SyUnitTestRedactionFixture00000000000"].join("");
  const synthOpenAi = ["sk", "-proj-UnitTestRedactionFixture000000000"].join("");
  const pemBlock = [
    "-----BEGIN RSA PRIVATE KEY-----",
    "MIIEowIBAAKCAQEAtestfixtureline1",
    "-----END RSA PRIVATE KEY-----",
  ].join("\n");

  const raw = [
    `const a = "${synthGoogle}";`,
    `const b = "${synthOpenAi}";`,
    `const OPENAI_API_KEY = "super-secret-inline-value";`,
    pemBlock,
  ].join("\n");

  const { sanitized, redactedCount } = redactSourceSecrets(raw);
  assert.ok(redactedCount >= 4, `Expected >= 4 redactions, got ${redactedCount}`);
  assert.equal(sanitized.includes(synthGoogle), false);
  assert.equal(sanitized.includes(synthOpenAi), false);
  assert.equal(sanitized.includes("super-secret-inline-value"), false);
  assert.equal(sanitized.includes("MIIEowIBAAKCAQEA"), false);
  assert.ok(sanitized.includes("[REDACTED_SECRET]"));
});

test("packageReactNativeSource blocks traversal, .env, forbidden workspace configs, and computes deterministic digest", () => {
  const synthToken = ["AIza", "SyPackageTestRedactionFixture000000000"].join("");
  const inputFiles = [
    { path: "../escape.ts", content: "export const bad = true;" },
    { path: "/etc/passwd", content: "root:x:0:0" },
    { path: ".env.local", content: 'EXPO_PUBLIC_VIBECODE_OPENAI_API_KEY="top-secret-value"' },
    { path: "certs/release.pem", content: "cert data" },
    { path: "VibeCodeInternalTool.ts", content: "export const internal = 1;" },
    { path: "tsconfig.json", content: "{}" },
    { path: "patches/rn.patch", content: "diff" },
    { path: "node_modules/pkg/index.js", content: "module.exports = {};" },
    {
      path: "src/screens/HomeScreen.tsx",
      content: `const key = "${synthToken}";\nexport function HomeScreen() { return null; }`,
    },
    {
      path: "src/state/appStore.ts",
      content: `export const selectCount = (s: { count: number }) => s.count;`,
    },
  ];

  const bundleA = packageReactNativeSource({
    projectName: "PulseLedger",
    blueprintVersion: "2.1.0",
    files: inputFiles,
  });

  // Reverse input order to verify deterministic RFC-8785 digest
  const bundleB = packageReactNativeSource({
    projectName: "PulseLedger",
    blueprintVersion: "2.1.0",
    files: [...inputFiles].reverse(),
  });

  assert.equal(bundleA.includedFiles.length, 2);
  assert.equal(bundleA.excludedFiles.length, 8);
  assert.equal(bundleA.totalRedactedSecrets, 1);
  assert.equal(bundleA.serializedContent.includes(synthToken), false);
  assert.ok(bundleA.serializedContent.includes("[REDACTED_SECRET]"));
  assert.ok(bundleA.packageDigest.startsWith("sha256:"));
  assert.equal(bundleA.packageDigest, bundleB.packageDigest);
});

test("submitReactNativeAppForAudit returns CERTIFIED_PASS with certificate and integrity headers on PASS report", async () => {
  const goldSample = SAMPLE_BLUEPRINTS[0];
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: Record<string, unknown> = {};

  const mockFetch: typeof fetch = async (_url, init) => {
    capturedHeaders = (init?.headers as Record<string, string>) || {};
    capturedBody = JSON.parse(String(init?.body || "{}"));
    const report = runDeterministicAudit(
      {
        projectName: String(capturedBody.projectName),
        sourceApp: String(capturedBody.sourceApp),
        targetStack: "react-native-expo",
        artifactStage: "design-spec",
        blueprintVersion: String(capturedBody.blueprintVersion),
        auditMode: "deterministic-static",
        blueprintContent: String(capturedBody.blueprintContent),
      },
      "aud-rn-pass-1"
    );
    return new Response(JSON.stringify(report), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };

  const { bundle, outcome } = await submitReactNativeAppForAudit({
    endpointUrl: "https://judge.example.com",
    projectName: goldSample.projectName,
    blueprintVersion: "2.4.1",
    artifactStage: "design-spec",
    authToken: "unit-test-bearer-token",
    files: [
      { path: "src/ARCHITECTURE.md", content: goldSample.content },
      { path: ".env", content: "OPENAI_API_KEY=must-be-excluded" },
    ],
    fetchImpl: mockFetch,
  });

  assert.equal(bundle.excludedFiles.length, 1);
  assert.equal(capturedHeaders["X-Apex-Package-Digest"], bundle.packageDigest);
  assert.equal(capturedHeaders.Authorization, "Bearer unit-test-bearer-token");
  assert.equal(outcome.status, "CERTIFIED_PASS");
  if (outcome.status === "CERTIFIED_PASS") {
    assert.ok(outcome.score >= 90);
    assert.ok(outcome.certificate.certificateId.startsWith("CERT-"));
    assert.ok(outcome.certificate.signatureHash.length >= 12);
  }
});

test("submitReactNativeAppForAudit returns prioritized IMPROVEMENT_REQUIRED checklist on failing RN code", async () => {
  const failingSample = SAMPLE_BLUEPRINTS[2];

  const mockFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body || "{}"));
    const report = runDeterministicAudit(
      {
        projectName: String(body.projectName),
        sourceApp: String(body.sourceApp),
        targetStack: "react-native-expo",
        artifactStage: "code-implementation",
        blueprintVersion: "0.3.1",
        auditMode: "deterministic-static",
        blueprintContent: String(body.blueprintContent),
      },
      "aud-rn-fail-1"
    );
    return new Response(JSON.stringify(report), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };

  const { outcome } = await submitReactNativeAppForAudit({
    endpointUrl: "http://localhost:3000/api/ota/audit",
    projectName: failingSample.projectName,
    artifactStage: "code-implementation",
    files: [{ path: "src/screens/QuickScan.tsx", content: failingSample.content }],
    fetchImpl: mockFetch,
  });

  assert.equal(outcome.status, "IMPROVEMENT_REQUIRED");
  if (outcome.status === "IMPROVEMENT_REQUIRED") {
    assert.ok(outcome.score < 90);
    assert.ok(outcome.errorChecklist.length > 0);
    assert.ok(outcome.categoryDeficits.length > 0);
    // Verify Zero-Tolerance blockers are prioritized first
    const firstNonBlockerIdx = outcome.errorChecklist.findIndex(
      (item) => !item.zeroToleranceBlocker
    );
    if (firstNonBlockerIdx !== -1) {
      const laterBlocker = outcome.errorChecklist
        .slice(firstNonBlockerIdx)
        .some((item) => item.zeroToleranceBlocker);
      assert.equal(laterBlocker, false);
    }
  }
});

test("parseAuditEvaluationResponse rejects malformed payloads", () => {
  assert.throws(() => parseAuditEvaluationResponse(null, "sha256:abc"), /expected JSON object/);
  assert.throws(
    () => parseAuditEvaluationResponse({ id: "aud-1", totalScore: 150, verdict: "PASS" }, "sha256:abc"),
    /invalid totalScore/
  );
  assert.throws(
    () => parseAuditEvaluationResponse({ id: "aud-1", totalScore: 95, verdict: "UNKNOWN" }, "sha256:abc"),
    /unrecognized verdict/
  );
});
