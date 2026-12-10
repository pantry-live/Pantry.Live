/*
 * Pantry — privacy policy loading and modal.
 *
 * The legal text lives in static HTML fragments under /legal so translations
 * can be edited without touching the translation dictionary. Fragments are
 * cached in memory so reopening the modal does not re-fetch them.
 */

import { t } from "./i18n.js";
import { icon, openModal } from "./ui.js";

export const PRIVACY_LANGUAGES = ["en", "nl", "de"];

const DEFAULT_PRIVACY_LANGUAGE = "en";
const policyCache = new Map();

export function normalizePrivacyLanguage(lang) {
  const raw = String(lang || "").toLowerCase();
  if (raw.startsWith("nl")) return "nl";
  if (raw.startsWith("de")) return "de";
  return DEFAULT_PRIVACY_LANGUAGE;
}

export async function loadPrivacyPolicy(lang) {
  const code = normalizePrivacyLanguage(lang);

  if (!policyCache.has(code)) {
    const request = fetch(`./legal/privacy-${code}.html`, {
      credentials: "same-origin"
    }).then((response) => {
      if (!response.ok) {
        throw new Error(`Privacy policy request failed (${response.status}).`);
      }
      return response.text();
    });

    policyCache.set(code, request);
    request.catch(() => policyCache.delete(code));
  }

  return policyCache.get(code);
}

export function openPrivacyModal(lang = DEFAULT_PRIVACY_LANGUAGE, { onClose } = {}) {
  let active = normalizePrivacyLanguage(lang);

  const wrapper = document.createElement("div");
  wrapper.className = "manual privacy";

  const bar = document.createElement("div");
  bar.className = "privacy__bar";

  const title = document.createElement("h2");
  title.className = "privacy__title";
  title.textContent = t("privacy.title");

  const tools = document.createElement("div");
  tools.className = "privacy__tools";

  const switcher = document.createElement("div");
  switcher.className = "privacy__lang";
  switcher.setAttribute("role", "group");
  switcher.setAttribute("aria-label", t("language.label"));

  const buttons = PRIVACY_LANGUAGES.map((code) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = code.toUpperCase();
    button.dataset.privacyLang = code;
    button.addEventListener("click", () => selectLanguage(code));
    switcher.append(button);
    return button;
  });

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "icon-button";
  closeButton.setAttribute("aria-label", t("common.close"));
  closeButton.innerHTML = icon("close");

  tools.append(switcher, closeButton);
  bar.append(title, tools);

  const content = document.createElement("div");
  content.className = "privacy__content";

  wrapper.append(bar, content);

  const modal = openModal({
    title: "",
    body: wrapper,
    actions: [],
    className: "privacy-modal",
    onClose
  });

  modal.modal?.removeAttribute("aria-labelledby");
  modal.modal?.setAttribute("aria-label", t("privacy.title"));

  closeButton.addEventListener("click", () => modal.close());

  let request = 0;

  function showStatus(message) {
    content.innerHTML = "";
    const status = document.createElement("p");
    status.className = "privacy__status";
    status.textContent = message;
    content.append(status);
  }

  async function selectLanguage(code) {
    active = normalizePrivacyLanguage(code);
    content.lang = active;

    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.privacyLang === active));
    }

    const token = ++request;
    showStatus(t("privacy.loading"));

    try {
      const html = await loadPrivacyPolicy(active);
      if (token !== request) return;
      content.innerHTML = html;
    } catch (error) {
      console.error(error);
      if (token !== request) return;
      showStatus(t("common.error"));
    }
  }

  selectLanguage(active);

  return modal;
}
