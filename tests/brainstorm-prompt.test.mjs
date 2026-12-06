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

test("chat prompts list the chosen meal type and derive the category from it", () => {
  const prompt = buildChatPrompt({ ...PANTRY, mealType: "dinner" }, ["Dinner"], "metric", "nl");

  assert.match(prompt, /- Meal type: Dinner/);
  assert.doesNotMatch(prompt, /This is a Dinner recipe\./);
  assert.doesNotMatch(prompt, /Classification/);
  assert.doesNotMatch(prompt, /Subcategory/);
  assert.match(prompt, /Title: \.\.\./);
  assert.match(prompt, /Category: \.\.\./);
  assert.match(prompt, /The meal type determines the category, so the Category must match the chosen meal type\./);
  assert.match(prompt, /Ingredients:/);
  assert.match(prompt, /Steps:/);
});

test("fresh chats label the free-text answer as cravings", () => {
  const prompt = buildChatPrompt(FRESH, ["Dinner"], "metric", "en");

  assert.match(prompt, /- Cravings: something spicy/);
  assert.doesNotMatch(prompt, /Flavor preferences and notes/);
});

test("built-in AI prompts ask for title, category, ingredients, and steps", () => {
  const prompt = buildRecipePrompt(FRESH, ["Dinner"], "metric", "en");

  assert.match(prompt, /"title"/);
  assert.match(prompt, /"category"/);
  assert.match(prompt, /"ingredients"/);
  assert.match(prompt, /"steps"/);
  assert.doesNotMatch(prompt, /subcategory/i);
});
