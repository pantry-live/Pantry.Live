/*
 * Pantry — cooking tab.
 *
 * This module owns the recipe list, recipe form, recipe detail view, category
 * editor, and the full-screen cooking overlay. State is kept in this module so
 * list filters survive opening a recipe and returning to the list.
 */

import {
  CATEGORY_FALLBACK,
  CATEGORY_KEYS,
  categoryLabel,
  getBackCommands,
  getLanguageMeta,
  getVoiceCommands,
  migrateCategory,
  resolveFormCategory,
  resolveFormSubcategory,
  servingsLabel,
  subcategoryKeys,
  subcategoryLabel,
  t,
  toggleFormSubcategory
} from "../i18n.js";
import { parseRecipeText } from "../importer.js";
import { stripCodeFences } from "../brainstorm-prompt.js";
import { renderPreview } from "../recipe-preview.js";
import {
  ingredientName,
  matchesSearch,
  matchStepIngredients,
  scaleIngredientLine,
  splitLines
} from "../recipe.js";
import { escapeHtml, icon, openModal, confirmDialog, toast, lockScroll, unlockScroll } from "../ui.js";
import { createSpeechController, isSpeechSupported } from "../speech.js";
import { setRecipeOpen } from "../wakelock.js";
import { exportRecipes, shareRecipeText } from "../exchange.js";
import * as store from "../store.js";

const SERVINGS_MIN = 1;
const SERVINGS_MAX = 99;

function createState() {
  return {
    mode: "list",
    query: "",
    category: "all",
    subcategory: "all",
    recipeId: null,
    servings: 2,
    editing: false,
    selected: new Set()
  };
}

let state = createState();
let root = null;
let ctx = null;
let cookingOverlay = null;

/* ------------------------------ Lifecycle ------------------------------- */

export function render(container, appContext) {
  root = container;
  ctx = appContext;
  state = createState();

  root.addEventListener("click", handleClick);
  root.addEventListener("input", handleInput);
  root.addEventListener("submit", handleSubmit);

  paint();
  return cleanup;
}

export function reset() {
  closeCooking();
  setRecipeOpen(false);
  state = createState();
}

function cleanup() {
  closeCooking();
  setRecipeOpen(false);
  state.editing = false;
  state.selected.clear();
  root = null;
  ctx = null;
}

function paint() {
  if (!root || !ctx) return;

  root.classList.toggle("has-selection-bar", state.mode === "list" && state.editing);

  if (state.mode === "detail") {
    const recipe = store.getRecipe(state.recipeId);
    if (!recipe) {
      showList();
      return;
    }
    setRecipeOpen(true);
    ctx.setBack(showList);
    renderDetail(recipe);
    return;
  }

  if (state.mode === "form") {
    setRecipeOpen(false);
    ctx.setBack(cancelForm);
    renderForm(store.getRecipe(state.recipeId));
    return;
  }

  setRecipeOpen(false);
  ctx.setBack(state.editing ? exitEditMode : null);
  renderList();
}

function showList() {
  closeCooking();
  setRecipeOpen(false);
  state.mode = "list";
  state.recipeId = null;
  state.editing = false;
  state.selected.clear();
  ctx?.setBack(null);
  paint();
}

function showDetail(id) {
  closeCooking();
  state.editing = false;
  state.selected.clear();
  state.mode = "detail";
  state.recipeId = id;
  state.servings = store.getRecipe(id)?.baseServings || 2;
  paint();
}

function showForm(id = null) {
  closeCooking();
  setRecipeOpen(false);
  state.editing = false;
  state.selected.clear();
  state.mode = "form";
  state.recipeId = id;
  paint();
}

function cancelForm() {
  if (state.recipeId) showDetail(state.recipeId);
  else showList();
}

/* --------------------------- Event handling ----------------------------- */

