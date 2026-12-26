// Reads what a chatbot wrote and turns it into a clean creature, or a list of things to fix.
import { FLAT, PATCHES, ROUND } from "./shapes.js";
export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }
const COLOR = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export const SHAPES = [...ROUND, "tube", "cone", "flat"];
export const EYES = ["dot", "round", "sleepy", "happy"];
export const MOUTHS = ["smile", "cat", "flat", "sad", "wobbly", "open"];
export const FOR = ["baby", "child", "anyone"];
export const FABRICS = ["fleece", "felt"];

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  // An answer that was cut off hides the ones after it, so look for a later recipe that is whole.
  if (depth && like.length) for (let at = text.lastIndexOf("{"), tries = 0; at > start && tries < 400; at = text.lastIndexOf("{", at - 1), tries++) {
    for (let end = text.lastIndexOf("}"), k = 0; end > at && k < 6; end = text.lastIndexOf("}", end - 1), k++) { const t = text.slice(at, end + 1); if (keys(t).filter((k) => like.includes(k)).length > 2) return { whole: [t], cut: false }; }
  }
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a stuffed animal."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([/\{\s*["\u201c\u201d]/.test(text) ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no creature in this text. If your AI asked you something, answer it there first. Then copy its whole answer, with the part between { and }."]);
}
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "");
const arc = (r, from, to, y = 0, k = 1) => Array.from({ length: 13 }, (_, i) => { const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180; return [r * Math.cos(a), y + k * r * Math.sin(a)]; });

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const num = (v, what, min, max, usual) => { if (v === undefined || v === null) return usual; const n = Number(v); if (!Number.isFinite(n) || typeof v === "object" || typeof v === "boolean") { problems.push(`${what} should be a number.`); return usual; } if (n < min || n > max) { problems.push(`${what} is ${Math.abs(n) > 1e6 ? "far too big" : n}. It has to be between ${min} and ${max}.`); return usual; } return Math.round(n * 1000) / 1000; };
  const list = (v, what, min, max, usual) => { if (v === undefined || v === null) return usual && [...usual]; if (!Array.isArray(v) || v.length !== 2) { problems.push(`${what} should be a list of 2 numbers.`); return usual && [...usual]; } return v.map((x, i) => num(x, what, min[i], max[i], usual?.[i] ?? 0)); };
  const color = (v, what, usual) => { if (v === undefined || v === null) return usual; if (COLOR(v)) return v.toLowerCase(); problems.push(`${what} should look like "#e09f3e".`); return usual; };
  const one = (v, what, all, usual) => { if (v === undefined || v === null) return usual; const t = text(v, 20).toLowerCase(); if (all.includes(t)) return t; problems.push(`${what} should be one of: ${all.join(", ")}.`); return usual; };
  const AT = [[-360, -90], [360, 90]], recipe = { name: text(raw.name, 40) || "A soft somebody", line: text(raw.line, 120), for: one(raw.for, '"for"', FOR, "anyone"), fabric: one(raw.fabric, '"fabric"', FABRICS, "fleece"), seam: num(raw.seam, '"seam"', 0.4, 1.2, 0.7), stands: raw.stands === true, parts: [] };
  const many = (v, key, most) => { const l = v ?? []; if (!Array.isArray(l)) { problems.push(`"${key}" should be a list.`); return []; } if (l.length > most) problems.push(`"${key}" can hold at most ${most}.`); return l.slice(0, most); }, names = new Map();
  many(raw.parts, "parts", 20).forEach((l, i) => {
    const o = obj(l); if (!o) { problems.push(`Part ${i + 1} should look like { "name": "body", "shape": "egg", "size": [14, 16] }.`); return; }
    let name = text(o.name, 24) || `part ${i + 1}`; const w = `"${name}"`, shape = one(o.shape, `${w}: "shape"`, SHAPES, "ball"), kind = ROUND.includes(shape) ? "round" : shape === "flat" ? "flat" : "tube"; if (names.has(name)) { problems.push(`Two parts are called ${w}. Give every part its own name.`); return; }
    const part = { name, shape, kind, size: list(o.size, `${w}: "size"`, [1, 1], [45, 45], kind === "round" ? [12, 12] : [5, 7]), color: color(o.color, `${w}: "color"`, "#c9a27e"), on: null };
    if (recipe.parts.length) { const on = o.on === undefined || o.on === null ? recipe.parts[0].name : text(o.on, 24), base = names.get(on); if (!base) problems.push(`${w} is sewn on "${on}", but there is no earlier part with that name.`); else if (base.kind !== "round") problems.push(`${w} is sewn on "${on}", but parts can only be sewn on a ball, egg, pear or drop.`); part.on = on; part.at = list(o.at, `${w}: "at"`, ...AT, [0, 90]); if (o.point !== undefined && o.point !== null) part.point = list(o.point, `${w}: "point"`, ...AT, [0, 0]); part.pair = o.pair === true;
      const r = obj(o.repeat); if (r) part.repeat = { count: Math.round(num(r.count, `${w}: "count"`, 1, 12, 2)), step: list(r.step, `${w}: "step"`, [-180, -90], [180, 90], [0, -15]) };
    } else if (kind !== "round") problems.push(`The first part is the one everything is sewn to, so it has to be a ball, egg, pear or drop. ${w} is a ${shape}.`);
    if (kind === "round") { part.pieces = Math.round(num(o.pieces, `${w}: "pieces"`, 4, 8, part.size[0] < 7 ? 4 : 6)); if (part.pieces % 2) part.pieces++; part.front = color(o.front, `${w}: "front"`, null); part.front_pieces = num(o.front_pieces, `${w}: "front_pieces"`, 1, 5, part.pieces === 8 ? 3 : 1) >= 3 && part.pieces > 4 ? 3 : 1; part.flat_bottom = o.flat_bottom === true; part.tilt = num(o.tilt, `${w}: "tilt"`, -120, 120, 0); if (part.on && o.sink !== undefined && o.sink !== null) part.sink = num(o.sink, `${w}: "sink"`, 0.1, 20, 1); }
    if (kind === "tube") { if (shape === "tube") { part.tip = num(o.tip, `${w}: "tip"`, 0, 40, part.size[0] * 0.9); part.sole = color(o.sole, `${w}: "sole"`, part.color); } }
    if (kind === "flat") { part.outline = one(o.outline, `${w}: "outline"`, FLAT, "round"); part.inside = color(o.inside, `${w}: "inside"`, part.color); part.turn = num(o.turn, `${w}: "turn"`, -360, 360, 0); part.single = o.single === true; part.thick = part.single ? 0 : num(o.thick, `${w}: "thick"`, 0, 8, 0); }
    names.set(name, part); recipe.parts.push(part);
  });
  // The face and the patches become one list of flat things that lie on the skin.
  const features = [], ink = "#2b2430", first = recipe.parts.find((p) => p.name === "head")?.name ?? recipe.parts[0]?.name, onto = (v, w) => { const n = v === undefined || v === null ? first : text(v, 24); if (names.get(n)?.kind === "round") return n; if (names.size) problems.push(`${w} is on "${n}", but it has to be on a ball, egg, pear or drop with that name.`); return null; };
  const face = raw.face === undefined || raw.face === null ? null : obj(raw.face); if (raw.face && !face) problems.push('"face" should look like { "on": "head", "eyes": { "style": "dot", "size": 1.6, "at": [22, 8] } }.');
  if (face) {
    const on = onto(face.on, '"face"'), put = (f, where = on) => where && features.push({ shift: [0, 0], turn: 0, pair: false, layer: 0, stitched: false, ...f, on: where }), else_ = (o, s) => { if (o.on === undefined || o.on === null) return on; s.on = onto(o.on, '"face"'); return s.on; }, part = (k) => { const v = face[k]; if (v === undefined || v === null || v === false) return null; const o = obj(v); if (!o) problems.push(`"face": "${k}" should be an object.`); return o; }; recipe.face = { on };
    const e = part("eyes"); if (e) {
      const s = { style: one(e.style, 'eyes: "style"', EYES, "dot"), size: num(e.size, 'eyes: "size"', 0.6, 8, 1.6), at: list(e.at, 'eyes: "at"', ...AT, [22, 8]), color: color(e.color, 'eyes: "color"', ink) }, z = s.size, all = { at: s.at, pair: true, blink: true }; recipe.face.eyes = s; s.at[0] = Math.abs(s.at[0]) || 1;
      if (s.style === "dot") { put({ ...all, name: "eyes", shape: "oval", size: [z, z * 1.12], color: s.color }); put({ ...all, name: "eye sparkles", shape: "oval", size: [z * 0.3, z * 0.3], shift: [-z * 0.14, z * 0.24], same: true, color: "#ffffff", layer: 1, stitched: true }); }
      if (s.style === "round") { put({ ...all, name: "eye whites", shape: "oval", size: [z, z], color: "#fffdf6" }); put({ ...all, name: "pupils", shape: "oval", size: [z * 0.6, z * 0.66], shift: [-z * 0.07, -z * 0.02], color: s.color, layer: 1 }); put({ ...all, name: "eye sparkles", shape: "oval", size: [z * 0.2, z * 0.2], shift: [-z * 0.16, z * 0.13], same: true, color: "#ffffff", layer: 2, stitched: true }); }
      if (s.style === "sleepy") put({ ...all, name: "eyes", size: [z, z * 0.5], color: s.color, lines: [arc(z / 2, 180, 360, z * 0.12, 0.62), [[z * 0.42, -z * 0.08], [z * 0.62, -z * 0.26]]], stitched: true });
      if (s.style === "happy") put({ ...all, name: "eyes", size: [z, z * 0.6], color: s.color, lines: [arc(z / 2, 180, 0, -z * 0.15, 0.85)], stitched: true });
    }
    const c = part("cheeks"); if (c) { const s = { size: num(c.size, 'cheeks: "size"', 0.6, 8, 1.8), at: list(c.at, 'cheeks: "at"', ...AT, [38, -10]), color: color(c.color, 'cheeks: "color"', "#f79aa6") }; recipe.face.cheeks = s; put({ name: "cheeks", shape: "oval", size: [s.size, s.size * 0.78], at: s.at, color: s.color, pair: true }, else_(c, s)); }
    const n = part("nose"); if (n) { const s = { size: num(n.size, 'nose: "size"', 0.6, 12, 1.8), at: list(n.at, 'nose: "at"', ...AT, [0, 0]), color: color(n.color, 'nose: "color"', ink) }; recipe.face.nose = s; put({ name: "nose", shape: "nose", size: [s.size, s.size * 0.74], at: s.at, color: s.color, layer: 1 }, else_(n, s)); }
    const m = part("mouth"); if (m) {
      const s = { style: one(m.style, 'mouth: "style"', MOUTHS, "smile"), size: num(m.size, 'mouth: "size"', 0.6, 14, 3), at: list(m.at, 'mouth: "at"', ...AT, [0, -12]), color: color(m.color, 'mouth: "color"', ink) }, z = s.size; recipe.face.mouth = s; const where = else_(m, s), base = { name: "mouth", at: s.at, color: s.color, size: [z, z * 0.5] };
      if (s.style === "open") { put({ ...base, shape: "drop", size: [z, z * 0.8], turn: 180 }, where); put({ name: "tongue", shape: "oval", size: [z * 0.52, z * 0.32], shift: [0, -z * 0.17], at: s.at, color: "#f2788c", layer: 1 }, where); }
      else put({ ...base, stitched: true, lines: { smile: [arc(z / 2, 200, 340, z * 0.22, 0.85)], sad: [arc(z / 2, 155, 25, -z * 0.3, 0.7)], flat: [[[-z / 2, 0], [0, 0], [z / 2, 0]]], cat: [[[0, z * 0.32], [0, z * 0.05]], arc(z / 4, 180, 360, z * 0.05).map(([x, y]) => [x - z / 4, y]), arc(z / 4, 180, 360, z * 0.05).map(([x, y]) => [x + z / 4, y])], wobbly: [Array.from({ length: 25 }, (_, i) => [(i / 24 - 0.5) * z, Math.sin((i / 24) * 4 * Math.PI) * z * 0.08])] }[s.style] }, where);
    }
  }
  recipe.patches = []; const under = [];
  many(raw.patches, "patches", 12).forEach((l, i) => {
    const o = obj(l); if (!o) { problems.push(`Patch ${i + 1} should look like { "name": "tummy", "on": "body", "shape": "oval", "size": [6, 7], "at": [0, -5] }.`); return; } const name = text(o.name, 24) || `patch ${i + 1}`, w = `"${name}"`, on = onto(o.on ?? recipe.parts[0]?.name, w);
    const p = { name, on, shape: one(o.shape, `${w}: "shape"`, PATCHES, "oval"), size: list(o.size, `${w}: "size"`, [0.5, 0.5], [30, 30], [3, 3]), at: list(o.at, `${w}: "at"`, ...AT, [0, 0]), color: color(o.color, `${w}: "color"`, "#fff3dc"), turn: num(o.turn, `${w}: "turn"`, -360, 360, 0), pair: o.pair === true }; recipe.patches.push(p); if (on) under.push({ ...p, shift: [0, 0], layer: 0, stitched: false });
  });
  // What comes later lies on top of what it covers.
  features.unshift(...under); const wide = new Map(recipe.parts.map((p) => [p.name, Math.max(...p.size) / 2])), spot = ({ at: [a, b] }, flip) => { const A = (a * Math.PI) / 180 * flip, B = (b * Math.PI) / 180; return [Math.sin(A) * Math.cos(B), Math.sin(B), Math.cos(A) * Math.cos(B)]; }, gap = (f, g) => Math.min(...(f.pair || g.pair ? [1, -1] : [1]).map((s) => { const p = spot(f, 1), q = spot(g, s); return Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) * (wide.get(f.on) ?? 1); }));
  features.forEach((f, i) => { if (!f.lines) for (const g of features.slice(0, i)) if (!g.lines && g.on === f.on && gap(f, g) < (Math.max(...f.size) + Math.max(...g.size)) / 2) f.layer = Math.max(f.layer, g.layer + 1); });
  // Things smaller than a centimetre are hopeless to cut. Embroider them. For babies, the same goes for anything that could be swallowed.
  for (const f of features) if (!f.lines && (Math.min(...f.size) < 1 || (recipe.for === "baby" && Math.min(...f.size) < 3.2))) f.stitched = true;
  if (!recipe.parts.length && !problems.length) problems.push('The recipe needs "parts", for example "parts": [{ "name": "body", "shape": "egg", "size": [14, 16] }].');
  const copies = new Map(); let total = 0; for (const p of recipe.parts) { const n = (copies.get(p.on) ?? 1) * (p.pair ? 2 : 1) * (p.repeat?.count ?? 1); copies.set(p.name, n); total += n; }
  if (total > 48) problems.push(`That makes ${total > 1000 ? "far too many" : total} parts, counting pairs and repeats. Keep it under 48: every one has to be sewn.`);
  if (problems.length) throw new RecipeError([...new Set(problems)].slice(0, 12));
  Object.defineProperty(recipe, "features", { value: features, enumerable: false }); return recipe;
}
