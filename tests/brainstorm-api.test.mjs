import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { generateRecipe } from "../js/brainstorm-api.js";
import { clearAiSession } from "../js/ai-auth.js";
import {
  createClientFetch,
  jsonResponse,
  signInAi,
  textResponse,
  withFetch
} from "./helpers/mocks.mjs";

const ANSWERS = {
  source: "fresh",
  craving: "a quick pasta dinner",
  restrictions: [],
  restrictionsOther: "",
  mealType: "dinner",
  maxTime: "30",
  continent: "europe",
  country: "IT"
};

const CATEGORIES = ["Dinner"];

const RECIPE = {
  title: "Test Pasta",
  category: "dinner",
  ingredients: "200 g pasta\n1 tbsp olive oil",
  steps: "Boil the pasta.\nToss with oil."
};

beforeEach(() => {
  clearAiSession();
});

test("a valid recipe is parsed from the worker response", async () => {
  const token = await signInAi();
  const payload = {
    candidates: [{ content: { parts: [{ text: JSON.stringify(RECIPE) }] } }]
  };
  const { fetch, calls } = createClientFetch(() => jsonResponse(payload));

  const recipe = await withFetch(fetch, () => generateRecipe(ANSWERS, CATEGORIES));

  assert.deepEqual(recipe, RECIPE);
  assert.equal(calls.length, 1);

  const headers = new Headers(calls[0].init.headers);
  assert.equal(headers.get("Authorization"), `Bearer ${token}`);
  assert.equal(headers.get("Content-Type"), "application/json");

  const body = JSON.parse(calls[0].init.body);
  assert.match(body.systemInstruction, /expert culinary assistant/i);
  assert.match(body.prompt, /^Mode: New Recipe$/m);
  assert.match(body.prompt, /quick pasta dinner/);
  assert.doesNotMatch(body.prompt, /^Title:|^Ingredients:|^Steps:/m);
});

test("array-shaped worker recipe fields are normalized to newline strings", async () => {
  await signInAi();
  const payload = {
    recipe: {
      title: "Array Pasta",
      category: "dinner",
      ingredients: ["200 g pasta\r\n", "", " 1 tbsp olive oil "],
      steps: ["Boil the pasta.\r\n", "Toss with oil."]
    }
  };
  const { fetch } = createClientFetch(() => jsonResponse(payload));

  const recipe = await withFetch(fetch, () => generateRecipe(ANSWERS, CATEGORIES));

  assert.deepEqual(recipe, {
    title: "Array Pasta",
    category: "dinner",
    ingredients: "200 g pasta\n1 tbsp olive oil",
    steps: "Boil the pasta.\nToss with oil."
  });
});

test("array-shaped legacy candidate fields are normalized to newline strings", async () => {
  await signInAi();
  const payload = {
    candidates: [{
      content: {
        parts: [{
          text: JSON.stringify({
            ...RECIPE,
            ingredients: ["200 g pasta", "1 tbsp olive oil"],
            steps: ["Boil the pasta.", "Toss with oil."]
          })
        }]
      }
    }]
  };
  const { fetch } = createClientFetch(() => jsonResponse(payload));

  const recipe = await withFetch(fetch, () => generateRecipe(ANSWERS, CATEGORIES));

  assert.equal(recipe.ingredients, "200 g pasta\n1 tbsp olive oil");
  assert.equal(recipe.steps, "Boil the pasta.\nToss with oil.");
});

test("pantry requests send the pantry in the dynamic user prompt", async () => {
  await signInAi();
  const { fetch, calls } = createClientFetch(() => jsonResponse({ recipe: RECIPE }));

  await withFetch(fetch, () => generateRecipe({
    ...ANSWERS,
    source: "pantry",
    pantry: "pasta, tomatoes"
  }, CATEGORIES));

  const body = JSON.parse(calls[0].init.body);
  assert.match(body.systemInstruction, /Existing Ingredients/);
  assert.match(body.prompt, /^Mode: Existing Ingredients$/m);
  assert.match(body.prompt, /^Pantry: pasta, tomatoes$/m);
  assert.doesNotMatch(body.prompt, /^Cravings:/m);
});

test("the worker's validated recipe is preferred over legacy candidates", async () => {
  await signInAi();
  const direct = {
    ...RECIPE,
    title: "Validated recipe"
  };
  const payload = {
    recipe: direct,
    candidates: [{
      content: {
        parts: [{ text: JSON.stringify({ ...RECIPE, title: "Legacy recipe" }) }]
      }
    }]
  };
  const { fetch } = createClientFetch(() => jsonResponse(payload));

  const recipe = await withFetch(fetch, () => generateRecipe(ANSWERS, CATEGORIES));

  assert.deepEqual(recipe, direct);
});