function handleClick(event) {
  const actionElement = event.target.closest("[data-action]");
  const action = actionElement?.dataset.action;

  if (action) {
    switch (action) {
      case "add":
        showForm();
        return;
      case "use-brainstorm":
        ctx?.navigate("brainstorm");
        return;
      case "toggle-paste":
        togglePastePanel();
        return;
      case "clear-paste":
        clearPasteInput();
        return;
      case "add-paste":
        addPastedRecipe();
        return;
      case "edit-menu":
        enterEditMode();
        return;
      case "cancel-edit":
        exitEditMode();
        return;
      case "select-all-visible":
        selectAllVisible();
        return;
      case "bulk-edit-category":
        openBulkCategoryModal("category");
        return;
      case "bulk-edit-subcategory":
        openBulkCategoryModal("subcategory");
        return;
      case "bulk-export":
        exportSelected();
        return;
      case "bulk-delete":
        deleteSelected();
        return;
      case "share-recipe":
        openShareMenu(store.getRecipe(actionElement.dataset.shareId));
        return;
      case "clear-search":
        clearSearch();
        return;
      case "add-first":
        showForm();
        return;
      case "clear-filters":
        state.query = "";
        state.category = "all";
        state.subcategory = "all";
        state.selected.clear();
        renderList();
        return;
      case "back":
        showList();
        return;
      case "edit":
        if (state.recipeId) showForm(state.recipeId);
        return;
      case "delete":
        if (state.recipeId) deleteRecipe(state.recipeId);
        return;
      case "decrease":
        changeServings(-1);
        return;
      case "increase":
        changeServings(1);
        return;
      case "start-cooking":
        startCooking();
        return;
      case "cancel-form":
        cancelForm();
        return;
      case "form-servings-decrease":
        changeFormServings(-1);
        return;
      case "form-servings-increase":
        changeFormServings(1);
        return;  
      default:
        return;
    }
  }

  const formCategoryButton = event.target.closest("[data-form-category]");
  if (formCategoryButton && root.contains(formCategoryButton)) {
    selectFormCategoryChip(formCategoryButton.dataset.formCategory);
    return;
  }

  const formSubcategoryButton = event.target.closest("[data-form-subcategory]");
  if (formSubcategoryButton && root.contains(formSubcategoryButton)) {
    toggleFormSubcategoryChip(formSubcategoryButton.dataset.formSubcategory);
    return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton && root.contains(categoryButton)) {
    const value = categoryButton.dataset.category || "all";
    state.category = state.category === value ? "all" : value;
    state.subcategory = "all";
    state.selected.clear();
    renderChips();
    renderSubChips();
    renderResults();
    renderSelectionBar();
    return;
  }

  const subcategoryButton = event.target.closest("[data-subcategory]");
  if (subcategoryButton && root.contains(subcategoryButton)) {
    const value = subcategoryButton.dataset.subcategory || "all";
    state.subcategory = state.subcategory === value ? "all" : value;
    state.selected.clear();
    renderSubChips();
    renderResults();
    renderSelectionBar();
    return;
  }

  const recipeCard = event.target.closest("[data-recipe-id]");
  if (recipeCard && root.contains(recipeCard)) {
    if (state.editing) toggleSelected(recipeCard.dataset.recipeId);
    else showDetail(recipeCard.dataset.recipeId);
  }
}

