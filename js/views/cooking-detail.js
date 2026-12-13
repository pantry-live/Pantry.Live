/*
 * Pantry — recipe detail view.
 */

import { categoryLabel, servingsLabel, subcategoryLabel, t } from "../i18n.js";
import { scaleIngredientLine, splitLines } from "../recipe.js";
import { confirmDialog, escapeHtml, icon, toast } from "../ui.js";
import * as store from "../store.js";
import { SERVINGS_MAX, SERVINGS_MIN } from "./cooking-shared.js";

export function renderDetail(recipe, view) {
  const ingredientLines = splitLines(recipe.ingredients);
  const stepLines = splitLines(recipe.steps);

  view.root.innerHTML = `
    <div class="back-row">
      <button class="button button--ghost button--small" type="button" data-action="back">
        ${icon("back")}
        <span>${escapeHtml(t("cooking.backToList"))}</span>
      </button>
    </div>

    <div class="recipe-detail">
      <header class="recipe-detail__header">
        <div class="page-header">
          <h1 class="recipe-detail__title">${escapeHtml(recipe.title)}</h1>
          <div class="page-actions">
            <button class="icon-button" type="button" data-action="share-recipe"
              data-share-id="${escapeHtml(recipe.id)}"
              aria-label="${escapeHtml(t("cooking.shareRecipe"))}">
              ${icon("share")}
            </button>
            <button class="icon-button" type="button" data-action="edit"
              aria-label="${escapeHtml(t("cooking.editRecipe"))}">
              ${icon("edit")}
            </button>
            <button class="icon-button icon-button--danger" type="button" data-action="delete"
              aria-label="${escapeHtml(t("common.delete"))}">
              ${icon("trash")}
            </button>
          </div>
        </div>
        ${recipe.category ? `
          <div class="recipe-detail__meta">
            <span class="badge">${escapeHtml(categoryLabel(recipe.category))}</span>
            ${recipe.subcategory ? `
              <span class="badge">${escapeHtml(subcategoryLabel(recipe.subcategory))}</span>
            ` : ""}
          </div>
        ` : ""}
      </header>

      <div class="recipe-controls">
        <div class="servings">
          <div>
            <div class="servings__label">${escapeHtml(t("cooking.servingsLabel"))}</div>
            <div class="servings__value" data-ref="servings-value">${escapeHtml(servingsLabel(view.state.servings))}</div>
          </div>
          <div class="servings__controls">
            <button class="servings__button" type="button" data-action="decrease"
              aria-label="${escapeHtml(t("cooking.decreaseServings"))}">
              ${icon("minus")}
            </button>
            <button class="servings__button" type="button" data-action="increase"
              aria-label="${escapeHtml(t("cooking.increaseServings"))}">
              ${icon("plus")}
            </button>
          </div>
        </div>

        <div class="cook-toggle">
          <div class="cook-toggle__head">
            <div>
              <div class="cook-toggle__title">${escapeHtml(t("cooking.cookingMode"))}</div>
              <div class="cook-toggle__text">${escapeHtml(t("cooking.cookingModeHint"))}</div>
            </div>
          </div>

          <div class="cook-start">
            <button class="button button--block" type="button" data-action="start-cooking">
              ${icon("play")}
              <span>${escapeHtml(t("cooking.startCooking"))}</span>
            </button>
          </div>
        </div>
      </div>

      <section class="recipe-section">
        <h2 class="section-title">${escapeHtml(t("cooking.ingredientsTitle"))}</h2>
        <ul class="ingredient-list" data-ref="ingredients">
          ${renderIngredients(recipe, view)}
        </ul>
        <p class="scale-note">${escapeHtml(t("cooking.scaleNote"))}</p>
      </section>

      <section class="recipe-section">
        <h2 class="section-title">${escapeHtml(t("cooking.stepsTitle"))}</h2>
        ${stepLines.length ? `
          <ol class="step-list">
            ${stepLines.map((step, index) => `
              <li class="step-list__item">
                <span class="step-list__num">${index + 1}</span>
                <span class="step-list__text">${escapeHtml(step)}</span>
              </li>
            `).join("")}
          </ol>
        ` : `<p class="muted">${escapeHtml(t("cooking.noSteps"))}</p>`}
      </section>

    </div>
  `;

  if (!ingredientLines.length) {
    const list = view.root.querySelector('[data-ref="ingredients"]');
    if (list) list.innerHTML = `<li class="muted">${escapeHtml(t("cooking.noIngredients"))}</li>`;
  }
}

function renderIngredients(recipe, view) {
  const factor = view.state.servings / (Number(recipe.baseServings) || 2);
  const lines = splitLines(recipe.ingredients);

  if (!lines.length) {
    return `<li class="muted">${escapeHtml(t("cooking.noIngredients"))}</li>`;
  }

  return lines.map((line) => (
    `<li>${escapeHtml(scaleIngredientLine(line, factor))}</li>`
  )).join("");
}

export function changeServings(delta, view) {
  const recipe = store.getRecipe(view.state.recipeId);
  if (!recipe) return;

  view.state.servings = Math.min(
    SERVINGS_MAX,
    Math.max(SERVINGS_MIN, view.state.servings + delta)
  );

  const value = view.root.querySelector('[data-ref="servings-value"]');
  if (value) value.textContent = servingsLabel(view.state.servings);

  const list = view.root.querySelector('[data-ref="ingredients"]');
  if (list) list.innerHTML = renderIngredients(recipe, view);
}

export async function deleteRecipe(id, view) {
  const recipe = store.getRecipe(id);
  if (!recipe) return;

  const confirmed = await confirmDialog({
    title: t("cooking.deleteRecipeTitle"),
    message: t("cooking.deleteRecipeText", { title: recipe.title }),
    confirmLabel: t("common.delete"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  if (store.deleteRecipe(id)) {
    toast(t("cooking.recipeDeleted"), "success");
    view.showList();
  } else {
    toast(t("common.error"), "error");
  }
}
