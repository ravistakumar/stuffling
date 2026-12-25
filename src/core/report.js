// Looks at a finished creature and says whether it can really be sewn, and what it needs.
import { sub, unit, add, mul } from "./shapes.js";
import { assemble, carry, holds, mass } from "./body.js";
import { inspect, makePattern } from "./pattern.js";
import { bounds, makeMeshes } from "./mesh.js";
import { layPages, LIMIT } from "./sheets.js";
import { nest } from "./nest.js";

export const SMALL = 3.2; // cm. The choking-hazard cylinder in US rule 16 CFR 1501.4 is 1.25 inches (3.17 cm) wide.
const FLUFF = 0.03; // grams of polyester filling in a cubic centimetre of a softly filled toy. A rough estimate, not a measured number.

export function balance(made, model) { // an estimate: where the middle of the weight is, compared with what touches the table
  let M = 0, c = [0, 0, 0]; for (const P of model.parts) { const m = mass(P); for (const map of P.maps) { M += m.v; c = add(c, mul(carry(map, m.c), m.v)); } } c = mul(c, 1 / M);
  const [lo] = bounds(made), feet = []; for (const m of made.meshes) if (!m.feature) for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i + 1] < lo[1] + 0.6) for (const { map } of m.insts) feet.push([map.s * m.pos[i] + map.t, m.pos[i + 2]]);
  const h = hull(feet); let margin = Infinity, way = [0, 0]; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], d = -((c[0] - a[0]) * n[0] + (c[2] - a[1]) * n[1]); if (d < margin) { margin = d; way = n; } }
  if (h.length < 3) margin = -1; const angle = (Math.atan2(margin, c[1] - lo[1]) * 180) / Math.PI; return { volume: M, middle: c, margin, angle, falls: Math.abs(way[1]) > Math.abs(way[0]) ? (way[1] > 0 ? "forwards" : "backwards") : "sideways" };
}
function hull(p) { p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && side(h.at(-2), h.at(-1), q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())]; }

