import assert from "node:assert/strict";
import test from "node:test";

import { buildChatPrompt, buildRecipePrompt } from "../js/brainstorm-prompt.js";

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

test("chat prompts use language-independent meal context and never ask for categories", () => {
  const prompt = buildChatPrompt({ ...PANTRY, mealType: "dinner" }, ["Dinner"], "metric", "nl");

  assert.match(prompt, /This is a Dinner recipe\./);
  assert.doesNotMatch(prompt, /Category matching/i);
  assert.doesNotMatch(prompt, /subcategory/i);
  assert.match(prompt, /Title: \.\.\./);
  assert.match(prompt, /Tags:/);
  assert.match(prompt, /Ingredients:/);
  assert.match(prompt, /Steps:/);
});

test("any-meal prompts use the neutral meal context", () => {
  const prompt = buildChatPrompt({ ...PANTRY, mealType: "any" }, [], "metric", "de");

  assert.match(prompt, /This is a recipe for any meal\./);
});

test("built-in AI prompts ask only for title, ingredients, and steps", () => {
  const prompt = buildRecipePrompt(FRESH, ["Dinner"], "metric", "en");

  assert.match(prompt, /"title"/);
  assert.match(prompt, /"ingredients"/);
  assert.match(prompt, /"steps"/);
  assert.doesNotMatch(prompt, /category/i);
  assert.doesNotMatch(prompt, /subcategory/i);
});
