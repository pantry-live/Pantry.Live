/*
 * Pantry — brainstorm generation states (loading, error, result).
 */

import { getLanguageMeta, resolveRecipeCategory, t } from "../i18n.js";
import { escapeHtml, icon, toast } from "../ui.js";
import { recipeLines } from "../recipe-preview.js";
import { renderAiSignIn } from "../ai-auth.js";
import { getErrorAction, nextDailyReset } from "../brainstorm-errors.js";
import * as store from "../store.js";
import { state, stopRetryTimer } from "./brainstorm-state.js";

export function renderLoading(root, controller, ctx) {
  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="wizard__progress">${escapeHtml(t("brainstorm.resultEyebrow"))}</p>
        <h1 class="page-title" tabindex="-1" data-ref="title">
          ${escapeHtml(t("brainstorm.generatingTitle"))}
        </h1>
      </div>
      <button class="icon-button" type="button" data-action="exit"
              aria-label="${escapeHtml(t("common.close"))}">
        ${icon("close")}
      </button>
    </div>

    <section class="brainstorm-card brainstorm-loading" role="status" aria-busy="true">
      <div class="spinner" aria-hidden="true"></div>
      <p class="brainstorm-loading__text">${escapeHtml(t("brainstorm.generatingText"))}</p>
    </section>
  `;

  root.querySelector('[data-action="exit"]')?.addEventListener("click", () => {
    controller.abort();
    if (state.activeController === controller) state.activeController = null;
    ctx.renderHome(root);
  });

  window.requestAnimationFrame(() => {
    root.querySelector('[data-ref="title"]')?.focus();
  });
}

export function formatResetMoment(timestamp) {
  const locale = getLanguageMeta().locale;
  const date = new Date(timestamp);
  const dateText = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long"
  }).format(date);
  const timeText = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);

  return t("brainstorm.errorRateLimitReset", { date: dateText, time: timeText });
}

function startRetryCountdown(root, seconds) {
  const button = root.querySelector('[data-action="retry"]');
  const note = root.querySelector('[data-ref="retry-wait"]');
  const status = root.querySelector('[data-ref="retry-status"]');
  if (!button || !note) return;

  let remaining = seconds;

  const update = () => {
    if (!root.isConnected) {
      stopRetryTimer();
      return;
    }

    if (remaining <= 0) {
      stopRetryTimer();
      button.disabled = false;
      note.textContent = t("brainstorm.retryReady");
      if (status) status.textContent = t("brainstorm.retryReady");
      return;
    }

    note.textContent = t("brainstorm.retryCountdown", { seconds: remaining });
    remaining -= 1;
  };

  update();
  state.retryTimer = window.setInterval(update, 1000);
}

export function renderGenerationError(root, answers, error, ctx) {
  stopRetryTimer();

  const action = getErrorAction(error?.code);
  state.pendingReauthAnswers = action.action === "reauth" ? answers : null;

  const showOwnChat = action.action === "none";
  const showChange = action.action === "reauth"
    || action.action === "retry"
    || action.action === "wait";

  let primaryAction = "";
  if (action.action === "reauth") {
    primaryAction = '<div data-ref="ai-signin"></div>';
  } else if (action.action === "retry" || action.action === "wait") {
    primaryAction = `
      <button class="button" type="button" data-action="retry"
        ${action.action === "wait" ? "disabled" : ""}>
        ${escapeHtml(t("brainstorm.tryAgain"))}
      </button>
    `;
  } else if (action.action === "change") {
    primaryAction = `
      <button class="button" type="button" data-action="change">
        ${escapeHtml(t("brainstorm.changeAnswers"))}
      </button>
    `;
  }

  const secondaryAction = showOwnChat
    ? `
      <button class="button button--secondary" type="button" data-action="own-chat">
        ${escapeHtml(t("brainstorm.useOwnChatBtn"))}
      </button>
    `
    : showChange
      ? `
        <button class="button button--secondary" type="button" data-action="change">
          ${escapeHtml(t("brainstorm.changeAnswers"))}
        </button>
      `
      : "";

  const resetNote = action.showReset
    ? `<p class="brainstorm-note">${escapeHtml(formatResetMoment(nextDailyReset()))}</p>`
    : "";

  const reauthHint = action.action === "reauth"
    ? `<p class="brainstorm-note">${escapeHtml(t("brainstorm.reauthHint"))}</p>`
    : "";

  const waitNote = action.action === "wait"
    ? `
      <p class="brainstorm-note" data-ref="retry-wait" aria-hidden="true">
        ${escapeHtml(t("brainstorm.retryCountdown", { seconds: action.waitSeconds }))}
      </p>
      <p class="visually-hidden" data-ref="retry-status" role="status" aria-live="polite">
        ${escapeHtml(t("brainstorm.retryCountdown", { seconds: action.waitSeconds }))}
      </p>
    `
    : "";

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="wizard__progress">${escapeHtml(t("brainstorm.resultEyebrow"))}</p>
        <h1 class="page-title" tabindex="-1" data-ref="title">
          ${escapeHtml(t("brainstorm.errorTitle"))}
        </h1>
      </div>
    </div>

    <section class="brainstorm-card brainstorm-error" role="alert">
      <div class="brainstorm-card__body">
        <h2 class="brainstorm-card__title">${escapeHtml(t("brainstorm.errorTitle"))}</h2>
        <p class="brainstorm-card__text">${escapeHtml(t(action.messageKey))}</p>
        ${resetNote}
        ${reauthHint}

        <div class="brainstorm-actions">
          ${primaryAction}
          ${secondaryAction}
        </div>

        ${waitNote}
      </div>
    </section>
  `;

  root.querySelector('[data-action="change"]')?.addEventListener("click", () => {
    ctx.openWizard(root, answers, "AI");
  });

  if (action.action === "reauth") {
    const signInSlot = root.querySelector('[data-ref="ai-signin"]');
    renderAiSignIn(signInSlot).catch(() => {
      if (signInSlot) signInSlot.hidden = true;
    });
  } else if (action.action === "retry" || action.action === "wait") {
    root.querySelector('[data-action="retry"]')?.addEventListener("click", () => {
      ctx.runGeneration(root, answers);
    });

    if (action.action === "wait") startRetryCountdown(root, action.waitSeconds);
  } else if (action.action === "none") {
    root.querySelector('[data-action="own-chat"]')?.addEventListener("click", () => {
      ctx.renderPrompt(root, answers);
    });
  }

  window.requestAnimationFrame(() => {
    root.querySelector('[data-ref="title"]')?.focus();
  });
}

