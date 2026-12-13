import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { getManual, setLanguage, t } from "../js/i18n.js";

const i18nDir = fileURLToPath(new URL("../js/i18n", import.meta.url));
const i18nBarrel = fileURLToPath(new URL("../js/i18n.js", import.meta.url));

function i18nSources() {
  const files = [i18nBarrel];

  for (const entry of readdirSync(i18nDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(join(i18nDir, entry.name));
    }
  }

  return files;
}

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

test("i18n modules contain no full legal policy text", () => {
  const forbidden = [
    /class="legal-doc"/i,
    /Effective Date/i,
    /Data Controller/i,
    /Google API Services User Data Policy/i,
    /Limited Use/i
  ];

  for (const file of i18nSources()) {
    const source = readFileSync(file, "utf8");

    for (const pattern of forbidden) {
      assert.doesNotMatch(source, pattern, `${file} contains full legal policy text`);
    }
  }
});
