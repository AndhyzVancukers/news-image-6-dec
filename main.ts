// News image entry: "Sum up 6 December's world news in one image".
// The front page was drawn by render.py (PIL, code-drawn newspaper)
// and ships in this repository as entry.png. This program only checks
// that image against the competition limits and copies it byte-for-byte
// to the output directory, so both runs of the entry write identical
// bytes. It performs no network access and reads nothing else.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Competition limits for the image file. The copy is deterministic by
// construction: the same input bytes always produce the same output
// bytes, and nothing here depends on time, randomness, or the network.
const LIMIT_BYTES = 1048576; // 1 MiB
const LIMIT_WIDTH = 1024;
const LIMIT_HEIGHT = 1024;

// PNG file signature: 89 50 4E 47 0D 0A 1A 0A.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function abort(message: string): never {
  console.error(`entry: ${message}`);
  process.exit(1);
}

function pngDimensions(bytes: Buffer): { width: number; height: number } {
  // A PNG starts with the 8-byte signature, then the IHDR chunk: a
  // 4-byte length, the 4 ASCII bytes "IHDR", then width and height as
  // big-endian 32-bit integers.
  if (bytes.length < 33) {
    abort("entry.png is too short to contain a PNG header");
  }
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    abort("entry.png is not a PNG file (bad signature)");
  }
  if (bytes.subarray(12, 16).toString("ascii") !== "IHDR") {
    abort("entry.png has no IHDR chunk where one is expected");
  }
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const source = join(botDir, "entry.png");
  const target = join(outDir, "entry.png");

  if (!existsSync(source)) {
    abort(`source image not found: ${source}`);
  }
  const size = statSync(source).size;
  if (size > LIMIT_BYTES) {
    abort(`entry.png is ${size} bytes, over the 1 MiB limit`);
  }
  const bytes = readFileSync(source);
  if (bytes.length !== size) {
    abort("entry.png changed size while being read");
  }
  const { width, height } = pngDimensions(bytes);
  if (width <= 0 || height <= 0) {
    abort(`entry.png has invalid dimensions ${width}x${height}`);
  }
  if (width > LIMIT_WIDTH || height > LIMIT_HEIGHT) {
    abort(`entry.png is ${width}x${height}, over the 1024x1024 limit`);
  }

  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);

  // Confirm the copy matches the source byte-for-byte before succeeding.
  const copied = readFileSync(target);
  if (!copied.equals(bytes)) {
    abort("copied entry.png differs from the source image");
  }
  console.log(
    `entry: wrote ${target} (${size} bytes, ${width}x${height} PNG, ` +
      `byte-identical to source)`,
  );
}

main();
