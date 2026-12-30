/*
 * Pantry — importing recipe text files and ZIP archives.
 *
 * Reads the text layout written by exchange.js, sorts recipes that have no
 * category using the keyword rules, and saves each one as a new recipe.
 * Duplicate titles are imported as copies, with "(copy)" added.
 */

import { MAX_ARCHIVE_BYTES, readZip } from "./unzip.js";
import { KEYWORD_RULES } from "./keywords.js";
import { migrateCategory, migrateSubcategory, t } from "./i18n.js";
import * as store from "./store.js";

export const MAX_IMPORT_RECIPES = 300;
const FIELD_PATTERN = /^(Title|Category|Subcategory|Servings|Tags):(.*)$/i;
const SECTION_PATTERN = /^(Ingredients|Steps):\s*$/i;

/** Read one recipe from the text layout used by the export. */
export function parseRecipeText(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const fields = { title: "", category: "", subcategory: "", servings: "", tags: "" };
  const sections = { ingredients: [], steps: [] };
  let section = null;

  for (const raw of lines) {
    const line = raw.trim();

    const heading = line.match(SECTION_PATTERN);
    if (heading) {
      section = heading[1].toLowerCase();
      continue;
    }

    if (!section) {
      const field = line.match(FIELD_PATTERN);
      if (field) fields[field[1].toLowerCase()] = field[2].trim();
      continue;
    }

    if (line) sections[section].push(line);
  }

  return {
    title: fields.title,
    category: fields.category,
    subcategory: fields.subcategory,
    servings: fields.servings,
    tags: fields.tags,
    ingredients: sections.ingredients.join("\n"),
    steps: sections.steps.join("\n")
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Count whole-word, case-insensitive keyword matches in a piece of text. */
function countHits(text, keywords) {
  if (!text) return 0;
  let hits = 0;
  for (const keyword of keywords) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegex(keyword)}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    hits += (text.match(pattern) || []).length;
  }
  return hits;
}

function weightedScore(recipe, keywords) {
  return countHits(recipe.title, keywords) * 3
    + countHits(recipe.tags, keywords) * 2
    + countHits(recipe.ingredients, keywords);
}

/** Pick a category and subcategory from the keyword rules. Returns null if nothing matches. */
function autoSort(recipe) {
  let best = null;
  for (const rule of KEYWORD_RULES) {
    const score = weightedScore(recipe, rule.keywords);
    if (score > 0 && (!best || score > best.score)) best = { rule, score };
  }
  if (!best) return null;

  let subcategory = "";
  let subScore = 0;
  for (const sub of best.rule.subcategories || []) {
    const score = weightedScore(recipe, sub.keywords);
    if (score > subScore) {
      subScore = score;
      subcategory = sub.name;
    }
  }

  return { category: best.rule.category, subcategory };
}

/** Decide where a parsed recipe goes: the file's own category, or the keyword sort. */
function placeRecipe(recipe) {
  const sorted = recipe.category ? null : autoSort(recipe);
  const rawCategory = recipe.category || sorted?.category || "";
  const category = migrateCategory(rawCategory);
  const rawSubcategory = recipe.category ? recipe.subcategory : sorted?.subcategory;
  return {
    category,
    subcategory: migrateSubcategory(category, rawSubcategory)
  };
}

function uniqueTitle(title, taken) {
  if (!taken.has(title.toLowerCase())) return title;

  const label = t("settings.copyLabel");
  let candidate = `${title} (${label})`;
  let counter = 2;
  while (taken.has(candidate.toLowerCase())) {
    candidate = `${title} (${label} ${counter})`;
    counter += 1;
  }
  return candidate;
}

function isZip(file, buffer) {
  const bytes = new Uint8Array(buffer, 0, 2);
  return file.name.toLowerCase().endsWith(".zip") || (bytes[0] === 0x50 && bytes[1] === 0x4b);
}

/**
 * Import a ZIP of text recipes, or a single text recipe.
 * @param {File} file
 * @returns {Promise<{ imported: number, skipped: number }>}
 */
export async function importFile(file) {
  if (Number(file.size) > MAX_ARCHIVE_BYTES) throw new Error("file-too-large");

  const buffer = await file.arrayBuffer();
  const entries = isZip(file, buffer)
    ? await readZip(buffer)
    : [{ name: file.name, text: new TextDecoder().decode(buffer) }];

  const taken = new Set(store.getRecipes().map((recipe) => recipe.title.toLowerCase()));
  const candidates = [];
  let skipped = 0;

  for (const entry of entries) {
    if (!entry.name.toLowerCase().endsWith(".txt")) continue;

    const parsed = parseRecipeText(entry.text);
    if (!parsed.title) {
      skipped += 1;
      continue;
    }
    if (candidates.length >= MAX_IMPORT_RECIPES) throw new Error("too-many-recipes");

    const placement = placeRecipe(parsed);
    const title = uniqueTitle(parsed.title, taken);
    taken.add(title.toLowerCase());
    candidates.push({
      title,
      category: placement.category,
      subcategory: placement.subcategory,
      ingredients: parsed.ingredients,
      steps: parsed.steps,
      baseServings: parseInt(parsed.servings, 10) || undefined
    });
  }

  const added = store.addRecipes(candidates);
  return { imported: added.length, skipped };
}
