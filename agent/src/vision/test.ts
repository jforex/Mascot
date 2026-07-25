// Test the damage scorer on a local image.
// Usage: npx tsx src/vision/test.ts <path-to-image> [peril]
import { readFileSync } from "node:fs";
import { scoreDamage } from "./score.js";

const path = process.argv[2];
const peril = process.argv[3] ?? "flood";
if (!path) {
  console.error("Usage: npx tsx src/vision/test.ts <image-path> [peril]");
  process.exit(1);
}

const buf = readFileSync(path);
const ext = path.split(".").pop()?.toLowerCase();
const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

const result = await scoreDamage(buf.toString("base64"), mime, peril);
console.log(JSON.stringify(result, null, 2));
