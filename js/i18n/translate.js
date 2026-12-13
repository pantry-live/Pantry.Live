/*
 * Pantry — translation lookup.
 */

import { getLanguage } from "./state.js";
import { STRINGS } from "./strings.js";

function getByPath(object, path) {
  return String(path || "")
    .split(".")
    .reduce((value, part) => (value && typeof value === "object" ? value[part] : undefined), object);
}

export function t(key, variables = {}) {
  const value = getByPath(STRINGS[getLanguage()], key) ?? getByPath(STRINGS.en, key);
  if (typeof value !== "string") return key;
  return value.replace(/\{(\w+)\}/g, (_, name) => (
    variables[name] !== undefined ? String(variables[name]) : `{${name}}`
  ));
}

export function servingsLabel(count) {
  const amount = Math.max(1, Number(count) || 1);
  return amount === 1 ? t("cooking.servingsOne") : t("cooking.servingsOther", { count: amount });
}