test("returned category is preserved and subcategory is dropped", async () => {
  await signInAi();
  const payload = {
    candidates: [{
      content: {
        parts: [{ text: JSON.stringify({ ...RECIPE, category: "Dinner", subcategory: "Pasta" }) }]
      }
    }]
  };
  const { fetch } = createClientFetch(() => jsonResponse(payload));

  const result = await withFetch(fetch, () => generateRecipe(ANSWERS, CATEGORIES));

  assert.equal(result.category, "Dinner");
  assert.equal(result.subcategory, undefined);
  assert.equal(result.title, RECIPE.title);
});

test("a worker recipe missing a required field is rejected", async () => {
  await signInAi();
  const payload = {
    recipe: { ...RECIPE, title: "" }
  };
  const { fetch } = createClientFetch(() => jsonResponse(payload));

  await withFetch(fetch, async () => {
    await assert.rejects(generateRecipe(ANSWERS, CATEGORIES), (error) => {
      assert.equal(error.code, "malformed");
      return true;
    });
  });
});

test("without an AI session it fails with invalidKey and makes no request", async () => {
  const { fetch, calls } = createClientFetch(() => {
    throw new Error("fetch should not run without an AI session");
  });

  await withFetch(fetch, async () => {
    await assert.rejects(generateRecipe(ANSWERS, CATEGORIES), (error) => {
      assert.equal(error.name, "BrainstormError");
      assert.equal(error.code, "invalidKey");
      return true;
    });
  });

  assert.equal(calls.length, 0);
});

test("maps worker errors to client error codes", async (t) => {
  const cases = [
    {
      name: "429 becomes rateLimit",
      code: "rateLimit",
      status: 429,
      response: () => jsonResponse({
        error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" }
      }, 429)
    },
    {
      name: "daily_limit becomes dailyLimit",
      code: "dailyLimit",
      status: 429,
      response: () => jsonResponse({
        error: { code: "daily_limit", message: "Daily limit reached" }
      }, 429)
    },
    {
      name: "too_many_requests becomes tooManyRequests",
      code: "tooManyRequests",
      status: 429,
      response: () => jsonResponse({
        error: { code: "too_many_requests", message: "Too many requests" }
      }, 429)
    },
    {
      name: "upstream_rate_limited becomes upstreamRateLimited",
      code: "upstreamRateLimited",
      status: 429,
      response: () => jsonResponse({
        error: { code: "upstream_rate_limited", message: "Rate limited" }
      }, 429)
    },
    {
      name: "upstream_unavailable becomes server",
      code: "server",
      status: 502,
      response: () => jsonResponse({
        error: { code: "upstream_unavailable", message: "Unavailable" }
      }, 502)
    },
    {
      name: "signin_expired becomes invalidKey",
      code: "invalidKey",
      status: 401,
      response: () => jsonResponse({
        error: { code: "signin_expired", message: "Expired" }
      }, 401)
    },
    {
      name: "not_tester becomes permission",
      code: "permission",
      status: 403,
      response: () => jsonResponse({
        error: { code: "not_tester", message: "Not tester" }
      }, 403)
    },
    {
      name: "request_too_long becomes request",
      code: "request",
      status: 413,
      response: () => jsonResponse({
        error: { code: "request_too_long", message: "Too long" }
      }, 413)
    },
    {
      name: "401 becomes invalidKey",
      code: "invalidKey",
      status: 401,
      response: () => jsonResponse({
        error: { status: "UNAUTHENTICATED", message: "Invalid token" }
      }, 401)
    },
    {
      name: "400 becomes request",
      code: "request",
      status: 400,
      response: () => jsonResponse({
        error: { status: "INVALID_ARGUMENT", message: "Bad prompt" }
      }, 400)
    },
    {
      name: "400 API_KEY_INVALID becomes invalidKey",
      code: "invalidKey",
      status: 400,
      response: () => jsonResponse({
        error: {
          status: "INVALID_ARGUMENT",
          message: "API key not valid",
          details: [{ reason: "API_KEY_INVALID" }]
        }
      }, 400)
    },
    {
      name: "503 becomes server",
      code: "server",
      status: 503,
      response: () => jsonResponse({
        error: { status: "UNAVAILABLE", message: "Service unavailable" }
      }, 503)
    },
    {
      name: "invalid JSON becomes malformed",
      code: "malformed",
      response: () => textResponse("this is not json", 200)
    },
    {
      name: "missing candidate text becomes malformed",
      code: "malformed",
      response: () => jsonResponse({ candidates: [] }, 200)
    }
  ];

  for (const item of cases) {
    await t.test(item.name, async () => {
      await signInAi();
      const { fetch } = createClientFetch(() => item.response());

      await withFetch(fetch, async () => {
        await assert.rejects(generateRecipe(ANSWERS, CATEGORIES), (error) => {
          assert.equal(error.code, item.code);
          if (item.status) assert.equal(error.status, item.status);
          return true;
        });
      });
    });
  }
});
