import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_ARCHIVE_BYTES,
  MAX_ZIP_ENTRIES,
  readZip
} from "../js/unzip.js";
import { importFile } from "../js/importer.js";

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
  view.setUint32(cd + 24, 10 * 1024 * 1024, true);

  await assert.rejects(() => readZip(buffer), /zip-entry-too-large/);
});

test("readZip rejects entries whose data runs past the archive", async () => {
  const buffer = buildStoredZip("recipe.txt", "hello");
  const view = new DataView(buffer);
  const cd = view.getUint32(buffer.byteLength - 22 + 16, true);
  view.setUint32(cd + 20, 10_000, true);

  await assert.rejects(() => readZip(buffer), /bad-zip/);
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
