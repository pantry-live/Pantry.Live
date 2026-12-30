import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_ARCHIVE_BYTES,
  MAX_ENTRY_BYTES,
  MAX_TOTAL_BYTES,
  MAX_ZIP_ENTRIES,
  readZip
} from "../js/unzip.js";
import { MAX_IMPORT_RECIPES, importFile } from "../js/importer.js";

function buildStoredZip(name, text) {
  const nameBytes = new TextEncoder().encode(name);
  const content = new TextEncoder().encode(text);
  const localSize = 30 + nameBytes.length + content.length;
  const centralSize = 46 + nameBytes.length;
  const buffer = new ArrayBuffer(localSize + centralSize + 22);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(26, nameBytes.length, true);
  bytes.set(nameBytes, 30);
  bytes.set(content, 30 + nameBytes.length);

  const cd = localSize;
  view.setUint32(cd, 0x02014b50, true);
  view.setUint16(cd + 4, 20, true);
  view.setUint16(cd + 6, 20, true);
  view.setUint32(cd + 20, content.length, true);
  view.setUint32(cd + 24, content.length, true);
  view.setUint16(cd + 28, nameBytes.length, true);
  view.setUint16(cd + 34, 0, true);
  view.setUint16(cd + 36, 0, true);
  view.setUint32(cd + 38, 0, true);
  view.setUint32(cd + 42, 0, true);
  bytes.set(nameBytes, cd + 46);

  const eocd = cd + centralSize;
  view.setUint32(eocd, 0x06054b50, true);
  view.setUint16(eocd + 8, 1, true);
  view.setUint16(eocd + 10, 1, true);
  view.setUint32(eocd + 12, centralSize, true);
  view.setUint32(eocd + 16, localSize, true);

  return buffer;
}

function buildStoredZipMany(entries) {
  const encoder = new TextEncoder();
  const prepared = entries.map(({ name, text }) => ({
    nameBytes: encoder.encode(name),
    content: encoder.encode(text)
  }));
  const localSize = prepared.reduce((sum, entry) => sum + 30 + entry.nameBytes.length + entry.content.length, 0);
  const centralSize = prepared.reduce((sum, entry) => sum + 46 + entry.nameBytes.length, 0);
  const buffer = new ArrayBuffer(localSize + centralSize + 22);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let localOffset = 0;
  const offsets = [];

  for (const entry of prepared) {
    offsets.push(localOffset);
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint16(localOffset + 26, entry.nameBytes.length, true);
    view.setUint32(localOffset + 18, entry.content.length, true);
    view.setUint32(localOffset + 22, entry.content.length, true);
    bytes.set(entry.nameBytes, localOffset + 30);
    bytes.set(entry.content, localOffset + 30 + entry.nameBytes.length);
    localOffset += 30 + entry.nameBytes.length + entry.content.length;
  }

  let cd = localSize;
  prepared.forEach((entry, index) => {
    view.setUint32(cd, 0x02014b50, true);
    view.setUint16(cd + 4, 20, true);
    view.setUint16(cd + 6, 20, true);
    view.setUint32(cd + 20, entry.content.length, true);
    view.setUint32(cd + 24, entry.content.length, true);
    view.setUint16(cd + 28, entry.nameBytes.length, true);
    view.setUint32(cd + 42, offsets[index], true);
    bytes.set(entry.nameBytes, cd + 46);
    cd += 46 + entry.nameBytes.length;
  });

  const eocd = cd;
  view.setUint32(eocd, 0x06054b50, true);
  view.setUint16(eocd + 8, prepared.length, true);
  view.setUint16(eocd + 10, prepared.length, true);
  view.setUint32(eocd + 12, centralSize, true);
  view.setUint32(eocd + 16, localSize, true);
  return buffer;
}

test("readZip reads a stored entry", async () => {
  const entries = await readZip(buildStoredZip("recipe.txt", "Title: Soup"));

  assert.deepEqual(
    entries.map(({ name, text }) => ({ name, text })),
    [{ name: "recipe.txt", text: "Title: Soup" }]
  );
});

test("readZip rejects archives with too many entries", async () => {
  const buffer = new ArrayBuffer(22);
  const view = new DataView(buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, MAX_ZIP_ENTRIES + 1, true);
  view.setUint16(10, MAX_ZIP_ENTRIES + 1, true);

  await assert.rejects(() => readZip(buffer), /zip-too-many-entries/);
});

test("readZip rejects oversized entries before decompressing", async () => {
  const buffer = buildStoredZip("recipe.txt", "x");
  const view = new DataView(buffer);
  const cd = view.getUint32(buffer.byteLength - 22 + 16, true);
  view.setUint32(cd + 24, MAX_ENTRY_BYTES + 1, true);

  await assert.rejects(() => readZip(buffer), /zip-entry-too-large/);
});

test("readZip rejects entries whose data runs past the archive", async () => {
  const buffer = buildStoredZip("recipe.txt", "hello");
  const view = new DataView(buffer);
  const cd = view.getUint32(buffer.byteLength - 22 + 16, true);
  view.setUint32(cd + 20, 10_000, true);

  await assert.rejects(() => readZip(buffer), /bad-zip/);
});

test("import limits stay bounded", () => {
  assert.equal(MAX_ARCHIVE_BYTES, 5 * 1024 * 1024);
  assert.equal(MAX_ZIP_ENTRIES, 500);
  assert.equal(MAX_ENTRY_BYTES, 512 * 1024);
  assert.equal(MAX_TOTAL_BYTES, 1.5 * 1024 * 1024);
  assert.equal(MAX_IMPORT_RECIPES, 300);
});

test("importFile rejects more than 300 recipes in one archive", async () => {
  const store = await import("../js/store.js");
  globalThis.window = {
    ...globalThis.window,
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (...args) => clearTimeout(...args)
  };
  await store.init({ detectedLanguage: "en" });
  const entries = Array.from({ length: MAX_IMPORT_RECIPES + 1 }, (_, index) => ({
    name: `recipe-${index}.txt`,
    text: `Title: Recipe ${index}\nCategory: Dinner\n\nIngredients:\nwater\n\nSteps:\nboil\n`
  }));
  const buffer = buildStoredZipMany(entries);
  await assert.rejects(
    () => importFile({
      name: "many.zip",
      size: buffer.byteLength,
      arrayBuffer: async () => buffer
    }),
    /too-many-recipes/
  );
  assert.equal(store.getRecipes().length, 0);
});

test("importFile rejects files above the size limit without reading them", async () => {
  let read = false;

  await assert.rejects(
    () => importFile({
      name: "huge.zip",
      size: MAX_ARCHIVE_BYTES + 1,
      arrayBuffer: async () => {
        read = true;
        return new ArrayBuffer(0);
      }
    }),
    /file-too-large/
  );

  assert.equal(read, false);
});
