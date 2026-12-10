/*
 * Pantry — standalone privacy.html controller.
 *
 * Picks the visitor's language from the ?lang= parameter, their saved app
 * setting, or the browser, then renders the matching static legal fragment.
 */

import { normalizeLanguage, setLanguage, t } from "./i18n.js";
import { loadPrivacyPolicy, PRIVACY_LANGUAGES } from "./legal-loader.js";

const GUEST_KEY = "pantry.guest.v1";

const content = document.getElementById("privacy-content");
const switcher = document.querySelector("[data-privacy-lang-switch]");
const backLink = document.querySelector("[data-privacy-back]");
const params = new URLSearchParams(window.location.search);

let active = detectLanguage();
let request = 0;

function readSavedLanguage() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return "";
    const data = JSON.parse(raw);
    return data?.settings?.language || "";
  } catch {
    return "";
  }
}

function detectLanguage() {
  const query = params.get("lang");
  if (query) return normalizeLanguage(query);

  const saved = readSavedLanguage();
  if (saved) return normalizeLanguage(saved);

  return normalizeLanguage(navigator.language);
}

function showStatus(message) {
  if (!content) return;
  content.innerHTML = "";
  const status = document.createElement("p");
  status.className = "privacy-page__status";
  status.textContent = message;
  content.append(status);
}

function updateSwitcher(code) {
  if (!switcher) return;
  for (const button of switcher.querySelectorAll("[data-privacy-lang]")) {
    button.setAttribute("aria-pressed", String(button.dataset.privacyLang === code));
  }
}

function updateChrome(code) {
  setLanguage(code);
  document.documentElement.lang = code;
  document.title = `${t("privacy.title")} · Pantry`;
  backLink?.replaceChildren(document.createTextNode(t("privacy.backToApp")));
  switcher?.setAttribute("aria-label", t("language.label"));
  updateSwitcher(code);
}

async function render(code) {
  if (!content) return;
  const token = ++request;
  content.setAttribute("aria-busy", "true");
  showStatus(t("privacy.loading"));

  try {
    const html = await loadPrivacyPolicy(code);
    if (token !== request) return;
    content.innerHTML = html;
  } catch (error) {
    console.error(error);
    if (token !== request) return;
    showStatus(t("common.error"));
  } finally {
    if (token === request) content.removeAttribute("aria-busy");
  }
}

function applyLanguage(code, { updateUrl = false } = {}) {
  active = normalizeLanguage(code);
  updateChrome(active);

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", active);
    window.history.replaceState(null, "", url);
  }

  render(active);
}

switcher?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-privacy-lang]");
  if (!button) return;

  const code = normalizeLanguage(button.dataset.privacyLang);
  if (code === active) return;
  applyLanguage(code, { updateUrl: true });
});

if (!PRIVACY_LANGUAGES.includes(active)) active = "en";

applyLanguage(active, { updateUrl: Boolean(params.get("lang")) });
