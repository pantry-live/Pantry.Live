/*
 * Pantry — recipe add/edit form, including the paste-import panel.
 */

import { parseRecipeText } from "../importer.js";
import { stripCodeFences } from "../brainstorm-prompt.js";
import { renderPreview } from "../recipe-preview.js";
import {
  CATEGORY_FALLBACK,
  CATEGORY_KEYS,
  categoryLabel,
  migrateCategory,
  resolveFormCategory,
  resolveFormSubcategory,
  servingsLabel,
  subcategoryKeys,
  subcategoryLabel,
  t,
  toggleFormSubcategory
} from "../i18n.js";
import { escapeHtml, icon, toast } from "../ui.js";
import * as store from "../store.js";
import { SERVINGS_MAX, SERVINGS_MIN } from "./cooking-shared.js";

export function categoryOptions(selected) {
  return CATEGORY_KEYS.map((key) => `
    <option value="${key}" ${key === selected ? "selected" : ""}>${escapeHtml(categoryLabel(key))}</option>
  `).join("");
}

export function subcategoryOptions(category, selected = "") {
  const keys = subcategoryKeys(category);
  const chosen = keys.includes(selected) ? selected : "";
  return `
    <option value="">${escapeHtml(t("cooking.noSubcategory"))}</option>
    ${keys.map((key) => `
      <option value="${key}" ${key === chosen ? "selected" : ""}>${escapeHtml(subcategoryLabel(key))}</option>
    `).join("")}
  `;
}

export function togglePastePanel(view) {
  const form = view.root?.querySelector('[data-form="recipe"]');
  const panel = form?.querySelector('[data-ref="paste-panel"]');
  const toggle = form?.querySelector('[data-action="toggle-paste"]');
  if (!panel) return;

  const open = panel.hidden;
  panel.hidden = !open;
  toggle?.setAttribute("aria-expanded", open ? "true" : "false");

  if (open) {
    const input = panel.querySelector('[data-ref="paste-input"]');
    window.requestAnimationFrame(() => input?.focus());
  }
}

export function clearPasteInput(view) {
  const form = view.root?.querySelector('[data-form="recipe"]');
  const input = form?.querySelector('[data-ref="paste-input"]');
  if (!input) return;

  input.value = "";
  updatePastePreview(view);
  input.focus();
}

function emptyPastePreview() {
  return `
    <section class="prompt-preview prompt-preview--empty">
      <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.previewEmpty"))}</p>
    </section>
  `;
}

export function updatePastePreview(view) {
  const form = view.root?.querySelector('[data-form="recipe"]');
  if (!form) return;

  const input = form.querySelector('[data-ref="paste-input"]');
  const preview = form.querySelector('[data-ref="paste-preview"]');
  const error = form.querySelector('[data-ref="paste-error"]');
  const addButton = form.querySelector('[data-action="add-paste"]');
  const raw = String(input?.value || "").trim();

  if (!raw) {
    if (preview) preview.innerHTML = emptyPastePreview();
    if (addButton) addButton.disabled = true;
    if (error) error.hidden = true;
    return;
  }

  const recipe = parseRecipeText(stripCodeFences(raw));
  const valid = Boolean(recipe.title.trim());

  if (preview) preview.innerHTML = valid ? renderPreview(recipe) : emptyPastePreview();
  if (addButton) addButton.disabled = !valid;
  if (error) {
    error.textContent = t("brainstorm.missingTitle");
    error.hidden = valid;
  }
}

