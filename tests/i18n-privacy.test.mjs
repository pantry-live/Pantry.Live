import assert from "node:assert/strict";
import test from "node:test";

import { getManual, setLanguage, t } from "../js/i18n.js";

const PRIVACY_KEYS = [
  "privacy.title",
  "privacy.openFullPolicy",
  "privacy.backToApp",
  "privacy.loading"
];

for (const language of ["nl", "en", "de"]) {
  test(`Privacy modal strings exist in ${language}`, () => {
    setLanguage(language);

    for (const key of PRIVACY_KEYS) {
      const value = t(key);
      assert.notEqual(value, key, `${key} is missing in ${language}`);
      assert.ok(value.trim().length > 0, `${key} is empty in ${language}`);
    }
  });

  test(`Manual privacy section stays brief in ${language}`, () => {
    setLanguage(language);

    const privacy = getManual().find((section) => section.id === "privacy");
    assert.ok(privacy, "manual privacy section is missing");

    const title = t(privacy.title);
    const body = t(privacy.body);

    assert.notEqual(title, privacy.title);
    assert.notEqual(body, privacy.body);
    assert.ok(body.length > 0, "manual privacy body is empty");
    assert.ok(body.length < 600, "manual privacy body duplicates the full policy");
  });
}