function selectFormCategoryChip(value) {
  const form = root.querySelector('[data-form="recipe"]');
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

function toggleFormSubcategoryChip(value) {
  const form = root.querySelector('[data-form="recipe"]');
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

function formSubcategoryChips(category, selected) {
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

function handleInput(event) {
  if (event.target.matches('[data-ref="search"]')) {
    state.query = event.target.value;
    state.selected.clear();
    const clearButton = root.querySelector('[data-action="clear-search"]');
    if (clearButton) clearButton.hidden = state.query.length === 0;
    renderResults();
    renderSelectionBar();
    return;
  }

  if (event.target.matches('[data-ref="paste-input"]')) {
    updatePastePreview();
  }
}

function handleSubmit(event) {
  const form = event.target.closest('[data-form="recipe"]');
  if (!form) return;

  event.preventDefault();
  saveRecipeForm(form);
}

/* ------------------------------- List ----------------------------------- */

function renderList() {
  const categoriesLabel = t("cooking.categoriesTitle");
  const categoryAction = state.category;
  const hasRecipes = store.getRecipes().length > 0;
  const headerActions = state.editing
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

  root.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${escapeHtml(t("cooking.title"))}</h1>
      <div class="page-actions">${headerActions}</div>
    </div>

    <div class="search-row">
      <div class="search">
        ${icon("search")}
        <input class="input" type="search" data-ref="search"
          value="${escapeHtml(state.query)}"
          placeholder="${escapeHtml(t("cooking.searchPlaceholder"))}"
          aria-label="${escapeHtml(t("cooking.searchPlaceholder"))}">
        <button class="search__clear" type="button" data-action="clear-search"
          aria-label="${escapeHtml(t("cooking.searchClear"))}"
          ${state.query ? "" : "hidden"}>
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

  renderChips();
  renderSubChips();
  renderResults();
  renderSelectionBar();

  if (categoryAction !== "all") {
    const active = root.querySelector(`[data-category="${cssEscape(categoryAction)}"]`);
    active?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function renderChips() {
  const chips = root.querySelector('[data-ref="chips"]');
  if (!chips) return;

  const allowed = new Set([...CATEGORY_KEYS, CATEGORY_FALLBACK]);
  if (state.category !== "all" && !allowed.has(state.category)) {
    state.category = "all";
  }

  const used = new Set(store.getRecipes().map((recipe) => recipe.category));
  if (state.category === CATEGORY_FALLBACK && !used.has(CATEGORY_FALLBACK)) {
    state.category = "all";
    state.subcategory = "all";
  }

  const items = [
    { value: "all", label: t("common.all") },
    ...CATEGORY_KEYS.map((key) => ({ value: key, label: categoryLabel(key) })),
    ...(used.has(CATEGORY_FALLBACK)
      ? [{ value: CATEGORY_FALLBACK, label: categoryLabel(CATEGORY_FALLBACK) }]
      : [])
  ];

  chips.innerHTML = items.map((item) => {
    const active = state.category === item.value;
    return `
      <button class="chip${active ? " is-active" : ""}" type="button"
        data-category="${escapeHtml(item.value)}"
        aria-pressed="${active ? "true" : "false"}">
        ${escapeHtml(item.label)}
      </button>
    `;
  }).join("");
}

function filteredRecipes() {
  const collator = new Intl.Collator(getLanguageMeta().locale, {
    sensitivity: "base",
    numeric: true
  });

  return [...store.getRecipes()]
    .filter((recipe) => (
      (state.category === "all" || recipe.category === state.category)
      && (state.subcategory === "all" || recipe.subcategory === state.subcategory)
      && matchesSearch(recipe, state.query)
    ))
    .sort((a, b) => collator.compare(a.title, b.title));
}

function renderResults() {
  const results = root.querySelector('[data-ref="results"]');
  if (!results) return;

  const recipes = store.getRecipes();
  const filtered = filteredRecipes();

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
      ${filtered.map(recipeCard).join("")}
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

function recipeCard(recipe) {
  const meta = [
    recipe.category ? categoryLabel(recipe.category) : "",
    recipe.subcategory ? subcategoryLabel(recipe.subcategory) : ""
  ]
    .filter(Boolean)
    .map((value) => escapeHtml(value))
    .join(" · ");
  const selected = state.selected.has(recipe.id);
  const selectable = state.editing;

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

function renderSelectionBar() {
  const bar = root?.querySelector('[data-ref="selection-bar"]');
  if (!bar) return;

  if (!state.editing) {
    bar.innerHTML = "";
    return;
  }

  const visible = filteredRecipes();
  const count = state.selected.size;
  const hasSelection = count > 0;
  const allSelected = visible.length > 0 && visible.every((recipe) => state.selected.has(recipe.id));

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

function clearSearch() {
  state.query = "";
  state.selected.clear();
  const input = root.querySelector('[data-ref="search"]');
  if (input) {
    input.value = "";
    input.focus();
  }
  const clearButton = root.querySelector('[data-action="clear-search"]');
  if (clearButton) clearButton.hidden = true;
  renderResults();
  renderSelectionBar();
}

function getSelectedRecipes() {
  return store.getRecipes().filter((recipe) => state.selected.has(recipe.id));
}

function enterEditMode() {
  closeCooking();
  setRecipeOpen(false);
  state.mode = "list";
  state.recipeId = null;
  state.editing = true;
  state.selected.clear();
  paint();
}

function exitEditMode() {
  state.editing = false;
  state.selected.clear();
  paint();
}

function toggleSelected(id) {
  if (state.selected.has(id)) state.selected.delete(id);
  else state.selected.add(id);

  renderResults();
  renderSelectionBar();
}

function selectAllVisible() {
  const visible = filteredRecipes();
  if (!visible.length) return;

  const allSelected = visible.every((recipe) => state.selected.has(recipe.id));
  for (const recipe of visible) {
    if (allSelected) state.selected.delete(recipe.id);
    else state.selected.add(recipe.id);
  }

  renderResults();
  renderSelectionBar();
}

function exportSelected() {
  const recipes = getSelectedRecipes();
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

async function deleteSelected() {
  const ids = [...state.selected];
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
  state.selected.clear();

  if (!store.getRecipes().length) {
    exitEditMode();
    return;
  }

  renderChips();
  renderSubChips();
  renderResults();
  renderSelectionBar();
}

function openBulkCategoryModal(focus = "category") {
  const ids = [...state.selected];
  if (!ids.length) return;

  const recipes = getSelectedRecipes();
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

          state.selected.clear();
          renderChips();
          renderSubChips();
          renderResults();
          renderSelectionBar();
          return true;
        }
      }
    ]
  });

  window.requestAnimationFrame(() => {
    (focus === "subcategory" ? subcategorySelect : categorySelect).focus();
  });
}

function renderSubChips() {
  const row = root.querySelector('[data-ref="subchips"]');
  if (!row) return;

  if (state.category === "all" || state.category === CATEGORY_FALLBACK) {
    row.hidden = true;
    row.innerHTML = "";
    state.subcategory = "all";
    return;
  }

  const keys = subcategoryKeys(state.category);
  if (state.subcategory !== "all" && !keys.includes(state.subcategory)) {
    state.subcategory = "all";
  }

  const items = [
    { value: "all", label: t("common.all") },
    ...keys.map((key) => ({ value: key, label: subcategoryLabel(key) }))
  ];

  row.hidden = false;
  row.innerHTML = items.map((item) => {
    const active = state.subcategory === item.value;
    return `
      <button class="chip${active ? " is-active" : ""}" type="button"
        data-subcategory="${escapeHtml(item.value)}"
        aria-pressed="${active ? "true" : "false"}">
        ${escapeHtml(item.label)}
      </button>
    `;
  }).join("");
}

/* ------------------------------- Detail --------------------------------- */

function renderDetail(recipe) {
  const ingredientLines = splitLines(recipe.ingredients);
  const stepLines = splitLines(recipe.steps);

  root.innerHTML = `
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
            <div class="servings__value" data-ref="servings-value">${escapeHtml(servingsLabel(state.servings))}</div>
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
          ${renderIngredients(recipe)}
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
    const list = root.querySelector('[data-ref="ingredients"]');
    if (list) list.innerHTML = `<li class="muted">${escapeHtml(t("cooking.noIngredients"))}</li>`;
  }
}

function renderIngredients(recipe) {
  const factor = state.servings / (Number(recipe.baseServings) || 2);
  const units = store.getSettings().units;
  const lines = splitLines(recipe.ingredients);

  if (!lines.length) {
    return `<li class="muted">${escapeHtml(t("cooking.noIngredients"))}</li>`;
  }

  return lines.map((line) => (
    `<li>${escapeHtml(scaleIngredientLine(line, factor, { units }))}</li>`
  )).join("");
}

function changeServings(delta) {
  const recipe = store.getRecipe(state.recipeId);
  if (!recipe) return;

  state.servings = Math.min(
    SERVINGS_MAX,
    Math.max(SERVINGS_MIN, state.servings + delta)
  );

  const value = root.querySelector('[data-ref="servings-value"]');
  if (value) value.textContent = servingsLabel(state.servings);

  const list = root.querySelector('[data-ref="ingredients"]');
  if (list) list.innerHTML = renderIngredients(recipe);
}

async function deleteRecipe(id) {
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
    showList();
  } else {
    toast(t("common.error"), "error");
  }
}

/* -------------------------------- Form ---------------------------------- */

function categoryOptions(selected) {
  return CATEGORY_KEYS.map((key) => `
    <option value="${key}" ${key === selected ? "selected" : ""}>${escapeHtml(categoryLabel(key))}</option>
  `).join("");
}

function subcategoryOptions(category, selected = "") {
  const keys = subcategoryKeys(category);
  const chosen = keys.includes(selected) ? selected : "";
  return `
    <option value="">${escapeHtml(t("cooking.noSubcategory"))}</option>
    ${keys.map((key) => `
      <option value="${key}" ${key === chosen ? "selected" : ""}>${escapeHtml(subcategoryLabel(key))}</option>
    `).join("")}
  `;
}

function togglePastePanel() {
  const form = root?.querySelector('[data-form="recipe"]');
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

function clearPasteInput() {
  const form = root?.querySelector('[data-form="recipe"]');
  const input = form?.querySelector('[data-ref="paste-input"]');
  if (!input) return;
  input.value = "";
  updatePastePreview();
  input.focus();
}

function emptyPastePreview() {
  return `
    <section class="prompt-preview prompt-preview--empty">
      <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.previewEmpty"))}</p>
    </section>
  `;
}

function updatePastePreview() {
  const form = root?.querySelector('[data-form="recipe"]');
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

function addPastedRecipe() {
  const form = root?.querySelector('[data-form="recipe"]');
  if (!form) return;

  const input = form.querySelector('[data-ref="paste-input"]');
  const button = form.querySelector('[data-action="add-paste"]');
  if (button?.disabled) return;

  const recipe = parseRecipeText(stripCodeFences(input?.value || ""));
  if (!recipe.title.trim()) {
    updatePastePreview();
    input?.focus();
    return;
  }

  if (button) button.disabled = true;

  const category = migrateCategory(recipe.category);
  const validCategory = CATEGORY_KEYS.includes(category);

  const saved = store.addRecipe({
    title: recipe.title,
    category: validCategory ? category : CATEGORY_FALLBACK,
    subcategory: validCategory ? resolveFormSubcategory(category, recipe.subcategory) : "",
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    baseServings: parseInt(recipe.servings, 10) || undefined
  });

  if (!saved) {
    if (button) button.disabled = false;
    toast(t("brainstorm.saveFailedToast"), "error");
    return;
  }

  toast(t("brainstorm.addedToast"), "success");
  showDetail(saved.id);
}

function renderForm(recipe) {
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

  root.innerHTML = `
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
    root.querySelector("#recipe-title")?.focus();
  });
}

function changeFormServings(delta) {
  const form = root?.querySelector('[data-form="recipe"]');
  if (!form) return;

  const current = Number(form.elements.baseServings.value) || 2;
  const next = Math.min(SERVINGS_MAX, Math.max(SERVINGS_MIN, current + delta));
  form.elements.baseServings.value = String(next);

  const label = form.querySelector('[data-ref="form-servings-value"]');
  if (label) label.textContent = servingsLabel(next);
}

function saveRecipeForm(form) {
  const elements = form.elements;
  const title = String(elements.title.value || "").trim();
  const ingredients = String(elements.ingredients.value || "");
  const steps = String(elements.steps.value || "");
  const errorElement = root.querySelector('[data-ref="form-error"]');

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

  const wasEditing = Boolean(state.recipeId);
  const recipe = wasEditing
    ? store.updateRecipe(state.recipeId, fields)
    : store.addRecipe(fields);

  if (!recipe) {
    showError(t("common.error"), elements.title);
    return;
  }

  toast(
    wasEditing ? t("cooking.recipeUpdated") : t("cooking.recipeSaved"),
    "success"
  );
  showDetail(recipe.id);
}

/* --------------------------- Category editor ---------------------------- */

/* --------------------------- Cooking overlay ---------------------------- */

function buildCookingItems(recipe) {
  const steps = splitLines(recipe.steps);

  return steps.map((step, index) => ({
    text: step,
    current: index + 1,
    total: steps.length
  }));
}

function startCooking() {
  const recipe = store.getRecipe(state.recipeId);
  if (!recipe) return;

  const ingredientLines = splitLines(recipe.ingredients);
  const items = buildCookingItems(recipe);
  if (!ingredientLines.length && !items.length) {
    toast(t("cooking.nothingToCook"));
    return;
  }

  closeCooking();
  setRecipeOpen(true);

  const factor = state.servings / (Number(recipe.baseServings) || 2);
  const units = store.getSettings().units;
  const ingredients = ingredientLines.map((line) => ({
    line,
    text: scaleIngredientLine(line, factor, { units })
  }));

  const voiceSupported = isSpeechSupported();
  let index = 0;
  let closed = false;
  let voiceListening = false;
  let voice = null;

  const listId = `cooking-ingredients-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const overlay = document.createElement("div");
  overlay.className = "cooking-overlay";
  overlay.tabIndex = -1;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", t("cooking.cookingMode"));
  overlay.innerHTML = `
    <header class="cooking-overlay__header">
      <div class="cooking-overlay__progress" data-ref="progress"></div>
      <button class="icon-button" type="button" data-action="close-cooking"
        aria-label="${escapeHtml(t("cooking.exitCooking"))}">
        ${icon("close")}
      </button>
    </header>

    <button class="cooking-ingredients__toggle" type="button" data-action="toggle-ingredients"
      aria-expanded="false" aria-controls="${listId}"
      aria-label="${escapeHtml(t("cooking.ingredientsBarAria"))}">
      <span class="cooking-ingredients__label" data-ref="ingredients-label"></span>
      <span class="cooking-ingredients__chevron" aria-hidden="true">▾</span>
    </button>

    <section class="cooking-ingredients__drawer" id="${listId}"
      data-ref="ingredients-drawer" aria-label="${escapeHtml(t("cooking.ingredientsTitle"))}" hidden>
      <div class="cooking-ingredients__drawer-head">
        <h2 class="cooking-ingredients__drawer-title">${escapeHtml(t("cooking.ingredientsTitle"))}</h2>
        <div class="cooking-ingredients__drawer-actions">
          <button class="button button--secondary button--small" type="button"
            data-action="fullscreen-ingredients">
            ${escapeHtml(t("cooking.ingredientsFullscreen"))}
          </button>
          <button class="icon-button icon-button--small" type="button"
            data-action="close-fullscreen-ingredients"
            aria-label="${escapeHtml(t("cooking.ingredientsClose"))}" hidden>
            ${icon("close")}
          </button>
        </div>
      </div>
      <ul class="cooking-ingredients__list" data-ref="ingredients-list">
        ${ingredients.length ? ingredients.map((ingredient, ingredientIndex) => `
          <li class="cooking-ingredients__item" data-ingredient-index="${ingredientIndex}">
            <span class="cooking-ingredients__marker" aria-hidden="true"></span>
            <span class="cooking-ingredients__text">${escapeHtml(ingredient.text)}</span>
          </li>
        `).join("") : `
          <li class="cooking-ingredients__item">
            <span class="cooking-ingredients__text muted">${escapeHtml(t("cooking.noIngredients"))}</span>
          </li>
        `}
      </ul>
    </section>

    <div class="cooking-overlay__stage" data-ref="stage" aria-live="polite"></div>

    <div class="cooking-overlay__controls">
      <button class="button button--secondary" type="button" data-action="previous">
        ${escapeHtml(t("cooking.previous"))}
      </button>
      <button class="mic-button" type="button" data-action="voice"
        aria-label="${escapeHtml(t("cooking.startVoice"))}" ${voiceSupported ? "" : "hidden"}>
        ${icon("mic")}
      </button>
      <button class="button" type="button" data-action="next">
        ${escapeHtml(t("cooking.nextItem"))}
      </button>
    </div>
  `;

  document.getElementById("overlay-root")?.append(overlay);
  lockScroll();

  const progressElement = overlay.querySelector('[data-ref="progress"]');
  const stageElement = overlay.querySelector('[data-ref="stage"]');
  const toggleButton = overlay.querySelector('[data-action="toggle-ingredients"]');
  const ingredientsLabel = overlay.querySelector('[data-ref="ingredients-label"]');
  const drawer = overlay.querySelector('[data-ref="ingredients-drawer"]');
  const fullscreenButton = overlay.querySelector('[data-action="fullscreen-ingredients"]');
  const closeFullscreenButton = overlay.querySelector('[data-action="close-fullscreen-ingredients"]');
  const ingredientsList = overlay.querySelector('[data-ref="ingredients-list"]');
  const ingredientRows = [...overlay.querySelectorAll("[data-ingredient-index]")];
  const previousButton = overlay.querySelector('[data-action="previous"]');
  const nextButton = overlay.querySelector('[data-action="next"]');
  const micButton = overlay.querySelector('[data-action="voice"]');
  const voiceHint = voiceSupported
    ? `${t("cooking.tapHint")} · ${t("cooking.voiceHint")}`
    : t("cooking.tapHint");

  const stopVoice = () => {
    if (voice && voiceListening) voice.stop();
    voiceListening = false;
    updateMic();
  };

  const updateMic = () => {
    if (!micButton) return;
    micButton.classList.toggle("is-listening", voiceListening);
    micButton.setAttribute(
      "aria-label",
      voiceListening ? t("cooking.stopVoice") : t("cooking.startVoice")
    );
    micButton.innerHTML = icon(voiceListening ? "stop" : "mic");
  };

  const setFullscreen = (active) => {
    const isFullscreen = Boolean(active);
    drawer.classList.toggle("is-fullscreen", isFullscreen);
    fullscreenButton.hidden = isFullscreen;
    closeFullscreenButton.hidden = !isFullscreen;

    if (isFullscreen) {
      drawer.hidden = false;
      toggleButton.setAttribute("aria-expanded", "true");
      closeFullscreenButton.focus();
    }
  };

  const exitFullscreen = () => {
    if (!drawer.classList.contains("is-fullscreen")) return;
    setFullscreen(false);
    fullscreenButton.focus();
  };

  const setIngredientsOpen = (open) => {
    const shouldOpen = Boolean(open);
    toggleButton.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    drawer.hidden = !shouldOpen;
    if (!shouldOpen) setFullscreen(false);
  };

  const updateIngredientsBar = (stepText) => {
    const result = matchStepIngredients(ingredientLines, stepText);
    const topName = result.top ? ingredientName(result.top) || result.top : "";
    const label = result.top
      ? `${t("cooking.ingredientsBarLabel", { name: topName })}${
        result.others > 0
          ? ` ${t("cooking.ingredientsBarMore", { count: result.others })}`
          : ""
      }`
      : t("cooking.ingredientsBarFallback", { count: ingredientLines.length });

    ingredientsLabel.textContent = label;
    toggleButton.setAttribute(
      "aria-label",
      `${t("cooking.ingredientsBarAria")}: ${label}`
    );

    const matched = new Set(result.matches);
    const topRow = result.top
      ? ingredientRows.find(
        (row) => ingredientLines[Number(row.dataset.ingredientIndex)] === result.top
      )
      : null;
    const matchedRows = [];
    const unmatchedRows = [];

    for (const row of ingredientRows) {
      const line = ingredientLines[Number(row.dataset.ingredientIndex)];
      const isMatch = matched.has(line);
      row.classList.toggle("is-match", isMatch);
      if (!isMatch) unmatchedRows.push(row);
      else if (row !== topRow) matchedRows.push(row);
    }

    const orderedRows = [...(topRow ? [topRow] : []), ...matchedRows, ...unmatchedRows];
    const currentRows = [...ingredientsList.querySelectorAll("[data-ingredient-index]")];
    if (orderedRows.some((row, index) => row !== currentRows[index])) {
      for (const row of orderedRows) ingredientsList.append(row);
    }
  };

  const updateStage = () => {
    if (!items.length) {
      progressElement.textContent = t("cooking.stepsTitle");
      stageElement.innerHTML = `
        <div class="cooking-overlay__stage-inner">
          <p class="muted">${escapeHtml(t("cooking.noSteps"))}</p>
        </div>
      `;
      previousButton.disabled = true;
      nextButton.textContent = t("cooking.doneCooking");
      if (micButton) micButton.hidden = true;
      updateIngredientsBar("");
      return;
    }

    const atFinish = index >= items.length;

    if (atFinish) {
      progressElement.textContent = t("cooking.finishTitle");
      stageElement.innerHTML = `
        <div class="cooking-overlay__stage-inner">
          <div class="cooking-overlay__finish">
            <span aria-hidden="true">${icon("check")}</span>
            <h2 class="cooking-overlay__finish-title">${escapeHtml(t("cooking.finishTitle"))}</h2>
            <p class="cooking-overlay__finish-text">${escapeHtml(t("cooking.finishText"))}</p>
          </div>
        </div>
      `;
      previousButton.disabled = false;
      nextButton.textContent = t("cooking.doneCooking");
      if (micButton) micButton.hidden = true;
      updateIngredientsBar("");
      return;
    }

    const item = items[index];
    progressElement.textContent = t("cooking.stepProgress", {
      current: item.current,
      total: item.total
    });

    stageElement.innerHTML = `
      <div class="cooking-overlay__stage-inner">
        <div class="cooking-overlay__kicker">${escapeHtml(t("cooking.stepsTitle"))}</div>
        <p class="cooking-overlay__text cooking-overlay__text--step">
          ${escapeHtml(item.text)}
        </p>
        <p class="cooking-overlay__hint">
          ${escapeHtml(voiceListening ? t("cooking.listening") : voiceHint)}
        </p>
      </div>
    `;

    updateIngredientsBar(item.text);
    previousButton.disabled = index === 0;
    nextButton.textContent = t("cooking.nextItem");
    if (micButton) micButton.hidden = !voiceSupported;
    updateMic();
  };

  const advance = () => {
    if (index < items.length) {
      index += 1;
      if (index >= items.length) stopVoice();
      updateStage();
    } else {
      close();
    }
  };

  const previous = () => {
    if (index <= 0) return;
    index -= 1;
    updateStage();
  };

  function close() {
    if (closed) return;
    closed = true;

    if (voice) voice.stop();
    document.removeEventListener("keydown", onKeydown);
    overlay.remove();
    unlockScroll();
    if (cookingOverlay?.close === close) cookingOverlay = null;
  }

  const onKeydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (drawer.classList.contains("is-fullscreen")) {
        exitFullscreen();
      } else if (!drawer.hidden) {
        setIngredientsOpen(false);
        toggleButton.focus();
      } else {
        close();
      }
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      advance();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      previous();
    }
  };

  if (voiceSupported) {
    voice = createSpeechController({
      lang: getLanguageMeta().speech,
      commands: getVoiceCommands(),
      backCommands: getBackCommands(),
      onCommand: advance,
      onBack: previous,
      onStateChange: (voiceState) => {
        voiceListening = voiceState === "listening";
        updateMic();
        if (!closed) updateStage();
      },
      onError: (error) => {
        voiceListening = false;
        updateMic();
        toast(
          error === "not-allowed" || error === "audio-capture"
            ? t("cooking.micDenied")
            : t("cooking.voiceError"),
          "error"
        );
      }
    });
  }

  overlay.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;

    if (action === "toggle-ingredients") {
      setIngredientsOpen(toggleButton.getAttribute("aria-expanded") !== "true");
    } else if (action === "fullscreen-ingredients") {
      setFullscreen(true);
    } else if (action === "close-fullscreen-ingredients") {
      exitFullscreen();
    } else if (action === "close-cooking") close();
    else if (action === "previous") previous();
    else if (action === "next") advance();
    else if (action === "voice") {
      if (!voice?.supported) {
        toast(t("cooking.voiceUnsupported"));
      } else if (voiceListening) {
        voice.stop();
      } else {
        voice.start();
      }
    }
  });

  stageElement.addEventListener("click", advance);
  document.addEventListener("keydown", onKeydown);

  cookingOverlay = { close };
  updateStage();
  overlay.focus();
}

function closeCooking() {
  cookingOverlay?.close();
  cookingOverlay = null;
}

/* ------------------------------- Helpers -------------------------------- */

function cssEscape(value) {
  if (globalThis.CSS?.escape) return globalThis.CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}
