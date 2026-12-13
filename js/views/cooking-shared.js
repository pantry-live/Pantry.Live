/*
 * Pantry — shared cooking view helpers.
 */

export const SERVINGS_MIN = 1;
export const SERVINGS_MAX = 99;

export function cssEscape(value) {
  if (globalThis.CSS?.escape) return globalThis.CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}
