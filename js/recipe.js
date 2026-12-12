/*
 * Pantry — recipe helpers.
 *
 * Ingredient scaling only touches a leading quantity, so lines such as
 * "zout naar smaak" or "1 blik tomaten (400 g)" stay readable. The parser
 * accepts whole numbers, decimals with . or ,, fractions, mixed fractions,
 * unicode fractions, and simple ranges like "2-3".
 */

const UNICODE_FRACTIONS = {
  "½": 1 / 2,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 1 / 4,
  "¾": 3 / 4,
  "⅕": 1 / 5,
  "⅖": 2 / 5,
  "⅗": 3 / 5,
  "⅘": 4 / 5,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
  "⅐": 1 / 7,
  "⅛": 1 / 8,
  "⅜": 3 / 8,
  "⅝": 5 / 8,
  "⅞": 7 / 8,
  "⅑": 1 / 9,
  "⅒": 1 / 10
};

const UNICODE_CHARS = Object.keys(UNICODE_FRACTIONS).join("");
const QTY = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[${UNICODE_CHARS}]|\d+(?:[.,]\d+)?|[${UNICODE_CHARS}])`;
const LEADING_QTY = new RegExp(
  String.raw`^(\s*(?:[-*•·]\s*)?)(${QTY})(?:\s*[-–—]\s*(${QTY}))?`
);

const UNIT_TOKENS = new Set([
  "g", "gr", "gram", "grams", "gramm", "kg", "mg", "kilo", "kilogram", "kilogramm",
  "ml", "cl", "dl", "l", "liter", "litre", "liters", "litres", "milliliter",
  "el", "eetlepel", "eetlepels", "tl", "theelepel", "theelepels", "tsp", "tbsp",
  "tbs", "tbsps", "teaspoon", "teaspoons", "tablespoon", "tablespoons",
  "esslöffel", "teelöffel", "cup", "cups", "tasse", "tassen", "glas", "gläser",
  "oz", "lb", "lbs", "ounce", "ounces", "pound", "pounds", "pint", "pints",
  "quart", "quarts", "stuk", "stuks", "stukje", "stukjes", "blik", "blikken",
  "pot", "potten", "zak", "zakken", "teen", "tenen", "zehe", "zehen", "snuf",
  "snufje", "snufjes", "pinch", "pinches", "can", "cans", "package", "packages",
  "pkg", "bunch", "bunches", "slice", "slices", "scheut", "scheutje", "handje",
  "bos", "bossen", "takje", "takjes", "pond", "dose", "dosen", "päckchen",
  "bund", "bünde", "prise", "prisen", "scheibe", "scheiben"
]);

const MASS_TO_GRAMS = {
  mg: 0.001,
  g: 1, gr: 1, gram: 1, grams: 1, gramm: 1,
  kg: 1000, kilo: 1000, kilogram: 1000, kilogramm: 1000,
  oz: 28.3495, ounce: 28.3495, ounces: 28.3495,
  lb: 453.592, lbs: 453.592, pound: 453.592, pounds: 453.592
};

const VOLUME_TO_ML = {
  ml: 1, milliliter: 1, millilitre: 1, milliliters: 1, millilitres: 1,
  cl: 10,
  dl: 100,
  l: 1000, liter: 1000, litre: 1000, liters: 1000, litres: 1000,
  tsp: 5, teaspoon: 5, teaspoons: 5, tl: 5, theelepel: 5, theelepels: 5, teelöffel: 5,
  tbsp: 15, tbs: 15, tbsps: 15, tablespoon: 15, tablespoons: 15,
  el: 15, eetlepel: 15, eetlepels: 15, esslöffel: 15,
  cup: 240, cups: 240, tasse: 240, tassen: 240, glas: 240, gläser: 240,
  pint: 473, pints: 473, quart: 946, quarts: 946
};

const GRAM_UNITS = new Set(["g", "gr", "gram", "grams", "gramm"]);
const KILOGRAM_UNITS = new Set(["kg", "kilo", "kilogram", "kilogramm"]);
const MILLIGRAM_UNITS = new Set(["mg"]);
const MILLILITRE_UNITS = new Set(["ml", "milliliter", "millilitre", "milliliters", "millilitres"]);
const CENTILITRE_UNITS = new Set(["cl"]);
const DECILITRE_UNITS = new Set(["dl"]);
const LITRE_UNITS = new Set(["l", "liter", "litre", "liters", "litres"]);

const GENERIC_STAPLES = new Set([
  "zout", "peper", "water", "suiker", "olie", "boter", "room"
]);

const PLURAL_SUFFIXES = ["en", "s", "n"];

const KITCHEN_FRACTIONS = [
  [1 / 8, "1/8"],
  [1 / 4, "1/4"],
  [1 / 3, "1/3"],
  [1 / 2, "1/2"],
  [2 / 3, "2/3"],
  [3 / 4, "3/4"]
];

const EXACT_FRACTION_TOLERANCE = 0.02;
const SNAP_FRACTION_TOLERANCE = 0.06;

/** Split a textarea value into clean, non-empty lines. */
export function splitLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseQuantity(text) {
  const raw = String(text || "").trim();
  if (!raw) return NaN;

  if (UNICODE_FRACTIONS[raw] !== undefined) {
    return UNICODE_FRACTIONS[raw];
  }

  const mixedUnicode = raw.match(new RegExp(String.raw`^(\d+)\s*([${UNICODE_CHARS}])$`));
  if (mixedUnicode) {
    return Number(mixedUnicode[1]) + (UNICODE_FRACTIONS[mixedUnicode[2]] || 0);
  }

  const mixed = raw.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    return denominator ? Number(mixed[1]) + Number(mixed[2]) / denominator : NaN;
  }

  const fraction = raw.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator ? Number(fraction[1]) / denominator : NaN;
  }

  const number = Number(raw.replace(",", "."));
  return Number.isFinite(number) ? number : NaN;
}

function fractionLabel(value, tolerance) {
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded + 1e-9);
  const fractionPart = rounded - whole;

  if (fractionPart < 1e-9) return null;

  let bestLabel = null;
  let bestDiff = tolerance;

  for (const [fraction, label] of KITCHEN_FRACTIONS) {
    const diff = Math.abs(fractionPart - fraction);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestLabel = label;
    }
  }

  if (!bestLabel) return null;
  return whole > 0 ? `${whole} ${bestLabel}` : bestLabel;
}

function isKitchenFraction(value) {
  if (Math.abs(value - Math.round(value)) < 1e-9) return true;
  return fractionLabel(value, EXACT_FRACTION_TOLERANCE) !== null;
}

/** Format a quantity as a rounded whole number or a kitchen-friendly fraction. */
function formatQuantity(value, style = "fraction") {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) < 1e-9) return "0";
  if (style === "whole") return String(Math.max(1, Math.round(value)));

  const snapped = fractionLabel(value, SNAP_FRACTION_TOLERANCE);
  if (snapped) return snapped;

  const rounded = Math.round(value);
  if (rounded >= 1) return String(rounded);
  return "1/8";
}

function leadingUnit(text) {
  const original = String(text || "");
  const leading = original.replace(/^\s+/, "");
  if (!leading) return { token: "", rest: original };

  const lower = leading.toLowerCase();
  for (const unit of UNIT_TOKENS) {
    if (!lower.startsWith(unit)) continue;
    const next = lower.charAt(unit.length);
    if (next && /[\p{L}\p{N}]/u.test(next)) continue;
    return { token: leading.slice(0, unit.length), rest: leading.slice(unit.length) };
  }

  return { token: "", rest: original };
}

function convertValue(value, unitToken, target) {
  const lower = unitToken.toLowerCase();
  if (target === "g" && MASS_TO_GRAMS[lower] !== undefined) {
    return value * MASS_TO_GRAMS[lower];
  }
  if (target === "ml" && VOLUME_TO_ML[lower] !== undefined) {
    return value * VOLUME_TO_ML[lower];
  }
  return value;
}

function formatUnitQuantity(value, unitToken, units) {
  if (!unitToken) return { text: formatQuantity(value), unit: "" };

  const lower = unitToken.toLowerCase();
  const metric = units !== "us";

  if (MASS_TO_GRAMS[lower] !== undefined) {
    if (KILOGRAM_UNITS.has(lower)) {
      if (value >= 1 && Math.abs(value - Math.round(value)) < 1e-9) {
        return { text: String(Math.round(value)), unit: unitToken };
      }
      return { text: formatQuantity(value * 1000, "whole"), unit: "g" };
    }

    if (MILLIGRAM_UNITS.has(lower) || GRAM_UNITS.has(lower)) {
      return { text: formatQuantity(value, "whole"), unit: unitToken };
    }

    if (metric) {
      return { text: formatQuantity(convertValue(value, unitToken, "g"), "whole"), unit: "g" };
    }

    return { text: formatQuantity(value), unit: unitToken };
  }

  if (VOLUME_TO_ML[lower] !== undefined) {
    if (LITRE_UNITS.has(lower)) {
      if (value >= 1 && Math.abs(value - Math.round(value)) < 1e-9) {
        return { text: String(Math.round(value)), unit: unitToken };
      }
      return { text: formatQuantity(value * 1000, "whole"), unit: "ml" };
    }

    if (MILLILITRE_UNITS.has(lower) || CENTILITRE_UNITS.has(lower) || DECILITRE_UNITS.has(lower)) {
      return { text: formatQuantity(convertValue(value, unitToken, "ml"), "whole"), unit: "ml" };
    }

    if (metric) {
      if (isKitchenFraction(value)) {
        return { text: formatQuantity(value), unit: unitToken };
      }
      return { text: formatQuantity(convertValue(value, unitToken, "ml"), "whole"), unit: "ml" };
    }

    return { text: formatQuantity(value), unit: unitToken };
  }

  return { text: formatQuantity(value), unit: unitToken };
}

/** Scale one ingredient line by a factor and normalize vague fractions. */
export function scaleIngredientLine(line, factor, options = {}) {
  const text = String(line || "");
  if (!Number.isFinite(factor)) return text;

  const match = text.match(LEADING_QTY);
  if (!match) return text;

  const prefix = match[1] || "";
  const first = parseQuantity(match[2]);
  if (!Number.isFinite(first)) return text;

  const afterQty = text.slice(match[0].length);
  const { token, rest } = leadingUnit(afterQty);
  const units = options.units === "us" ? "us" : "metric";
  let firstResult = formatUnitQuantity(first * factor, token, units);
  let replacement = firstResult.text;

  if (match[3]) {
    const second = parseQuantity(match[3]);
    if (Number.isFinite(second)) {
      let secondResult = formatUnitQuantity(second * factor, token, units);

      if (token && (firstResult.unit !== token || secondResult.unit !== token)) {
        const target = firstResult.unit !== token ? firstResult.unit : secondResult.unit;
        firstResult = {
          text: formatQuantity(convertValue(first * factor, token, target), "whole"),
          unit: target
        };
        secondResult = {
          text: formatQuantity(convertValue(second * factor, token, target), "whole"),
          unit: target
        };
        replacement = firstResult.text;
      }

      replacement = `${replacement}–${secondResult.text}`;
    }
  }

  if (token && firstResult.unit && firstResult.unit !== token) {
    return `${prefix}${replacement} ${firstResult.unit}${rest}`;
  }

  return `${prefix}${replacement}${afterQty}`;
}

function stripLeadingQuantityAndUnits(line) {
  let rest = String(line || "").trim();
  rest = rest.replace(/^[-*•·]\s*/, "");

  const quantity = new RegExp(
    String.raw`^${QTY}(?:\s*[-–—]\s*${QTY})?\s*`
  );
  rest = rest.replace(quantity, "");

  let removed = true;
  while (removed && rest) {
    removed = false;
    const lower = rest.toLowerCase();
    for (const unit of UNIT_TOKENS) {
      if (!lower.startsWith(unit)) continue;
      const next = lower.charAt(unit.length);
      if (next && /[\p{L}\p{N}]/u.test(next)) continue;
      rest = rest.slice(unit.length).trimStart();
      removed = true;
      break;
    }
  }

  return rest;
}

/**
 * Return the searchable ingredient name: no leading quantity or unit, no
 * parenthetical notes, and nothing after the first comma. Lowercased.
 */
export function ingredientName(line) {
  const rest = stripLeadingQuantityAndUnits(line)
    .replace(/\([^)]*\)/g, " ")
    .split(",")[0];

  return rest.replace(/\s+/g, " ").trim().toLowerCase();
}

function nameWords(line) {
  return ingredientName(line).match(/[\p{L}\p{N}]+/gu) || [];
}

function stepWordVariants(word) {
  const variants = new Set([word]);
  for (const suffix of PLURAL_SUFFIXES) {
    if (word.length > suffix.length && word.endsWith(suffix)) {
      variants.add(word.slice(0, -suffix.length));
    }
  }
  return variants;
}

/**
 * Match ingredient lines against one step of text.
 *
 * Returns the best matching ingredient line (or null), the number of other
 * matched ingredients, and every matched line for highlighting. Generic
 * staples count at half weight so specific ingredients win.
 */
export function matchStepIngredients(ingredientLines, stepText) {
  const lines = Array.isArray(ingredientLines) ? ingredientLines : [];
  const stepWords = String(stepText || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

  const stepStems = new Set();
  for (const word of stepWords) {
    for (const variant of stepWordVariants(word)) stepStems.add(variant);
  }

  const matches = [];
  let top = null;
  let topScore = 0;

  for (const line of lines) {
    const words = nameWords(line);
    let score = 0;

    for (const word of words) {
      if ([...stepWordVariants(word)].some((variant) => stepStems.has(variant))) {
        score += word.length;
      }
    }

    if (score <= 0) continue;

    const generic = words.some((word) => GENERIC_STAPLES.has(word));
    const weightedScore = generic ? score / 2 : score;

    matches.push(line);
    if (weightedScore > topScore) {
      topScore = weightedScore;
      top = line;
    }
  }

  return {
    top,
    others: top ? matches.length - 1 : 0,
    matches
  };
}

function normalizeSearchText(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Match all search terms against the title and ingredients. */
export function matchesSearch(recipe, query) {
  const terms = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = normalizeSearchText(`${recipe?.title || ""}\n${recipe?.ingredients || ""}`);
  return terms.every((term) => haystack.includes(term));
}