// A creature with mistakes is still worth looking at, so this builds as much as it can.
export function build(recipe) { const model = assemble(recipe); try { const pattern = makePattern(model); return { recipe, model, pattern, made: makeMeshes(pattern) }; } catch (e) { if (!model.problems.length) throw e; return { recipe, model, pattern: null, made: null }; } }
export function judge(recipe, built = build(recipe)) {
  const { model, pattern } = built, problems = [...model.problems], notes = [], r1 = (v) => Math.round(v * 10) / 10;
  if (problems.length) return { name: recipe.name, works: false, problems: problems.slice(0, 8), notes };
  for (const P of model.parts) if (!P.copy) {
    const o = P.spec, w = `"${P.name}"`, [a, b] = o.size;
    if (P.kind === "round" && Math.min(a, b) < 3) problems.push(`${w} is only ${Math.min(a, b)} cm. Balls smaller than 3 cm are too fiddly to sew, turn and stuff. Make it bigger, or use a patch.`);
    else if (P.kind === "round" && 2 * Math.max(...P.w) < 1.9) problems.push(`The pieces of ${w} are only ${(2 * Math.max(...P.w)).toFixed(1)} cm wide. Make it bigger. (In the recipe: or use "pieces": 4.)`);
    if (P.kind === "tube") { const thin = 2 * (P.r1 ? Math.min(P.r0, P.r1) : P.r0); if (thin < 2.4) problems.push(`${w} is only ${thin.toFixed(1)} cm wide. It needs at least 2.4 cm to be turned inside out and stuffed.`); else if (b > 5.5 * thin) problems.push(`${w} is ${b} cm long and only ${thin.toFixed(1)} cm wide. That is very hard to turn inside out. Make it shorter or wider.`); }
    if (P.kind === "flat" && !o.single && (P.wide < 2 || Math.min(a, b) < 2.2)) problems.push(`${w} has an opening of only ${P.wide.toFixed(1)} cm. It needs 2 cm to be turned inside out. Make it bigger. (In the recipe: or add "single": true to cut it from one layer.)`);
    if (P.kind === "flat" && o.thick && o.thick < 1.5) problems.push(`${w}: "thick" should be 0 or at least 1.5 cm.`);
  }
  const seen = inspect(pattern); problems.push(...seen.bad.map((b) => b.text));
  let ease = 0; for (const j of pattern.joins) { const d = Math.abs(j.hole - j.open); ease = Math.max(ease, d / j.open); if (d > 0.5 && d > 0.1 * j.open) problems.push(`The opening of "${j.child.name}" is ${j.open.toFixed(1)} cm round, but its place on "${j.on.name}" is ${j.hole.toFixed(1)} cm. Move it further from the top or bottom point of "${j.on.name}". (In the recipe: or give "${j.on.name}" more "pieces".)`); }
  // Two parts can't be sewn on the same line.
  const rings = pattern.joins.flatMap((j) => (j.child.spec.pair ? [j.child.ring, j.child.ring.map((p) => [2 * j.on.c[0] - p[0], p[1], p[2]])] : [j.child.ring]).map((line) => ({ j, line }))), clash = new Set();
  rings.forEach((A, i) => rings.slice(i + 1).forEach((B) => { if (A.j.on !== B.j.on) return; let d = Infinity; for (const p of A.line) for (const q of B.line) d = Math.min(d, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); if (d < 0.2 ** 2) clash.add(A.j.child.name === B.j.child.name ? `The copies of "${A.j.child.name}" overlap where they are sewn on. Move them apart or make them narrower.` : `"${A.j.child.name}" and "${B.j.child.name}" overlap where they are sewn on "${A.j.on.name}". Move them apart or make one narrower.`); })); problems.push(...clash);
  // Does anything run into, or hide inside, a part it isn't sewn to?
  const bodies = model.parts.filter((P) => P.kind !== "flat").flatMap((P) => P.maps.map((map) => ({ P, map }))), inside = (p, skip) => bodies.find(({ P, map }) => !skip.includes(P) && holds(P, [(p[0] - map.t) / map.s, p[1], p[2]]) > 0.15)?.P;
  for (const m of built.made.meshes) { if (m.feature) continue; const P = m.part, hits = new Map(), n = m.pos.length / 3; for (let i = 0; i < n; i += 2) { const q = inside(carry(m.insts[0].map, [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]), [P, ...(P.on ? [P.on] : []), ...model.parts.filter((Q) => Q.on === P)]); if (q) hits.set(q, (hits.get(q) ?? 0) + 2); } for (const [q, k] of hits) if (k > 0.33 * n) problems.push(q.name === P.name ? `The copies of "${P.name}" run into each other. Make them thinner or move them apart.` : `"${P.name}" runs into "${q.name}". Move one of them, or make it smaller.`); }
  for (const f of model.features) { const q = inside(add(carry(f.maps[0], f.S), mul(unit(sub(carry(f.maps[0], f.S), carry(f.maps[0], f.onPart.c))), 0.3)), [f.onPart]); if (q) problems.push(`"${f.name}" is hidden behind "${q.name}". Move it.`); }
  if (recipe.for === "baby") { for (const p of recipe.parts) if (p.single || Math.min(...p.size) < SMALL) problems.push(`"${p.name}" is a small part, and this one is for a baby. Make it at least ${SMALL} cm in every direction${p.single ? ' and leave out "single"' : ""}, or leave it out.`); }
  const stand = balance(built.made, model); if (recipe.stands && stand.angle < 5) problems.push(`It would probably fall ${stand.falls}. Move the heavy parts back over the base, or spread the legs. (In the recipe: "flat_bottom": true on the body helps, or leave out "stands".)`);
  const pages = problems.length ? null : layPages(pattern); if (pages && pages.count > LIMIT) problems.push(`The pattern needs ${pages.count} sheets of paper. Keep it under ${LIMIT}: make the creature smaller or use fewer parts.`);
  const [lo, hi] = bounds(built.made), report = { name: recipe.name, works: !problems.length, problems: [...new Set(problems)].slice(0, 8), notes, size: sub(hi, lo).map(r1), seams: pattern.seams.length, worst: seen.worst, ease: Math.round(ease * 100), stands: stand.angle >= 5, angle: Math.round(stand.angle), pieces: pattern.sheet.reduce((a, p) => a + p.cut + p.flip, 0), papers: pattern.sheet.length };
  if (report.works) Object.assign(report, { sheets: pages.count, stuffing: Math.max(10, Math.round((stand.volume * FLUFF) / 10) * 10), fabric: fabric(pattern) }); return report;
}
// How much of each colour to buy, by laying all the pieces out on a strip of fabric.
export function fabric(pattern) {
  const by = new Map(); for (const p of pattern.sheet) { if (!by.has(p.color)) by.set(p.color, []); for (let i = 0; i < p.cut + p.flip; i++) by.get(p.color).push({ pts: p.cutLine }); }
  return [...by].map(([color, items]) => { const wide = Math.max(...items.map(({ pts }) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return Math.min(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); })), area = items.reduce((a, { pts }) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return a + (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)); }, 0), width = Math.min(60, Math.max(wide + 1, 6, Math.sqrt(area) * 1.15)), n = nest(items, { width, height: 200, cell: 0.5, gap: 0.2 }), up = (v) => Math.ceil(v / 5) * 5; return { color, name: colorName(color), width: up(Math.max(...n.places.map((p) => p?.right ?? 60))), length: up(Math.max(...n.places.map((p) => p?.bottom ?? 60))) }; }).sort((a, b) => b.width * b.length - a.width * a.length);
}
const NAMES = { "#ffffff": "white", "#fbf3e2": "cream", "#e8d3b0": "beige", "#c9a07a": "light brown", "#8a5a3a": "brown", "#4d3324": "dark brown", "#2b2430": "black", "#7d7f86": "grey", "#c6c9cf": "light grey", "#474b55": "dark grey", "#d7363f": "red", "#8f1f33": "dark red", "#ee7a5f": "coral", "#f08a3c": "orange", "#f6c945": "yellow", "#fae79a": "pale yellow", "#c79a2b": "mustard", "#7bb35b": "green", "#3b7a4a": "dark green", "#c9e2a4": "pale green", "#4aa79a": "teal", "#a9ded3": "mint", "#3f6f9f": "blue", "#28365c": "navy", "#8fa9c4": "grey blue", "#8fcbec": "light blue", "#cbdcec": "pale blue", "#7a5aa6": "purple", "#c9b3e2": "lilac", "#f3a6b4": "pink", "#e0568a": "bright pink", "#fbd9dc": "pale pink", "#e5808a": "dark pink" };
const lab = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
export function colorName(c) { const a = lab(c); let best = "", d = Infinity; for (const [h, n] of Object.entries(NAMES)) { const b = lab(h), e = (a[0] - b[0]) ** 2 + 2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); if (e < d) { d = e; best = n; } } return best; }
