// news-image-20261203 — a one-image summary of world news on Thursday 3 December 2026.
// Node 22, standard library only. No network at runtime: the image is held in this
// repository as image.png (a JPEG by its first bytes, which the gate accepts under the
// name entry.png) and this program copies it byte-for-byte to /output/entry.png.
//
// The image is a front-page montage for 3 December 2026: Kyiv under Russian missile
// attack (25 killed, German embassy damaged), the migrant boat disaster off Mauritania,
// Kim Jong Un's state visit to Xi Jinping in Beijing, the Pentagon confirming China
// tested a space-based weapon, the US Senate ordering the Epstein files released, and
// the UN report on war crimes in Lebanon. The masthead names the day it sums up.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_NAME = "image.png";
const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

const repoDir = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(repoDir, SOURCE_NAME);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outPath = join(outDir, "entry.png");

const bytes = readFileSync(sourcePath);

// The file must be a whole JPEG (magic FF D8 ... FF D9) within the gate's limits.
if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
  throw new Error(`${SOURCE_NAME}: not a JPEG (expected FF D8 magic)`);
}
if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
  throw new Error(`${SOURCE_NAME}: truncated JPEG (missing FF D9 end marker)`);
}
if (bytes.length > MAX_BYTES) {
  throw new Error(`${SOURCE_NAME}: ${bytes.length} bytes exceeds the ${MAX_BYTES} byte cap`);
}

const [width, height] = jpegDimensions(bytes);
if (width > MAX_WIDTH || height > MAX_HEIGHT) {
  throw new Error(`${SOURCE_NAME}: ${width}x${height} exceeds ${MAX_WIDTH}x${MAX_HEIGHT}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, bytes);

// Read the file back and refuse to report success unless the bytes on disk are
// exactly the bytes we meant to write (guards against a partial or failed write).
const written = readFileSync(outPath);
if (!written.equals(bytes)) {
  throw new Error(`${outPath}: written bytes differ from ${SOURCE_NAME}`);
}

const sha256 = createHash("sha256").update(bytes).digest("hex");
console.log(`wrote ${outPath}: ${width}x${height}, ${bytes.length} bytes, sha256 ${sha256}`);

// Scan the JPEG segment headers for the first Start-Of-Frame marker and read its
// height and width (stored big-endian, height first).
function jpegDimensions(buf: Buffer): [number, number] {
  let offset = 2;
  while (offset + 9 <= buf.length) {
    if (buf[offset] !== 0xff) throw new Error("malformed JPEG segment header");
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const h = buf.readUInt16BE(offset + 5);
      const w = buf.readUInt16BE(offset + 7);
      return [w, h];
    }
    offset += 2 + length;
  }
  throw new Error("no JPEG Start-Of-Frame marker found");
}
