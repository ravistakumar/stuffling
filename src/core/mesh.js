// Every piece twice: where it is on the stuffed creature, and where the same point is on the flat pattern.
import { add, along, cross, dot, len, mix, mul, read, sub, unit } from "./shapes.js";
import { RING, normal, onGore, onRound } from "./body.js";

const TAU = 2 * Math.PI, HEIGHT = 0.09;
export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
export const threadFor = (c) => { const [r, g, b] = hex(c), l = 0.3 * r + 0.59 * g + 0.11 * b, k = l > 0.32 ? 0.52 : 1; return l > 0.32 ? [r * k, g * k, b * k] : [mix(r, 1, 0.45), mix(g, 1, 0.45), mix(b, 1, 0.45)]; };

// A surface is a function of (u, v). It gives the place on the creature, the place on the flat piece, and the way out.
function surfaceOf(inst) {
  const { P, piece, feature: f } = inst, turnBack = inst.flip ? -1 : 1;
  if (f) return patch(f, 0);
  if (P.kind === "round" && inst.disc) { const R = P.prof.r[0]; return { nu: P.N * 8, nv: 4, round: true, at: (u, v) => { const a = u * TAU - Math.PI / P.N; return add(along(P.c, P.Y, P.prof.a[0]), add(mul(P.X, R * v * Math.sin(a)), mul(P.F, R * v * Math.cos(a)))); }, flat: (u, v) => { const a = u * TAU - Math.PI / P.N - Math.PI / 2; return [R * v * Math.cos(a), R * v * Math.sin(a)]; }, out: () => mul(P.Y, -1), rim: (k, t) => [(Number(k.slice(1)) + t) / P.N, 1] }; }
  if (P.kind === "round") {
    const N = P.N, last = P.w.length - 1, one = TAU / N, row = (v) => { const i = Math.min(last - 1, Math.floor(v * last)); return [i, v * last - i]; }, big = Math.max(...P.prof.r);
    return { nu: 12, nv: 32, at: (u, v) => { const [i, k] = row(v), r = read(P.prof.r, [i, k]), p = onRound(P, i, k, (inst.g + u / 2) * one), side = ((1 - Math.abs(u)) * Math.PI * r) / N, dip = Math.min(0.16, big * 0.022) * Math.exp(-((side / (big * 0.09)) ** 2)) * Math.min(1, r / (0.35 * big)); return along(p, unit(sub(p, along(P.c, P.Y, dot(sub(p, P.c), P.Y)))), -dip); }, flat: (u, v) => { const at = row(v); return [read(P.w, at) * u, read(P.y, at)]; }, out: (p) => sub(p, P.c), rim: (k, t) => (k === "base" ? [(2 * t - 1) * turnBack, 0] : (k === "r") === (turnBack > 0) ? [1, k === "r" ? t : 1 - t] : [-1, k === "r" ? t : 1 - t]), gore: true };
  }
  if (P.kind === "tube") {
    const top = along(P.S, P.dir, P.L);
    if (inst.disc) return { nu: 32, nv: 5, round: true, at: (u, v) => { const a = u * TAU - Math.PI; return add(along(top, P.dir, 0.26 * P.r1 * Math.sqrt(Math.max(0, 1 - v * v))), add(mul(P.e1, P.r1 * v * Math.sin(a)), mul(P.e2, P.r1 * v * Math.cos(a)))); }, flat: (u, v) => { const a = u * TAU - Math.PI / 2; return [P.r1 * v * Math.cos(a), P.r1 * v * Math.sin(a)]; }, out: () => P.dir, rim: (k, t) => [t, 1] };
    return { nu: 32, nv: 12, at: (u, v) => { const a = u * TAU - Math.PI, i = Math.min(RING - 1, Math.floor(u * RING)), q = mix(P.Q[i], P.Q[i + 1], u * RING - i) * v, r = P.r1 + P.k * q, fat = 1 + 0.07 * Math.sin(Math.PI * Math.min(1, v * 1.02)) - 0.05 * Math.exp(-(((Math.min(u, 1 - u) * TAU * r) / 0.4) ** 2)); return add(along(top, P.dir, -q * Math.sqrt(1 - P.k * P.k)), add(mul(P.e1, r * fat * Math.sin(a)), mul(P.e2, r * fat * Math.cos(a)))); }, flat: (u, v) => { const i = Math.min(RING - 1, Math.floor(u * RING)); return P.spot(u * RING, mix(P.Q[i], P.Q[i + 1], u * RING - i) * v); }, out: (p) => { const w = sub(p, P.S); return sub(w, mul(P.dir, dot(w, P.dir))); }, rim: (k, t) => ({ tip: [t, 0], base: [1 - t, 1], r: [1, t], l: [0, 1 - t] })[k] };
  }
  // flat parts
  const o = P.spec, T = o.thick, side = inst.face ?? 0, L = P.line, loop = [...L], W = P.wide, puff = o.single ? 0.1 : Math.min(1.3, 0.13 * Math.min(...o.size)); for (let i = 1; i <= 8; i++) loop.push([mix(L.at(-1)[0], L[0][0], i / 8), 0]); const n = loop.length - 1, K = [P.mid * 0.6, o.outline === "fluke" ? o.size[1] * 0.62 : o.size[1] * 0.45], rim = (u) => { const i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return [mix(loop[i][0], loop[i + 1][0], f), mix(loop[i][1], loop[i + 1][1], f)]; };
  const sheet = (x, y, off) => { const b = P.bases?.[P.bases.length > 1 && off < 0 ? 1 : 0], X = x - P.mid; let a = X, d = 0; if (b) { const h = X >= 0 ? b.R : b.L, s = Math.min(Math.abs(X), W / 2), i = Math.min(h.l.length - 1, Math.max(1, h.l.findIndex((l) => l >= s - 1e-9))), f = (s - h.l[i - 1]) / (h.l[i] - h.l[i - 1] || 1), q = sub(add(mul(h.pts[i - 1], 1 - f), mul(h.pts[i], f)), P.S), fade = Math.exp(-((y / (0.5 * W)) ** 2)); a = mix(X, dot(q, P.e1) + (X - Math.sign(X) * s), fade); d = dot(q, P.dir) * mix(0.35, 1, fade); } return add(along(along(P.S, P.e1, a), P.dir, y + d), mul(P.n1, off + 0.012 * o.size[0] * (1 - (X / (o.size[0] / 2)) ** 2) * 2 * (y / o.size[1]))); };
  if (inst.strip) return { nu: 60, nv: 3, at: (u, v) => { const i = u * (L.length - 1), j = Math.min(L.length - 2, Math.floor(i)), p = [mix(L[j][0], L[j + 1][0], i - j), mix(L[j][1], L[j + 1][1], i - j)]; return sheet(p[0], p[1], (v - 0.5) * T); }, flat: (u, v) => [u * piece.edges[0].pts[1][0], v * T], out: (p) => sub(p, along(P.S, P.dir, o.size[1] * 0.45)), rim: (k, t) => ({ b: [t, 0], e1: [1, t], t: [1 - t, 1], e2: [0, 1 - t] })[k] };
  const flat = (u, v) => { const r = rim(u); return [mix(K[0], r[0], v), mix(K[1], r[1], v)]; };
  return { nu: 72, nv: 9, round: true, at: (u, v) => { const [x, y] = flat(u, v); return sheet(x, y, side * (T / 2 + puff * Math.sqrt(Math.max(0, 1 - v * v)) + 0.03)); }, flat: (u, v) => { const [x, y] = flat(u, v); return [x * side, y]; }, out: () => mul(P.n1, side), rim: (k, t) => (k === "o" ? [(t * (L.length - 1)) / n, 1] : [(L.length - 1 + t * 8) / n, 1]) };
}
function patch(f, lift) {
  const l = f.line, n = l.length, at = (u) => { const i = Math.floor(u * n) % n, k = u * n - Math.floor(u * n), q = l[(i + 1) % n]; return [mix(l[i][0], q[0], k), mix(l[i][1], q[1], k)]; }, fat = f.name === "nose" ? 0.16 * f.size[0] : 0.05, flat = (u, v) => { const p = at(u); return [p[0] * v, p[1] * v]; };
  return { nu: 40, nv: Math.max(3, Math.min(9, Math.round(Math.max(...f.size) * 1.5))), round: true, at: (u, v) => { const p = f.lay(flat(u, v)) ?? f.S; return along(p, normal(f.onPart, p), 0.02 + lift + HEIGHT * (f.layer + (v < 0.999 ? 1 : 0.2)) + fat * Math.sqrt(Math.max(0, 1 - v * v))); }, flat, out: () => f.N, rim: (k, t) => [t, 1] };
}

