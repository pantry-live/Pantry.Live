/*
 * Pantry: Brainstorm recipe requests.
 *
 * The browser builds the prompt. The Worker holds the Gemini key and checks
 * the user's sign-in. The sign-in token travels only in the Authorization header.
 */

import { getAiIdToken } from "./ai-auth.js";
import { getConfig } from "./auth.js";
import { buildBuiltInPrompt } from "./brainstorm-prompt.js";
import * as store from "./store.js";

const REQUEST_TIMEOUT_MS = 30000;
const RECIPE_FIELDS = ["title", "category", "ingredients", "steps"];
const REQUIRED_RECIPE_FIELDS = ["title", "ingredients", "steps"];

class BrainstormError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.name = "BrainstormError";
    this.code = code;
    this.status = details.status ?? null;
    this.reason = details.reason || "";
    this.apiStatus = details.apiStatus || "";
  }
}

/** True when the user is signed in for built-in AI. */
export function hasConnection() {
  return Boolean(getAiIdToken());
}

/* ---------------------------- Gemini request ----------------------------- */

const WORKER_ERROR_CODES = {
  daily_limit: "dailyLimit",
  too_many_requests: "tooManyRequests",
  upstream_rate_limited: "upstreamRateLimited",
  upstream_unavailable: "server",
  signin_expired: "invalidKey",
  not_tester: "permission",
  request_too_long: "request",
  bad_request: "request",
  request_aborted: "aborted"
};

function parseErrorInfo(raw) {
  try {
    const error = JSON.parse(raw)?.error;
    if (!error || typeof error !== "object") return null;

    const details = Array.isArray(error.details) ? error.details : [];
    const reason = details.find((detail) => typeof detail?.reason === "string")?.reason || "";

    return {
      code: String(error.code || ""),
      apiStatus: String(error.status || ""),
      reason: String(reason),
      message: String(error.message || "")
    };
  } catch {
    return null;
  }
}

function statusToCode(status, info) {
  const workerCode = WORKER_ERROR_CODES[info?.code];
  if (workerCode) return workerCode;

  const reason = info?.reason || "";
  const apiStatus = info?.apiStatus || "";
  const message = info?.message || "";

  if (status === 401) return "invalidKey";
  if (status === 400) {
    return reason === "API_KEY_INVALID" || /api key/i.test(message)
      ? "invalidKey"
      : "request";
  }
  if (status === 403 || apiStatus === "PERMISSION_DENIED") return "permission";
  if (status === 404 || apiStatus === "NOT_FOUND") return "modelUnavailable";
  if (status === 429 || apiStatus === "RESOURCE_EXHAUSTED") return "rateLimit";
  if (status >= 500) return "server";
  return "server";
}

function requestError(status, raw) {
  const info = parseErrorInfo(raw);
  return new BrainstormError(statusToCode(status, info), {
    status,
    reason: info?.reason || "",
    apiStatus: info?.apiStatus || ""
  });
}

function extractResponseText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";

  return parts
    .filter((part) => part && typeof part.text === "string" && !part.thought)
    .map((part) => part.text)
    .join("")
    .trim();
}

function readRecipeText(value) {
  if (Array.isArray(value)) {
    return value
      .filter((item) => typeof item === "string")
      .map((item) => item.replace(/\r\n?/g, "\n").trim())
      .filter(Boolean)
      .join("\n");
  }

  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
}

function normalizeRecipe(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const recipe = {};
  for (const field of RECIPE_FIELDS) {
    recipe[field] = readRecipeText(value[field]);
  }

  for (const field of REQUIRED_RECIPE_FIELDS) {
    if (!recipe[field]) return null;
  }

  return recipe;
}

function parseRecipe(text) {
  let parsed;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BrainstormError("malformed");
  }

  const recipe = normalizeRecipe(parsed);
  if (!recipe) throw new BrainstormError("malformed");
  return recipe;
}

/**
 * Request one recipe through the Worker. The sign-in token travels only in
 * the Authorization header. `signal` lets the caller discard a pending request.
 */
export async function generateRecipe(answers, categories, { signal } = {}) {
  const token = getAiIdToken();
  if (!token) throw new BrainstormError("invalidKey");

  const controller = new AbortController();
  let timedOut = false;
  const timeout = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      globalThis.clearTimeout(timeout);
      throw new BrainstormError("aborted");
    }
    signal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const { systemInstruction, userPrompt } = buildBuiltInPrompt(
      answers,
      store.getSettings().units,
      store.getSettings().language
    );

    const response = await fetch(getConfig().workerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({
        systemInstruction,
        prompt: userPrompt
      }),
      signal: controller.signal
    });

    const raw = await response.text();
    if (!response.ok) throw requestError(response.status, raw);

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new BrainstormError("malformed");
    }

    const direct = normalizeRecipe(payload?.recipe);
    if (direct) return direct;

    const text = extractResponseText(payload);
    if (!text) throw new BrainstormError("malformed");
    return parseRecipe(text);
  } catch (error) {
    if (error instanceof BrainstormError) throw error;
    if (signal?.aborted) throw new BrainstormError("aborted");
    if (timedOut) throw new BrainstormError("network");
    throw new BrainstormError("network");
  } finally {
    globalThis.clearTimeout(timeout);
    signal?.removeEventListener("abort", forwardAbort);
  }
}