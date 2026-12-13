import assert from "node:assert/strict";
import test from "node:test";

import { buildCookingItems } from "../js/views/cooking-overlay.js";
import { cssEscape, SERVINGS_MAX, SERVINGS_MIN } from "../js/views/cooking-shared.js";

test("buildCookingItems splits steps into ordered items", () => {
  const items = buildCookingItems({
    steps: "Chop the onion\n\nFry until golden\nServe"
  });

  assert.deepEqual(items, [
    { text: "Chop the onion", current: 1, total: 3 },
    { text: "Fry until golden", current: 2, total: 3 },
    { text: "Serve", current: 3, total: 3 }
  ]);
});

test("buildCookingItems returns no items without steps", () => {
  assert.deepEqual(buildCookingItems({ steps: "" }), []);
  assert.deepEqual(buildCookingItems({ steps: "  \n  " }), []);
  assert.deepEqual(buildCookingItems({}), []);
});

test("buildCookingItems trims surrounding whitespace", () => {
  const items = buildCookingItems({ steps: "  Stir  \n  Rest  " });

  assert.deepEqual(items.map((item) => item.text), ["Stir", "Rest"]);
});

test("cooking servings bounds are sane", () => {
  assert.equal(SERVINGS_MIN, 1);
  assert.equal(SERVINGS_MAX, 99);
  assert.ok(SERVINGS_MIN < SERVINGS_MAX);
});

test("cssEscape falls back without the CSS API", () => {
  assert.equal(cssEscape('a"b\\c'), 'a\\"b\\\\c');
});
