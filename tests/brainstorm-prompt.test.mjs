import assert from "node:assert/strict";
import test from "node:test";

import { buildBuiltInPrompt, buildChatPrompt } from "../js/brainstorm-prompt.js";
import { parseRecipeText } from "../js/importer.js";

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
  assert.match(prompt, /Category must match the chosen meal type\./);
  assert.match(prompt, /Ingredients:/);
  assert.match(prompt, /Steps:/);
});

test("fresh chats label the free-text answer as cravings", () => {
  const prompt = buildChatPrompt(FRESH, ["Dinner"], "metric", "en");

  assert.match(prompt, /- Cravings: something spicy/);
  assert.doesNotMatch(prompt, /Flavor preferences and notes/);
});

test("built-in system instructions stay identical across modes, answers, units, and languages", () => {
  const fresh = buildBuiltInPrompt(FRESH, "metric", "en");
  const pantry = buildBuiltInPrompt(PANTRY, "us", "de");
  const restricted = buildBuiltInPrompt({
    ...FRESH,
    restrictions: ["vegetarian"],
    restrictionsOther: "no nuts",
    mealType: "lunch",
    maxTime: "15"
  }, "metric", "nl");

  assert.equal(fresh.systemInstruction, pantry.systemInstruction);
  assert.equal(fresh.systemInstruction, restricted.systemInstruction);
  assert.match(fresh.systemInstruction, /New Recipe/);
  assert.match(fresh.systemInstruction, /Existing Ingredients/);
});

test("built-in user prompts contain dynamic mode, source, and wizard fields", () => {
  const fresh = buildBuiltInPrompt(FRESH, "metric", "en");
  const pantry = buildBuiltInPrompt(PANTRY, "metric", "en");
  const us = buildBuiltInPrompt(FRESH, "us", "de");

  assert.match(fresh.userPrompt, /^Mode: New Recipe$/m);
  assert.match(fresh.userPrompt, /^Cravings: something spicy$/m);
  assert.doesNotMatch(fresh.userPrompt, /^Pantry:/m);

  assert.match(pantry.userPrompt, /^Mode: Existing Ingredients$/m);
  assert.match(pantry.userPrompt, /^Pantry: pasta, tomatoes$/m);
  assert.doesNotMatch(pantry.userPrompt, /^Cravings:/m);

  assert.match(pantry.userPrompt, /^Diet\/Allergies: /m);
  assert.match(pantry.userPrompt, /^Meal type: Dinner$/m);
  assert.match(pantry.userPrompt, /^Category: dinner$/m);
  assert.match(pantry.userPrompt, /^Max time: /m);
  assert.match(pantry.userPrompt, /^Cuisine: Italy \(Europe\)$/m);
  assert.match(pantry.userPrompt, /^Language: English$/m);
  assert.match(pantry.userPrompt, /^Units: Use metric units only/m);

  assert.match(us.userPrompt, /^Language: Deutsch$/m);
  assert.match(us.userPrompt, /^Units: Use US units only/m);
});

test("built-in prompts contain no plain-text recipe headings", () => {
  const { systemInstruction, userPrompt } = buildBuiltInPrompt(FRESH, "metric", "en");

  assert.doesNotMatch(systemInstruction, /^Title:|^Ingredients:|^Steps:/m);
  assert.doesNotMatch(userPrompt, /^Title:|^Ingredients:|^Steps:/m);
});

test("Own AI prompts keep the exact English import headings", () => {
  for (const answers of [PANTRY, FRESH]) {
    const prompt = buildChatPrompt(answers, ["Dinner"], "metric", "nl");

    assert.match(prompt, /^Title: \.\.\.$/m);
    assert.match(prompt, /^Category: \.\.\.$/m);
    assert.match(prompt, /^Ingredients:$/m);
    assert.match(prompt, /^Steps:$/m);
  }
});

test("Own AI prompts deduplicate shared rules and collapse cuisine", () => {
  const prompt = buildChatPrompt(PANTRY, [], "metric", "en");

  assert.match(prompt, /^- Cuisine: Italy \(Europe\)$/m);
  assert.doesNotMatch(prompt, /Cuisine style/);
  assert.equal((prompt.match(/exactly 2 servings/g) || []).length, 1);
  assert.equal((prompt.match(/Use metric units only/g) || []).length, 1);
  assert.equal((prompt.match(/One step per line/g) || []).length, 1);
  assert.equal((prompt.match(/One flat ingredient list/g) || []).length, 1);
});

test("Own AI headings round-trip through the real plain-text importer", () => {
  for (const answers of [PANTRY, FRESH]) {
    const prompt = buildChatPrompt(answers, [], "metric", "en");
    assert.match(prompt, /^Title: \.\.\.$/m);
    assert.match(prompt, /^Category: \.\.\.$/m);
    assert.match(prompt, /^Ingredients:$/m);
    assert.match(prompt, /^Steps:$/m);
  }

  const fixture = [
    "Title: Pantry Pasta",
    "",
    "Category: Dinner",
    "",
    "Ingredients:",
    "200 g pasta",
    "1 tbsp olive oil",
    "",
    "Steps:",
    "Boil the pasta.",
    "Toss with olive oil."
  ].join("\n");

  assert.deepEqual(parseRecipeText(fixture), {
    title: "Pantry Pasta",
    category: "Dinner",
    subcategory: "",
    servings: "",
    tags: "",
    ingredients: "200 g pasta\n1 tbsp olive oil",
    steps: "Boil the pasta.\nToss with olive oil."
  });
});

test("Own AI prompts stay within the soft character budget", () => {
  const pantry = buildChatPrompt(PANTRY, [], "metric", "en");
  const fresh = buildChatPrompt(FRESH, [], "metric", "en");

  assert.ok(pantry.length <= 2000, `pantry prompt is ${pantry.length} chars`);
  assert.ok(fresh.length <= 1550, `fresh prompt is ${fresh.length} chars`);
});
