/*
 * Pantry — builds the prompts for the Brainstorm flow.
 *
 * The copy-prompt and built-in AI paths share the same wording helpers. The
 * copy prompt asks for Pantry's plain-text import layout; the built-in AI asks
 * for strict JSON. Neither path asks for a category or subcategory.
 */

import { getLanguageMeta, t } from "./i18n.js";

function optionLabel(prefix, value) {
  const key = String(value || "");
  return t(`brainstorm.${prefix}${key.charAt(0).toUpperCase()}${key.slice(1)}`);
}

function countryLabel(code) {
  if (!code || code === "any") return t("brainstorm.countryAny");

  try {
    return new Intl.DisplayNames([getLanguageMeta().locale], { type: "region" }).of(code)
      || String(code);
  } catch {
    return String(code);
  }
}

function restrictionsText(answers) {
  const labels = (Array.isArray(answers.restrictions) ? answers.restrictions : [])
    .filter((value) => value !== "none")
    .map((value) => optionLabel("restriction", value));
  const other = String(answers.restrictionsOther || "").trim();

  if (other) labels.push(other);
  if (!labels.length) return t("brainstorm.restrictionNone");
  return labels.join(", ");
}

const MEAL_CONTEXT_LABELS = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  dessert: "Dessert"
};

/** Language-independent meal context shared by both prompt paths. */
export function mealContext(answers = {}) {
  const meal = String(answers.mealType || "").trim().toLowerCase();
  if (!meal || meal === "any" || !MEAL_CONTEXT_LABELS[meal]) {
    return "This is a recipe for any meal.";
  }
  return `This is a ${MEAL_CONTEXT_LABELS[meal]} recipe.`;
}

export function unitsInstruction(units) {
  return units === "us"
    ? "Use US units only (oz, lb, cups, tbsp, tsp, °F). Do not add metric equivalents."
    : "Use metric units only (g, kg, ml, l, °C). Do not add imperial or US equivalents.";
}

function outputSection(languageName, units) {
  return [
    "Output format:",
    "Return the recipe in chat using exactly this plain-text layout.",
    "Do not use code fences, JSON, HTML, markdown tables, or extra commentary.",
    "Use the English field labels exactly as shown, and replace the dots with the recipe content.",
    "",
    "Title: ...",
    "Tags:",
    "",
    "Ingredients:",
    "...",
    "",
    "Steps:",
    "...",
    "",
    `Write all recipe content in ${languageName}.`,
    'The "Tags:" line may be left empty or contain a short comma-separated list.',
    "One ingredient per line. Put the quantity first on every line.",
    "One step per line. Do not add step numbers.",
    "The ingredients list must be one flat list of every ingredient needed for the finished recipe, with no grouping headers or section labels.",
    unitsInstruction(units)
  ].join("\n");
}

function outputContract(languageName, units) {
  return [
    "Output contract:",
    "- Create exactly one recipe for exactly 2 servings.",
    `- Write every field entirely in ${languageName}.`,
    "- Return strict JSON only. No markdown fences, no commentary, no HTML, and no extra fields.",
    "- Use exactly these three string fields:",
    "{",
    '  "title": "Recipe title",',
    '  "ingredients": "One ingredient per line. Put the quantity first on every line.",',
    '  "steps": "One step per line. Do not add step numbers."',
    "}",
    "- Every field must be a non-empty string. Use \\n between lines inside ingredients and steps.",
    '- The "ingredients" field must be one flat list of every ingredient needed for the finished recipe, one per line, quantity first, with no grouping headers or section labels.',
    `- ${unitsInstruction(units)}`,
    '- The "steps" field must contain clear chronological steps, one per line, without leading numbers because the app renders them as an ordered list.'
  ].join("\n");
}

