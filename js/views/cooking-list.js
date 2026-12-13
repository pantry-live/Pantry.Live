/*
 * Pantry — recipe list, search, filters, selection, and bulk actions.
 */

import {
  CATEGORY_FALLBACK,
  CATEGORY_KEYS,
  categoryLabel,
  getLanguageMeta,
  resolveFormCategory,
  resolveFormSubcategory,
  subcategoryKeys,
  subcategoryLabel,
  t
} from "../i18n.js";
import { matchesSearch } from "../recipe.js";
import { confirmDialog, escapeHtml, icon, openModal, toast } from "../ui.js";
import { exportRecipes, shareRecipeText } from "../exchange.js";
import { setRecipeOpen } from "../wakelock.js";
import * as store from "../store.js";
import { closeCooking } from "./cooking-overlay.js";
import { categoryOptions, subcategoryOptions } from "./cooking-form.js";
import { cssEscape } from "./cooking-shared.js";

export function renderList(view) {
  const categoriesLabel = t("cooking.categoriesTitle");
  const categoryAction = view.state.category;
  const hasRecipes = store.getRecipes().length > 0;
  const headerActions = view.state.editing
    ? `<button class="button button--secondary button--small" type="button" data-action="cancel-edit">
        ${escapeHtml(t("common.cancel"))}
      </button>`
    : `${hasRecipes ? `
        <button class="icon-button" type="button" data-action="edit-menu"
          aria-label="${escapeHtml(t("common.edit"))}">
          ${icon("edit")}
        </button>
      ` : ""}
      <button class="button button--small" type="button" data-action="add">
        ${icon("plus")}
        <span>${escapeHtml(t("cooking.addRecipe"))}</span>
      </button>`;

  view.root.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${escapeHtml(t("cooking.title"))}</h1>
      <div class="page-actions">${headerActions}</div>
    </div>

    <div class="search-row">
      <div class="search">
        ${icon("search")}
        <input class="input" type="search" data-ref="search"
          value="${escapeHtml(view.state.query)}"
          placeholder="${escapeHtml(t("cooking.searchPlaceholder"))}"
          aria-label="${escapeHtml(t("cooking.searchPlaceholder"))}">
        <button class="search__clear" type="button" data-action="clear-search"
          aria-label="${escapeHtml(t("cooking.searchClear"))}"
          ${view.state.query ? "" : "hidden"}>
          ${icon("close")}
        </button>
      </div>
    </div>

    <div class="chips" data-ref="chips" role="group"
      aria-label="${escapeHtml(categoriesLabel)}"></div>

    <div class="chips" data-ref="subchips" role="group" hidden
      aria-label="${escapeHtml(t("cooking.subcategoriesTitle"))}"></div>

    <div data-ref="results"></div>
    <div data-ref="selection-bar"></div>
  `;

  renderChips(view);
  renderSubChips(view);
  renderResults(view);
  renderSelectionBar(view);

  if (categoryAction !== "all") {
    const active = view.root.querySelector(`[data-category="${cssEscape(categoryAction)}"]`);
    active?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function renderChips(view) {
  const chips = view.root.querySelector('[data-ref="chips"]');
  if (!chips) return;

  const allowed = new Set([...CATEGORY_KEYS, CATEGORY_FALLBACK]);
  if (view.state.category !== "all" && !allowed.has(view.state.category)) {
    view.state.category = "all";
  }

  const used = new Set(store.getRecipes().map((recipe) => recipe.category));
  if (view.state.category === CATEGORY_FALLBACK && !used.has(CATEGORY_FALLBACK)) {
    view.state.category = "all";
    view.state.subcategory = "all";
  }

  const items = [
    { value: "all", label: t("common.all") },
    ...CATEGORY_KEYS.map((key) => ({ value: key, label: categoryLabel(key) })),
    ...(used.has(CATEGORY_FALLBACK)
      ? [{ value: CATEGORY_FALLBACK, label: categoryLabel(CATEGORY_FALLBACK) }]
      : [])
  ];

  chips.innerHTML = items.map((item) => {
    const active = view.state.category === item.value;
    return `
      <button class="chip${active ? " is-active" : ""}" type="button"
        data-category="${escapeHtml(item.value)}"
        aria-pressed="${active ? "true" : "false"}">
        ${escapeHtml(item.label)}
      </button>
    `;
  }).join("");
}

export function filteredRecipes(view) {
  const collator = new Intl.Collator(getLanguageMeta().locale, {
    sensitivity: "base",
    numeric: true
  });

  return [...store.getRecipes()]
    .filter((recipe) => (
      (view.state.category === "all" || recipe.category === view.state.category)
      && (view.state.subcategory === "all" || recipe.subcategory === view.state.subcategory)
      && matchesSearch(recipe, view.state.query)
    ))
    .sort((a, b) => collator.compare(a.title, b.title));
}

export function renderResults(view) {
  const results = view.root.querySelector('[data-ref="results"]');
  if (!results) return;

  const recipes = store.getRecipes();
  const filtered = filteredRecipes(view);

  if (!recipes.length) {
    results.innerHTML = emptyState({
      iconName: "pot",
      title: t("cooking.noRecipesTitle"),
      text: t("cooking.noRecipesText"),
      actionLabel: t("cooking.addFirst"),
      action: "add-first"
    });
    return;
  }

  if (!filtered.length) {
    results.innerHTML = emptyState({
      iconName: "search",
      title: t("cooking.noResultsTitle"),
      text: t("cooking.noResultsText"),
      actionLabel: t("cooking.clearFilters"),
      action: "clear-filters"
    });
    return;
  }

  results.innerHTML = `
        <div class="recipe-grid">
      ${filtered.map((recipe) => recipeCard(recipe, view)).join("")}
    </div>
  `;
}

function emptyState({ iconName, title, text, actionLabel, action }) {
  return `
    <div class="empty-state">
      <div class="empty-state__icon" aria-hidden="true">${icon(iconName)}</div>
      <h2 class="empty-state__title">${escapeHtml(title)}</h2>
      <p class="empty-state__text">${escapeHtml(text)}</p>
      <button class="button button--small" type="button" data-action="${action}">
        ${escapeHtml(actionLabel)}
      </button>
    </div>
  `;
}

function recipeCard(recipe, view) {
  const meta = [
    recipe.category ? categoryLabel(recipe.category) : "",
    recipe.subcategory ? subcategoryLabel(recipe.subcategory) : ""
  ]
    .filter(Boolean)
    .map((value) => escapeHtml(value))
    .join(" · ");
  const selected = view.state.selected.has(recipe.id);
  const selectable = view.state.editing;

  return `
    <button class="recipe-card${selectable ? " recipe-card--selectable" : ""}${selected ? " is-selected" : ""}"
      type="button" data-recipe-id="${escapeHtml(recipe.id)}"
      ${selectable ? `aria-pressed="${selected ? "true" : "false"}"` : ""}>
      ${selectable ? `
        <span class="recipe-card__select" aria-hidden="true">
          ${selected ? icon("check") : ""}
        </span>
      ` : ""}
      <span class="recipe-card__title">${escapeHtml(recipe.title)}</span>
      <span class="recipe-card__meta">${meta}</span>
    </button>
  `;
}

export function renderSelectionBar(view) {
  const bar = view.root?.querySelector('[data-ref="selection-bar"]');
  if (!bar) return;

  if (!view.state.editing) {
    bar.innerHTML = "";
    return;
  }

  const visible = filteredRecipes(view);
  const count = view.state.selected.size;
  const hasSelection = count > 0;
  const allSelected = visible.length > 0 && visible.every((recipe) => view.state.selected.has(recipe.id));

  bar.innerHTML = `
    <div class="selection-bar" role="region"
      aria-label="${escapeHtml(t("cooking.editRecipes"))}">
      <div class="selection-bar__count">
        ${escapeHtml(t("cooking.selectedCount", { count }))}
      </div>
      <div class="selection-bar__actions">
        <button class="button button--small button--secondary" type="button"
          data-action="select-all-visible" ${visible.length ? "" : "disabled"}>
          ${icon(allSelected ? "close" : "check")}
          <span>${escapeHtml(allSelected
            ? t("cooking.deselectAllVisible")
            : t("cooking.selectAllVisible"))}</span>
        </button>
        <button class="button button--small button--secondary" type="button"
          data-action="bulk-edit-category" ${hasSelection ? "" : "disabled"}>
          ${icon("edit")}
          <span>${escapeHtml(t("cooking.editCategory"))}</span>
        </button>
        <button class="button button--small button--secondary" type="button"
          data-action="bulk-edit-subcategory" ${hasSelection ? "" : "disabled"}>
          ${icon("edit")}
          <span>${escapeHtml(t("cooking.editSubcategory"))}</span>
        </button>
        <button class="button button--small button--secondary" type="button"
          data-action="bulk-export" ${hasSelection ? "" : "disabled"}>
          ${icon("upload")}
          <span>${escapeHtml(t("cooking.exportSelected"))}</span>
        </button>
        <button class="button button--small button--danger" type="button"
          data-action="bulk-delete" ${hasSelection ? "" : "disabled"}>
          ${icon("trash")}
          <span>${escapeHtml(t("common.delete"))}</span>
        </button>
      </div>
    </div>
  `;
}

export function clearSearch(view) {
  view.state.query = "";
  view.state.selected.clear();
  const input = view.root.querySelector('[data-ref="search"]');
  if (input) {
    input.value = "";
    input.focus();
  }
  const clearButton = view.root.querySelector('[data-action="clear-search"]');
  if (clearButton) clearButton.hidden = true;
  renderResults(view);
  renderSelectionBar(view);
}

function getSelectedRecipes(view) {
  return store.getRecipes().filter((recipe) => view.state.selected.has(recipe.id));
}

export function enterEditMode(view) {
  closeCooking();
  setRecipeOpen(false);
  view.state.mode = "list";
  view.state.recipeId = null;
  view.state.editing = true;
  view.state.selected.clear();
  view.paint();
}

export function exitEditMode(view) {
  view.state.editing = false;
  view.state.selected.clear();
  view.paint();
}

export function toggleSelected(id, view) {
  if (view.state.selected.has(id)) view.state.selected.delete(id);
  else view.state.selected.add(id);

  renderResults(view);
  renderSelectionBar(view);
}

export function selectAllVisible(view) {
  const visible = filteredRecipes(view);
  if (!visible.length) return;

  const allSelected = visible.every((recipe) => view.state.selected.has(recipe.id));
  for (const recipe of visible) {
    if (allSelected) view.state.selected.delete(recipe.id);
    else view.state.selected.add(recipe.id);
  }

  renderResults(view);
  renderSelectionBar(view);
}

export function exportSelected(view) {
  const recipes = getSelectedRecipes(view);
  if (!recipes.length) return;

  try {
    exportRecipes(recipes, {
      downloadName: recipes.length === 1 ? recipes[0].title : ""
    });
    toast(t("settings.exportDone"), "success");
  } catch (error) {
    console.error(error);
    toast(t("common.error"), "error");
  }
}

function openShareMenu(recipe) {
  if (!recipe) return;

  const body = document.createElement("div");
  body.className = "edit-menu";
  body.innerHTML = `
    <button class="button button--secondary button--block" type="button" data-share-choice="text">
      ${icon("share")}
      <span>${escapeHtml(t("cooking.shareAsText"))}</span>
    </button>
    <button class="button button--secondary button--block" type="button" data-share-choice="export">
      ${icon("download")}
      <span>${escapeHtml(t("cooking.exportRecipe"))}</span>
    </button>
  `;

  const modal = openModal({
    title: recipe.title,
    body,
    actions: [
      { label: t("common.cancel"), variant: "secondary" }
    ]
  });

  body.addEventListener("click", async (event) => {
    const choice = event.target.closest("[data-share-choice]")?.dataset.shareChoice;
    if (!choice) return;

    if (choice === "export") {
      try {
        exportRecipes([recipe], { downloadName: recipe.title });
        toast(t("settings.exportDone"), "success");
      } catch (error) {
        console.error(error);
        toast(t("common.error"), "error");
      }
      modal.close();
      return;
    }

    const result = await shareRecipeText(recipe);
    modal.close();

    if (result === "copied") toast(t("cooking.shareCopied"), "success");
    else if (result === "failed") toast(t("cooking.shareFailed"), "error");
  });
}

export async function deleteSelected(view) {
  const ids = [...view.state.selected];
  if (!ids.length) return;

  const confirmed = await confirmDialog({
    title: t("cooking.deleteRecipesTitle"),
    message: t("cooking.deleteRecipesText", { count: ids.length }),
    confirmLabel: t("common.delete"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  const removed = store.deleteRecipes(ids);
  if (!removed) {
    toast(t("common.error"), "error");
    return;
  }

  toast(t("cooking.recipesDeleted", { count: removed }), "success");
  view.state.selected.clear();

  if (!store.getRecipes().length) {
    exitEditMode(view);
    return;
  }

  renderChips(view);
  renderSubChips(view);
  renderResults(view);
  renderSelectionBar(view);
}

export function openBulkCategoryModal(focus, view) {
  const ids = [...view.state.selected];
  if (!ids.length) return;

  const recipes = getSelectedRecipes(view);
  const sharedCategory = recipes.length
    && recipes.every((recipe) => recipe.category === recipes[0].category)
    ? recipes[0].category
    : "";
  const initialCategory = resolveFormCategory(sharedCategory);
  const sharedSubcategory = recipes.length
    && recipes.every((recipe) => recipe.subcategory === recipes[0].subcategory)
    ? recipes[0].subcategory
    : "";
  const initialSubcategory = resolveFormSubcategory(initialCategory, sharedSubcategory);

  const body = document.createElement("div");
  body.className = "form";
  body.innerHTML = `
    <div class="field">
      <label class="field__label" for="bulk-category">${escapeHtml(t("cooking.categoryLabel"))}</label>
      <select class="select" id="bulk-category" data-ref="bulk-category">
        ${categoryOptions(initialCategory)}
      </select>
    </div>
    <div class="field">
      <label class="field__label" for="bulk-subcategory">${escapeHtml(t("cooking.subcategoryLabel"))}</label>
      <select class="select" id="bulk-subcategory" data-ref="bulk-subcategory">
        ${subcategoryOptions(initialCategory, initialSubcategory)}
      </select>
    </div>
  `;

  const categorySelect = body.querySelector('[data-ref="bulk-category"]');
  const subcategorySelect = body.querySelector('[data-ref="bulk-subcategory"]');

  categorySelect.addEventListener("change", () => {
    subcategorySelect.innerHTML = subcategoryOptions(categorySelect.value);
  });

  openModal({
    title: focus === "subcategory"
      ? t("cooking.editSubcategory")
      : t("cooking.editCategory"),
    body,
    actions: [
      { label: t("common.cancel"), variant: "secondary" },
      {
        label: t("common.save"),
        onClick: () => {
          const finalCategory = resolveFormCategory(categorySelect.value);
          const finalSubcategory = resolveFormSubcategory(
            finalCategory,
            subcategorySelect.value
          );

          const updated = store.updateRecipes(ids, {
            category: finalCategory,
            subcategory: finalSubcategory
          });

          if (updated) {
            toast(t("cooking.recipesUpdated", { count: updated }), "success");
          }

          view.state.selected.clear();
          renderChips(view);
          renderSubChips(view);
          renderResults(view);
          renderSelectionBar(view);
          return true;
        }
      }
    ]
  });

  window.requestAnimationFrame(() => {
    (focus === "subcategory" ? subcategorySelect : categorySelect).focus();
  });
}

export function renderSubChips(view) {
  const row = view.root.querySelector('[data-ref="subchips"]');
  if (!row) return;

  if (view.state.category === "all" || view.state.category === CATEGORY_FALLBACK) {
    row.hidden = true;
    row.innerHTML = "";
    view.state.subcategory = "all";
    return;
  }

  const keys = subcategoryKeys(view.state.category);
  if (view.state.subcategory !== "all" && !keys.includes(view.state.subcategory)) {
    view.state.subcategory = "all";
  }

  const items = [
    { value: "all", label: t("common.all") },
    ...keys.map((key) => ({ value: key, label: subcategoryLabel(key) }))
  ];

  row.hidden = false;
  row.innerHTML = items.map((item) => {
    const active = view.state.subcategory === item.value;
    return `
      <button class="chip${active ? " is-active" : ""}" type="button"
        data-subcategory="${escapeHtml(item.value)}"
        aria-pressed="${active ? "true" : "false"}">
        ${escapeHtml(item.label)}
      </button>
    `;
  }).join("");
}

export { openShareMenu };
