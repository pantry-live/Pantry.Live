import assert from "node:assert/strict";

const memory = new Map();

globalThis.localStorage = {
  getItem(key) {
    return memory.has(key) ? memory.get(key) : null;
  },
  setItem(key, value) {
    memory.set(key, String(value));
  },
  removeItem(key) {
    memory.delete(key);
  }
};

globalThis.window = {
  setTimeout: (...args) => setTimeout(...args),
  clearTimeout: (...args) => clearTimeout(...args)
};

const legacy = {
  version: 1,
  recipes: [
    {
      id: "legacy-dinner",
      title: "Old dinner",
      category: "Dinner",
      subcategory: "Pasta",
      ingredients: "pasta",
      steps: "cook"
    },
    {
      id: "legacy-dessert",
      title: "Old dessert",
      category: "Toetje",
      subcategory: "Zoet",
      ingredients: "sugar",
      steps: "bake"
    },
    {
      id: "legacy-custom",
      title: "Custom category",
      category: "Custom",
      subcategory: "Meat",
      ingredients: "meat",
      steps: "cook"
    },
    {
      id: "legacy-unsorted",
      title: "Unsorted",
      category: "not sorted",
      subcategory: "meat",
      ingredients: "rice",
      steps: "cook"
    }
  ],
  categories: ["Dinner", "Custom"],
  subcategories: { Dinner: ["Pasta"] },
  settings: { language: "nl", languageConfirmed: true }
};

localStorage.setItem("pantry.guest.v1", JSON.stringify(legacy));

const store = await import("../js/store.js");
await store.init({ detectedLanguage: "en" });

const recipes = Object.fromEntries(store.getRecipes().map((recipe) => [recipe.id, recipe]));

assert.equal(recipes["legacy-dinner"].category, "dinner");
assert.equal(recipes["legacy-dinner"].subcategory, "");
assert.equal(recipes["legacy-dessert"].category, "dessert");
assert.equal(recipes["legacy-dessert"].subcategory, "sweet");
assert.equal(recipes["legacy-custom"].category, "not sorted");
assert.equal(recipes["legacy-custom"].subcategory, "");
assert.equal(recipes["legacy-unsorted"].category, "not sorted");
assert.equal(recipes["legacy-unsorted"].subcategory, "");

assert.deepEqual(store.getCategories(), ["breakfast", "lunch", "dinner", "dessert", "snack"]);
assert.deepEqual(store.getSubcategories("dinner"), ["meat", "fish", "vegetarian", "vegan"]);
assert.deepEqual(store.getSubcategories("dessert"), ["sweet", "savory"]);

const data = store.getData();
assert.deepEqual(data.categories, ["breakfast", "lunch", "dinner", "dessert", "snack"]);
assert.deepEqual(data.subcategories, {});

const updated = store.updateRecipes(["legacy-dinner", "legacy-custom"], {
  category: "Dessert",
  subcategory: "Zoet"
});
assert.equal(updated, 2);
assert.equal(store.getRecipe("legacy-dinner").category, "dessert");
assert.equal(store.getRecipe("legacy-dinner").subcategory, "sweet");
assert.equal(store.getRecipe("legacy-custom").category, "dessert");
assert.equal(store.getRecipe("legacy-custom").subcategory, "sweet");

await store.flush();
await store.init({ detectedLanguage: "en" });
assert.equal(store.getRecipe("legacy-dinner").category, "dessert");
assert.equal(store.getRecipe("legacy-dinner").subcategory, "sweet");
assert.equal(store.getRecipe("legacy-dessert").category, "dessert");
assert.equal(store.getRecipe("legacy-dessert").subcategory, "sweet");
assert.deepEqual(store.getCategories(), ["breakfast", "lunch", "dinner", "dessert", "snack"]);

const { importFile } = await import("../js/importer.js");
const text = [
  "Title: Imported fish",
  "Category: Abendessen",
  "Subcategory: Fisch",
  "",
  "Ingredients:",
  "200 g fish",
  "",
  "Steps:",
  "Cook the fish."
].join("\n");
const result = await importFile({
  name: "imported.txt",
  arrayBuffer: async () => new TextEncoder().encode(text).buffer
});
assert.deepEqual(result, { imported: 1, skipped: 0 });

const imported = store.getRecipes().find((recipe) => recipe.title === "Imported fish");
assert.equal(imported.category, "dinner");
assert.equal(imported.subcategory, "fish");

await store.flush();

console.log("ok: legacy categories and subcategories migrate idempotently");
