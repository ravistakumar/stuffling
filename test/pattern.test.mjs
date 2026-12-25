// The maths, checked against answers that are known without this program.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bends, box, measure, offset } from "../src/core/shapes.js";
import { round } from "../src/core/body.js";
import { inspect } from "../src/core/pattern.js";
import { build, judge, colorName } from "../src/core/report.js";
import { layPages, onPage, PAGE, patternPages, steps } from "../src/core/sheets.js";
import { nest } from "../src/core/nest.js";
import { parseRecipe } from "../src/core/recipe.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../examples"), make = (r) => build(parseRecipe(r)), check = (r) => { const p = parseRecipe(r); return judge(p, build(p)); };
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) <= e, `${why ?? ""} got ${a}, expected ${b}`), edge = (p, k) => p.edges.find((e) => e.k === k), ball = (d, more) => ({ name: "body", shape: "ball", size: [d, d], ...more }), line = (e) => edge(e.p, e.k).pts, sheet = (b, name) => b.pattern.sheet.filter((p) => p.name === name), dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const shoelace = (p) => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;

test("a ball: every printed edge is half a great circle, pi times r", () => {
  for (const [d, pieces] of [[8, 4], [12, 6], [20, 8]]) { const b = make({ parts: [ball(d, { pieces })] }); for (const s of b.pattern.seams) for (const e of [s.a, s.b]) near(measure(line(e)), (Math.PI * d) / 2, 0.004 * d, `${d} cm in ${pieces}`); }
});
test("a ball: the slices are as wide as the circle at that height, divided by the number of slices", () => {
  const R = 7, N = 6, p = make({ parts: [ball(2 * R, { pieces: N })] }).pattern.pieces[0], pts = edge(p, "r").pts; let s = 0;
  for (const [i, [x]] of pts.entries()) { if (i) s += dist(pts[i], pts[i - 1]); const lat = s / R - Math.PI / 2; near(Math.abs(x), (Math.PI * R * Math.cos(lat)) / N, 0.06, `at ${((lat * 180) / Math.PI).toFixed(0)} degrees`); }
});
test("a ball: more slices come closer to the area of the ball, 4 pi r squared", () => {
  // A flat slice can't bulge sideways, so it is a little smaller than the skin it covers. That loss is known: it shrinks with the square of the number of slices.
  const loss = [4, 6, 8].map((N) => 1 - make({ parts: [ball(14, { pieces: N })] }).pattern.insts.reduce((a, t) => a + shoelace(t.piece.sew), 0) / (4 * Math.PI * 49)); assert.ok(loss[0] > loss[1] && loss[1] > loss[2] && loss[2] > 0 && loss[2] < 0.04, loss.join()); near(loss[1] / loss[2], (8 / 6) ** 2, 0.15, "ratio");
});
test("sewn again, the flat slices rebuild the 3D form", () => {
  // Walk up the printed edge. Its x gives the radius (N slices of 2x make the circle), its steps give the height.
  for (const [shape, size, N] of [["ball", [14, 14], 6], ["egg", [13, 17], 6], ["pear", [14, 14], 8], ["drop", [10, 14], 6]]) {
    const b = round(size, shape, { gores: N }), p = make({ parts: [{ name: "body", shape, size, pieces: N }] }).pattern.pieces[0], pts = edge(p, "r").pts; let h = 0, up = pts[0][1] < pts.at(-1)[1] ? 1 : -1, worst = 0; const rs = pts.map(([x]) => (Math.abs(x) * N) / Math.PI);
    const low = Math.min(...b.prof.a), at = (a) => { let i = 1; while (i < b.prof.a.length - 1 && b.prof.a[i] < a) i++; const f = (a - b.prof.a[i - 1]) / (b.prof.a[i] - b.prof.a[i - 1] || 1); return b.prof.r[i - 1] + (b.prof.r[i] - b.prof.r[i - 1]) * f; };
    const line = up > 0 ? pts : [...pts].reverse(), r2 = up > 0 ? rs : [...rs].reverse(); for (let i = 1; i < line.length; i++) { const ds = dist(line[i], line[i - 1]), dr = r2[i] - r2[i - 1]; h += Math.sqrt(Math.max(0, ds * ds - dr * dr)); if (i > 4 && i < line.length - 4) worst = Math.max(worst, Math.abs(at(low + h) - r2[i])); }
    near(h, size[1], 0.02 * size[1], `${shape} height`); assert.ok(worst < 0.25, `${shape}: radius is off by ${worst.toFixed(3)} cm`);
  }
});
test("a cone is the sector that school books give, and a round end fits its tube", () => {
  const b = make({ parts: [ball(16), { name: "horn", shape: "cone", size: [5, 9], on: "body", at: [0, 90] }] }), p = sheet(b, "horn")[0], slant = measure(edge(p, "l").pts); near(slant, measure(edge(p, "r").pts), 0.01, "both sides");
  const tip = p.sew.reduce((a, q) => (dist(q, edge(p, "l").pts[0]) < 1e-3 || dist(q, edge(p, "l").pts.at(-1)) < 1e-3 ? [...a, q] : a), []); assert.ok(tip.length);
  const L = edge(p, "l").pts, R = edge(p, "r").pts, ends = [L[0], L.at(-1)], apex = ends.find((q) => [R[0], R.at(-1)].some((r) => dist(q, r) < 0.01)), out = (l) => l.reduce((a, q) => (dist(q, apex) > dist(a, apex) ? q : a)), a = out(L), c = out(R), angle = Math.acos(((a[0] - apex[0]) * (c[0] - apex[0]) + (a[1] - apex[1]) * (c[1] - apex[1])) / (dist(a, apex) * dist(c, apex)));
  const P = b.model.parts[1], r = P.r0, full = Math.hypot(r, P.L); near(angle, (2 * Math.PI * r) / full, 0.02, "sector angle");
  const t = make({ parts: [ball(16), { name: "leg", shape: "tube", size: [5, 7], tip: 5, on: "body", at: [40, -20] }] }), [side, end] = [sheet(t, "leg").find((q) => edge(q, "tip")), sheet(t, "leg").find((q) => !edge(q, "tip"))]; near(measure(edge(side, "tip").pts), Math.PI * 5, 0.03, "cylinder"); near(measure([...end.sew, end.sew[0]]), Math.PI * 5, 0.03, "circle");
});
test("a mismatched pattern is caught: length, notches, tight bends and crossing lines", () => {
  const fresh = () => make({ parts: [ball(12, { flat_bottom: true })] }), kinds = (b) => inspect(b.pattern).bad.map((x) => x.kind); assert.deepEqual(kinds(fresh()), []);
  const long = fresh(), s = long.pattern.seams[0]; const E = edge(s.a.p, s.a.k); E.pts = E.pts.map(([x, y]) => [x * 1.1, y * 1.05]); assert.ok(kinds(long).includes("length"), "a stretched edge");
  const moved = fresh(), q = moved.pattern.pieces.find((p) => p.notches.length); q.notches[0] = { ...q.notches[0], p: [q.notches[0].p[0], q.notches[0].p[1] + 0.8] }; q.notches[0].at += 0.8; assert.ok(kinds(moved).includes("notch"), "a moved notch");
  const tight = [[0, 0], [2, 0], [2, 2], [1.05, 2], [1, 1.6], [0.95, 2], [0, 2]]; assert.ok(bends(tight).into < 0.7 || bends(tight).out < 0.7);
  const crossed = fresh(); crossed.pattern.sheet[0].cutLine = [[0, 0], [5, 5], [5, 0], [0, 5]]; assert.ok(kinds(crossed).includes("cross"));
});
test("the seam allowance is as wide as it says, all the way round", () => {
  const { cut } = offset(Array.from({ length: 120 }, (_, i) => [5 * Math.cos((i * Math.PI) / 60), 5 * Math.sin((i * Math.PI) / 60)]), 0.7); for (const p of cut) near(Math.hypot(...p), 5.7, 0.02);
  for (const p of make(JSON.parse(fs.readFileSync(`${root}/elephant.json`, "utf8"))).pattern.pieces) if (p.by) for (const q of p.cutLine) { let d = Infinity; p.sew.forEach((a, i) => { const c = p.sew[(i + 1) % p.sew.length], v = [c[0] - a[0], c[1] - a[1]], f = Math.max(0, Math.min(1, ((q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2 || 1))); d = Math.min(d, dist(q, [a[0] + v[0] * f, a[1] + v[1] * f])); }); assert.ok(d > 0.6 && d < 1.9, `${p.name}: ${d.toFixed(2)} cm`); }
});

for (const f of fs.readdirSync(root)) test(`example ${f} can be sewn, and every piece fits its page`, () => {
  const r = parseRecipe(fs.readFileSync(path.join(root, f), "utf8")), b = build(r), j = judge(r, b); assert.deepEqual(j.problems, []); assert.ok(j.worst < 0.02 && j.ease <= 15, `${j.worst} ${j.ease}`);
  for (const s of b.pattern.seams) { near(measure(line(s.a)), measure(line(s.b)), 0.02, `seam ${s.code}`); const where = (e) => { const pts = line(e), L = measure(pts); return e.p.notches.filter((n) => n.k === e.k && !n.top).map((n) => { let l = 0, best = 9, at = 0; for (let i = 1; i < pts.length; i++) { const d = dist(pts[i], pts[i - 1]), f = d ? Math.max(0, Math.min(1, ((n.p[0] - pts[i - 1][0]) * (pts[i][0] - pts[i - 1][0]) + (n.p[1] - pts[i - 1][1]) * (pts[i][1] - pts[i - 1][1])) / d ** 2)) : 0, q = dist(n.p, [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]); if (q < best) { best = q; at = l + d * f; } l += d; } assert.ok(best < 0.01); return e.rev ? L - at : at; }).sort((x, y) => x - y); }, A = where(s.a), B = where(s.b); A.forEach((x, i) => near(x, B[i], 0.05, `notch on ${s.code}`)); }
  const { pages } = layPages(b.pattern), shown = new Set(); for (const items of pages) { const boxes = []; for (const it of items) { shown.add(it.piece); const at = (it.clip ? it.pts : it.piece.cutLine).map(onPage(it)), [x0, y0, x1, y1] = box(at); assert.ok(x0 > -0.05 && y0 > 0.5 && x1 < PAGE.width + 0.05 && y1 < PAGE.height - 0.5, `${it.piece.name} at ${[x0, y0, x1, y1].map((v) => v.toFixed(1))}`); boxes.push(at); }
    boxes.forEach((A, i) => boxes.slice(i + 1).forEach((B) => { let d = Infinity; for (const p of A) for (const q of B) d = Math.min(d, dist(p, q)); assert.ok(d > 0.02, "pieces overlap"); })); }
  assert.equal(shown.size, b.pattern.sheet.length); assert.equal(patternPages(b.pattern, colorName).length, j.sheets); assert.equal(steps(b.pattern).length, new Set(r.parts.map((p) => p.name)).size);
});
test("a piece longer than the paper is split, and the parts carry glue marks", () => {
  const b = make({ parts: [{ name: "body", shape: "egg", size: [18, 30], pieces: 8 }] }), split = layPages(b.pattern).pages.flat().filter((i) => i.clip); assert.ok(split.length >= 2); assert.match(patternPages(b.pattern, colorName).join(""), /glue here/);
});
test("each check says what is wrong", () => {
  const says = (r, words) => { const j = check(r); assert.equal(j.works, false, `should fail: ${words}`); assert.match(j.problems.join(" "), words); }, on = { on: "body" };
  says({ parts: [ball(14), { name: "arm", shape: "tube", size: [1.6, 5], ...on, at: [60, 10] }] }, /2\.4 cm/);
  says({ parts: [ball(14), { name: "arm", shape: "tube", size: [3, 25], ...on, at: [60, 10] }] }, /turn inside out/);
  says({ parts: [ball(14), { name: "leg", shape: "tube", size: [4, 5], ...on, at: [20, -20] }, { name: "other", shape: "tube", size: [4, 5], ...on, at: [30, -20] }] }, /overlap|runs into/);
  says({ for: "baby", parts: [ball(14), { name: "ear", shape: "flat", size: [2.8, 3], ...on, at: [50, 50] }] }, /small part/);
  says({ stands: true, parts: [{ name: "body", shape: "ball", size: [6, 10], pieces: 4 }, { name: "head", shape: "ball", size: [14, 14], ...on, at: [0, 70] }] }, /fall/);
  says({ parts: [ball(14), { name: "head", shape: "ball", size: [2, 2], ...on, at: [0, 80] }] }, /./);
});
test("balance: a wide base stands, a leaning tower falls the way it leans", () => {
  const lean = (at) => check({ stands: true, parts: [ball(10, { flat_bottom: true }), { name: "head", shape: "ball", size: [16, 16], on: "body", at }] }).problems.join(); assert.equal(check({ stands: true, parts: [ball(14, { flat_bottom: true })] }).works, true); assert.match(lean([0, 25]), /forwards/); assert.match(lean([180, 25]), /backwards/); assert.match(lean([90, 25]), /sideways/);
});
test("nesting keeps pieces apart and inside the sheet", () => {
  const sq = (s) => ({ pts: [[0, 0], [s, 0], [s, s], [0, s]] }), n = nest([sq(8), sq(8), sq(8), sq(8), sq(8)], { width: 19, height: 25.7 }); assert.equal(n.sheets, 1); assert.ok(n.places.every((p) => p.right <= 19.01 && p.bottom <= 25.71));
});
test("hundreds of big pieces are laid out quickly, each in its own place", () => {
  const leaf = (r) => ({ pts: Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * 2 * Math.PI; return [r * Math.cos(a) * (0.35 + 0.1 * Math.cos(3 * a)), r * Math.sin(a)]; }) }), items = Array.from({ length: 300 }, (_, i) => leaf(6 + (i % 7) * 2)), start = performance.now(), n = nest(items, { width: 420, height: 300, cell: 0.9, gap: 0.3 });
  assert.ok(performance.now() - start < 4000, `took ${Math.round(performance.now() - start)} ms`); assert.ok(n.places.every(Boolean));
  const taken = new Set(); n.places.forEach((p, k) => { const key = `${p.sheet}/${p.dx.toFixed(2)}/${p.dy.toFixed(2)}`; assert.ok(!taken.has(key), `piece ${k} lies on another`); taken.add(key); });
});
