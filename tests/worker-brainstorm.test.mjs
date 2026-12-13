import assert from "node:assert/strict";
import test from "node:test";

import worker from "../worker/src/index.js";
import {
  createExecutionContext,
  createKv,
  createRateLimiter,
  createWorkerEnv,
  createWorkerFetch,
  geminiResponse,
  googleTokenInfoResponse,
  TEST_EMAIL,
  withFetch,
  workerRequest
} from "./helpers/mocks.mjs";

function geminiCalls(calls) {
  return calls.filter((call) => call.url.includes("generativelanguage"));
}

const GEMINI_FAILURE = {
  error: { status: "INTERNAL", message: "Gemini exploded" }
};

const RECIPE = {
  title: "Test recipe",
  category: "dinner",
  ingredients: "200 g pasta",
  steps: "Boil the pasta."
};

function recipeResponse(recipe = RECIPE) {
  return geminiResponse({
    body: {
      candidates: [{
        content: {
          parts: [{ text: JSON.stringify(recipe) }]
        }
      }]
    }
  });
}

const ARRAY_RECIPE = {
  title: "Array recipe",
  category: "dinner",
  ingredients: ["200 g pasta", "1 tbsp olive oil"],
  steps: ["Boil the pasta.", "Toss with oil."]
};

function arrayRecipeResponse(recipe = ARRAY_RECIPE) {
  return geminiResponse({
    body: {
      candidates: [{
        content: {
          parts: [{ text: JSON.stringify(recipe) }]
        }
      }]
    }
  });
}

