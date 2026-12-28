import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

function tryLoadLocalEnvFiles(): void {
  const candidates = [".env.local", ".env"];
  for (const rel of candidates) {
    try {
      const fullPath = path.resolve(process.cwd(), rel);
      if (fs.existsSync(fullPath)) {
        dotenv.config({ path: fullPath, override: false });
      }
    } catch {
      // Ignore unreadable env files
    }
  }
}

export function resolveServerGeminiApiKey(overrideKey?: string): string | undefined {
  let raw =
    overrideKey ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY;

  if (!raw || !raw.trim()) {
    tryLoadLocalEnvFiles();
    raw =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.API_KEY;
  }

  const trimmed = raw ? raw.trim() : "";
  return trimmed || undefined;
}

export function resolveSafeGeminiBaseUrl(customUrl?: string): string | undefined {
  const candidate = (customUrl || process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "").trim();
  if (!candidate) return undefined;
  // Ignore dead legacy modelfarm localhost proxy URLs inherited from template containers
  if (candidate.includes("localhost:1106") || candidate.includes("127.0.0.1:1106") || candidate.includes("/modelfarm/")) {
    return undefined;
  }
  return candidate;
}

export function isServerGeminiConfigured(overrideKey?: string): boolean {
  return Boolean(resolveServerGeminiApiKey(overrideKey));
}

export function createServerGeminiClient(overrideKey?: string, customUrl?: string): GoogleGenAI {
  const apiKey = resolveServerGeminiApiKey(overrideKey);
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to compile live blueprints."
    );
  }

  const baseUrl = resolveSafeGeminiBaseUrl(customUrl);
  const options: {
    apiKey: string;
    httpOptions: { headers: Record<string, string> };
    baseUrl?: string;
  } = {
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  };

  if (baseUrl) {
    options.baseUrl = baseUrl;
  }

  return new GoogleGenAI(options);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms (TIMEOUT)`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isRetryableGeminiError(err: any): boolean {
  const msg = String(err?.message || err || "").toUpperCase();
  const status = Number(err?.status || err?.code || 0);
  if (status === 401 || status === 403 || msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED")) {
    return false;
  }
  return (
    status === 503 ||
    status === 429 ||
    status === 504 ||
    status === 500 ||
    status === 404 ||
    status === 400 ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("HIGH DEMAND") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("429") ||
    msg.includes("TIMEOUT") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("THINKING LEVEL") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("ECONNRESET") ||
    msg.includes("FETCH FAILED")
  );
}

const modelCooldownUntil = new Map<string, number>();

export async function generateContentWithFallback(
  params: {
    model?: string;
    fallbackModels?: string[];
    contents: any;
    config?: Record<string, any>;
    timeoutMs?: number;
    fallbackTimeoutMs?: number;
    maxRounds?: number;
  },
  overrideKey?: string,
  customUrl?: string
): Promise<{ response: any; modelUsed: string }> {
  const ai = createServerGeminiClient(overrideKey, customUrl);
  const primary = params.model || "gemini-4-hydrogen";
  const fallbacks = params.fallbackModels ?? ["gemini-3.5-flash-lite"];
  const uniqueModels = Array.from(new Set([primary, ...fallbacks].filter(Boolean)));
  const maxRounds = Math.max(1, params.maxRounds ?? 5);

  const now = Date.now();
  const activeModels = uniqueModels.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const roundZeroModels = activeModels.length > 0 ? activeModels : uniqueModels;
  const retryModels =
    uniqueModels.length > 1 ? uniqueModels.slice(1) : uniqueModels;

  const schedule: Array<{ model: string; delayBeforeMs: number; isFallback: boolean }> = [];
  for (const m of roundZeroModels) {
    schedule.push({
      model: m,
      delayBeforeMs: schedule.length === 0 ? 0 : 400,
      isFallback: m !== primary,
    });
  }
  for (let round = 1; round < maxRounds; round++) {
    for (let idx = 0; idx < retryModels.length; idx++) {
      schedule.push({
        model: retryModels[idx],
        delayBeforeMs: Math.min(6000, 1200 * round + idx * 500),
        isFallback: true,
      });
    }
  }

  let lastErr: any;
  for (let i = 0; i < schedule.length; i++) {
    const step = schedule[i];
    if (step.delayBeforeMs > 0) {
      await new Promise((r) => setTimeout(r, step.delayBeforeMs));
    }

    const perAttemptTimeout =
      step.model === "gemini-3.5-flash-lite" || step.isFallback
        ? params.fallbackTimeoutMs ?? Math.max(60000, params.timeoutMs || 60000)
        : params.timeoutMs || 12000;

    const candidateConfig = { ...(params.config || {}) };
    if (step.model === "gemini-3.5-flash-lite" || step.isFallback) {
      delete candidateConfig.thinkingConfig;
      delete candidateConfig.tools;
    }

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: step.model,
          contents: params.contents,
          config: Object.keys(candidateConfig).length > 0 ? candidateConfig : undefined,
        }),
        perAttemptTimeout,
        `Gemini (${step.model})`
      );
      modelCooldownUntil.delete(step.model);
      return { response, modelUsed: step.model };
    } catch (err: any) {
      lastErr = err;
      if (isRetryableGeminiError(err)) {
        // Put unavailable model on brief cooldown so subsequent calls route quickly to healthy fallback
        if (step.model === primary && uniqueModels.length > 1) {
          modelCooldownUntil.set(step.model, Date.now() + 60_000);
        }
        if (i < schedule.length - 1) {
          console.warn(
            `[GeminiClient] Attempt ${i + 1}/${schedule.length} (${step.model}) unavailable (${err?.status || err?.message}); retrying...`
          );
          continue;
        }
      }
      throw err;
    }
  }

  throw lastErr || new Error("Gemini compilation failed.");
}

export function formatGeminiErrorMessage(err: any): string {
  const msg = String(err?.message || err || "Gemini compilation failed.");
  const upper = msg.toUpperCase();
  if (upper.includes("GEMINI_API_KEY") || upper.includes("API_KEY_INVALID") || upper.includes("PERMISSION_DENIED") || upper.includes("403") || upper.includes("401")) {
    return "Your Gemini API key was rejected or is missing on the server. Please verify GEMINI_API_KEY in Settings > Secrets.";
  }
  if (upper.includes("503") || upper.includes("UNAVAILABLE") || upper.includes("HIGH DEMAND") || upper.includes("TIMEOUT")) {
    return "Gemini is experiencing a temporary high-demand spike (503/timeout). Your API key is active—please retry in a few seconds.";
  }
  if (upper.includes("RESOURCE_EXHAUSTED") || upper.includes("429")) {
    return "Gemini API rate limit reached for this key. Wait a moment and retry, or check your quota in Settings > Secrets.";
  }
  return msg;
}
