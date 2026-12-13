/*
 * Pantry — brainstorm question wizard.
 */

import { getLanguageMeta, t } from "../i18n.js";
import { escapeHtml, icon } from "../ui.js";
import { state, stopRetryTimer } from "./brainstorm-state.js";

export const TOTAL_STEPS = 8;

const RESTRICTION_OPTIONS = ["none", "vegetarian", "vegan", "glutenFree", "dairyFree", "nutFree"];
const MEAL_OPTIONS = ["breakfast", "lunch", "dinner", "snack", "dessert"];
const TIME_OPTIONS = ["15", "30", "45", "60", "any"];
const CONTINENT_OPTIONS = ["any", "africa", "asia", "europe", "northAmerica", "southAmerica", "oceania"];

const COUNTRY_CODES = {
  africa: ["MA", "EG", "NG", "ET", "ZA", "TN", "KE", "GH"],
  asia: ["CN", "JP", "IN", "TH", "VN", "KR", "ID", "TR", "LB", "IR"],
  europe: ["IT", "FR", "ES", "GR", "DE", "NL", "PT", "GB", "PL", "SE"],
  northAmerica: ["MX", "US", "CA", "CU", "JM"],
  southAmerica: ["BR", "AR", "PE", "CO", "CL"],
  oceania: ["AU", "NZ", "FJ", "WS"]
};

function optionLabel(prefix, value) {
  const key = String(value);
  return t(`brainstorm.${prefix}${key.charAt(0).toUpperCase()}${key.slice(1)}`);
}

