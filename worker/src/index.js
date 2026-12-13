export { QuotaDurableObject } from "./quota.js";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent";
const DAILY_LIMIT = 20;
const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_SECONDS = 600;
const MAX_PROMPT_CHARS = 7000;
const ALLOWED_ORIGINS = [
  "https://pantrycooking.app",
  "http://127.0.0.1:5500"
];
const RECIPE_FIELDS = ["title", "category", "ingredients", "steps"];
const REQUIRED_RECIPE_FIELDS = ["title", "ingredients", "steps"];
const UPSTREAM_TIMEOUT_MS = 10000;
const MAX_UPSTREAM_ATTEMPTS = 2;
const RETRY_DELAY_MS = 400;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    category: { type: "STRING" },
    ingredients: { type: "ARRAY", items: { type: "STRING" } },
    steps: { type: "ARRAY", items: { type: "STRING" } }
  },
  required: ["title", "category", "ingredients", "steps"],
  propertyOrdering: RECIPE_FIELDS
};

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Vary": "Origin"
  };
}

function securityHeaders() {
  return {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer"
  };
}

function reply(request, body, status = 200, type = "text/plain") {
  return new Response(body, {
    status,
    headers: { ...corsHeaders(request), ...securityHeaders(), "Content-Type": type }
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function limits(env) {
  return {
    dailyLimit: readInt(env.DAILY_LIMIT, DAILY_LIMIT),
    reservationTtlMs: readInt(env.RESERVATION_TTL_SECONDS, 120) * 1000,
    attemptLimit: readInt(env.ATTEMPT_LIMIT, ATTEMPT_LIMIT),
    attemptWindowMs: readInt(env.ATTEMPT_WINDOW_SECONDS, ATTEMPT_WINDOW_SECONDS) * 1000
  };
}

function jsonError(request, status, code, message) {
  return reply(
    request,
    JSON.stringify({ error: { code, message } }),
    status,
    "application/json"
  );
}

async function quotaCall(quota, operation, payload) {
  const response = await quota.fetch("https://quota.internal/" + operation, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) throw new Error("Quota call failed");
  return response.json();
}

function isRetryableStatus(status) {
  return status === 429 || status >= 500;
}

function stripCodeFences(text) {
  let value = String(text || "").trim();
  const block = value.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```$/);
  if (block) value = block[1].trim();
  return value.replace(/^```[a-zA-Z0-9_-]*\s*\n?/i, "").replace(/\n?```$/i, "").trim();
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

function normalizeRecipe(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const read = (field) => {
    const raw = value[field];
    if (Array.isArray(raw)) {
      return raw
        .filter((item) => typeof item === "string")
        .map((item) => item.replace(/\r\n?/g, "\n").trim())
        .filter(Boolean)
        .join("\n");
    }
    return typeof raw === "string" ? raw.replace(/\r\n?/g, "\n").trim() : "";
  };

  const recipe = {
    title: read("title"),
    category: read("category"),
    ingredients: read("ingredients"),
    steps: read("steps")
  };

  for (const field of REQUIRED_RECIPE_FIELDS) {
    if (!recipe[field]) return null;
  }

  return recipe;
}

function parseRecipe(payload) {
  const text = stripCodeFences(extractResponseText(payload));
  if (!text) return null;

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }

  return normalizeRecipe(parsed);
}

function invalidRecipeReply() {
  return {
    status: 502,
    code: "upstream_unavailable",
    message: "Invalid recipe"
  };
}

function upstreamFailureReply() {
  return {
    status: 502,
    code: "upstream_unavailable",
    message: "Upstream request failed"
  };
}

function upstreamRateLimitedReply() {
  return {
    status: 429,
    code: "upstream_rate_limited",
    message: "Recipe service rate limited"
  };
}

function isRateLimitedResponse(status, text) {
  return status === 429 || String(text || "").includes("RESOURCE_EXHAUSTED");
}

function requestAbortedReply() {
  return {
    status: 408,
    code: "request_aborted",
    message: "Request aborted"
  };
}

async function requestGemini(prompt, env, signal, systemInstruction = "") {
  const requestBody = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      thinkingConfig: { thinkingLevel: "minimal" },
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA
    }
  };

  if (systemInstruction) {
    requestBody.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const requestInit = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY
    },
    body: JSON.stringify(requestBody)
  };

  for (let attempt = 1; attempt <= MAX_UPSTREAM_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    const forwardAbort = () => controller.abort();

    if (signal) {
      if (signal.aborted) {
        clearTimeout(timeout);
        return { ok: false, aborted: true, ...requestAbortedReply() };
      }
      signal.addEventListener("abort", forwardAbort, { once: true });
    }

    try {
      const response = await fetch(GEMINI_ENDPOINT, {
        ...requestInit,
        signal: controller.signal
      });
      const text = await response.text();

      if (response.ok) {
        let payload;
        try {
          payload = JSON.parse(text);
        } catch {
          return { ok: false, ...invalidRecipeReply() };
        }

        const recipe = parseRecipe(payload);
        if (!recipe) return { ok: false, ...invalidRecipeReply() };

        return { ok: true, recipe, candidates: payload.candidates };
      }

      if (attempt < MAX_UPSTREAM_ATTEMPTS && isRetryableStatus(response.status)) {
        await delay(RETRY_DELAY_MS);
        continue;
      }

      if (isRateLimitedResponse(response.status, text)) {
        return { ok: false, ...upstreamRateLimitedReply() };
      }

      return { ok: false, ...upstreamFailureReply() };
    } catch {
      if (signal?.aborted) {
        return { ok: false, aborted: true, ...requestAbortedReply() };
      }

      if (attempt < MAX_UPSTREAM_ATTEMPTS) {
        await delay(RETRY_DELAY_MS);
        continue;
      }

      return { ok: false, ...upstreamFailureReply() };
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  return { ok: false, ...upstreamFailureReply() };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: { ...corsHeaders(request), ...securityHeaders() }
      });
    }
    if (request.method !== "POST") {
      return reply(request, "Method not allowed", 405);
    }

    // 0. Per-IP rate limit, before any Google or Gemini calls
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    if (!success) {
      return jsonError(request, 429, "too_many_requests", "Too many requests");
    }

    // 1. Sign-in token
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) {
      return jsonError(request, 401, "signin_expired", "Sign-in expired");
    }

    // 2. Ask Google whether the token is valid.
    // tokeninfo is Google's introspection endpoint and takes the token as a
    // query parameter. This call is server-to-server; the token never appears
    // in a browser URL.
    let info;
    try {
      const res = await fetch(
        "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token)
      );
      if (!res.ok) {
        return jsonError(request, 401, "signin_expired", "Sign-in expired");
      }
      info = await res.json();
    } catch {
      return jsonError(request, 502, "upstream_unavailable", "Sign-in service unavailable");
    }

    if (!info || info.aud !== env.GOOGLE_CLIENT_ID) {
      return jsonError(request, 401, "signin_expired", "Sign-in expired");
    }

    // Only a Google-verified email may match the tester allowlist.
    if (info.email_verified !== true && info.email_verified !== "true") {
      return jsonError(request, 401, "signin_expired", "Sign-in expired");
    }

    // 3. Tester list (KV stays for the allowlist only)
    if (!info.email) {
      return jsonError(request, 401, "signin_expired", "Sign-in expired");
    }
    const email = info.email.toLowerCase();

    let testers = [];
    try {
      testers = JSON.parse((await env.PANTRY_KV.get("testers")) || "[]");
    } catch {
      testers = [];
    }
    if (!Array.isArray(testers) || !testers.includes(email)) {
      return jsonError(request, 403, "not_tester", "Not a tester");
    }

    // 4. The prompt from the browser
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, "bad_request", "Bad request");
    }
    const rawSystemInstruction = body?.systemInstruction;
    if (rawSystemInstruction !== undefined && typeof rawSystemInstruction !== "string") {
      return jsonError(request, 400, "bad_request", "Bad request");
    }
    const systemInstruction = typeof rawSystemInstruction === "string"
      ? rawSystemInstruction.trim()
      : "";
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return jsonError(request, 400, "bad_request", "Bad request");
    }
    if (systemInstruction.length + prompt.length > MAX_PROMPT_CHARS) {
      return jsonError(request, 413, "request_too_long", "Request too long");
    }

    // 5. Reserve a daily slot before calling Gemini
    const config = limits(env);
    const reservationId = crypto.randomUUID();
    const quota = env.QUOTA.get(env.QUOTA.idFromName(email));

    let reserved;
    try {
      reserved = await quotaCall(quota, "reserve", {
        reservationId,
        now: Date.now(),
        dailyLimit: config.dailyLimit,
        reservationTtlMs: config.reservationTtlMs,
        attemptLimit: config.attemptLimit,
        attemptWindowMs: config.attemptWindowMs
      });
    } catch {
      return jsonError(request, 502, "upstream_unavailable", "Quota service unavailable");
    }

    if (!reserved.ok) {
      if (reserved.code === "daily_limit") {
        return jsonError(request, 429, "daily_limit", "Daily limit reached");
      }
      if (reserved.code === "too_many_requests") {
        return jsonError(request, 429, "too_many_requests", "Too many requests");
      }
      return jsonError(request, 502, "upstream_unavailable", "Quota service unavailable");
    }

    let releasePromise = null;
    let closed = false;

    const release = () => {
      if (releasePromise) return releasePromise;
      closed = true;
      releasePromise = quotaCall(quota, "release", {
        reservationId,
        now: Date.now()
      }).catch(() => {});
      return releasePromise;
    };

    const commit = async () => {
      if (closed) return false;
      try {
        const result = await quotaCall(quota, "commit", {
          reservationId,
          now: Date.now()
        });
        if (!result.ok) return false;
        closed = true;
        return true;
      } catch {
        return false;
      }
    };

    const onAbort = () => {
      const promise = release();
      if (ctx?.waitUntil) ctx.waitUntil(promise);
    };

    if (request.signal?.aborted) {
      await release();
      return jsonError(request, 408, "request_aborted", "Request aborted");
    }
    request.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const result = await requestGemini(prompt, env, request.signal, systemInstruction);

      if (!result.ok) {
        await release();
        return jsonError(request, result.status, result.code, result.message);
      }

      const committed = await commit();
      if (!committed) {
        await release();
        return jsonError(request, 502, "upstream_unavailable", "Quota service unavailable");
      }

      return reply(
        request,
        JSON.stringify({ recipe: result.recipe, candidates: result.candidates }),
        200,
        "application/json"
      );
    } catch {
      await release();
      return jsonError(request, 502, "upstream_unavailable", "Upstream request failed");
    } finally {
      request.signal?.removeEventListener("abort", onAbort);
    }
  }
};