/*
 * Pantry — shared recipe preview.
 *
 * Used by the Brainstorm paste flow and the Add Recipe paste flow so both show
 * exactly the same preview markup.
 */

import { t } from "./i18n.js";
import { escapeHtml } from "./ui.js";

export function recipeLines(value) {
  const lines = Array.isArray(value)
    ? value.filter((item) => typeof item === "string")
    : [value];

  return lines
    .flatMap((line) => String(line || "").split("\n"))
    .map((line) => line.trim())
    .filter(Boolean);
}

export function renderPreview(recipe) {
  const ingredients = recipeLines(recipe.ingredients);
  const steps = recipeLines(recipe.steps);

  return `
    <section class="prompt-preview" aria-live="polite">
      <h2 class="prompt-preview__title">${escapeHtml(t("brainstorm.previewTitle"))}</h2>
      <div>
        <h3 class="brainstorm-result__title">${escapeHtml(recipe.title)}</h3>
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
    </section>
  `;
}
