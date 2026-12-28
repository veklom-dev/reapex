import crypto from "crypto";
import fs from "fs";
import path from "path";
import { ThinkingLevel } from "@google/genai";
import {
  generateContentWithFallback,
  isServerGeminiConfigured,
} from "./geminiClient";
import type { MarketForesightBrief } from "../../types";

export interface PolarSweepRecord {
  sectorKey: string;
  brief: MarketForesightBrief;
}

export interface PolarAgentStatus {
  status: "active" | "awaiting_key" | "error";
  lastPollAt: string | null;
  sweepCount: number;
  latestBrief: MarketForesightBrief | null;
  error?: string;
}

const STORAGE_DIR = process.env.ABIDE_STORAGE_DIR || "/tmp/.abide";
const POLAR_STORE_PATH = path.join(STORAGE_DIR, "polar-market-intel.json");

const ROTATING_RADAR_TOPICS = [
  "autonomous AI coding agents, deterministic software specs, and machine-to-machine API billing (X402 / USDC)",
  "vertical SaaS marketplaces, escrow payments, and compliance automation trends for next 12 months",
  "enterprise API gateways, edge Rust runtimes, and TypeScript orchestration developer adoption",
];



function extractJsonObject(raw: string): any {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }
  throw new Error("Polar Agent could not extract structured JSON from grounded response.");
}

export class PolarMarketAgent {
  private static started = false;
  private static timer: ReturnType<typeof setInterval> | null = null;
  private static topicIndex = 0;
  private static sweepCount = 0;
  private static lastPollAt: string | null = null;
  private static lastError: string | undefined;
  private static cache = new Map<string, PolarSweepRecord>();

  private static loadFromDisk() {
    try {
      if (fs.existsSync(POLAR_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(POLAR_STORE_PATH, "utf-8"));
        if (parsed && Array.isArray(parsed.records)) {
          for (const rec of parsed.records) {
            if (rec?.sectorKey && rec?.brief) {
              this.cache.set(rec.sectorKey, rec);
            }
          }
          this.sweepCount = Number(parsed.sweepCount || this.cache.size);
          this.lastPollAt = parsed.lastPollAt || null;
        }
      }
    } catch (err) {
      console.warn("[PolarAgent] Failed to load persisted market intel:", err);
    }
  }

