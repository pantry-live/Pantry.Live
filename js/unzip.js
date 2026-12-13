/*
 * Pantry — minimal ZIP reader.
 *
 * Reads the central directory, then each entry. Stored (uncompressed) and
 * deflate entries are supported. Deflate uses the browser's built-in
 * DecompressionStream, so no library is needed.
 *
 * Imported archives are untrusted input, so every size and entry count is
 * bounded to avoid memory exhaustion from oversized or malformed archives.
 */

const decoder = new TextDecoder("utf-8");

export const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 500;
export const MAX_ENTRY_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024;

async function inflateRaw(bytes, maxBytes) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("unsupported-browser");
  }
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("zip-entry-too-large");
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * @param {ArrayBuffer} buffer
 * @returns {Promise<{ name: string, text: string }[]>}
 */
export async function readZip(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length > MAX_ARCHIVE_BYTES) throw new Error("zip-too-large");

  const view = new DataView(buffer);

  // The end-of-central-directory record sits in the last 64 KB plus 22 bytes.
  let end = -1;
  const lowest = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= lowest; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("not-a-zip");

  const count = view.getUint16(end + 10, true);
  if (count > MAX_ZIP_ENTRIES) throw new Error("zip-too-many-entries");

  let position = view.getUint32(end + 16, true);
  const entries = [];
  let totalBytes = 0;

  for (let n = 0; n < count; n += 1) {
    if (position + 46 > bytes.length) throw new Error("bad-zip");
    if (view.getUint32(position, true) !== 0x02014b50) throw new Error("bad-zip");

    const flags = view.getUint16(position + 8, true);
    const method = view.getUint16(position + 10, true);
    const compressedSize = view.getUint32(position + 20, true);
    const uncompressedSize = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const localOffset = view.getUint32(position + 42, true);

    if (flags & 0x1) throw new Error("encrypted-zip");

    const next = position + 46 + nameLength + extraLength + commentLength;
    if (next > bytes.length) throw new Error("bad-zip");

    const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength));
    position = next;

    if (name.endsWith("/") || name.startsWith("__MACOSX/")) continue;
    if (uncompressedSize > MAX_ENTRY_BYTES) throw new Error("zip-entry-too-large");

    if (localOffset + 30 > bytes.length) throw new Error("bad-zip");
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    if (dataStart + compressedSize > bytes.length) throw new Error("bad-zip");

    const data = bytes.subarray(dataStart, dataStart + compressedSize);

    let content;
    if (method === 0) content = data;
    else if (method === 8) {
      content = await inflateRaw(data, Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - totalBytes));
    } else {
      throw new Error("unsupported-compression");
    }

    if (content.byteLength > MAX_ENTRY_BYTES) throw new Error("zip-entry-too-large");
    totalBytes += content.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error("zip-too-large");

    entries.push({ name, text: decoder.decode(content), flags });
  }

  return entries;
}
