/*
 * Pantry — full-screen cooking overlay.
 *
 * Owns its DOM, keyboard handling, speech controller, and wake lock. Callers
 * pass the recipe and the chosen servings so this module has no direct state
 * dependency.
 */

import { getBackCommands, getLanguageMeta, getVoiceCommands, t } from "../i18n.js";
import { ingredientName, matchStepIngredients, scaleIngredientLine, splitLines } from "../recipe.js";
import { escapeHtml, icon, toast, lockScroll, unlockScroll } from "../ui.js";
import { createSpeechController, isSpeechSupported } from "../speech.js";
import { setRecipeOpen } from "../wakelock.js";

let cookingOverlay = null;

export function buildCookingItems(recipe) {
  const steps = splitLines(recipe.steps);

  return steps.map((step, index) => ({
    text: step,
    current: index + 1,
    total: steps.length
  }));
}

export function startCooking(recipe, servings) {
  if (!recipe) return;

  const ingredientLines = splitLines(recipe.ingredients);
  const items = buildCookingItems(recipe);
  if (!ingredientLines.length && !items.length) {
    toast(t("cooking.nothingToCook"));
    return;
  }

  closeCooking();
  setRecipeOpen(true);

  const factor = servings / (Number(recipe.baseServings) || 2);
  const ingredients = ingredientLines.map((line) => ({
    line,
    text: scaleIngredientLine(line, factor)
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

export function closeCooking() {
  cookingOverlay?.close();
  cookingOverlay = null;
}
