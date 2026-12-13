/*
 * Pantry — brainstorm landing screens.
 */

import { escapeHtml, icon } from "../ui.js";
import { openManual } from "../manual.js";
import { renderAiSignIn } from "../ai-auth.js";
import { t } from "../i18n.js";
import { state } from "./brainstorm-state.js";

export function renderModeChoice(root, ctx) {
  state.wizardDraft = null;
  root.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${escapeHtml(t("brainstorm.title"))}</h1>
    </div>

    <section class="brainstorm-card">
      <div class="brainstorm-card__icon" aria-hidden="true">${icon("bulb")}</div>
      <div class="brainstorm-card__body">
        <h2 class="brainstorm-card__title">${escapeHtml(t("brainstorm.builtInAiBtn"))}</h2>
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.builtInAiHint"))}</p>

        <div class="brainstorm-actions">
          <div data-ref="ai-signin"></div>
          <button class="button button--secondary" type="button" data-action="prompt">
            ${escapeHtml(t("brainstorm.useOwnChatBtn"))}
          </button>
        </div>

        <button class="link-button" type="button" data-action="manual">
          ${escapeHtml(t("brainstorm.howItWorks"))}
        </button>
      </div>
    </section>
  `;

  const signInSlot = root.querySelector('[data-ref="ai-signin"]');
  renderAiSignIn(signInSlot).catch(() => {
    if (signInSlot) signInSlot.hidden = true;
  });

  root.querySelector('[data-action="prompt"]')?.addEventListener("click", () => {
    ctx.openWizard(root, undefined, "prompt");
  });

  root.querySelector('[data-action="manual"]')?.addEventListener("click", () => {
    openManual("brainstorm");
  });
}

export function renderReady(root, ctx) {
  state.wizardDraft = null;
  root.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${escapeHtml(t("brainstorm.title"))}</h1>
    </div>

    <section class="brainstorm-card">
      <div class="brainstorm-card__icon" aria-hidden="true">${icon("bulb")}</div>
      <div class="brainstorm-card__body">
        <h2 class="brainstorm-card__title">${escapeHtml(t("brainstorm.readyTitle"))}</h2>
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.readyText"))}</p>

        <div class="brainstorm-actions">
          <button class="button" type="button" data-action="start">
            ${escapeHtml(t("brainstorm.startBtn"))}
          </button>
          <button class="button button--secondary" type="button" data-action="prompt">
            ${escapeHtml(t("brainstorm.useOwnChatBtn"))}
          </button>
        </div>

        <button class="link-button" type="button" data-action="manual">
          ${escapeHtml(t("brainstorm.howItWorks"))}
        </button>
      </div>
    </section>
  `;

  root.querySelector('[data-action="start"]')?.addEventListener("click", () => {
    ctx.openWizard(root, undefined, "AI");
  });

  root.querySelector('[data-action="prompt"]')?.addEventListener("click", () => {
    ctx.openWizard(root, undefined, "prompt");
  });

  root.querySelector('[data-action="manual"]')?.addEventListener("click", () => {
    openManual("brainstorm");
  });
}
