/*
 * Pantry: daily quota and short-window attempt accounting.
 *
 * One Durable Object instance exists per account email. Cloudflare serializes
 * requests for an instance, so reserve/commit/release cannot race. The object
 * uses the SQLite-backed Durable Object storage API; state is written inside a
 * transaction so a concurrent request always sees the previous result.
 */

const STATE_KEY = "state";
const DEFAULT_DAILY_LIMIT = 20;
const DEFAULT_RESERVATION_TTL_MS = 120000;
const DEFAULT_ATTEMPT_WINDOW_MS = 600000;

function utcDay(now) {
  return new Date(now).toISOString().slice(0, 10);
}

function freshState(day) {
  return {
    day,
    committed: 0,
    reservations: {},
    attempts: []
  };
}

function normalizeState(state, now) {
  const day = utcDay(now);
  const next = state && typeof state === "object" ? state : freshState(day);

  if (next.day !== day) {
    next.day = day;
    next.committed = 0;
    next.reservations = {};
  }

  if (!next.reservations || typeof next.reservations !== "object") {
    next.reservations = {};
  }

  if (!Array.isArray(next.attempts)) next.attempts = [];
  return next;
}

function purgeExpired(state, now, attemptWindowMs) {
  for (const [id, expiresAt] of Object.entries(state.reservations)) {
    if (!Number.isFinite(expiresAt) || expiresAt <= now) {
      delete state.reservations[id];
    }
  }

  const cutoff = now - attemptWindowMs;
  state.attempts = state.attempts.filter((at) => Number.isFinite(at) && at > cutoff);
}

function reserve(state, body) {
  const reservationId = String(body.reservationId || "");
  if (!reservationId) return { ok: false, code: "bad_request" };

  const now = body.now;
  const dailyLimit = Number.isFinite(body.dailyLimit) ? body.dailyLimit : DEFAULT_DAILY_LIMIT;
  const reservationTtlMs = Number.isFinite(body.reservationTtlMs)
    ? body.reservationTtlMs
    : DEFAULT_RESERVATION_TTL_MS;
  const attemptLimit = Number.isFinite(body.attemptLimit) && body.attemptLimit > 0
    ? body.attemptLimit
    : Infinity;

  if (Object.prototype.hasOwnProperty.call(state.reservations, reservationId)) {
    const active = Object.keys(state.reservations).length;
    return {
      ok: true,
      remaining: Math.max(0, dailyLimit - state.committed - active)
    };
  }

  if (state.attempts.length >= attemptLimit) {
    return { ok: false, code: "too_many_requests" };
  }

  const active = Object.keys(state.reservations).length;
  if (state.committed + active >= dailyLimit) {
    return { ok: false, code: "daily_limit", remaining: 0 };
  }

  state.attempts.push(now);
  state.reservations[reservationId] = now + reservationTtlMs;

  return {
    ok: true,
    remaining: Math.max(0, dailyLimit - state.committed - active - 1)
  };
}

function commit(state, body) {
  const reservationId = String(body.reservationId || "");
  if (!reservationId) return { ok: false, code: "bad_request" };

  if (!Object.prototype.hasOwnProperty.call(state.reservations, reservationId)) {
    return { ok: true, committed: state.committed };
  }

  delete state.reservations[reservationId];
  state.committed += 1;
  return { ok: true, committed: state.committed };
}

function release(state, body) {
  const reservationId = String(body.reservationId || "");
  if (reservationId) delete state.reservations[reservationId];
  return { ok: true };
}

export class QuotaDurableObject {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const operation = url.pathname.replace(/^\/+/, "");

    let body;
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    if (!Number.isFinite(body.now)) body.now = Date.now();
    if (!Number.isFinite(body.attemptWindowMs)) {
      body.attemptWindowMs = DEFAULT_ATTEMPT_WINDOW_MS;
    }

    const result = await this.ctx.storage.transaction(async (txn) => {
      const state = normalizeState(await txn.get(STATE_KEY), body.now);
      purgeExpired(state, body.now, body.attemptWindowMs);

      let response;
      switch (operation) {
        case "reserve":
          response = reserve(state, body);
          break;
        case "commit":
          response = commit(state, body);
          break;
        case "release":
          response = release(state, body);
          break;
        default:
          response = { ok: false, code: "bad_operation" };
      }

      await txn.put(STATE_KEY, state);
      return response;
    });

    return Response.json(result);
  }
}
