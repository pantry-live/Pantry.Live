/*
 * Pantry — builds the prompts for the Brainstorm flow.
 *
 * The copy-prompt and built-in AI paths share the same wording helpers. The
 * copy prompt asks for Pantry's plain-text import layout; the built-in AI asks
 * for strict JSON. Both ask for a category that matches the chosen meal type,
 * so generated recipes stay classifiable in the app.
 */

import { getLanguageMeta, resolveRecipeCategory, t } from "./i18n.js";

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

export function unitsInstruction(units) {
  return units === "us"
    ? "Use US units only (oz, lb, cups, tbsp, tsp, °F). Do not add metric equivalents."
    : "Use metric units only (g, kg, ml, l, °C). Do not add imperial or US equivalents.";
}

const BUILT_IN_SYSTEM_INSTRUCTION = [
  "You are an expert culinary assistant for Pantry.",
  "Create exactly one complete, appetizing recipe for exactly 2 servings.",
  "Follow the Mode in the user message:",
  "- New Recipe: build a complete recipe from scratch; do not assume any ingredients are already available.",
  "- Existing Ingredients: treat the Pantry list as a starting point, not a complete or exhaustive list; add standard household staples and any other ingredients needed for a complete dish; omit unused pantry items and any item that conflicts with diet or allergies.",
  "Strictly respect the dietary restrictions and allergies; they override all other preferences.",
  "Prefer common, widely available ingredients and practical methods for a normal home kitchen.",
  "Use clear ingredient quantities and clear, chronological steps.",
  "List every ingredient needed for the finished recipe as one flat list, one ingredient per entry; do not add grouping headers or section labels.",
  "The category must match the chosen meal type.",
  "Respect the maximum time in the user message.",
  "Use the unit system specified in the user message.",
  "Write the recipe content in the language specified in the user message.",
  "Do not include metadata, difficulty, chef's tips, substitutions sections, or commentary.",
  "Return only valid JSON matching the provided schema, with ingredients and steps as arrays of strings."
].join("\n");

function outputSection(languageName, units) {
  return [
    "Output format:",
    "Return only the recipe using this plain-text layout. No code fences, JSON, HTML, markdown, or commentary.",
    "Use these English labels exactly as shown, replacing the dots with recipe content.",
    "",
    "Title: ...",
    "",
    "Category: ...",
    "",
    "Ingredients:",
    "...",
    "",
    "Steps:",
    "...",
    "",
    `Write all recipe content in ${languageName}.`,
    "Category must match the chosen meal type.",
    "One flat ingredient list: every ingredient needed, one per line, quantity first, no group headers.",
    "One step per line, no step numbers.",
    unitsInstruction(units)
  ].join("\n");
}

/**
 * Build the built-in AI request. The system instruction is static so it can be
 * cached; all wizard-specific values live in the user prompt.
 */
export function buildBuiltInPrompt(answers = {}, units = "metric", language = "en") {
  const isPantry = answers.source === "pantry";
  const languageName = getLanguageMeta(language).nativeName;
  const continent = optionLabel("continent", answers.continent || "any");
  const country = countryLabel(answers.country);
  const category = resolveRecipeCategory(answers.mealType);

  const userPrompt = [
    `Mode: ${isPantry ? "Existing Ingredients" : "New Recipe"}`,
    isPantry
      ? `Pantry: ${String(answers.pantry || "").trim()}`
      : `Cravings: ${String(answers.craving || "").trim()}`,
    `Diet/Allergies: ${restrictionsText(answers)}`,
    `Meal type: ${optionLabel("meal", answers.mealType)}`,
    `Category: ${category}`,
    `Max time: ${optionLabel("time", answers.maxTime || "any")}`,
    `Cuisine: ${country} (${continent})`,
    `Language: ${languageName}`,
    `Units: ${unitsInstruction(units)}`
  ].join("\n");

  return {
    systemInstruction: BUILT_IN_SYSTEM_INSTRUCTION,
    userPrompt
  };
}

function buildOwnPrompt(answers = {}, units = "metric", language = "en") {
  const isPantry = answers.source === "pantry";
  const languageName = getLanguageMeta(language).nativeName;
  const shared = outputSection(languageName, units);
  const mealType = optionLabel("meal", answers.mealType);
  const cuisine = `${countryLabel(answers.country)} (${optionLabel("continent", answers.continent || "any")})`;

  if (isPantry) {
    const inventory = String(answers.pantry || "").trim();

    return [
      "You are an inventive home-economics chef specializing in pantry-clearing cooking. Create one cohesive, appetizing recipe using the user's available ingredients.",
      "",
      "Respect every answer below. Do not ignore or contradict any of them:",
      "- Starting point: Use what I have at home",
      `- Available inventory (a starting point, not a complete or exhaustive list): ${inventory}`,
      `- Dietary restrictions and preferences: ${restrictionsText(answers)}`,
      `- Meal type: ${mealType}`,
      `- Maximum time: ${optionLabel("time", answers.maxTime || "any")}`,
      `- Cuisine: ${cuisine}`,
      "",
      "Recipe rules:",
      "- Create exactly one complete recipe for exactly 2 servings; use as many inventory items as make sense and omit unused items.",
      "- Add standard staples and every other ingredient needed for a complete dish, such as oil, salt, pepper, water, flour, stock, and spices.",
      "- Do not return a recipe made only from the inventory unless those items already form a complete dish.",
      "- Omit any inventory item that conflicts with a dietary restriction or allergy.",
      "- Prefer common, widely available ingredients and keep the recipe practical for a normal home kitchen.",
      "- If a core ingredient is missing, choose a sensible common substitution directly in the ingredients and steps.",
      "- Use clear ingredient quantities and clear, chronological steps.",
      "",
      'Do not include separate "Ingredients Used from Inventory", "Standard Staples Added", or "Substitution Alternatives" sections.',
      "",
      shared
    ].join("\n");
  }

  const craving = String(answers.craving || "").trim();

  return [
    "You are an executive chef and culinary nutrition expert. Create one custom, creative, and delicious recipe tailored precisely to the user's inputs.",
    "",
    "Respect every answer below. Do not ignore or contradict any of them:",
    `- Cravings: ${craving}`,
    `- Dietary restrictions and allergies: ${restrictionsText(answers)}`,
    `- Meal type: ${mealType}`,
    `- Maximum time: ${optionLabel("time", answers.maxTime || "any")}`,
    `- Cuisine: ${cuisine}`,
    "",
    "Recipe rules:",
    "- Create exactly one complete recipe for exactly 2 servings.",
    "- Strictly respect the dietary restrictions and allergies.",
    "- Build from scratch. Do not assume any ingredients are already available.",
    "- Prefer common, widely available ingredients and keep the recipe practical for a normal home kitchen.",
    "- Keep the total recipe within the maximum time.",
    "- Use clear ingredient quantities and clear, chronological steps.",
    "- Do not include metadata, difficulty, chef's tips, or substitutions sections.",
    "",
    shared
  ].join("\n");
}

/**
 * Build the copy-to-chat prompt. The category is derived from the meal type, so
 * pasted results stay classifiable in the app.
 */
export function buildChatPrompt(answers = {}, categories = [], units = "metric", language = "en") {
  return buildOwnPrompt(answers, units, language);
}

/** Remove a surrounding or leading/trailing markdown code fence from AI output. */
export function stripCodeFences(text) {
  let value = String(text || "").trim();
  const block = value.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```$/);
  if (block) value = block[1].trim();
  return value.replace(/^```[a-zA-Z0-9_-]*\s*\n?/i, "").replace(/\n?```$/i, "").trim();
}