  private static saveToDisk() {
    try {
      if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
      }
      const records = Array.from(this.cache.values()).slice(-20);
      fs.writeFileSync(
        POLAR_STORE_PATH,
        JSON.stringify(
          {
            sweepCount: this.sweepCount,
            lastPollAt: this.lastPollAt,
            records,
          },
          null,
          2
        ),
        "utf-8"
      );
    } catch (err) {
      console.warn("[PolarAgent] Failed to persist market intel:", err);
    }
  }

  public static startPolling(intervalMs = 30 * 60 * 1000): void {
    if (this.started) return;
    this.started = true;
    this.loadFromDisk();

    // Non-blocking warm-up sweep 5 seconds after boot when GEMINI_API_KEY is available
    setTimeout(() => {
      this.pollNextSector().catch(() => {});
    }, 5000);

    this.timer = setInterval(() => {
      this.pollNextSector().catch(() => {});
    }, intervalMs);
    if (this.timer.unref) {
      this.timer.unref();
    }
  }

  public static async pollNextSector(): Promise<MarketForesightBrief | null> {
    const topic = ROTATING_RADAR_TOPICS[this.topicIndex % ROTATING_RADAR_TOPICS.length];
    this.topicIndex += 1;
    try {
      return await this.fetchDomainMarketForesight(topic, true);
    } catch (err: any) {
      this.lastError = err?.message || "Polar sweep failed.";
      return null;
    }
  }

  public static async fetchDomainMarketForesight(
    notesOrTopic: string,
    isBackgroundSweep = false
  ): Promise<MarketForesightBrief> {
    this.loadFromDisk();
    const normalizedTopic = notesOrTopic.trim().slice(0, 800);
    const sectorKey = crypto.createHash("sha256").update(normalizedTopic.toLowerCase()).digest("hex").slice(0, 16);

    const existing = this.cache.get(sectorKey);
    if (existing && !isBackgroundSweep) {
      const ageMs = Date.now() - new Date(existing.brief.polledAt).getTime();
      if (ageMs < 15 * 60 * 1000) {
        return existing.brief;
      }
    }

    if (!isServerGeminiConfigured()) {
      throw new Error(
        "GEMINI_API_KEY is not configured on the server. Polar market foresight requires GEMINI_API_KEY."
      );
    }

    const prompt = `You are Polar, an autonomous real-time market foresight & competitive intelligence agent.
Analyze the current market landscape and 6-18 month trajectory for the software product / industry described below using live web search data.

TARGET DOMAIN / NOTES:
${normalizedTopic}

Return ONLY a raw valid JSON object (no markdown fences) with these exact fields:
{
  "sectorSummary": "2-3 sentence grounded snapshot of current market state and customer pain points",
  "marketSizeSignal": "Verified TAM/SAM/growth signal or adoption metric grounded in search results",
  "emergingTailwinds": ["3-4 concrete technology, regulatory, or buyer tailwinds happening right now"],
  "competitorGaps": [
    {
      "competitor": "Real incumbent or category name",
      "weakness": "Specific gap or frustration buyers experience today",
      "moatOpportunity": "How this blueprint's architecture + X402 economics wins against them"
    }
  ],
  "forecast6To18Months": ["3 forward-looking market predictions for the next 6-18 months"],
  "monetizationBenchmarks": ["2-3 concrete pricing / take-rate / API unit-economics benchmarks from the market"]
}`;

    const { response } = await generateContentWithFallback({
      model: "gemini-4-hydrogen",
      fallbackModels: ["gemini-3.5-flash-lite"],
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools: [{ googleSearch: {} }],
      },
      timeoutMs: 8000,
      maxRounds: 1,
    });

    const rawText = response.text || "";
    const parsed = extractJsonObject(rawText);

    const chunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks || []) as Array<{
      web?: { uri?: string; title?: string };
    }>;
    const sources = chunks
      .filter((c) => c?.web?.uri)
      .map((c) => ({
        title: c.web?.title || c.web?.uri || "Verified Market Source",
        uri: c.web!.uri!,
      }))
      .slice(0, 6);

    const brief: MarketForesightBrief = {
      sectorSummary: String(parsed.sectorSummary || "Live sector intelligence synthesized."),
      marketSizeSignal: String(parsed.marketSizeSignal || "Active demand across target vertical."),
      emergingTailwinds: Array.isArray(parsed.emergingTailwinds) ? parsed.emergingTailwinds : [],
      competitorGaps: Array.isArray(parsed.competitorGaps) ? parsed.competitorGaps : [],
      forecast6To18Months: Array.isArray(parsed.forecast6To18Months) ? parsed.forecast6To18Months : [],
      monetizationBenchmarks: Array.isArray(parsed.monetizationBenchmarks) ? parsed.monetizationBenchmarks : [],
      polledAt: new Date().toISOString(),
      sources,
    };

    this.cache.set(sectorKey, { sectorKey, brief });
    this.sweepCount += 1;
    this.lastPollAt = brief.polledAt;
    this.lastError = undefined;
    this.saveToDisk();

    return brief;
  }

  public static getStatus(): PolarAgentStatus {
    this.loadFromDisk();
    const hasKey = isServerGeminiConfigured();
    const records = Array.from(this.cache.values());
    const latestBrief = records.length > 0 ? records[records.length - 1].brief : null;

    if (!hasKey) {
      return {
        status: "awaiting_key",
        lastPollAt: this.lastPollAt,
        sweepCount: this.sweepCount,
        latestBrief,
        error: "GEMINI_API_KEY not set on server.",
      };
    }

    return {
      status: this.lastError ? "error" : "active",
      lastPollAt: this.lastPollAt,
      sweepCount: this.sweepCount,
      latestBrief,
      error: this.lastError,
    };
  }
}
