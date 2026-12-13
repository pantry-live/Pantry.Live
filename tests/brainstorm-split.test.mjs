import assert from "node:assert/strict";
import test from "node:test";

import { setLanguage, t } from "../js/i18n.js";
import {
  createAnswers,
  isStepValid,
  stepTitle,
  TOTAL_STEPS
} from "../js/views/brainstorm-wizard.js";

setLanguage("en");

test("brainstorm wizard has eight steps", () => {
  assert.equal(TOTAL_STEPS, 8);
});

test("createAnswers fills safe defaults", () => {
  const answers = createAnswers();

  assert.equal(answers.source, "");
  assert.equal(answers.pantry, "");
  assert.equal(answers.craving, "");
  assert.deepEqual(answers.restrictions, []);
  assert.equal(answers.mealType, "");
  assert.equal(answers.maxTime, "");
  assert.equal(answers.continent, "");
  assert.equal(answers.country, "");
});

test("createAnswers copies restrictions and clears retired meals", () => {
  const restrictions = ["vegan"];
  const answers = createAnswers({ restrictions, mealType: "any", source: "pantry" });

  assert.deepEqual(answers.restrictions, ["vegan"]);
  assert.notEqual(answers.restrictions, restrictions);
  assert.equal(answers.mealType, "");
  assert.equal(answers.source, "pantry");
});

test("isStepValid enforces each question", () => {
  const answers = createAnswers();

  assert.equal(isStepValid(1, answers), false);
  answers.source = "pantry";
  assert.equal(isStepValid(1, answers), true);

  assert.equal(isStepValid(2, answers), false);
  answers.restrictions = ["vegan"];
  assert.equal(isStepValid(2, answers), true);

  assert.equal(isStepValid(3, answers), false);
  answers.mealType = "dinner";
  assert.equal(isStepValid(3, answers), true);

  assert.equal(isStepValid(4, answers), false);
  answers.maxTime = "30";
  assert.equal(isStepValid(4, answers), true);

  assert.equal(isStepValid(5, answers), false);
  answers.pantry = "rice";
  assert.equal(isStepValid(5, answers), true);

  assert.equal(isStepValid(6, answers), false);
  answers.continent = "europe";
  assert.equal(isStepValid(6, answers), true);

  assert.equal(isStepValid(7, answers), false);
  answers.country = "any";
  assert.equal(isStepValid(7, answers), true);

  assert.equal(isStepValid(8, answers), true);
});

test("isStepValid accepts free-text restrictions", () => {
  const answers = createAnswers({ restrictionsOther: "no sesame" });

  assert.equal(isStepValid(2, answers), true);
});

test("stepTitle maps the summary and first step", () => {
  assert.equal(stepTitle(1, createAnswers()), t("brainstorm.step1Title"));
  assert.equal(stepTitle(8, createAnswers()), t("brainstorm.summaryTitle"));
});
