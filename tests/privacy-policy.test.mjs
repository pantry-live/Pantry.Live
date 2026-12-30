import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const LEGAL_FILES = [
  ["en", "../legal/privacy-en.html"],
  ["nl", "../legal/privacy-nl.html"],
  ["de", "../legal/privacy-de.html"]
];

const LOCAL_KEYS = [
  "pantry.guest.v1",
  "pantry.guest.owner.v1",
  "pantry.cache.v1.",
  "sb-mpqasknhpcmpbehpegnu-auth-token",
  "pantry_session_open"
];

test("privacy policy files have the same section ids in the same order", () => {
  const sections = LEGAL_FILES.map(([, path]) =>
    [...read(path).matchAll(/<section id="([^"]+)"/g)].map((match) => match[1])
  );

  assert.deepEqual(sections[0], [
    "data-controller",
    "overview",
    "local-data",
    "pantry-account",
    "ai-assistant",
    "legal-basis",
    "international-transfers",
    "retention-deletion",
    "your-rights",
    "childrens-privacy",
    "changes"
  ]);
  assert.deepEqual(sections[1], sections[0]);
  assert.deepEqual(sections[2], sections[0]);
});

test("privacy policy files share the same effective date and cover the backend", () => {
  for (const [language, path] of LEGAL_FILES) {
    const html = read(path);
    const meta = html.match(/class="legal-doc__meta">([^<]+)</)?.[1] || "";

    assert.match(meta, /27/, `${language} effective day missing`);
    assert.match(meta, /2026/, `${language} effective year missing`);
    assert.match(html, /Supabase/, `${language} policy must name Supabase`);
    assert.match(html, /Limited Use/, `${language} policy must keep Limited Use`);
    assert.match(html, /private\.signup_allowlist/, `${language} policy must disclose the tester allowlist`);
    assert.doesNotMatch(html, /Google Drive|drive\.file|pantry\.session\.v1|intent\.v1/,
      `${language} policy must not mention removed Drive storage`);

    for (const key of LOCAL_KEYS) {
      assert.ok(html.includes(key), `${language} policy must list ${key}`);
    }
  }
});

test("configured Supabase origin is allowed by the CSP and no secret key is in config", () => {
  const config = read("../config.js");
  const url = config.match(/supabaseUrl:\s*"([^"]+)"/)?.[1];
  const key = config.match(/supabaseAnonKey:\s*"([^"]+)"/)?.[1];

  assert.ok(url?.startsWith("https://") && url.endsWith(".supabase.co"));
  assert.ok(key && !key.startsWith("sb_secret_"));
  assert.doesNotMatch(config, /service_role/i);

  const index = read("../index.html");
  const privacy = read("../privacy.html");
  const connect = index.match(/connect-src([\s\S]*?);/)?.[1] || "";

  assert.ok(connect.includes(url), "index.html connect-src must allow Supabase");
  assert.ok(privacy.includes(url), "privacy.html connect-src must allow Supabase");
  assert.match(privacy, /script-src 'self'/);
  assert.doesNotMatch(privacy, /signin|auth-gate|login/i);
});