export function renderResult(root, answers, recipe, ctx) {
  const ingredients = recipeLines(recipe.ingredients);
  const steps = recipeLines(recipe.steps);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="wizard__progress">${escapeHtml(t("brainstorm.resultEyebrow"))}</p>
        <h1 class="page-title" tabindex="-1" data-ref="title">
          ${escapeHtml(t("brainstorm.resultTitle"))}
        </h1>
      </div>
      <button class="icon-button" type="button" data-action="reject"
              aria-label="${escapeHtml(t("brainstorm.rejectBtn"))}">
        ${icon("close")}
      </button>
    </div>

    <section class="brainstorm-card brainstorm-result">
      <div class="brainstorm-card__body">
        <div>
          <h2 class="brainstorm-result__title">${escapeHtml(recipe.title)}</h2>
        </div>

        <div class="brainstorm-result__section">
          <h3 class="brainstorm-result__heading">${escapeHtml(t("brainstorm.ingredientsLabel"))}</h3>
          <ul class="brainstorm-result__list">
            ${ingredients.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
          </ul>
        </div>

        <div class="brainstorm-result__section">
          <h3 class="brainstorm-result__heading">${escapeHtml(t("brainstorm.stepsLabel"))}</h3>
          <ol class="brainstorm-result__list">
            ${steps.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
          </ol>
        </div>

        <div class="brainstorm-actions brainstorm-result__actions">
          <button class="button" type="button" data-action="add">
            ${escapeHtml(t("brainstorm.addBtn"))}
          </button>
          <button class="button button--secondary" type="button" data-action="retry">
            ${escapeHtml(t("brainstorm.retryInputBtn"))}
          </button>
          <button class="button button--ghost" type="button" data-action="reject">
            ${escapeHtml(t("brainstorm.rejectBtn"))}
          </button>
        </div>
      </div>
    </section>
  `;

  root.querySelector('[data-action="add"]')?.addEventListener("click", (event) => {
    addRecipeToPantry(root, recipe, answers, event.currentTarget, ctx);
  });

  root.querySelector('[data-action="retry"]')?.addEventListener("click", () => {
    state.pendingResult = null;
    ctx.openWizard(root, answers, "AI");
  });

  root.querySelectorAll('[data-action="reject"]').forEach((button) => {
    button.addEventListener("click", () => {
      state.pendingResult = null;
      ctx.renderHome(root);
    });
  });

  window.requestAnimationFrame(() => {
    root.querySelector('[data-ref="title"]')?.focus();
  });
}

function addRecipeToPantry(root, recipe, answers, button, ctx) {
  if (button?.disabled) return;
  if (button) button.disabled = true;

  const category = resolveRecipeCategory(answers?.mealType);

  let saved = null;
  try {
    saved = store.addRecipe({
      title: recipe.title,
      category,
      subcategory: "",
      ingredients: recipe.ingredients,
      steps: recipe.steps
    });
  } catch (error) {
    if (button) button.disabled = false;
    toast(t(error?.code === "data_too_large" ? "errors.dataTooLarge" : "brainstorm.saveFailedToast"), "error");
    return;
  }

  if (!saved) {
    if (button) button.disabled = false;
    toast(t("brainstorm.saveFailedToast"), "error");
    return;
  }

  toast(t("brainstorm.addedToast"), "success");
  state.pendingResult = null;
  ctx.renderHome(root);
}