function grid(s) { // vertices, normals and triangles
  const { nu, nv } = s, count = (nu + 1) * (nv + 1), pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), flat = new Float32Array(count * 2), edge = new Float32Array(count), idx = []; let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const u = s.gore ? (i / nu) * 2 - 1 : i / nu, v = s.round ? Math.sin((j / nv) * Math.PI * 0.5) : j / nv, p = s.at(u, v), e = 0.004, U = s.gore ? 1 : s.round ? 9 : 1, a = s.at(u + e > U ? (s.round ? u + e - 1 : u) : u + e, v), b = s.at(u - e < (s.gore ? -1 : 0) ? (s.round ? u - e + 1 : u) : u - e, v), c = s.at(u, Math.min(1, v + e)), d = s.at(u, Math.max(0, v - e)), o = s.out(p); let m = cross(sub(a, b), sub(c, d)); if (len(m) < 1e-9 || (s.gore && (v < 0.012 || v > 0.988))) m = o; else if (dot(m, o) < 0) m = mul(m, -1); m = unit(m); if (s.round && v > 0.9 && !s.soft) m = unit(add(m, mul(unit(o), 0.4)));
    const f = s.flat(u, v); pos.set(p, k * 3); nrm.set(m, k * 3); flat.set(f, k * 2);
  }
  // How far each point is from the edge of its piece, to darken the seams.
  const w = nu + 1, D = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = j * w + i, end = nv * w + i; let d = 9; if (s.round) d = D(q, end); else { if (!s.free) d = Math.min(D(q, j * w), D(q, j * w + nu)); if (!s.gore) d = Math.min(d, D(q, i), D(q, end)); } edge[q] = d; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  return { pos, nrm, flat, edge, idx };
}
const boxOf = (p, r) => { let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[i + k]); b[k] = Math.max(b[k], p[i + k]); } return [a, b, r]; };

