import assert from "node:assert/strict";
import test from "node:test";

import { ingredientName, matchStepIngredients, scaleIngredientLine } from "../js/recipe.js";

test("matches a plural with the light stem rule (ui / uien)", () => {
  const result = matchStepIngredients(["2 uien"], "Snipper de uien.");

  assert.equal(result.top, "2 uien");
  assert.equal(result.others, 0);
  assert.deepEqual(result.matches, ["2 uien"]);
});

test("does not match inside a compound word", () => {
  const result = matchStepIngredients(["1 el olie"], "Verwarm de olijfolie.");

  assert.equal(result.top, null);
  assert.equal(result.others, 0);
  assert.deepEqual(result.matches, []);
});

test("counts generic staples at half weight", () => {
  const result = matchStepIngredients(
    ["1 glas water", "1 kop rijst"],
    "Kook de rijst in het water."
  );

  assert.equal(result.top, "1 kop rijst");
  assert.equal(result.others, 1);
  assert.deepEqual(result.matches, ["1 glas water", "1 kop rijst"]);
});

test("breaks ties by the first listed ingredient", () => {
  const result = matchStepIngredients(["1 ui", "1 ei"], "Meng de ui en het ei.");

  assert.equal(result.top, "1 ui");
  assert.equal(result.others, 1);
  assert.deepEqual(result.matches, ["1 ui", "1 ei"]);
});

test("returns no match when nothing appears in the step", () => {
  const result = matchStepIngredients(["2 uien"], "Verwarm de oven.");

  assert.equal(result.top, null);
  assert.equal(result.others, 0);
  assert.deepEqual(result.matches, []);
});

test("handles an empty step", () => {
  const result = matchStepIngredients(["2 uien"], "");

  assert.equal(result.top, null);
  assert.equal(result.others, 0);
  assert.deepEqual(result.matches, []);
});

test("drops text after a comma and inside brackets", () => {
  assert.equal(ingredientName("2 uien, fijngesneden"), "uien");
  assert.equal(ingredientName("1 blik tomaten (400 g)"), "tomaten");

  const comma = matchStepIngredients(["2 uien, fijngesneden"], "Snipper de uien.");
  assert.equal(comma.top, "2 uien, fijngesneden");

  const bracket = matchStepIngredients(["1 blik tomaten (400 g)"], "Voeg de tomaten toe.");
  assert.equal(bracket.top, "1 blik tomaten (400 g)");

  const ignored = matchStepIngredients(
    ["2 uien, fijngesneden", "1 blik tomaten (400 g)"],
    "Snijd alles fijngesneden en verwarm 400 g."
  );
  assert.deepEqual(ignored.matches, []);
});

test("uses Unicode-aware words", () => {
  const result = matchStepIngredients(["1 el crème fraîche"], "Voeg de crème toe.");

  assert.equal(result.top, "1 el crème fraîche");
  assert.deepEqual(result.matches, ["1 el crème fraîche"]);
});

test("metric weights and volumes stay in whole numbers when scaled", () => {
  assert.equal(scaleIngredientLine("100 g flour", 1.5), "150 g flour");
  assert.equal(scaleIngredientLine("100 g flour", 1 / 3), "33 g flour");
  assert.equal(scaleIngredientLine("250 ml milk", 1.5), "375 ml milk");
  assert.equal(scaleIngredientLine("1.5 kg potatoes", 2), "3 kg potatoes");
  assert.equal(scaleIngredientLine("0.375 kg potatoes", 1), "375 g potatoes");
});

test("uncommon fractions become grams or millilitres in metric mode", () => {
  assert.equal(scaleIngredientLine("3/8 tsp salt", 1), "2 ml salt");
  assert.equal(scaleIngredientLine("3/8 cup milk", 1), "90 ml milk");
  assert.equal(scaleIngredientLine("2/12 tsp pepper", 1), "1 ml pepper");
});

test("common kitchen fractions are preserved in metric mode", () => {
  assert.equal(scaleIngredientLine("1/2 tsp salt", 1), "1/2 tsp salt");
  assert.equal(scaleIngredientLine("1/2 tsp salt", 3), "1 1/2 tsp salt");
});

test("US mode keeps US units and never emits 3/8", () => {
  assert.equal(scaleIngredientLine("3/8 cup milk", 1, { units: "us" }), "1/3 cup milk");
  assert.doesNotMatch(scaleIngredientLine("3/8 cup milk", 1, { units: "us" }), /3\/8/);
  assert.equal(scaleIngredientLine("1/2 cup milk", 1, { units: "us" }), "1/2 cup milk");
});

test("fraction ranges keep common kitchen labels", () => {
  assert.equal(scaleIngredientLine("1/2-3/4 tsp salt", 1), "1/2–3/4 tsp salt");
});
