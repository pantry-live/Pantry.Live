/*
 * Pantry: Brainstorm error actions.
 *
 * A small, pure mapping from generation error codes to the action the
 * Brainstorm view offers. Keeping it separate makes the mapping testable
 * without a DOM.
 */

const WAIT_SECONDS = 60;

export const ERROR_ACTIONS = {
  invalidKey: { action: "reauth", messageKey: "brainstorm.errorInvalidKey" },
  dailyLimit: { action: "none", messageKey: "brainstorm.errorRateLimit", showReset: true },
  tooManyRequests: {
    action: "wait",
    messageKey: "brainstorm.errorTooManyRequests",
    waitSeconds: WAIT_SECONDS
  },
  upstreamRateLimited: {
    action: "wait",
    messageKey: "brainstorm.errorUpstreamRateLimited",
    waitSeconds: WAIT_SECONDS
  },
  rateLimit: {
    action: "wait",
    messageKey: "brainstorm.errorUpstreamRateLimited",
    waitSeconds: WAIT_SECONDS
  },
  modelUnavailable: {
    action: "wait",
    messageKey: "brainstorm.errorModelUnavailable",
    waitSeconds: WAIT_SECONDS
  },
  request: { action: "change", messageKey: "brainstorm.errorRequest" },
  permission: { action: "none", messageKey: "brainstorm.errorPermission" },
  server: { action: "retry", messageKey: "brainstorm.errorServer" },
  network: { action: "retry", messageKey: "brainstorm.errorNetwork" },
  malformed: { action: "retry", messageKey: "brainstorm.errorMalformed" },
  outputTruncated: { action: "retry", messageKey: "brainstorm.errorOutputTruncated" }
};

export function getErrorAction(code) {
  return ERROR_ACTIONS[code] || ERROR_ACTIONS.server;
}

/** The next UTC midnight, matching the Worker's per-day quota reset. */
export function nextDailyReset(now = Date.now()) {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}
