/*
 * Pantry — category and subcategory model.
 */

import { getLanguage, normalizeLanguage } from "./state.js";
import { STRINGS } from "./strings.js";

export const CATEGORY_KEYS = ["breakfast", "lunch", "dinner", "dessert", "snack"];
export const CATEGORY_FALLBACK = "not sorted";

const SUBCATEGORY_KEYS = {
  breakfast: ["meat", "fish", "vegetarian", "vegan"],
  lunch: ["meat", "fish", "vegetarian", "vegan"],
  dinner: ["meat", "fish", "vegetarian", "vegan"],
  snack: ["sweet", "savory"],
  dessert: ["sweet", "savory"]
};

function buildCategoryAliases() {
  const aliases = new Map();
  for (const dictionary of Object.values(STRINGS)) {
    for (const [key, label] of Object.entries(dictionary.categories || {})) {
      const category = key === "notSorted" ? CATEGORY_FALLBACK : key;
      aliases.set(key.toLowerCase(), category);
      aliases.set(String(label).toLowerCase(), category);
    }
  }
  aliases.set("toetje", "dessert");
  aliases.set(CATEGORY_FALLBACK, CATEGORY_FALLBACK);
  return aliases;
}

function buildSubcategoryAliases() {
  const aliases = new Map();
  for (const dictionary of Object.values(STRINGS)) {
    for (const [key, label] of Object.entries(dictionary.subcategories || {})) {
      aliases.set(key.toLowerCase(), key);
      aliases.set(String(label).toLowerCase(), key);
    }
  }
  return aliases;
}

const CATEGORY_ALIASES = buildCategoryAliases();
const SUBCATEGORY_ALIASES = buildSubcategoryAliases();

/** Map any historical category label to a fixed category key. */
export function migrateCategory(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return CATEGORY_FALLBACK;
  return CATEGORY_ALIASES.get(raw) || CATEGORY_FALLBACK;
}

/** Map a subcategory label to its key, but only when valid for the category. */
export function migrateSubcategory(category, value) {
  const parent = migrateCategory(category);
  const allowed = SUBCATEGORY_KEYS[parent] || [];
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";

  const key = SUBCATEGORY_ALIASES.get(raw) || raw;
  return allowed.includes(key) ? key : "";
}

export function categoryForMeal(mealType) {
  const key = String(mealType || "").trim().toLowerCase();
  return CATEGORY_KEYS.includes(key) ? key : CATEGORY_FALLBACK;
}

/** Category used when the meal type is missing or invalid. */
export const DEFAULT_RECIPE_CATEGORY = "dinner";

/**
 * Resolve where a generated recipe is saved. The meal type is required, so a
 * valid meal always determines the category; anything else falls back.
 */
export function resolveRecipeCategory(mealType) {
  const meal = String(mealType || "").trim().toLowerCase();
  return CATEGORY_KEYS.includes(meal) ? meal : DEFAULT_RECIPE_CATEGORY;
}

export function subcategoryKeys(category) {
  const key = migrateCategory(category);
  return [...(SUBCATEGORY_KEYS[key] || [])];
}

export function categoryLabel(value, language = getLanguage()) {
  const category = migrateCategory(value);
  const key = category === CATEGORY_FALLBACK ? "notSorted" : category;
  const lang = normalizeLanguage(language);
  return STRINGS[lang]?.categories?.[key]
    || STRINGS.en.categories[key]
    || category;
}

export function subcategoryLabel(value, language = getLanguage()) {
  const key = String(value || "").trim().toLowerCase();
  if (!SUBCATEGORY_ALIASES.has(key)) return "";
  const normalized = SUBCATEGORY_ALIASES.get(key);
  const lang = normalizeLanguage(language);
  return STRINGS[lang]?.subcategories?.[normalized]
    || STRINGS.en.subcategories[normalized]
    || "";
}

/** The add/edit form always opens with one of the five selectable categories. */
export function resolveFormCategory(value) {
  const key = migrateCategory(value);
  return CATEGORY_KEYS.includes(key) ? key : CATEGORY_KEYS[0];
}

/** Keep a form subcategory only when it belongs to the selected category. */
export function resolveFormSubcategory(category, value) {
  return migrateSubcategory(category, value);
}

/** Tapping the active subcategory chip clears it. */
export function toggleFormSubcategory(category, currentValue, tappedValue) {
  const current = resolveFormSubcategory(category, currentValue);
  const tapped = resolveFormSubcategory(category, tappedValue);
  if (!tapped) return current;
  return current === tapped ? "" : tapped;
}
