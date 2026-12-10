/*
 * Pantry — settings, manual, language, and tutorial.
 */

import { getLanguage, LANGUAGES, t } from "../i18n.js";
import { escapeHtml, icon, toast } from "../ui.js";
import { openManual } from "../manual.js";
import { openPrivacyModal } from "../legal-loader.js";
import * as store from "../store.js";

export function render(root, ctx) {
  ctx.setBack(() => ctx.openScreen("profile"));

  const language = store.getSettings().language || "en";
  const units = store.getSettings().units || "metric";

  root.innerHTML = `
    <div class="page-header">
      <div class="page-header__leading">
        <button class="icon-button icon-button--small" type="button" data-action="back"
          aria-label="${escapeHtml(t("common.back"))}">
          ${icon("back")}
        </button>
        <h1 class="page-title">${escapeHtml(t("settings.title"))}</h1>
      </div>
    </div>

    <div class="settings">
      <section class="settings-card" aria-label="${escapeHtml(t("settings.language"))}">
        <div class="settings-row">
          <div class="settings-row__text">
            <div class="settings-row__title">${escapeHtml(t("settings.language"))}</div>
          </div>
          <div class="settings-row__control">
            <label class="visually-hidden" for="settings-language">
              ${escapeHtml(t("settings.language"))}
            </label>
            <select class="select" id="settings-language" data-ref="language">
              ${LANGUAGES.map((option) => `
                <option value="${option.code}" ${option.code === language ? "selected" : ""}>
                  ${escapeHtml(option.nativeName)}
                </option>
              `).join("")}
            </select>
          </div>
        </div>
      </section>

      <section class="settings-card" aria-label="${escapeHtml(t("settings.units"))}">
        <div class="settings-row">
          <div class="settings-row__text">
            <div class="settings-row__title">${escapeHtml(t("settings.units"))}</div>
          </div>
          <div class="settings-row__control">
            <label class="visually-hidden" for="settings-units">
              ${escapeHtml(t("settings.units"))}
            </label>
            <select class="select" id="settings-units" data-ref="units">
              <option value="metric" ${units === "metric" ? "selected" : ""}>
                ${escapeHtml(t("settings.unitsMetric"))}
              </option>
              <option value="us" ${units === "us" ? "selected" : ""}>
                ${escapeHtml(t("settings.unitsUs"))}
              </option>
            </select>
          </div>
        </div>
        <div class="settings-row__desc">${escapeHtml(t("settings.unitsHint"))}</div>
      </section>

      <div class="settings-tiles">
        <button class="settings-tile" type="button" data-action="tutorial">
          <span class="settings-tile__icon" aria-hidden="true">${icon("play")}</span>
          <span class="settings-tile__title">${escapeHtml(t("settings.tutorial"))}</span>
          <span class="settings-tile__desc">${escapeHtml(t("settings.tutorialHint"))}</span>
        </button>
        <button class="settings-tile" type="button" data-action="manual">
          <span class="settings-tile__icon" aria-hidden="true">${icon("book")}</span>
          <span class="settings-tile__title">${escapeHtml(t("settings.manual"))}</span>
          <span class="settings-tile__desc">${escapeHtml(t("settings.manualHint"))}</span>
        </button>
      </div>

      <section class="settings-card" aria-label="${escapeHtml(t("settings.about"))}">
        <div class="settings-row">
          <div class="settings-row__text">
            <div class="settings-row__title">${escapeHtml(t("settings.about"))}</div>
            <div class="settings-row__desc">${escapeHtml(t("settings.version"))}</div>
          </div>
          <div class="settings-row__desc">${escapeHtml(t("settings.dataLocation"))}</div>
        </div>
        <div class="settings-row__desc">
          <button class="privacy-inline-link" type="button" data-action="privacy">
            ${escapeHtml(t("privacy.openFullPolicy"))}
          </button>
        </div>
      </section>
    </div>
  `;

  root.querySelector('[data-ref="language"]')?.addEventListener("change", (event) => {
    store.setLanguage(event.target.value);
    ctx.updateChrome();
    ctx.rerender();
    toast(t("settings.languageChanged"), "success");
  });

  root.querySelector('[data-ref="units"]')?.addEventListener("change", (event) => {
    store.setUnits(event.target.value);
    toast(t("settings.unitsChanged"), "success");
  });

  root.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;

    if (action === "back") {
      ctx.openScreen("profile");
    } else if (action === "tutorial") {
      ctx.showTutorial();
    } else if (action === "manual") {
      openManual();
    } else if (action === "privacy") {
      openPrivacyModal(getLanguage());
    }
  });
}
