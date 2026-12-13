/*
 * Shared mocks for the Brainstorm safety-net tests.
 *
 * These helpers only replace globals in the test process. Production modules
 * are imported unchanged.
 */

import { QuotaDurableObject } from "../../worker/src/quota.js";

export const TEST_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
export const TEST_EMAIL = "tester@example.com";
export const TEST_GEMINI_KEY = "test-gemini-key";

/* ------------------------------- Responses ------------------------------ */

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export function textResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain" }
  });
}

export async function withFetch(mockFetch, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = mockFetch;

  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

/* --------------------------- Worker dependencies ------------------------ */

export function createKv(initial = {}) {
  const store = new Map(Object.entries({
    testers: JSON.stringify([TEST_EMAIL]),
    ...initial
  }));
  const puts = [];

  return {
    store,
    puts,
    kv: {
      async get(key) {
        return store.has(key) ? store.get(key) : null;
      },
      async put(key, value, options) {
        puts.push({ key, value, options });
        store.set(key, value);
      }
    }
  };
}

export function createRateLimiter({ success = true } = {}) {
  const calls = [];

  return {
    calls,
    limiter: {
      async limit(input) {
        calls.push(input);
        return { success };
      }
    }
  };
}

function createQuotaStorage() {
  const store = new Map();
  let chain = Promise.resolve();

  const storage = {
    async get(key) {
      return store.get(key);
    },
    async put(key, value) {
      store.set(key, structuredClone(value));
    },
    async transaction(fn) {
      const run = chain.then(() => fn({
        get: storage.get,
        put: storage.put
      }));
      chain = run.catch(() => {});
      return run;
    }
  };

  return { storage, store };
}

/** In-memory stand-in for the QUOTA Durable Object namespace. */
export function createQuotaNamespace() {
  const instances = new Map();

  return {
    idFromName(name) {
      return String(name);
    },
    get(id) {
      const key = String(id);
      if (!instances.has(key)) {
        const { storage, store } = createQuotaStorage();
        const instance = new QuotaDurableObject({ storage });
        instances.set(key, {
          instance,
          store,
          stub: {
            fetch(input, init) {
              const request = input instanceof Request ? input : new Request(input, init);
              return instance.fetch(request);
            }
          }
        });
      }
      return instances.get(key).stub;
    },
    state(name) {
      return instances.get(String(name))?.store.get("state") || null;
    }
  };
}

export function createExecutionContext() {
  const promises = [];
  return {
    waitUntil(promise) {
      promises.push(Promise.resolve(promise));
    },
    passThroughOnException() {},
    async drain() {
      await Promise.all(promises);
    }
  };
}

export function googleTokenInfoResponse({
  aud = TEST_CLIENT_ID,
  email = TEST_EMAIL,
  emailVerified = true,
  includeEmailVerified = true,
  status = 200
} = {}) {
  if (status !== 200) return jsonResponse({ error: "invalid_token" }, status);
  const body = { aud, email };
  if (includeEmailVerified) body.email_verified = emailVerified;
  return jsonResponse(body);
}

export function geminiResponse({ status = 200, body } = {}) {
  const payload = body ?? {
    candidates: [{
      content: {
        parts: [{
          text: JSON.stringify({
            title: "Test recipe",
            category: "dinner",
            ingredients: "200 g pasta",
            steps: "Boil the pasta."
          })
        }]
      }
    }]
  };

  return jsonResponse(payload, status);
}

export function createWorkerFetch({ tokenInfo, gemini } = {}) {
  const calls = [];

  const fetch = async (url, init) => {
    const target = String(url);
    calls.push({ url: target, init });

    if (target.startsWith("https://oauth2.googleapis.com/tokeninfo")) {
      return typeof tokenInfo === "function"
        ? tokenInfo(init)
        : (tokenInfo ?? googleTokenInfoResponse());
    }

    if (target.startsWith("https://generativelanguage.googleapis.com/")) {
      return typeof gemini === "function"
        ? gemini(init)
        : (gemini ?? geminiResponse());
    }

    throw new Error(`Unexpected fetch: ${target}`);
  };

  return { fetch, calls };
}

export function createWorkerEnv({
  kv,
  rateLimiter,
  quota,
  clientId = TEST_CLIENT_ID,
  geminiKey = TEST_GEMINI_KEY,
  dailyLimit = "20",
  reservationTtlSeconds = "120",
  attemptLimit = "10",
  attemptWindowSeconds = "600"
} = {}) {
  const kvMock = kv || createKv();
  const rateLimiterMock = rateLimiter || createRateLimiter();
  const quotaMock = quota || createQuotaNamespace();

  return {
    env: {
      PANTRY_KV: kvMock.kv,
      RATE_LIMITER: rateLimiterMock.limiter,
      QUOTA: quotaMock,
      GOOGLE_CLIENT_ID: clientId,
      GEMINI_API_KEY: geminiKey,
      DAILY_LIMIT: dailyLimit,
      RESERVATION_TTL_SECONDS: reservationTtlSeconds,
      ATTEMPT_LIMIT: attemptLimit,
      ATTEMPT_WINDOW_SECONDS: attemptWindowSeconds
    },
    kv: kvMock,
    rateLimiter: rateLimiterMock,
    quota: quotaMock
  };
}

export function workerRequest({
  token = "test-id-token",
  prompt = "Create a quick pasta recipe.",
  systemInstruction,
  ip = "203.0.113.10",
  origin = "https://pantrycooking.app",
  signal
} = {}) {
  const headers = {
    Origin: origin,
    "CF-Connecting-IP": ip,
    "Content-Type": "application/json"
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const body = { prompt };
  if (systemInstruction !== undefined) body.systemInstruction = systemInstruction;

  return new Request("https://pantry-live-proxy.test/", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal
  });
}

/* ----------------------------- Browser mocks ---------------------------- */

export function makeIdToken({ exp } = {}) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = exp ?? Math.floor(Date.now() / 1000) + 3600;

  return `${encode({ alg: "none", typ: "JWT" })}.${encode({ exp: expires })}.test-signature`;
}

export function createClientFetch(responder) {
  const calls = [];

  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return typeof responder === "function" ? responder(url, init) : responder;
  };

  return { fetch, calls };
}

let aiIdentity = null;

async function ensureAiIdentity() {
  if (aiIdentity) return aiIdentity;

  const { renderAiSignIn } = await import("../../js/ai-auth.js");
  const originalWindow = globalThis.window;
  let callback = null;

  globalThis.window = {
    ...(originalWindow || {}),
    PANTRY_CONFIG: { googleClientId: TEST_CLIENT_ID },
    google: {
      accounts: {
        id: {
          initialize(options) {
            callback = options.callback;
          },
          renderButton() {
            return true;
          }
        }
      }
    },
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (...args) => clearTimeout(...args)
  };

  await renderAiSignIn({});
  aiIdentity = { callback, originalWindow };
  return aiIdentity;
}

/** Sign in through the real ai-auth module using a mocked GIS window. */
export async function signInAi(token = makeIdToken()) {
  const { callback } = await ensureAiIdentity();
  callback({ credential: token });
  return token;
}
