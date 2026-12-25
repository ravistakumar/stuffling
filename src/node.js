// Shared by the command line and the MCP server: check a creature and save it as a page and a preview picture.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { parseRecipe } from "./core/recipe.js";
import { build, judge } from "./core/report.js";
import { half, paint } from "./core/render.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
export const fileName = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "stuffling";

export function creaturePage(recipe) {
  const page = fs.readFileSync(path.join(root, "stuffling.html"), "utf8");
  const data = `<script type="application/json" id="given-recipe">${JSON.stringify(recipe).replace(/</g, "\\u003c")}</script>\n`;
  const at = page.lastIndexOf('<script type="module">');
  return page.slice(0, at) + data + page.slice(at);
}

// The stuffed creature from the front and from behind, as a PNG file. This is how an AI can look at its own work.
export function snapshot(recipe, built = build(recipe), side = 480) {
  if (!built.made) return null; const width = side * 2, height = side, views = [[24, 12], [155, 16]].map(([around, up]) => half(paint(built.made, built.model, { width: side * 2, height: side * 2, around, up, zoom: 1.2 }))), im = { data: new Uint8ClampedArray(width * height * 4) }; views.forEach((v, k) => { for (let y = 0; y < side; y++) im.data.set(v.data.subarray(y * side * 4, (y + 1) * side * 4), (y * width + k * side) * 4); });
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) for (let c = 0; c < 3; c++) rows[j * (width * 3 + 1) + 1 + i * 3 + c] = im.data[(j * width + i) * 4 + c];
  const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length); b.copy(out, 4); let crc = 0xffffffff; for (const v of b) { crc ^= v; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; } out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, b.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

// Writes <name>.html, and <name>.png if a picture is wanted, once everything fits. Existing files are
// never replaced: the next creature with the same name gets a number.
export function saveCreature(input, folder, { withPicture = false } = {}) {
  const recipe = parseRecipe(input), built = build(recipe), report = judge(recipe, built);
  if (!report.works) return report;
  fs.mkdirSync(folder, { recursive: true });
  let base = path.join(folder, fileName(recipe.name));
  for (let i = 2, first = base; fs.existsSync(`${base}.html`) || fs.existsSync(`${base}.png`); i++) base = `${first}-${i}`;
  fs.writeFileSync(`${base}.html`, creaturePage(recipe), { flag: "wx" });
  if (withPicture) fs.writeFileSync(`${base}.png`, snapshot(recipe, built), { flag: "wx" });
  return { ...report, html: `${base}.html`, ...(withPicture && { picture: `${base}.png` }) };
}
