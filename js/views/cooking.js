/*
 * Pantry — cooking tab coordinator.
 *
 * Owns the recipe list/form/detail state and delegates rendering and actions
 * to the focused cooking modules. State lives here so list filters survive
 * opening a recipe and returning to the list.
 */

import { setRecipeOpen } from "../wakelock.js";
import * as store from "../store.js";
import {
  renderList,
  renderChips,
  renderSubChips,
  renderResults,
  renderSelectionBar,
  clearSearch,
  enterEditMode,
  exitEditMode,
  selectAllVisible,
  toggleSelected,
  exportSelected,
  deleteSelected,
  openShareMenu,
  openBulkCategoryModal
} from "./cooking-list.js";
import { renderDetail, changeServings, deleteRecipe } from "./cooking-detail.js";
import {
  renderForm,
  saveRecipeForm,
  changeFormServings,
  selectFormCategoryChip,
  toggleFormSubcategoryChip,
  togglePastePanel,
  clearPasteInput,
  updatePastePreview,
  addPastedRecipe
} from "./cooking-form.js";
import { startCooking, closeCooking } from "./cooking-overlay.js";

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

const view = {
  get state() {
    return state;
  },
  get root() {
    return root;
  },
  paint,
  showList,
  showDetail
};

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
    renderDetail(recipe, view);
    return;
  }

  if (state.mode === "form") {
    setRecipeOpen(false);
    ctx.setBack(cancelForm);
    renderForm(store.getRecipe(state.recipeId), view);
    return;
  }

  setRecipeOpen(false);
  ctx.setBack(state.editing ? () => exitEditMode(view) : null);
  renderList(view);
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
        togglePastePanel(view);
        return;
      case "clear-paste":
        clearPasteInput(view);
        return;
      case "add-paste":
        addPastedRecipe(view);
        return;
      case "edit-menu":
        enterEditMode(view);
        return;
      case "cancel-edit":
        exitEditMode(view);
        return;
      case "select-all-visible":
        selectAllVisible(view);
        return;
      case "bulk-edit-category":
        openBulkCategoryModal("category", view);
        return;
      case "bulk-edit-subcategory":
        openBulkCategoryModal("subcategory", view);
        return;
      case "bulk-export":
        exportSelected(view);
        return;
      case "bulk-delete":
        deleteSelected(view);
        return;
      case "share-recipe":
        openShareMenu(store.getRecipe(actionElement.dataset.shareId));
        return;
      case "clear-search":
        clearSearch(view);
        return;
      case "add-first":
        showForm();
        return;
      case "clear-filters":
        state.query = "";
        state.category = "all";
        state.subcategory = "all";
        state.selected.clear();
        renderList(view);
        return;
      case "back":
        showList();
        return;
      case "edit":
        if (state.recipeId) showForm(state.recipeId);
        return;
      case "delete":
        if (state.recipeId) deleteRecipe(state.recipeId, view);
        return;
      case "decrease":
        changeServings(-1, view);
        return;
      case "increase":
        changeServings(1, view);
        return;
      case "start-cooking":
        startCooking(store.getRecipe(state.recipeId), state.servings);
        return;
      case "cancel-form":
        cancelForm();
        return;
      case "form-servings-decrease":
        changeFormServings(-1, view);
        return;
      case "form-servings-increase":
        changeFormServings(1, view);
        return;
      default:
        return;
    }
  }

  const formCategoryButton = event.target.closest("[data-form-category]");
  if (formCategoryButton && root.contains(formCategoryButton)) {
    selectFormCategoryChip(formCategoryButton.dataset.formCategory, view);
    return;
  }

  const formSubcategoryButton = event.target.closest("[data-form-subcategory]");
  if (formSubcategoryButton && root.contains(formSubcategoryButton)) {
    toggleFormSubcategoryChip(formSubcategoryButton.dataset.formSubcategory, view);
    return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton && root.contains(categoryButton)) {
    const value = categoryButton.dataset.category || "all";
    state.category = state.category === value ? "all" : value;
    state.subcategory = "all";
    state.selected.clear();
    renderChips(view);
    renderSubChips(view);
    renderResults(view);
    renderSelectionBar(view);
    return;
  }

  const subcategoryButton = event.target.closest("[data-subcategory]");
  if (subcategoryButton && root.contains(subcategoryButton)) {
    const value = subcategoryButton.dataset.subcategory || "all";
    state.subcategory = state.subcategory === value ? "all" : value;
    state.selected.clear();
    renderSubChips(view);
    renderResults(view);
    renderSelectionBar(view);
    return;
  }

  const recipeCard = event.target.closest("[data-recipe-id]");
  if (recipeCard && root.contains(recipeCard)) {
    if (state.editing) toggleSelected(recipeCard.dataset.recipeId, view);
    else showDetail(recipeCard.dataset.recipeId);
  }
}

function handleInput(event) {
  if (event.target.matches('[data-ref="search"]')) {
    state.query = event.target.value;
    state.selected.clear();
    const clearButton = root.querySelector('[data-action="clear-search"]');
    if (clearButton) clearButton.hidden = state.query.length === 0;
    renderResults(view);
    renderSelectionBar(view);
    return;
  }

  if (event.target.matches('[data-ref="paste-input"]')) {
    updatePastePreview(view);
  }
}

function handleSubmit(event) {
  const form = event.target.closest('[data-form="recipe"]');
  if (!form) return;

  event.preventDefault();
  saveRecipeForm(form, view);
}
