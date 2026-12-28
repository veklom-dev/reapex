import test from "node:test";
import assert from "node:assert/strict";
import { buildBlueprintFilename } from "./exportBlueprint";

test("buildBlueprintFilename produces clean OS-safe markdown filename", () => {
  assert.equal(
    buildBlueprintFilename(
      "austin dog walking marketplace x402 settlement platform build plan (1)",
      "1.0.1-tweaked"
    ),
    "austin-dog-walking-marketplace-x402-settlement-platform-build-pl-v1.0.1-tweaked.md"
  );

  assert.equal(
    buildBlueprintFilename("PulseLedger Mobile Wallet", "v2.0.0"),
    "pulseledger-mobile-wallet-v2.0.0.md"
  );

  assert.equal(buildBlueprintFilename("   ", ""), "blueprint.md");
});
