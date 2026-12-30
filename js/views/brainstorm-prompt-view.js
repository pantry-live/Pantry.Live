/*
 * Pantry — "use your own AI chat" prompt view.
 */

import { resolveRecipeCategory, t } from "../i18n.js";
import { escapeHtml, icon, toast } from "../ui.js";
import { parseRecipeText } from "../importer.js";
import { buildChatPrompt, stripCodeFences } from "../brainstorm-prompt.js";
import { renderPreview } from "../recipe-preview.js";
import * as store from "../store.js";
import { state, stopRetryTimer } from "./brainstorm-state.js";

export function renderPrompt(root, answers, ctx) {
  stopRetryTimer();
  state.pendingReauthAnswers = null;

  const prompt = buildChatPrompt(answers, store.getCategories(), store.getSettings().units, store.getSettings().language);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="wizard__progress">${escapeHtml(t("brainstorm.promptEyebrow"))}</p>
        <h1 class="page-title" tabindex="-1" data-ref="title">
          ${escapeHtml(t("brainstorm.promptTitle"))}
        </h1>
      </div>
      <button class="icon-button" type="button" data-action="exit"
              aria-label="${escapeHtml(t("common.close"))}">
        ${icon("close")}
      </button>
    </div>

    <section class="brainstorm-card">
      <div class="brainstorm-card__body">
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.promptExplain"))}</p>

        <div class="prompt-box">
          <div class="prompt-box__actions">
            <button class="button" type="button" data-action="copy" data-ref="copy-button">
              ${escapeHtml(t("brainstorm.copyBtn"))}
            </button>
          </div>
        </div>

        <label class="field">
          <span class="field__label">${escapeHtml(t("brainstorm.pasteLabel"))}</span>
          <textarea class="textarea textarea--short" data-ref="paste" rows="4"
            placeholder="${escapeHtml(t("brainstorm.pastePlaceholder"))}"></textarea>
        </label>

        <p class="form-error" data-ref="error" role="alert" hidden></p>

        <div data-ref="preview">
          <section class="prompt-preview prompt-preview--empty">
            <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.previewEmpty"))}</p>
          </section>
        </div>

        <div class="brainstorm-actions brainstorm-actions--split">
          <button class="button" type="button" data-action="save" disabled>
            ${escapeHtml(t("brainstorm.saveBtn"))}
          </button>
          <div class="brainstorm-actions">
            <button class="button button--secondary" type="button" data-action="change">
              ${escapeHtml(t("brainstorm.changeAnswers"))}
            </button>
            <button class="button button--ghost" type="button" data-action="start-over">
              ${escapeHtml(t("brainstorm.startOverBtn"))}
            </button>
          </div>
        </div>
      </div>
    </section>
  `;

  const paste = root.querySelector('[data-ref="paste"]');
  const preview = root.querySelector('[data-ref="preview"]');
  const error = root.querySelector('[data-ref="error"]');
  const saveButton = root.querySelector('[data-action="save"]');
  const copyButton = root.querySelector('[data-ref="copy-button"]');
  let copyStatusTimer = 0;

  const showCopyStatus = (message, isError = false) => {
    if (!copyButton) return;

    window.clearTimeout(copyStatusTimer);
    copyButton.textContent = message;
    copyButton.classList.toggle("button--danger", isError);

    copyStatusTimer = window.setTimeout(() => {
      copyButton.textContent = t("brainstorm.copyBtn");
      copyButton.classList.remove("button--danger");
    }, 2000);
  };

  const updatePreview = () => {
    const raw = String(paste?.value || "").trim();

    if (!raw) {
      preview.innerHTML = `
        <section class="prompt-preview prompt-preview--empty">
          <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.previewEmpty"))}</p>
        </section>
      `;
      saveButton.disabled = true;
      error.hidden = true;
      return;
    }

    const recipe = parseRecipeText(stripCodeFences(raw));
    const valid = Boolean(recipe.title.trim());

    preview.innerHTML = valid
      ? renderPreview(recipe)
      : `
        <section class="prompt-preview prompt-preview--empty">
          <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.previewEmpty"))}</p>
        </section>
      `;
    saveButton.disabled = !valid;
    error.textContent = t("brainstorm.missingTitle");
    error.hidden = valid;
  };

  paste?.addEventListener("input", updatePreview);

  root.querySelector('[data-action="copy"]')?.addEventListener("click", async () => {
    const copied = await copyPrompt(prompt);
    showCopyStatus(t(copied ? "brainstorm.copied" : "brainstorm.copyFailed"), !copied);
  });

  saveButton?.addEventListener("click", () => {
    savePromptRecipe(root, answers, saveButton, ctx);
  });

  root.querySelector('[data-action="change"]')?.addEventListener("click", () => {
    ctx.openWizard(root, answers, "prompt");
  });

  root.querySelectorAll('[data-action="start-over"], [data-action="exit"]').forEach((button) => {
    button.addEventListener("click", () => {
      ctx.renderHome(root);
    });
  });

  window.requestAnimationFrame(() => {
    root.querySelector('[data-ref="title"]')?.focus();
  });
}

async function copyPrompt(prompt) {
  try {
    await navigator.clipboard.writeText(prompt);
    return true;
  } catch {
    return false;
  }
}

function savePromptRecipe(root, answers, button, ctx) {
  if (button?.disabled) return;
  if (button) button.disabled = true;

  const paste = root.querySelector('[data-ref="paste"]');
  const recipe = parseRecipeText(stripCodeFences(paste?.value || ""));

  if (!recipe.title.trim()) {
    if (button) button.disabled = false;
    toast(t("brainstorm.missingTitle"), "error");
    return;
  }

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
  ctx.renderHome(root);
}
