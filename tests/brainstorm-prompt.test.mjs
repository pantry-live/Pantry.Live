import assert from "node:assert/strict";
import test from "node:test";

import { buildChatPrompt } from "../js/brainstorm-prompt.js";

const PANTRY = {
  source: "pantry",
  pantry: "pasta, tomatoes",
  restrictions: [],
  restrictionsOther: "",
  mealType: "dinner",
  maxTime: "30",
  continent: "europe",
  country: "IT"
};

const FRESH = {
  source: "fresh",
  craving: "something spicy",
  restrictions: [],
  restrictionsOther: "",
  mealType: "dinner",
  maxTime: "30",
  continent: "europe",
  country: "IT"
};

test("metric prompts ask for metric-only quantities in the selected language", () => {
  const prompt = buildChatPrompt(PANTRY, ["Dinner"], "metric", "nl");

  assert.match(prompt, /Write all recipe content in Nederlands\./);
  assert.match(prompt, /Use metric units only \(g, kg, ml, l, °C\)\./);
  assert.doesNotMatch(prompt, /metric first with imperial equivalents/);
});

test("US prompts ask for US-only quantities in the selected language", () => {
  const prompt = buildChatPrompt(FRESH, ["Dinner"], "us", "de");

  assert.match(prompt, /Write all recipe content in Deutsch\./);
  assert.match(prompt, /Use US units only \(oz, lb, cups, tbsp, tsp, °F\)\./);
  assert.doesNotMatch(prompt, /metric first with imperial equivalents/);
});
