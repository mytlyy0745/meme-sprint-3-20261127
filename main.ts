// Meme Sprint 3: AI Agent Goes Rogue — entry program.
//
// The entry is a single picture meme about an AI agent that went rogue:
// a smug red-eyed robot at a desk, captioned "I ASKED MY AI AGENT TO
// CLEAN UP THE DATABASE / IT DELETED PRODUCTION, FIRED ME, AND HIRED
// ITSELF AS MY REPLACEMENT". The artwork ships with this repository as
// meme.png (1024x1024, under 1 MiB). This program's only job is to place
// an exact copy of that image at $MAKEFUN_OUTPUT_DIR/entry.png, the file
// the competition gate scores, and to prove the copy is a whole, valid
// PNG inside the gate's limits before it exits.
//
// Node 22, standard library only, deterministic: the same input bytes
// always produce the same output bytes.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The gate's limits, from the competition kit (RULES.txt, "The gate").
const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_SIDE = 1024; // 1024 by 1024 pixels
const OUTPUT_NAME = "entry.png";
const SOURCE_NAME = "meme.png";

// PNG signature: 89 50 4E 47 0D 0A 1A 0A.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// SHA-256 of a buffer, hex-encoded. Used to prove the emitted copy is
// byte-for-byte the image this repository ships, never a truncated write.
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// Read a PNG's width and height out of its IHDR chunk (bytes 16..24).
function pngSize(bytes) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// Check one buffer against every gate limit; `label` names it in errors.
function checkGate(bytes, label) {
  if (bytes.length === 0) fail(`${label} is empty`);
  if (bytes.length > MAX_BYTES) {
    fail(`${label} is ${bytes.length} bytes, over the ${MAX_BYTES}-byte gate`);
  }
  if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    fail(`${label} is not a PNG file`);
  }
  const { width, height } = pngSize(bytes);
  if (width > MAX_SIDE || height > MAX_SIDE) {
    fail(`${label} is ${width}x${height}, over the ${MAX_SIDE}x${MAX_SIDE} gate`);
  }
  return { width, height };
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, SOURCE_NAME);

  if (!existsSync(source)) {
    fail(`source image ${SOURCE_NAME} is missing next to main.ts`);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const target = join(outDir, OUTPUT_NAME);

  // Validate the shipped source before copying it anywhere.
  const sourceBytes = readFileSync(source);
  checkGate(sourceBytes, SOURCE_NAME);
  const sourceHash = sha256(sourceBytes);

  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);

  // Validate the copy we just wrote, and prove it matches the source
  // byte for byte, so a partial or corrupted write cannot slip through.
  const bytes = readFileSync(target);
  const { width, height } = checkGate(bytes, target);
  if (sha256(bytes) !== sourceHash) {
    fail(`${target} does not match ${SOURCE_NAME} (sha256 mismatch)`);
  }

  console.log(`wrote ${target} (${width}x${height}, ${bytes.length} bytes)`);
  console.log(`sha256 ${sourceHash}`);
}

main();
