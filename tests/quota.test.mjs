import assert from "node:assert/strict";
import test from "node:test";

import { createQuotaNamespace } from "./helpers/mocks.mjs";

const NOW = Date.UTC(2026, 10, 29, 12, 0, 0);
const DAY_MS = 86400000;
const EMAIL = "tester@example.com";

function createStub() {
  const namespace = createQuotaNamespace();
  return { namespace, stub: namespace.get(EMAIL) };
}

async function call(stub, operation, body = {}) {
  const response = await stub.fetch(`https://quota.internal/${operation}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ now: NOW, ...body })
  });
  return response.json();
}

function reserve(stub, reservationId, overrides = {}) {
  return call(stub, "reserve", {
    reservationId,
    dailyLimit: 20,
    reservationTtlMs: 120000,
    ...overrides
  });
}

test("commit consumes a reservation and counts exactly once", async () => {
  const { namespace, stub } = createStub();

  assert.deepEqual(await call(stub, "commit", { reservationId: "missing" }), {
    ok: true,
    committed: 0
  });

  assert.equal((await reserve(stub, "r1")).ok, true);
  assert.deepEqual(await call(stub, "commit", { reservationId: "r1" }), {
    ok: true,
    committed: 1
  });
  assert.deepEqual(await call(stub, "commit", { reservationId: "r1" }), {
    ok: true,
    committed: 1
  });

  assert.equal(namespace.state(EMAIL).committed, 1);
  assert.deepEqual(namespace.state(EMAIL).reservations, {});
});

test("release frees an active reservation without counting it", async () => {
  const { namespace, stub } = createStub();

  await reserve(stub, "r1", { dailyLimit: 1 });
  await call(stub, "release", { reservationId: "r1" });

  assert.equal((await reserve(stub, "r2", { dailyLimit: 1 })).ok, true);
  assert.equal(namespace.state(EMAIL).committed, 0);
});

test("parallel reserves cannot exceed the daily limit", async () => {
  const { stub } = createStub();

  const results = await Promise.all([
    reserve(stub, "a", { dailyLimit: 1 }),
    reserve(stub, "b", { dailyLimit: 1 })
  ]);

  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal(results.find((result) => !result.ok).code, "daily_limit");
});

test("an expired reservation frees a slot", async () => {
  const { stub } = createStub();

  await reserve(stub, "old", { dailyLimit: 1, reservationTtlMs: 1000 });

  const blocked = await reserve(stub, "blocked", { dailyLimit: 1 });
  assert.equal(blocked.code, "daily_limit");

  const freed = await reserve(stub, "new", {
    dailyLimit: 1,
    reservationTtlMs: 1000,
    now: NOW + 1001
  });
  assert.equal(freed.ok, true);
});

test("the quota resets on the next UTC day", async () => {
  const { namespace, stub } = createStub();

  for (let index = 0; index < 2; index += 1) {
    const reservationId = `r${index}`;
    assert.equal((await reserve(stub, reservationId, { dailyLimit: 2 })).ok, true);
    await call(stub, "commit", { reservationId });
  }

  assert.equal((await reserve(stub, "full", { dailyLimit: 2 })).code, "daily_limit");

  const nextDay = await reserve(stub, "next-day", {
    dailyLimit: 2,
    now: NOW + DAY_MS
  });
  assert.equal(nextDay.ok, true);
  assert.equal(namespace.state(EMAIL).day, "2026-11-30");
  assert.equal(namespace.state(EMAIL).committed, 0);
});

test("attempts are only limited when a limit is supplied", async () => {
  const { stub } = createStub();

  for (let index = 0; index < 25; index += 1) {
    const result = await reserve(stub, `r${index}`, { dailyLimit: 100 });
    assert.equal(result.ok, true);
    await call(stub, "release", { reservationId: `r${index}` });
  }
});

test("re-reserving the same id does not consume another attempt", async () => {
  const { stub } = createStub();

  assert.equal((await reserve(stub, "a", { attemptLimit: 1 })).ok, true);
  assert.equal((await reserve(stub, "a", { attemptLimit: 1 })).ok, true);
});

test("the attempt window rejects and then recovers", async () => {
  const { stub } = createStub();

  assert.equal((await reserve(stub, "a", {
    attemptLimit: 1,
    attemptWindowMs: 600000
  })).ok, true);

  await call(stub, "release", { reservationId: "a" });

  const blocked = await reserve(stub, "b", {
    attemptLimit: 1,
    attemptWindowMs: 600000
  });
  assert.equal(blocked.code, "too_many_requests");

  const later = await reserve(stub, "c", {
    attemptLimit: 1,
    attemptWindowMs: 600000,
    now: NOW + 600001
  });
  assert.equal(later.ok, true);
});
