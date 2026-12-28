import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Request } from "express";
import { SEKED_HMAC_SECRET } from "../../core/config";
import { x402Connector } from "../../core/connectors";
import type { TrialEntitlementStatus } from "../../types";

interface ClientEntitlementRecord {
  clientKey: string;
  freeRunsUsed: number;
  freeTrialTotal: number;
  x402Unlocked: boolean;
  x402PassLeaseId?: string;
  x402TxHash?: string;
  x402Mode?: "ONCHAIN_X402" | "DEMO_SANDBOX_PASS";
  updatedAt: string;
}

const STORAGE_DIR = process.env.ABIDE_STORAGE_DIR || "/tmp/.abide";
const TRIAL_STORE_PATH = path.join(STORAGE_DIR, "trial-entitlements.json");
const PASS_PRICE_USD = 4.99;

export class TrialGateService {
  private static records = new Map<string, ClientEntitlementRecord>();
  private static loaded = false;

  private static load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (fs.existsSync(TRIAL_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(TRIAL_STORE_PATH, "utf-8"));
        if (parsed && typeof parsed === "object") {
          for (const [k, v] of Object.entries(parsed)) {
            this.records.set(k, v as ClientEntitlementRecord);
          }
        }
      }
    } catch (err) {
      console.warn("[TrialGate] Failed to read trial store:", err);
    }
  }

  private static save() {
    try {
      if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
      }
      fs.writeFileSync(
        TRIAL_STORE_PATH,
        JSON.stringify(Object.fromEntries(this.records.entries()), null, 2),
        "utf-8"
      );
    } catch (err) {
      console.warn("[TrialGate] Failed to save trial store:", err);
    }
  }

  public static resolveClientKey(req: Request): string {
    const explicitId = req.header("x-abide-client")?.trim();
    if (explicitId && explicitId.length >= 8) {
      return `cid:${explicitId.slice(0, 64)}`;
    }
    const forwarded = (req.headers["x-forwarded-for"] as string) || req.ip || "local-anon";
    const ip = forwarded.split(",")[0].trim();
    return `ip:${crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16)}`;
  }

  private static getOrCreate(clientKey: string): ClientEntitlementRecord {
    this.load();
    let rec = this.records.get(clientKey);
    if (!rec) {
      rec = {
        clientKey,
        freeRunsUsed: 0,
        freeTrialTotal: 1,
        x402Unlocked: false,
        updatedAt: new Date().toISOString(),
      };
      this.records.set(clientKey, rec);
      this.save();
    }
    return rec;
  }

  private static isPaywallEnforced(): boolean {
    return Boolean(process.env.X402_LEDGER_URL) || process.env.ENFORCE_X402_PAYWALL === "true";
  }

  public static getStatus(clientKey: string, passToken?: string): TrialEntitlementStatus {
    const rec = this.getOrCreate(clientKey);
    const tokenValid = passToken ? this.verifyPassToken(clientKey, passToken) : false;
    const paywallEnforced = this.isPaywallEnforced();
    const x402Unlocked = !paywallEnforced || rec.x402Unlocked || tokenValid;
    return {
      freeTrialRemaining: Math.max(0, rec.freeTrialTotal - rec.freeRunsUsed),
      freeTrialTotal: rec.freeTrialTotal,
      x402Unlocked,
      x402PassLeaseId: rec.x402PassLeaseId,
      priceUsd: PASS_PRICE_USD,
    };
  }

  public static canRunLiveCompilation(clientKey: string, passToken?: string): {
    allowed: boolean;
    status: TrialEntitlementStatus;
    invoice?: {
      protocol: "X402";
      leaseId: string;
      amountUsd: number;
      currency: string;
      description: string;
      paymentEndpoint: string;
    };
  } {
    const status = this.getStatus(clientKey, passToken);
    if (!this.isPaywallEnforced() || status.x402Unlocked || status.freeTrialRemaining > 0) {
      return { allowed: true, status };
    }

    const leaseId = `x402-pass-${crypto.randomBytes(6).toString("hex")}`;
    return {
      allowed: false,
      status,
      invoice: {
        protocol: "X402",
        leaseId,
        amountUsd: PASS_PRICE_USD,
        currency: "USDC (Base L2 / X402)",
        description:
          "Your 1 free live blueprint compilation was used and validated. Settle the X402 Pass to unlock unlimited runs with Polar market foresight and system RSI.",
        paymentEndpoint: "/api/trial/unlock-x402",
      },
    };
  }

  public static consumeFreeRunOnSuccess(clientKey: string, passToken?: string): TrialEntitlementStatus {
    const rec = this.getOrCreate(clientKey);
    const tokenValid = passToken ? this.verifyPassToken(clientKey, passToken) : false;
    if (!rec.x402Unlocked && !tokenValid && rec.freeRunsUsed < rec.freeTrialTotal) {
      rec.freeRunsUsed += 1;
      rec.updatedAt = new Date().toISOString();
      this.records.set(clientKey, rec);
      this.save();
    }
    return this.getStatus(clientKey, passToken);
  }

  public static signPassToken(clientKey: string, leaseId: string): string {
    const payload = `${clientKey}|${leaseId}|X402_UNLOCKED`;
    const sig = crypto.createHmac("sha256", SEKED_HMAC_SECRET).update(payload).digest("hex");
    return Buffer.from(`${leaseId}:${sig}`).toString("base64url");
  }

  public static verifyPassToken(clientKey: string, token: string): boolean {
    try {
      const decoded = Buffer.from(token, "base64url").toString("utf-8");
      const [leaseId, sig] = decoded.split(":");
      if (!leaseId || !sig) return false;
      const expected = crypto
        .createHmac("sha256", SEKED_HMAC_SECRET)
        .update(`${clientKey}|${leaseId}|X402_UNLOCKED`)
        .digest("hex");
      return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  public static async unlockWithX402(
    clientKey: string,
    leaseIdInput?: string,
    payerAddress = "0xDemoFounderWallet"
  ): Promise<{
    success: boolean;
    x402PassToken: string;
    status: TrialEntitlementStatus;
    settlement: {
      leaseId: string;
      amountUsd: number;
      txHash: string;
      mode: "ONCHAIN_X402" | "DEMO_SANDBOX_PASS";
    };
  }> {
    const rec = this.getOrCreate(clientKey);
    const leaseId = leaseIdInput || `x402-pass-${crypto.randomBytes(6).toString("hex")}`;
    let txHash = "";
    let mode: "ONCHAIN_X402" | "DEMO_SANDBOX_PASS" = "DEMO_SANDBOX_PASS";

    if (process.env.X402_LEDGER_URL) {
      const locked = await x402Connector.lockCollateral(leaseId, PASS_PRICE_USD, payerAddress);
      await x402Connector.releaseEscrow(leaseId, PASS_PRICE_USD, "veklom-apex-treasury");
      txHash = locked.txHash;
      mode = "ONCHAIN_X402";
    } else {
      // Explicit sandbox pass signature when no live X402_LEDGER_URL is attached
      txHash = `0xsandbox_${crypto
        .createHmac("sha256", SEKED_HMAC_SECRET)
        .update(`${leaseId}:${clientKey}:${Date.now()}`)
        .digest("hex")
        .slice(0, 40)}`;
      mode = "DEMO_SANDBOX_PASS";
    }

    rec.x402Unlocked = true;
    rec.x402PassLeaseId = leaseId;
    rec.x402TxHash = txHash;
    rec.x402Mode = mode;
    rec.updatedAt = new Date().toISOString();
    this.records.set(clientKey, rec);
    this.save();

    const x402PassToken = this.signPassToken(clientKey, leaseId);
    return {
      success: true,
      x402PassToken,
      status: this.getStatus(clientKey, x402PassToken),
      settlement: {
        leaseId,
        amountUsd: PASS_PRICE_USD,
        txHash,
        mode,
      },
    };
  }
}
