import assert from "node:assert/strict";
import test from "node:test";

import { setLanguage, t } from "../js/i18n.js";

const ERROR_KEYS = [
  "brainstorm.errorTitle",
  "brainstorm.errorRateLimit",
  "brainstorm.errorRateLimitReset",
  "brainstorm.errorTooManyRequests",
  "brainstorm.errorUpstreamRateLimited",
  "brainstorm.errorInvalidKey",
  "brainstorm.reauthHint",
  "brainstorm.errorPermission",
  "brainstorm.errorRequest",
  "brainstorm.errorModelUnavailable",
  "brainstorm.errorServer",
  "brainstorm.errorNetwork",
  "brainstorm.errorMalformed",
  "brainstorm.errorOutputTruncated",
  "brainstorm.retryCountdown",
  "brainstorm.retryReady",
  "brainstorm.tryAgain",
  "brainstorm.changeAnswers",
  "brainstorm.useOwnChatBtn"
];

for (const language of ["nl", "en", "de"]) {
  test(`Brainstorm error messages exist in ${language}`, () => {
    setLanguage(language);

    for (const key of ERROR_KEYS) {
      const value = t(key);
      assert.notEqual(value, key, `${key} is missing in ${language}`);
      assert.ok(value.trim().length > 0, `${key} is empty in ${language}`);
    }
  });

  test(`Brainstorm reset and countdown copy keep placeholders in ${language}`, () => {
    setLanguage(language);

    assert.match(t("brainstorm.errorRateLimitReset"), /\{date\}/);
    assert.match(t("brainstorm.errorRateLimitReset"), /\{time\}/);
    assert.match(t("brainstorm.retryCountdown"), /\{seconds\}/);
  });
}
