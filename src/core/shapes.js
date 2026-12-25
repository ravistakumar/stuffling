// Vectors, soft shapes and flat outlines. Lengths are centimetres. World space: x right, y up, z towards the viewer.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const mix = (a, b, t) => a + (b - a) * t;
export const along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
export const flatten = (v, n) => unit(sub(v, mul(n, dot(v, n))));
const RAD = Math.PI / 180;
export const aim = ([around, up]) => [Math.sin(around * RAD) * Math.cos(up * RAD), Math.sin(up * RAD), Math.cos(around * RAD) * Math.cos(up * RAD)];

// Round bodies are turned on an axis, like a vase. This is the outline of each, from the bottom (t = 0) to the top (t = PI).
const TURNED = {
  ball: () => 1,
  egg: (t) => 1 + 0.24 * Math.cos(t),
  pear: (t) => 1 + 0.42 * Math.cos(t) + 0.16 * Math.cos(2 * t),
  drop: (t) => Math.pow((1 + Math.cos(t)) / 2, 0.55),
};
export const ROUND = Object.keys(TURNED);
export const STEPS = 96;
export function profile(shape, width, height, flatBottom) {
  const f = (t) => Math.sin(t) * TURNED[shape](t); let top = 0, at = 0;
  for (let i = 0; i <= 2000; i++) { const t = (i / 2000) * Math.PI; if (f(t) > top) { top = f(t); at = t; } }
  let from = 0; if (flatBottom) { let lo = 0, hi = at; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) < 0.64 * top) lo = m; else hi = m; } from = lo; }
  const r = [], a = [], s = [0], low = -Math.cos(from), k = height / (1 - low);
  for (let i = 0; i <= STEPS; i++) { const t = from + (i / STEPS) * (Math.PI - from); r.push(i === STEPS || (i === 0 && !flatBottom) ? 0 : (f(t) / top) * width / 2); a.push(-height / 2 + (-Math.cos(t) - low) * k); if (i) s.push(s[i - 1] + Math.hypot(r[i] - r[i - 1], a[i] - a[i - 1])); }
  return { r, a, s };
}
// The place in a rising list where value v belongs: [index, fraction].
export function place(list, v) { let lo = 0, hi = list.length - 1; if (v <= list[0]) return [0, 0]; if (v >= list[hi]) return [hi - 1, 1]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m] <= v) lo = m; else hi = m; } return [lo, (v - list[lo]) / (list[hi] - list[lo] || 1)]; }
export const read = (list, [i, f]) => list[i] + (list[i + 1] - list[i]) * f;

// ---- flat lines ----
export const measure = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
export function pointAt(pts, d) { for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d <= l || i === pts.length - 1) { const t = l ? Math.min(1, Math.max(0, d / l)) : 0, dx = (pts[i][0] - pts[i - 1][0]) / (l || 1), dy = (pts[i][1] - pts[i - 1][1]) / (l || 1); return { p: [mix(pts[i - 1][0], pts[i][0], t), mix(pts[i - 1][1], pts[i][1], t)], n: [dy, -dx] }; } d -= l; } }
export function resample(pts, gap) { const l = measure(pts), n = Math.max(2, Math.round(l / gap)), out = [pts[0]]; let i = 1, done = 0; for (let k = 1; k < n; k++) { const want = (k / n) * l; for (;;) { const e = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (done + e >= want || i === pts.length - 1) { const t = e ? (want - done) / e : 0; out.push([mix(pts[i - 1][0], pts[i][0], t), mix(pts[i - 1][1], pts[i][1], t)]); break; } done += e; i++; } } out.push(pts.at(-1)); return out; }
export const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
export const box = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
export const within = (p, poly) => { let odd = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; };

// The cutting line: the sewing line (closed, anticlockwise) moved outwards. Sharp points are cut off flat, as a sewer would.
export function offset(pts, by) {
  if (!by) return { cut: pts.map((p) => [...p]), pair: pts.map((p) => [...p]) }; const cut = [], pair = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la], v = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb], turn = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]), k = Math.tan(turn / 2);
    if (turn > 0.45 && k > 0.75) { const q = [p[0] + by * (u[1] + 0.75 * u[0]), p[1] + by * (-u[0] + 0.75 * u[1])], w = [p[0] + by * (v[1] - 0.75 * v[0]), p[1] + by * (-v[0] - 0.75 * v[1])]; cut.push(q, w); pair.push([(q[0] + w[0]) / 2, (q[1] + w[1]) / 2]); }
    else { const q = [p[0] + by * (u[1] + k * u[0]), p[1] + by * (-u[0] + k * u[1])]; cut.push(q); pair.push(q); }
  }
  return { cut, pair };
}
export function crossesItself(pts) {
  const n = pts.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const c = pts[j], d = pts[(j + 1) % n]; if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) continue; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return a; } }
  return null;
}
// The tightest bends along an open line: the smallest radius turning outwards and the smallest turning inwards.
export function bends(line, reach = 0.3) {
  const p = resample(line, 0.1), h = Math.max(2, Math.round(reach / 0.1)); let out = Infinity, into = Infinity;
  for (let i = h; i + h < p.length; i++) { const a = p[i - h], b = p[i], c = p[i + h], x = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1]); if (Math.abs(x) < 1e-9) continue; const r = l / (2 * Math.abs(x)); if (x > 0) out = Math.min(out, r); else into = Math.min(into, r); }
  return { out, into };
}