async function quotaFetch(stub, operation, body) {
  const response = await stub.fetch(`https://quota.internal/${operation}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return response.json();
}

async function seedCommitted(quota, count, email = TEST_EMAIL) {
  const stub = quota.get(email);
  const now = Date.now();

  for (let index = 0; index < count; index += 1) {
    const reservationId = `seed-${index}`;
    await quotaFetch(stub, "reserve", {
      reservationId,
      now,
      dailyLimit: 20,
      reservationTtlMs: 120000
    });
    await quotaFetch(stub, "commit", { reservationId, now });
  }
}

test("a valid recipe reserves, commits once, and returns a normalized recipe plus legacy candidates", async () => {
  const { env, kv, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: geminiResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.recipe, RECIPE);
  assert.ok(Array.isArray(body.candidates));
  assert.equal(kv.puts.length, 0);

  const state = quota.state(TEST_EMAIL);
  assert.equal(state.committed, 1);
  assert.deepEqual(state.reservations, {});

  const [gemini] = geminiCalls(calls);
  const payload = JSON.parse(gemini.init.body);
  assert.equal(payload.generationConfig.temperature, undefined);
  assert.equal(payload.generationConfig.responseMimeType, "application/json");
  assert.equal(payload.generationConfig.responseSchema.properties.ingredients.type, "ARRAY");
  assert.equal(payload.generationConfig.responseSchema.properties.steps.type, "ARRAY");
});

test("array-shaped Gemini fields are normalized to newline-separated strings", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: arrayRecipeResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.recipe, {
    title: "Array recipe",
    category: "dinner",
    ingredients: "200 g pasta\n1 tbsp olive oil",
    steps: "Boil the pasta.\nToss with oil."
  });
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
});

test("systemInstruction is forwarded separately from the user prompt", async () => {
  const { env, quota } = createWorkerEnv();
  let payload;
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: (init) => {
      payload = JSON.parse(init.body);
      return geminiResponse();
    }
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest({
    systemInstruction: "Static culinary rules.",
    prompt: "Dynamic wizard values."
  }), env));

  assert.equal(response.status, 200);
  assert.deepEqual(payload.systemInstruction, { parts: [{ text: "Static culinary rules." }] });
  assert.deepEqual(payload.contents, [{ role: "user", parts: [{ text: "Dynamic wizard values." }] }]);
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
});

test("legacy prompt-only requests remain compatible", async () => {
  const { env, quota } = createWorkerEnv();
  let payload;
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: (init) => {
      payload = JSON.parse(init.body);
      return geminiResponse();
    }
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest({
    prompt: "Legacy full prompt."
  }), env));

  assert.equal(response.status, 200);
  assert.equal(payload.systemInstruction, undefined);
  assert.equal(payload.contents[0].parts[0].text, "Legacy full prompt.");
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
});

test("a systemInstruction plus prompt over the shared limit is rejected before quota", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest({
    systemInstruction: "s".repeat(4000),
    prompt: "p".repeat(3001)
  }), env));
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(body.error.code, "request_too_long");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("returned category is preserved and extra fields are dropped", async () => {
  const recipe = {
    ...RECIPE,
    category: "Dinner",
    subcategory: "Vegan"
  };
  const { env, quota } = createWorkerEnv();
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: recipeResponse(recipe)
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.recipe.category, "Dinner");
  assert.equal(body.recipe.subcategory, undefined);
  assert.equal(body.recipe.title, RECIPE.title);
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
});

test("a 500 from Gemini is retried and never commits the reservation", async () => {
  const { env, kv, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: () => geminiResponse({ status: 500, body: GEMINI_FAILURE })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error.code, "upstream_unavailable");
  assert.equal(kv.puts.length, 0);
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 2);
});

test("a failed Gemini call leaves an existing committed count unchanged", async () => {
  const { env, quota } = createWorkerEnv();
  await seedCommitted(quota, 4);
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: () => geminiResponse({ status: 503, body: GEMINI_FAILURE })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 502);
  assert.equal(quota.state(TEST_EMAIL).committed, 4);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
});

test("a malformed Gemini recipe is rejected without committing or retrying", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: geminiResponse({
      body: {
        candidates: [{
          content: {
            parts: [{ text: "not json" }]
          }
        }]
      }
    })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error.code, "upstream_unavailable");
  assert.equal(body.error.message, "Invalid recipe");
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 1);
});

test("a recipe missing required fields is rejected without committing", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: recipeResponse({ ...RECIPE, steps: "" })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 502);
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 1);
});

test("a 400 from Gemini is not retried and is not committed", async () => {
  const failure = {
    error: { status: "INVALID_ARGUMENT", message: "Bad prompt" }
  };
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: geminiResponse({ status: 400, body: failure })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error.code, "upstream_unavailable");
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 1);
});

test("a transient Gemini failure is retried once and a valid recipe is committed once", async () => {
  let attempt = 0;
  const gemini = () => {
    attempt += 1;
    return attempt === 1
      ? geminiResponse({ status: 500, body: GEMINI_FAILURE })
      : geminiResponse();
  };
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.recipe.title, "Test recipe");
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 2);
});

test("a network error is retried once and a valid recipe is committed once", async () => {
  let attempt = 0;
  const gemini = () => {
    attempt += 1;
    if (attempt === 1) throw new Error("network down");
    return geminiResponse();
  };
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 200);
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
  assert.equal(geminiCalls(calls).length, 2);
});

test("missing sign-in is rejected without reserving or calling Gemini", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(
    fetch,
    () => worker.fetch(workerRequest({ token: "" }), env)
  );
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error.code, "signin_expired");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("a bad prompt is rejected without reserving or calling Gemini", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(
    fetch,
    () => worker.fetch(workerRequest({ prompt: "" }), env)
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error.code, "bad_request");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("a full daily quota returns daily_limit without calling Gemini", async () => {
  const { env, quota } = createWorkerEnv({ dailyLimit: "1" });
  await seedCommitted(quota, 1);
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error.code, "daily_limit");
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
  assert.equal(geminiCalls(calls).length, 0);
});

test("closing the loading request releases the reservation", async () => {
  const { env, quota } = createWorkerEnv();
  const controller = new AbortController();
  let geminiAborted = false;

  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: (init) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("mock timeout")), 1000);
      init.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        geminiAborted = true;
        reject(new Error("aborted"));
      });
    })
  });

  const request = workerRequest({ signal: controller.signal });
  const ctx = createExecutionContext();
  const responsePromise = withFetch(fetch, () => worker.fetch(request, env, ctx));

  await new Promise((resolve) => setTimeout(resolve, 10));
  controller.abort();

  const response = await responsePromise;
  const body = await response.json();
  await ctx.drain();

  assert.equal(response.status, 408);
  assert.equal(body.error.code, "request_aborted");
  assert.equal(geminiAborted, true);
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.deepEqual(quota.state(TEST_EMAIL).reservations, {});
});

test("failed calls consume the per-email attempt window", async () => {
  const { env } = createWorkerEnv({
    attemptLimit: "1",
    attemptWindowSeconds: "600"
  });

  const failing = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: () => geminiResponse({ status: 500, body: GEMINI_FAILURE })
  });
  const first = await withFetch(failing.fetch, () => worker.fetch(workerRequest(), env));
  assert.equal(first.status, 502);

  const second = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: geminiResponse()
  });
  const response = await withFetch(second.fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error.code, "too_many_requests");
  assert.equal(geminiCalls(second.calls).length, 0);
});

test("the IP limit returns too_many_requests before sign-in", async () => {
  const rateLimiter = createRateLimiter({ success: false });
  const { env, quota } = createWorkerEnv({ rateLimiter });
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(
    fetch,
    () => worker.fetch(workerRequest({ token: "" }), env)
  );
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error.code, "too_many_requests");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(calls.length, 0);
});

test("a non-tester is rejected with not_tester", async () => {
  const kv = createKv({ testers: JSON.stringify([]) });
  const { env, quota } = createWorkerEnv({ kv });
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.error.code, "not_tester");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("an ID token with an unverified email is rejected", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse({ emailVerified: false })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error.code, "signin_expired");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("an ID token without an email_verified claim is rejected", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse({ includeEmailVerified: false })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error.code, "signin_expired");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("a string email_verified claim of true is accepted", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse({ emailVerified: "true" }),
    gemini: geminiResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 200);
  assert.equal(quota.state(TEST_EMAIL).committed, 1);
});

test("AI responses are no-store and carry safe headers", async () => {
  const { env } = createWorkerEnv();
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: geminiResponse()
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
});

test("AI error responses are no-store and carry safe headers", async () => {
  const { env } = createWorkerEnv();
  const { fetch } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse({ status: 400 })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));

  assert.equal(response.status, 401);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
});

test("an expired sign-in returns signin_expired", async () => {
  const { env } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse({ status: 400 })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error.code, "signin_expired");
  assert.equal(geminiCalls(calls).length, 0);
});

test("an overlong prompt returns request_too_long", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse()
  });

  const response = await withFetch(
    fetch,
    () => worker.fetch(workerRequest({ prompt: "x".repeat(7001) }), env)
  );
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(body.error.code, "request_too_long");
  assert.equal(quota.state(TEST_EMAIL), null);
  assert.equal(geminiCalls(calls).length, 0);
});

test("a Gemini rate limit returns upstream_rate_limited", async () => {
  const { env, quota } = createWorkerEnv();
  const { fetch, calls } = createWorkerFetch({
    tokenInfo: googleTokenInfoResponse(),
    gemini: () => geminiResponse({
      status: 429,
      body: { error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" } }
    })
  });

  const response = await withFetch(fetch, () => worker.fetch(workerRequest(), env));
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.error.code, "upstream_rate_limited");
  assert.equal(quota.state(TEST_EMAIL).committed, 0);
  assert.equal(geminiCalls(calls).length, 2);
});