function buildPrompt(answers = {}, units = "metric", language = "en", output) {
  const isPantry = answers.source === "pantry";
  const languageName = getLanguageMeta(language).nativeName;
  const shared = output(languageName, units);
  const meal = mealContext(answers);

  if (isPantry) {
    const inventory = String(answers.pantry || "").trim();

    return [
      "You are an inventive home-economics chef specializing in pantry-clearing cooking. Create one cohesive, appetizing recipe for 2 servings using the user's available ingredients, plus standard household staples and any other ingredients needed to complete the dish.",
      "",
      "Respect every answer below. Do not ignore or contradict any of them:",
      "- Starting point: Use what I have at home",
      `- Available inventory (a starting point, not a complete or exhaustive ingredient list): ${inventory}`,
      `- Dietary restrictions and preferences: ${restrictionsText(answers)}`,
      `- Maximum time: ${optionLabel("time", answers.maxTime || "any")}`,
      `- Cuisine style — continent: ${optionLabel("continent", answers.continent || "any")}`,
      `- Cuisine style — country: ${countryLabel(answers.country)}`,
      "",
      meal,
      "",
      "Recipe quality guidelines:",
      "1. Create exactly one recipe for exactly 2 servings.",
      "2. The listed inventory is a starting point, not a complete ingredient list and not a restriction on what may be added.",
      "3. Use as many listed inventory items as make sense.",
      "4. Add every other ingredient needed for a complete dish, including standard household staples such as oil, salt, pepper, water, flour, stock, spices, and common complementary ingredients.",
      "5. Prefer common, widely available ingredients.",
      "6. Do not return a recipe made only from the inventory unless those items already form a complete dish.",
      '7. The "Ingredients:" list must list every ingredient needed for the finished recipe, not only the inventory items.',
      "8. Do not list inventory items that are not used.",
      "9. If an inventory item conflicts with a dietary restriction or allergy, omit it and do not add it.",
      "10. Keep the recipe practical for a standard home kitchen and a normal home cook.",
      "11. If a core ingredient is missing, choose a sensible common substitution directly in the ingredient list and steps rather than adding a separate substitutions section.",
      "12. Use clear ingredient quantities. " + unitsInstruction(units),
      "13. Write clear, chronological steps.",
      "",
      'Do not include separate "Ingredients Used from Inventory", "Standard Staples Added", or "Substitution Alternatives" sections.',
      "",
      shared
    ].join("\n");
  }

  const craving = String(answers.craving || "").trim();

  return [
    "You are an executive chef and culinary nutrition expert. Create one custom, creative, and delicious recipe for 2 servings, tailored precisely to the user's inputs and preferences.",
    "",
    "Respect every answer below. Do not ignore or contradict any of them:",
    `- Flavor preferences and notes: ${craving}`,
    `- Dietary restrictions and allergies: ${restrictionsText(answers)}`,
    `- Maximum time: ${optionLabel("time", answers.maxTime || "any")}`,
    `- Cuisine style — continent: ${optionLabel("continent", answers.continent || "any")}`,
    `- Cuisine style — country: ${countryLabel(answers.country)}`,
    "",
    meal,
    "",
    "Recipe quality guidelines:",
    "1. Create exactly one recipe for exactly 2 servings.",
    "2. Strictly respect the dietary restrictions and allergies above.",
    "3. Build a complete recipe from scratch. Do not assume any ingredients are already available.",
    "4. Keep the recipe practical for a standard home kitchen and a normal home cook.",
    "5. Keep the total recipe within the maximum time.",
    "6. Use clear ingredient quantities. " + unitsInstruction(units),
    "7. Write clear, chronological steps.",
    "",
    "Do not include a metadata block, difficulty, chef's tip, or substitutions section. The response must contain only the plain-text recipe layout below.",
    "",
    shared
  ].join("\n");
}

/**
 * Build the copy-to-chat prompt. The categories argument is kept for backwards
 * compatibility and is intentionally ignored: recipes are saved under the
 * meal type chosen in the wizard.
 */
export function buildChatPrompt(answers = {}, categories = [], units = "metric", language = "en") {
  return buildPrompt(answers, units, language, outputSection);
}

/** Build the built-in AI prompt asking for strict JSON. */
export function buildRecipePrompt(answers = {}, categories = [], units = "metric", language = "en") {
  return buildPrompt(answers, units, language, outputContract);
}

/** Remove a surrounding or leading/trailing markdown code fence from AI output. */
export function stripCodeFences(text) {
  let value = String(text || "").trim();
  const block = value.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```$/);
  if (block) value = block[1].trim();
  return value.replace(/^```[a-zA-Z0-9_-]*\s*\n?/i, "").replace(/\n?```$/i, "").trim();
}
