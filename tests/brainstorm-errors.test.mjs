import assert from "node:assert/strict";
import test from "node:test";

import {
  ERROR_ACTIONS,
  getErrorAction,
  nextDailyReset
} from "../js/brainstorm-errors.js";

test("maps each Brainstorm error to an action", () => {
  const expected = {
    invalidKey: "reauth",
    dailyLimit: "none",
    tooManyRequests: "wait",
    upstreamRateLimited: "wait",
    rateLimit: "wait",
    modelUnavailable: "wait",
    request: "change",
    permission: "none",
    server: "retry",
    network: "retry",
    malformed: "retry",
    outputTruncated: "retry"
  };

  for (const [code, action] of Object.entries(expected)) {
    assert.equal(getErrorAction(code).action, action, code);
  }
});

test("the daily limit shows a reset moment and offers no retry", () => {
  const action = getErrorAction("dailyLimit");

  assert.equal(action.action, "none");
  assert.equal(action.showReset, true);
  assert.equal(action.waitSeconds, undefined);
});

test("temporary failures wait sixty seconds before retry", () => {
  for (const code of ["tooManyRequests", "upstreamRateLimited", "rateLimit", "modelUnavailable"]) {
    const action = getErrorAction(code);

    assert.equal(action.action, "wait", code);
    assert.equal(action.waitSeconds, 60, code);
  }
});

test("unknown errors fall back to a server retry", () => {
  const action = getErrorAction("something-new");

  assert.equal(action.action, "retry");
  assert.equal(action.messageKey, ERROR_ACTIONS.server.messageKey);
});

test("nextDailyReset returns the next UTC midnight", () => {
  const now = Date.UTC(2026, 0, 15, 12, 34, 56);

  assert.equal(nextDailyReset(now), Date.UTC(2026, 0, 16));
  assert.ok(nextDailyReset(now) > now);
});

test("nextDailyReset is always in the future", () => {
  for (const now of [
    Date.UTC(2026, 0, 15, 0, 0, 0),
    Date.UTC(2026, 5, 30, 23, 59, 59),
    Date.UTC(2026, 11, 31, 23, 59, 59)
  ]) {
    assert.ok(nextDailyReset(now) > now);
  }
});