// ---- flat parts: ears, fins, wings ----
// Each outline is a list of [x, y, how round]. It starts at the right end of the open edge and ends at the left end.
// x is a share of the width, y a share of the length. A point with a third number is a corner, rounded by that share of the size.
const OUTLINES = {
  round: [[0.36, 0], [0.5, 0.42], [0.36, 0.86], [0, 1], [-0.36, 0.86], [-0.5, 0.42], [-0.36, 0]],
  point: [[0.5, 0], [0.38, 0.45], [0, 1, 1], [-0.38, 0.45], [-0.5, 0]],
  long: [[0.3, 0], [0.47, 0.38], [0.45, 0.72], [0.22, 0.96], [0, 1], [-0.22, 0.96], [-0.45, 0.72], [-0.47, 0.38], [-0.3, 0]],
  paddle: [[0.32, 0], [0.38, 0.4], [0.5, 0.74], [0.3, 0.97], [0, 1], [-0.3, 0.97], [-0.5, 0.74], [-0.38, 0.4], [-0.32, 0]],
  wing: [[0.42, 0], [0.5, 0.35], [0.36, 0.72], [0.02, 1], [-0.24, 0.82], [-0.42, 0.45], [-0.42, 0]],
  fin: [[0.5, 0], [0.36, 0.42], [0.04, 0.82], [-0.4, 1, 1], [-0.36, 0.55], [-0.5, 0]],
  fluke: [[0.17, 0], [0.2, 0.3], [0.44, 0.62], [0.47, 0.9], [0.24, 0.97], [0, 0.78], [-0.24, 0.97], [-0.47, 0.9], [-0.44, 0.62], [-0.2, 0.3], [-0.17, 0]],
  leaf: [[0.2, 0], [0.46, 0.36], [0.34, 0.7], [0, 1, 1], [-0.34, 0.7], [-0.46, 0.36], [-0.2, 0]],
};
export const FLAT = Object.keys(OUTLINES);
export function outline(name, width, length) {
  const c = OUTLINES[name].map(([x, y, k]) => [x * width, y * length, k]), runs = [[]];
  for (const p of c) { runs.at(-1).push(p); if (p[2]) runs.push([p]); }
  const curve = (q) => { const out = []; for (let i = 0; i + 1 < q.length; i++) { const a = q[i - 1] ?? [2 * q[0][0] - q[1][0], 2 * q[0][1] - q[1][1]], b = q[i], d = q[i + 1], e = q[i + 2] ?? [2 * d[0] - b[0], 2 * d[1] - b[1]]; for (let k = 0; k < 24; k++) { const t = k / 24, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3))); } } out.push(q.at(-1).slice(0, 2)); return out; };
  let line = curve(runs[0]); const R = Math.min(0.75, 0.16 * Math.min(width, length));
  for (const r of runs.slice(1)) { // round the corner with a circle that touches both sides
    const next = curve(r), tip = line.at(-1), back = (l, d) => { let k = 0; while (k < l.length - 2 && Math.hypot(l[k][0] - tip[0], l[k][1] - tip[1]) < d) k++; return k; }, rev = [...line].reverse(), look = 1.2 * R;
    const ia = back(rev, look), ib = back(next, look), ua = unit2(tip, rev[ia]), ub = unit2(tip, next[ib]), half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2, reach = Math.min(R / Math.tan(half), 0.35 * length), ka = back(rev, reach), kb = back(next, reach), A = rev[ka], B = next[kb], arc = [];
    for (let k = 1; k < 16; k++) { const t = k / 16, w = Math.sin(half); const q0 = (1 - t) ** 2, q1 = 2 * t * (1 - t) * w, q2 = t * t, s = q0 + q1 + q2; arc.push([(A[0] * q0 + tip[0] * q1 + B[0] * q2) / s, (A[1] * q0 + tip[1] * q1 + B[1] * q2) / s]); }
    line = [...rev.slice(ka).reverse(), ...arc, ...next.slice(kb)];
  }
  const high = Math.max(...line.map((p) => p[1])); return resample(line.map(([x, y]) => [x, (y * length) / high]), 0.12);
}
const unit2 = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };

// Shapes for patches, eyes and noses, around (0, 0) and one unit wide and high.
export const PATCHES = ["oval", "heart", "star", "nose", "drop", "bean"];
export function patchLine(shape, w, h, turn = 0) {
  const n = 64, c = Math.cos(turn * RAD), s = Math.sin(turn * RAD); let p = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t);
    if (shape === "heart") p.push([0.5 * Math.sin(t) ** 3 * -1, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 29]);
    else if (shape === "star") { const k = 0.37 + 0.13 * Math.cos(5 * (t - Math.PI / 2)); p.push([x * k, y * k]); }
    else if (shape === "nose") { const k = 0.5 * (1 + 0.16 * Math.sin(t) - 0.12 * Math.cos(3 * (t + Math.PI / 2))); p.push([x * k, y * k]); }
    else if (shape === "drop") p.push([0.5 * x * (1 - 0.45 * y), 0.5 * y]);
    else if (shape === "bean") p.push([0.5 * x, 0.42 * y - 0.18 * (1 - x * x) + 0.08]);
    else p.push([0.5 * x, 0.5 * y]); }
  p = p.map(([x, y]) => [x * w * c - y * h * s, x * w * s + y * h * c]); return area(p) < 0 ? p.reverse() : p;
}