export function addPastedRecipe(view) {
  const form = view.root?.querySelector('[data-form="recipe"]');
  if (!form) return;

  const input = form.querySelector('[data-ref="paste-input"]');
  const button = form.querySelector('[data-action="add-paste"]');
  if (button?.disabled) return;

  const recipe = parseRecipeText(stripCodeFences(input?.value || ""));
  if (!recipe.title.trim()) {
    updatePastePreview(view);
    input?.focus();
    return;
  }

  if (button) button.disabled = true;

  const category = migrateCategory(recipe.category);
  const validCategory = CATEGORY_KEYS.includes(category);

  let saved = null;
  try {
    saved = store.addRecipe({
      title: recipe.title,
      category: validCategory ? category : CATEGORY_FALLBACK,
      subcategory: validCategory ? resolveFormSubcategory(category, recipe.subcategory) : "",
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      baseServings: parseInt(recipe.servings, 10) || undefined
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
  view.showDetail(saved.id);
}

export function renderForm(recipe, view) {
  const isEditing = Boolean(recipe);
  const categoryValue = resolveFormCategory(recipe?.category);
  const subcategoryValue = resolveFormSubcategory(categoryValue, recipe?.subcategory);

  const importActions = isEditing ? "" : `
    <div class="brainstorm-actions recipe-import-actions">
      <button class="button button--small" type="button" data-action="use-brainstorm"
        aria-label="${escapeHtml(t("cooking.useBrainstorm"))}" title="${escapeHtml(t("cooking.useBrainstorm"))}">
        ${icon("bulb")}
      </button>
      <button class="button button--small" type="button"
        data-action="toggle-paste" aria-expanded="false" aria-controls="recipe-paste-panel"
        aria-label="${escapeHtml(t("cooking.pasteRecipe"))}" title="${escapeHtml(t("cooking.pasteRecipe"))}">
        ${icon("paste")}
      </button>
      <button class="button button--small" type="button" data-action="upload-recipe" disabled
        aria-label="${escapeHtml(t("cooking.uploadPicture"))}" title="${escapeHtml(t("cooking.uploadPicture"))}">
        ${icon("upload")}
      </button>
    </div>

    <section class="field" id="recipe-paste-panel" data-ref="paste-panel" hidden>
      <div class="field__label-row">
        <label class="field__label" for="recipe-paste">${escapeHtml(t("cooking.pasteRecipeLabel"))}</label>
        <button class="button button--ghost button--small" type="button" data-action="clear-paste">
          ${escapeHtml(t("cooking.clearPaste"))}
        </button>
      </div>
      <textarea class="textarea textarea--short" id="recipe-paste" data-ref="paste-input" rows="4"
        placeholder="${escapeHtml(t("cooking.pasteRecipePlaceholder"))}"></textarea>
      <p class="form-error" data-ref="paste-error" role="alert" hidden></p>
      <div data-ref="paste-preview">
        ${emptyPastePreview()}
      </div>
      <div class="brainstorm-actions">
        <button class="button button--small" type="button" data-action="add-paste" disabled>
          ${escapeHtml(t("brainstorm.addBtn"))}
        </button>
      </div>
    </section>
  `;

  view.root.innerHTML = `
    <div class="back-row">
      <button class="button button--ghost button--small" type="button" data-action="cancel-form">
        ${icon("back")}
        <span>${escapeHtml(t("common.back"))}</span>
      </button>
    </div>

    <div class="page-header">
      <h1 class="page-title">
        ${escapeHtml(isEditing ? t("cooking.editRecipe") : t("cooking.newRecipe"))}
      </h1>
    </div>

    <form class="form" data-form="recipe" novalidate>
      ${importActions}
      <div class="field">
        <label class="field__label" for="recipe-title">${escapeHtml(t("cooking.titleLabel"))}</label>
        <input class="input" type="text" id="recipe-title" name="title"
          value="${escapeHtml(recipe?.title || "")}"
          placeholder="${escapeHtml(t("cooking.titlePlaceholder"))}"
          autocomplete="off">
      </div>

      <div class="field">
        <span class="field__label">${escapeHtml(t("cooking.categoryLabel"))}</span>
        <div class="chips" role="group" aria-label="${escapeHtml(t("cooking.categoryLabel"))}">
          ${CATEGORY_KEYS.map((key) => {
            const active = key === categoryValue;
            return `
              <button class="chip${active ? " is-active" : ""}" type="button"
                data-form-category="${key}"
                aria-pressed="${active ? "true" : "false"}">
                ${escapeHtml(categoryLabel(key))}
              </button>
            `;
          }).join("")}
        </div>
        <input type="hidden" name="category" value="${categoryValue}">
      </div>

      <div class="field">
        <span class="field__label">${escapeHtml(t("cooking.subcategoryLabel"))}</span>
        <div class="chips" data-ref="form-subcategories"
          role="group" aria-label="${escapeHtml(t("cooking.subcategoryLabel"))}">
          ${formSubcategoryChips(categoryValue, subcategoryValue)}
        </div>
        <input type="hidden" name="subcategory" value="${subcategoryValue}">
      </div>

      <div class="field">
        <span class="field__label">${escapeHtml(t("cooking.servingsLabel"))}</span>
        <div class="stepper">
          <button class="stepper__button" type="button" data-action="form-servings-decrease"
            aria-label="${escapeHtml(t("cooking.decreaseServings"))}">
            ${icon("minus")}
          </button>
          <span class="stepper__value" data-ref="form-servings-value" aria-live="polite">
            ${escapeHtml(servingsLabel(recipe?.baseServings || 2))}
          </span>
          <button class="stepper__button" type="button" data-action="form-servings-increase"
            aria-label="${escapeHtml(t("cooking.increaseServings"))}">
            ${icon("plus")}
          </button>
        </div>
        <p class="field__hint">${escapeHtml(t("cooking.servingsHint"))}</p>
        <input type="hidden" name="baseServings" value="${recipe?.baseServings || 2}">
      </div>

      <div class="field">
        <label class="field__label" for="recipe-ingredients">${escapeHtml(t("cooking.ingredientsLabel"))}</label>
        <textarea class="textarea" id="recipe-ingredients" name="ingredients"
          placeholder="${escapeHtml(t("cooking.ingredientsPlaceholder"))}">${escapeHtml(recipe?.ingredients || "")}</textarea>
        <p class="field__hint">${escapeHtml(t("cooking.ingredientsHint"))}</p>
      </div>

      <div class="field">
        <label class="field__label" for="recipe-steps">${escapeHtml(t("cooking.stepsLabel"))}</label>
        <textarea class="textarea" id="recipe-steps" name="steps"
          placeholder="${escapeHtml(t("cooking.stepsPlaceholder"))}">${escapeHtml(recipe?.steps || "")}</textarea>
        <p class="field__hint">${escapeHtml(t("cooking.stepsHint"))}</p>
      </div>

      <p class="field__hint text-danger" data-ref="form-error" role="alert" hidden></p>

      <div class="form-actions">
        <button class="button button--secondary" type="button" data-action="cancel-form">
          ${escapeHtml(t("common.cancel"))}
        </button>
        <button class="button" type="submit">
          ${escapeHtml(t("cooking.saveRecipe"))}
        </button>
      </div>
    </form>
  `;

  window.requestAnimationFrame(() => {
    view.root.querySelector("#recipe-title")?.focus();
  });
}

export function changeFormServings(delta, view) {
  const form = view.root?.querySelector('[data-form="recipe"]');
  if (!form) return;

  const current = Number(form.elements.baseServings.value) || 2;
  const next = Math.min(SERVINGS_MAX, Math.max(SERVINGS_MIN, current + delta));
  form.elements.baseServings.value = String(next);

  const label = form.querySelector('[data-ref="form-servings-value"]');
  if (label) label.textContent = servingsLabel(next);
}

export function saveRecipeForm(form, view) {
  const elements = form.elements;
  const title = String(elements.title.value || "").trim();
  const ingredients = String(elements.ingredients.value || "");
  const steps = String(elements.steps.value || "");
  const errorElement = view.root.querySelector('[data-ref="form-error"]');

  const showError = (message, field) => {
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.hidden = false;
    }
    field?.focus();
  };

  if (!title) {
    showError(t("cooking.titleRequired"), elements.title);
    return;
  }

  const finalCategory = resolveFormCategory(elements.category.value);
  const finalSubcategory = resolveFormSubcategory(
    finalCategory,
    elements.subcategory.value
  );

  if (errorElement) {
    errorElement.hidden = true;
    errorElement.textContent = "";
  }

  const fields = {
    title,
    category: finalCategory,
    subcategory: finalSubcategory,
    ingredients,
    steps,
    baseServings: elements.baseServings.value
  };

  const wasEditing = Boolean(view.state.recipeId);
  let recipe = null;
  try {
    recipe = wasEditing
      ? store.updateRecipe(view.state.recipeId, fields)
      : store.addRecipe(fields);
  } catch (error) {
    showError(t(error?.code === "data_too_large" ? "errors.dataTooLarge" : "common.error"), elements.title);
    return;
  }

  if (!recipe) {
    showError(t("common.error"), elements.title);
    return;
  }

  toast(
    wasEditing ? t("cooking.recipeUpdated") : t("cooking.recipeSaved"),
    "success"
  );
  view.showDetail(recipe.id);
}

export function selectFormCategoryChip(value, view) {
  const form = view.root.querySelector('[data-form="recipe"]');
  if (!form) return;

  const category = resolveFormCategory(value);
  form.elements.category.value = category;
  form.elements.subcategory.value = resolveFormSubcategory(
    category,
    form.elements.subcategory.value
  );

  paintFormCategoryChips(form, category);
  paintFormSubcategoryChips(form, category, form.elements.subcategory.value);
}

export function toggleFormSubcategoryChip(value, view) {
  const form = view.root.querySelector('[data-form="recipe"]');
  if (!form) return;

  const category = form.elements.category.value;
  form.elements.subcategory.value = toggleFormSubcategory(
    category,
    form.elements.subcategory.value,
    value
  );
  paintFormSubcategoryChips(form, category, form.elements.subcategory.value);
}

function paintFormCategoryChips(form, selected) {
  form.querySelectorAll("[data-form-category]").forEach((button) => {
    const active = button.dataset.formCategory === selected;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function paintFormSubcategoryChips(form, category, selected) {
  const row = form.querySelector('[data-ref="form-subcategories"]');
  if (row) row.innerHTML = formSubcategoryChips(category, selected);
}

export function formSubcategoryChips(category, selected) {
  return subcategoryKeys(category).map((key) => {
    const active = key === selected;
    return `
      <button class="chip${active ? " is-active" : ""}" type="button"
        data-form-subcategory="${key}"
        aria-pressed="${active ? "true" : "false"}">
        ${escapeHtml(subcategoryLabel(key))}
      </button>
    `;
  }).join("");
}