export function makeMeshes(pattern) {
  const meshes = [], bySeat = new Map(), stitches = [], done = new Set();
  for (const inst of pattern.insts) { const key = `${inst.piece.index}/${inst.P.id}/${inst.g ?? inst.disc ?? inst.face ?? (inst.strip ? "s" : "x")}`; if (!bySeat.has(key)) { const s = surfaceOf(inst), m = { ...grid(s), s, piece: inst.piece, part: inst.P, feature: inst.feature, color: hex(inst.piece.color), insts: [] }; m.flip = !!inst.flip; bySeat.set(key, m); meshes.push(m); } const m = bySeat.get(key); inst.mesh = m; m.insts.push(inst); }
  // The seam allowance hides inside while the creature is whole.
  for (const m of meshes) if (m.piece.by) {
    const p = m.piece, n = p.sew.length, at = []; for (const e of p.edges) for (let i = 0; i < e.pts.length - 1; i++) at.push(m.s.rim(e.k, i / (e.pts.length - 1))); const side = m.flip ? -1 : 1, pos = new Float32Array(n * 6), nrm = new Float32Array(n * 6), flat = new Float32Array(n * 4), edge = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) { const q = m.s.at(...at[i]), o = unit(m.s.out(q)); for (let k = 0; k < 2; k++) { pos.set(along(q, o, k ? -0.5 : -0.02), (i * 2 + k) * 3); nrm.set(o, (i * 2 + k) * 3); const f = k ? p.ring[i] : p.sew[i]; flat.set([f[0] * side, f[1]], (i * 2 + k) * 2); edge[i * 2 + k] = 1; } const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    m.hem = { pos, nrm, flat, edge, idx };
  }
  // Stitches: small bits of thread across every seam.
  const row = (P, maps, pts, out, color, long = 0.42, gap = 0.62, across = true) => { let left = gap * 0.6; for (let i = 1; i < pts.length; i++) { const t = sub(pts[i], pts[i - 1]), l = len(t); if (l < 1e-6) continue; const d = mul(t, 1 / l); let x = left; for (; x < l; x += gap) { const p = along(pts[i - 1], d, x), n = unit(out(p)), c = unit(cross(n, d)); stitches.push({ part: P, maps, p, n, d: across ? unit(add(c, mul(d, 0.45))) : d, long, color }); } left = x - l; } };
  for (const m of meshes) { const { P, g, disc, face, strip, feature } = { ...m.insts[0] }, dark = threadFor(m.piece.color), run = (k, from = 0.02, to = 0.98, N = 60) => Array.from({ length: N + 1 }, (_, i) => m.s.at(...m.s.rim(k, mix(from, to, i / N))));
    if (feature) { if (Math.min(...feature.size) < (dark[0] > 0.4 ? 1.9 : 1.3)) continue; const o = feature.onPart, soft = dark.map((v, i) => mix(v, m.color[i], 0.45)), L = Array.from({ length: 65 }, (_, i) => m.s.at(i / 64, 0.93)); row(o, m.insts.map((i) => i.map), L, (p) => sub(p, o.c), soft, Math.min(0.34, 0.11 * Math.min(...feature.size)), Math.max(0.36, Math.min(0.62, 0.2 * Math.min(...feature.size)))); continue; }
    const maps = m.insts.map((i) => i.map); if (P.kind === "round" && g !== undefined) row(P, maps, run(m.flip ? "l" : "r"), (p) => sub(p, P.c), dark);
    if (P.kind === "tube" && disc) row(P, maps, run("o"), (p) => add(P.dir, mul(unit(sub(p, along(P.S, P.dir, P.L))), 1.2)), dark, 0.34);
    if (P.kind === "tube" && !disc) row(P, maps, run("r", 0.02, 0.92), m.s.out, dark, 0.34);
    if (P.kind === "flat" && (P.spec.thick ? !strip : face === 1) && !P.spec.single) row(P, maps, run("o"), (p) => add(mul(P.n1, face * 0.6), unit(sub(p, along(P.S, P.dir, P.spec.size[1] * 0.45)))), dark, 0.34);
  }
  for (const P of pattern.model.parts) if (P.ring && P.on) row(P, P.maps, P.ring.map((p) => along(p, normal(P.on, p), 0.05)), (p) => normal(P.on, p), threadFor(P.spec.color), 0.44, 0.6);
  // Embroidery: thread lines, and patches too small to cut. They ride on the piece they are sewn to.
  const threads = [];
  for (const f of pattern.model.features) if (f.stitched) for (const flip of f.pair ? [1, -1] : [1]) {
    const P = f.onPart, swing = (p) => (flip > 0 || f.same ? p : p), mirror = (p) => (flip > 0 ? p : [2 * P.c[0] - p[0], p[1], p[2]]), made = f.paths ? f.paths.map((l) => rope(l.map(mirror), (p) => normal(P, p), Math.max(0.07, Math.min(0.15, 0.05 * f.size[0])))) : (() => { const s = patch(f.same && flip < 0 ? { ...f, lay: (q) => f.lay([-q[0] - 2 * f.shift[0], q[1]]) } : f, 0), g = grid(s); return [flip > 0 ? g : reflect(g, P.c[0])]; })();
    for (const g of made) { const n = g.pos.length / 3, mid = f.paths ? mirror(f.S) : mirror(f.S), G = onGore(P, mid).g; g.flat = new Float32Array(n * 2); let over = 0; for (let i = 0; i < n; i++) { const p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], q = onGore(P, p, G); if (onGore(P, p).g !== G) over++; g.flat.set([q.x, q.y], i * 2); } g.edge = new Float32Array(n).fill(3); threads.push({ ...g, spill: over > n * 0.1 || !!f.same, part: P, feature: f, thread: true, color: hex(f.color), insts: P.gores[G], center: mid }); }
  }
  return { meshes, stitches, threads };
}
const reflect = (g, c) => { const pos = g.pos.slice(), nrm = g.nrm.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] = 2 * c - pos[i]; nrm[i] = -nrm[i]; } return { ...g, pos, nrm }; };
function rope(line, out, r) {
  const pos = [], nrm = [], idx = [], K = 8, pts = line.map((p) => along(p, out(p), r * 0.7)); for (let i = 0; i < pts.length; i++) { const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), n = unit(out(line[i])), c = unit(cross(d, n)), end = i === 0 || i === pts.length - 1 ? 0.35 : 1; for (let k = 0; k < K; k++) { const a = (k / K) * TAU, w = add(mul(c, Math.cos(a)), mul(n, Math.sin(a))); pos.push(...along(pts[i], w, r * end)); nrm.push(...w); } if (i) for (let k = 0; k < K; k++) { const a = (i - 1) * K + k, b = (i - 1) * K + ((k + 1) % K); idx.push(a, b, a + K, b, b + K, a + K); } }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx };
}
// One bit of thread, as a small bent bar: [along, sideways, up] for each corner.
export const BAR = (() => { const v = [], idx = [], S = 5, K = 5; for (let i = 0; i <= S; i++) { const t = (i / S) * 2 - 1, up = 0.11 * (1 - t * t) - 0.02, r = 0.055 * (i === 0 || i === S ? 0.5 : 1); for (let k = 0; k < K; k++) { const a = (k / K) * TAU; v.push([t / 2, Math.cos(a) * r, up + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } if (i) for (let k = 0; k < K; k++) { const a = (i - 1) * K + k, b = (i - 1) * K + ((k + 1) % K); idx.push(a, b, a + K, b, b + K, a + K); } } return { v, idx }; })();
export function threadMesh(list) {
  const n = BAR.v.length, pos = new Float32Array(list.length * n * 3), nrm = new Float32Array(pos.length), idx = [];
  list.forEach((s, j) => { const c = cross(s.n, s.d); BAR.v.forEach(([a, b, u, nb, nu], i) => { const q = (j * n + i) * 3, p = add(add(s.p, mul(s.d, a * s.long)), add(mul(c, b), mul(s.n, u))), m = add(mul(c, nb), mul(s.n, nu)); pos.set(p, q); nrm.set(m, q); }); for (const i of BAR.idx) idx.push(j * n + i); });
  return { pos, nrm, idx };
}
export function bounds(made) { let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (const m of made.meshes) { const [p, q] = boxOf(m.pos); for (const { map } of m.insts) { const x = [p[0], q[0]].map((v) => map.s * v + map.t); a = [Math.min(a[0], ...x), Math.min(a[1], p[1]), Math.min(a[2], p[2])]; b = [Math.max(b[0], ...x), Math.max(b[1], q[1]), Math.max(b[2], q[2])]; } } return [a, b]; }
