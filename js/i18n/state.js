/*
 * Pantry — language state and helpers.
 */

export const LANGUAGES = [
  { code: "nl", nativeName: "Nederlands", speech: "nl-NL", locale: "nl-NL" },
  { code: "en", nativeName: "English", speech: "en-US", locale: "en-US" },
  { code: "de", nativeName: "Deutsch", speech: "de-DE", locale: "de-DE" }
];

const LANGUAGE_LABELS = {
  nl: { nl: "Nederlands", en: "Engels", de: "Duits" },
  en: { nl: "Dutch", en: "English", de: "German" },
  de: { nl: "Niederländisch", en: "Englisch", de: "Deutsch" }
};

let current = "en";

export function normalizeLanguage(code) {
  const raw = String(code || "").toLowerCase();
  if (raw.startsWith("nl")) return "nl";
  if (raw.startsWith("de")) return "de";
  return "en";
}

export function isSupportedLocale(locale) {
  const raw = String(locale || "").toLowerCase();
  return raw.startsWith("nl") || raw.startsWith("en") || raw.startsWith("de");
}

export function detectLanguage(googleLocale, fallback = "en") {
  const raw = String(googleLocale || "").toLowerCase();
  if (raw.startsWith("nl")) return "nl";
  if (raw.startsWith("en")) return "en";
  if (raw.startsWith("de")) return "de";
  return normalizeLanguage(fallback);
}

export function setLanguage(code) {
  current = normalizeLanguage(code);
  if (typeof document !== "undefined") {
    document.documentElement.lang = current;
  }
}

export function getLanguage() {
  return current;
}

export function getLanguageMeta(code = current) {
  const normalized = normalizeLanguage(code);
  return LANGUAGES.find((item) => item.code === normalized) || LANGUAGES[1];
}

export function languageLabel(code, uiLanguage = current) {
  const normalized = normalizeLanguage(code);
  return LANGUAGE_LABELS[normalizeLanguage(uiLanguage)]?.[normalized]
    || getLanguageMeta(normalized).nativeName;
}
