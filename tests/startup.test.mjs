import assert from "node:assert/strict";
import test from "node:test";

import { resolveStartMode } from "../js/startup.js";

test("an active account session bypasses the splash even on a cold start", () => {
  assert.equal(resolveStartMode({ hasProfile: true, wasOpen: false, hasLocalData: false }), "account");
});

test("a previously open guest with local data opens directly", () => {
  assert.equal(resolveStartMode({ hasProfile: false, wasOpen: true, hasLocalData: true }), "guest");
});

test("guest intro shows without a prior open session or local data", () => {
  assert.equal(resolveStartMode({ hasProfile: false, wasOpen: true, hasLocalData: false }), "intro");
  assert.equal(resolveStartMode({ hasProfile: false, wasOpen: false, hasLocalData: true }), "intro");
});
