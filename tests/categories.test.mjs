import assert from "node:assert/strict";
import test from "node:test";

import {
  CATEGORY_FALLBACK,
  CATEGORY_KEYS,
  DEFAULT_RECIPE_CATEGORY,
  categoryForMeal,
  categoryLabel,
  migrateCategory,
  migrateSubcategory,
  resolveFormCategory,
  resolveFormSubcategory,
  resolveRecipeCategory,
  subcategoryKeys,
  subcategoryLabel,
  toggleFormSubcategory
} from "../js/i18n.js";

test("the category model is fixed", () => {
  assert.deepEqual(CATEGORY_KEYS, ["breakfast", "lunch", "dinner", "snack", "dessert"]);
  assert.equal(CATEGORY_FALLBACK, "not sorted");
  assert.deepEqual(subcategoryKeys("dinner"), ["meat", "fish", "vegetarian", "vegan"]);
  assert.deepEqual(subcategoryKeys("dessert"), ["sweet", "savory"]);
  assert.deepEqual(subcategoryKeys(CATEGORY_FALLBACK), []);
});

test("meal types map to fixed categories and any meal falls back", () => {
  assert.equal(categoryForMeal("breakfast"), "breakfast");
  assert.equal(categoryForMeal("Dinner"), "dinner");
  assert.equal(categoryForMeal("snack"), "snack");
  assert.equal(categoryForMeal("any"), CATEGORY_FALLBACK);
  assert.equal(categoryForMeal(""), CATEGORY_FALLBACK);
  assert.equal(categoryForMeal("unknown"), CATEGORY_FALLBACK);
});

test("historical labels migrate to fixed keys", () => {
  assert.equal(migrateCategory("Dinner"), "dinner");
  assert.equal(migrateCategory("Diner"), "dinner");
  assert.equal(migrateCategory("Abendessen"), "dinner");
  assert.equal(migrateCategory("Toetje"), "dessert");
  assert.equal(migrateCategory("Niet gesorteerd"), CATEGORY_FALLBACK);
  assert.equal(migrateCategory("Custom"), CATEGORY_FALLBACK);
  assert.equal(migrateCategory(""), CATEGORY_FALLBACK);
});

test("subcategories only survive when valid for the category", () => {
  assert.equal(migrateSubcategory("dinner", "Vlees"), "meat");
  assert.equal(migrateSubcategory("dessert", "Zoet"), "sweet");
  assert.equal(migrateSubcategory("dinner", "Sweet"), "");
  assert.equal(migrateSubcategory("snack", "meat"), "");
  assert.equal(migrateSubcategory(CATEGORY_FALLBACK, "meat"), "");
});

test("the form always resolves to a selectable category", () => {
  assert.equal(resolveFormCategory(CATEGORY_FALLBACK), "breakfast");
  assert.equal(resolveFormCategory("Custom"), "breakfast");
  assert.equal(resolveFormCategory("Diner"), "dinner");
  assert.equal(resolveFormCategory("dinner"), "dinner");
  assert.equal(resolveFormSubcategory("dinner", "fish"), "fish");
  assert.equal(resolveFormSubcategory("dinner", "sweet"), "");
});

test("a generated recipe category follows the chosen meal type", () => {
  assert.equal(resolveRecipeCategory("dinner"), "dinner");
  assert.equal(resolveRecipeCategory("Dinner"), "dinner");
  assert.equal(resolveRecipeCategory("snack"), "snack");
  assert.equal(resolveRecipeCategory(""), DEFAULT_RECIPE_CATEGORY);
  assert.equal(resolveRecipeCategory("any"), DEFAULT_RECIPE_CATEGORY);
  assert.equal(DEFAULT_RECIPE_CATEGORY, "dinner");
});

test("tapping a subcategory chip toggles it off", () => {
  assert.equal(toggleFormSubcategory("dinner", "", "meat"), "meat");
  assert.equal(toggleFormSubcategory("dinner", "meat", "meat"), "");
  assert.equal(toggleFormSubcategory("dinner", "meat", "fish"), "fish");
  assert.equal(toggleFormSubcategory("dinner", "meat", "sweet"), "meat");
});

test("labels are localized per language", () => {
  assert.equal(categoryLabel("dinner", "en"), "Dinner");
  assert.equal(categoryLabel("dinner", "nl"), "Diner");
  assert.equal(categoryLabel("dinner", "de"), "Abendessen");
  assert.equal(categoryLabel(CATEGORY_FALLBACK, "nl"), "Niet gesorteerd");
  assert.equal(subcategoryLabel("sweet", "nl"), "Zoet");
  assert.equal(subcategoryLabel("sweet", "de"), "Süß");
  assert.equal(subcategoryLabel("unknown", "en"), "");
});