function countryName(code) {
  if (!code) return "";
  if (code === "any") return t("brainstorm.countryAny");

  try {
    return new Intl.DisplayNames([getLanguageMeta().locale], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

function countryCodesFor(continent) {
  if (continent && continent !== "any" && COUNTRY_CODES[continent]) {
    return [...COUNTRY_CODES[continent]];
  }
  return Object.values(COUNTRY_CODES).flat();
}

function sortedCountryCodes(codes) {
  const locale = getLanguageMeta().locale;
  return [...codes].sort((a, b) => countryName(a).localeCompare(countryName(b), locale));
}

export function createAnswers(initial = {}) {
  const defaults = {
    source: "",
    pantry: "",
    craving: "",
    restrictions: [],
    restrictionsOther: "",
    mealType: "",
    maxTime: "",
    continent: "",
    country: ""
  };

  if (!initial || typeof initial !== "object") return defaults;

  const answers = {
    ...defaults,
    ...initial,
    restrictions: Array.isArray(initial.restrictions) ? [...initial.restrictions] : []
  };

  // "Any meal" is no longer offered; clear it so old drafts must pick a meal.
  if (!MEAL_OPTIONS.includes(answers.mealType)) answers.mealType = "";

  return answers;
}

export function stepTitle(step, answers) {
  switch (step) {
    case 2: return t("brainstorm.step3Title");
    case 3: return t("brainstorm.step4Title");
    case 4: return t("brainstorm.step5Title");
    case 5:
      return t(answers.source === "pantry"
        ? "brainstorm.step2PantryTitle"
        : "brainstorm.step2CravingTitle");
    case 6: return t("brainstorm.step6Title");
    case 7: return t("brainstorm.step7Title");
    case 8: return t("brainstorm.summaryTitle");
    default: return t("brainstorm.step1Title");
  }
}

export function isStepValid(step, answers) {
  switch (step) {
    case 1:
      return Boolean(answers.source);
    case 2:
      return answers.restrictions.length > 0 || Boolean(answers.restrictionsOther.trim());
    case 3:
      return Boolean(answers.mealType);
    case 4:
      return Boolean(answers.maxTime);
    case 5:
      return Boolean((answers.source === "pantry" ? answers.pantry : answers.craving).trim());
    case 6:
      return Boolean(answers.continent);
    case 7:
      return Boolean(answers.country);
    default:
      return true;
  }
}

function renderChoiceList(name, prefix, values, selected, legend) {
  return `
    <fieldset class="choice-list">
      <legend class="visually-hidden">${escapeHtml(legend)}</legend>
      ${values.map((value) => `
        <label class="choice${selected === value ? " is-selected" : ""}">
          <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(value)}"
            ${selected === value ? "checked" : ""}>
          <span class="choice__body">
            <span class="choice__title">${escapeHtml(optionLabel(prefix, value))}</span>
          </span>
        </label>
      `).join("")}
    </fieldset>
  `;
}

function renderQuestion(step, answers) {
  switch (step) {
    case 1:
      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step1Text"))}</p>
        ${renderChoiceList(
          "brainstorm-source",
          "choice",
          ["pantry", "fresh"],
          answers.source,
          t("brainstorm.step1Title")
        )}
      `;

    case 5: {
      const isPantry = answers.source === "pantry";
      const field = isPantry ? "pantry" : "craving";
      const titleKey = isPantry ? "brainstorm.step2PantryTitle" : "brainstorm.step2CravingTitle";
      const textKey = isPantry ? "brainstorm.step2PantryText" : "brainstorm.step2CravingText";
      const labelKey = isPantry ? "brainstorm.step2PantryLabel" : "brainstorm.step2CravingLabel";
      const placeholderKey = isPantry
        ? "brainstorm.step2PantryPlaceholder"
        : "brainstorm.step2CravingPlaceholder";

      return `
        <p class="brainstorm-card__text">${escapeHtml(t(textKey))}</p>
        <label class="field">
          <span class="field__label">${escapeHtml(t(labelKey))}</span>
          <input class="input" type="text" data-ref="answer" maxLength="800" autocomplete="off"
            spellcheck="false" value="${escapeHtml(answers[field])}"
            placeholder="${escapeHtml(t(placeholderKey))}"
            aria-label="${escapeHtml(t(titleKey))}">
        </label>
      `;
    }

    case 2: {
      const chips = RESTRICTION_OPTIONS.map((value) => {
        const active = answers.restrictions.includes(value);
        return `
          <button class="chip${active ? " is-active" : ""}" type="button"
            data-restriction="${escapeHtml(value)}" aria-pressed="${active ? "true" : "false"}">
            ${escapeHtml(optionLabel("restriction", value))}
          </button>
        `;
      }).join("");

      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step3Text"))}</p>
        <div class="chip-set" role="group" aria-label="${escapeHtml(t("brainstorm.step3Title"))}">
          ${chips}
        </div>
        <label class="field">
          <span class="field__label">${escapeHtml(t("brainstorm.restrictionsOtherLabel"))}</span>
          <input class="input" type="text" data-ref="restrictionsOther" maxLength="800" autocomplete="off"
            value="${escapeHtml(answers.restrictionsOther)}"
            placeholder="${escapeHtml(t("brainstorm.restrictionsOtherPlaceholder"))}">
        </label>
      `;
    }

    case 3:
      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step4Text"))}</p>
        ${renderChoiceList(
          "brainstorm-meal",
          "meal",
          MEAL_OPTIONS,
          answers.mealType,
          t("brainstorm.step4Title")
        )}
      `;

    case 4:
      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step5Text"))}</p>
        ${renderChoiceList(
          "brainstorm-time",
          "time",
          TIME_OPTIONS,
          answers.maxTime,
          t("brainstorm.step5Title")
        )}
      `;

    case 6:
      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step6Text"))}</p>
        ${renderChoiceList(
          "brainstorm-continent",
          "continent",
          CONTINENT_OPTIONS,
          answers.continent,
          t("brainstorm.step6Title")
        )}
      `;

    case 7: {
      const codes = sortedCountryCodes(countryCodesFor(answers.continent));
      if (answers.country && answers.country !== "any" && !codes.includes(answers.country)) {
        answers.country = "";
      }

      return `
        <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.step7Text"))}</p>
        <label class="field">
          <span class="field__label">${escapeHtml(t("brainstorm.countryLabel"))}</span>
          <select class="select" data-ref="country">
            <option value="">${escapeHtml(t("brainstorm.countryPlaceholder"))}</option>
            <option value="any" ${answers.country === "any" ? "selected" : ""}>
              ${escapeHtml(t("brainstorm.countryAny"))}
            </option>
            ${codes.map((code) => `
              <option value="${escapeHtml(code)}" ${answers.country === code ? "selected" : ""}>
                ${escapeHtml(countryName(code))}
              </option>
            `).join("")}
          </select>
        </label>
      `;
    }

    default:
      return renderSummary(answers);
  }
}

function renderSummary(answers) {
  const rows = [
    [
      t("brainstorm.summarySource"),
      answers.source === "pantry" ? t("brainstorm.choicePantry") : t("brainstorm.choiceFresh")
    ],
    [t("brainstorm.summaryRestrictions"), restrictionSummary(answers)],
    [t("brainstorm.summaryMealType"), optionLabel("meal", answers.mealType)],
    [t("brainstorm.summaryMaxTime"), optionLabel("time", answers.maxTime)],
    answers.source === "pantry"
      ? [t("brainstorm.summaryIngredients"), answers.pantry]
      : [t("brainstorm.summaryCraving"), answers.craving],
    [t("brainstorm.summaryContinent"), optionLabel("continent", answers.continent)],
    [t("brainstorm.summaryCountry"), countryName(answers.country)]
  ];

  return `
    <p class="brainstorm-card__text">${escapeHtml(t("brainstorm.summaryText"))}</p>
    <div class="brainstorm-summary">
      ${rows.map(([label, value]) => `
        <div class="brainstorm-summary__row">
          <span class="brainstorm-summary__label">${escapeHtml(label)}</span>
          <span class="brainstorm-summary__value">${escapeHtml(value)}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function restrictionSummary(answers) {
  const labels = answers.restrictions
    .filter((value) => value !== "none")
    .map((value) => optionLabel("restriction", value));
  const other = answers.restrictionsOther.trim();

  if (other) labels.push(other);
  if (!labels.length && answers.restrictions.includes("none")) {
    return t("brainstorm.restrictionNone");
  }

  return labels.join(", ");
}

function updateNextButton(root, step, answers) {
  const button = root.querySelector('[data-action="next"]');
  if (button) button.disabled = !isStepValid(step, answers);
}

function syncChoices(root, name) {
  root.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.closest(".choice")?.classList.toggle("is-selected", input.checked);
  });
}

function bindChoice(root, name, field, answers, step, onChange) {
  const inputs = [...root.querySelectorAll(`input[name="${name}"]`)];

  inputs.forEach((input) => {
    input.addEventListener("change", () => {
      answers[field] = input.value;
      onChange?.();
      syncChoices(root, name);
      updateNextButton(root, step, answers);
    });
  });

  syncChoices(root, name);
}

function bindQuestion(root, step, answers, goNext) {
  switch (step) {
    case 1:
      bindChoice(root, "brainstorm-source", "source", answers, step);
      break;

    case 5: {
      const field = answers.source === "pantry" ? "pantry" : "craving";
      const input = root.querySelector('[data-ref="answer"]');

      input?.addEventListener("input", () => {
        answers[field] = input.value;
        updateNextButton(root, step, answers);
      });

      input?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.isComposing) {
          event.preventDefault();
          goNext();
        }
      });
      break;
    }

    case 2: {
      const chips = [...root.querySelectorAll("[data-restriction]")];
      const otherInput = root.querySelector('[data-ref="restrictionsOther"]');

      const syncChips = () => {
        chips.forEach((chip) => {
          const active = answers.restrictions.includes(chip.dataset.restriction);
          chip.classList.toggle("is-active", active);
          chip.setAttribute("aria-pressed", active ? "true" : "false");
        });
      };

      chips.forEach((chip) => {
        chip.addEventListener("click", () => {
          const value = chip.dataset.restriction;

          if (value === "none") {
            answers.restrictions = answers.restrictions.includes("none") ? [] : ["none"];
            if (answers.restrictions.includes("none")) answers.restrictionsOther = "";
          } else {
            const selected = answers.restrictions.filter((item) => item !== "none");
            const index = selected.indexOf(value);
            if (index >= 0) selected.splice(index, 1);
            else selected.push(value);
            answers.restrictions = selected;
          }

          if (otherInput) otherInput.value = answers.restrictionsOther;
          syncChips();
          updateNextButton(root, step, answers);
        });
      });

      otherInput?.addEventListener("input", () => {
        answers.restrictionsOther = otherInput.value;

        if (answers.restrictionsOther.trim() && answers.restrictions.includes("none")) {
          answers.restrictions = answers.restrictions.filter((item) => item !== "none");
          syncChips();
        }

        updateNextButton(root, step, answers);
      });
      break;
    }

    case 3:
      bindChoice(root, "brainstorm-meal", "mealType", answers, step);
      break;

    case 4:
      bindChoice(root, "brainstorm-time", "maxTime", answers, step);
      break;

    case 6:
      bindChoice(root, "brainstorm-continent", "continent", answers, step, () => {
        answers.country = "";
      });
      break;

    case 7: {
      const select = root.querySelector('[data-ref="country"]');
      select?.addEventListener("change", () => {
        answers.country = select.value;
        updateNextButton(root, step, answers);
      });
      break;
    }
  }
}

export function openWizard(root, initialAnswers, mode = "AI", initialStep = 1, ctx) {
  stopRetryTimer();
  state.pendingReauthAnswers = null;

  const answers = createAnswers(initialAnswers);
  let step = initialStep;

  const goNext = () => {
    if (!isStepValid(step, answers) || step >= TOTAL_STEPS) return;
    step += 1;
    paint();
  };

  const goBack = () => {
    if (step === 1) {
      ctx.renderHome(root);
      return;
    }
    step -= 1;
    paint();
  };

  function paint() {
    state.wizardDraft = { step, answers, mode };
    const isSummary = step === TOTAL_STEPS;

    root.innerHTML = `
      <div class="page-header">
        <div>
          <p class="wizard__progress">
            ${escapeHtml(t("brainstorm.stepCounter", { current: step, total: TOTAL_STEPS }))}
          </p>
          <h1 class="page-title" tabindex="-1" data-ref="title">
            ${escapeHtml(stepTitle(step, answers))}
          </h1>
        </div>
        <button class="icon-button" type="button" data-action="exit"
                aria-label="${escapeHtml(t("common.close"))}">
          ${icon("close")}
        </button>
      </div>

      <section class="brainstorm-card">
        <div class="brainstorm-card__body">
          ${renderQuestion(step, answers)}

          <div class="brainstorm-actions brainstorm-actions--split">
            <button class="button button--secondary" type="button" data-action="back">
              ${escapeHtml(t("common.back"))}
            </button>
            ${isSummary
              ? mode === "prompt"
                ? `<button class="button" type="button" data-action="copy-prompt">
                    ${escapeHtml(t("brainstorm.copyPromptBtn"))}
                  </button>`
                : `<button class="button" type="button" data-action="generate">
                    ${escapeHtml(t("brainstorm.generateBtn"))}
                  </button>`
              : `<button class="button" type="button" data-action="next"
                  ${isStepValid(step, answers) ? "" : "disabled"}>
                  ${escapeHtml(t("common.next"))}
                </button>`}
          </div>
        </div>
      </section>
    `;

    root.querySelector('[data-action="exit"]')?.addEventListener("click", () => {
      ctx.renderHome(root);
    });

    root.querySelector('[data-action="back"]')?.addEventListener("click", goBack);

    if (isSummary) {
      if (mode === "prompt") {
        root.querySelector('[data-action="copy-prompt"]')?.addEventListener("click", () => {
          ctx.renderPrompt(root, answers);
        });
      } else {
        root.querySelector('[data-action="generate"]')?.addEventListener("click", () => {
          ctx.runGeneration(root, answers);
        });
      }
    } else {
      root.querySelector('[data-action="next"]')?.addEventListener("click", goNext);
      bindQuestion(root, step, answers, goNext);
    }

    window.requestAnimationFrame(() => {
      const target = step === 5
        ? root.querySelector('[data-ref="answer"]')
        : root.querySelector('[data-ref="title"]');
      target?.focus();
    });
  }

  paint();
}
