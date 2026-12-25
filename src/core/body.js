// Puts the creature together: where every part sits, and the exact line where it meets the part it is sewn to.
import { add, aim, along, cross, dot, flatten, len, mix, mul, outline, patchLine, place, profile, read, sub, unit } from "./shapes.js";

const UP = [0, 1, 0], FRONT = [0, 0, 1], TAU = 2 * Math.PI, RAD = Math.PI / 180;
export const RING = 96; // points around an opening

// ---- round parts ----
export function round(size, shape, { gores = 6, flatBottom = false, tilt = 0, center = [0, 0, 0] } = {}) {
  const p = profile(shape, size[0], size[1], flatBottom), t = tilt * RAD, w = p.r.map((r) => (Math.PI * r) / gores), y = [0];
  // One gore laid flat. Its width is the real distance around the body, and its edge is exactly as long as the seam. That fixes its height.
  for (let i = 1; i < w.length; i++) { const e = p.s[i] - p.s[i - 1]; y.push(y[i - 1] + Math.sqrt(Math.max(0, e * e - (w[i] - w[i - 1]) ** 2))); }
  const Y = [0, Math.cos(t), Math.sin(t)], F = mul([0, -Math.sin(t), Math.cos(t)], tilt < -45 ? -1 : 1); // a body that lies down has its first piece on the belly
  return { kind: "round", c: center, X: cross(Y, F), Y, F, prof: p, N: gores, w, y, flatBottom, big: Math.hypot(size[0], size[1]) };
}
export const onRound = (b, i, f, phi) => { const r = read(b.prof.r, [i, f]), a = read(b.prof.a, [i, f]); return add(add(b.c, mul(b.Y, a)), add(mul(b.X, r * Math.sin(phi)), mul(b.F, r * Math.cos(phi)))); };
export function depth(b, p) { // how far inside a round part a point is, measured sideways. Negative is outside
  const v = sub(p, b.c), a = dot(v, b.Y), A = b.prof.a, r = Math.hypot(dot(v, b.X), dot(v, b.F)); if (a < A[0]) return a - A[0] - 1e-9; if (a > A.at(-1)) return A.at(-1) - a - 1e-9; return read(b.prof.r, place(A, a)) - r;
}
// Follows a straight line until it enters a round part. Returns the distance, or null.
export function enter(b, from, dir, max) {
  const step = Math.max(0.05, Math.min(0.15, b.big / 120)); let last = 0; if (depth(b, from) > 0) return null;
  for (let t = step; t <= max + step; t += step) { if (depth(b, along(from, dir, t)) > 0) { let lo = last, hi = t; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (depth(b, along(from, dir, m)) > 0) hi = m; else lo = m; } return hi; } last = t; }
  return null;
}
export const reach = (b, dir) => { const far = b.big, d = enter(b, along(b.c, dir, far), mul(dir, -1), far); return d === null ? 0 : far - d; }; // from the middle to the skin
export function normal(b, p) { const e = 0.02, g = [0, 1, 2].map((i) => { const q = [...p], r = [...p]; q[i] += e; r[i] -= e; return depth(b, r) - depth(b, q); }); return unit(g); }
export function onGore(b, p, want = null) { // where a point of the skin lies on the flat pieces
  const v = sub(p, b.c), at = place(b.prof.a, dot(v, b.Y)), phi = Math.atan2(dot(v, b.X), dot(v, b.F)), one = TAU / b.N, g = want ?? ((Math.round(phi / one) % b.N) + b.N) % b.N; let d = phi - g * one; d -= TAU * Math.round(d / TAU);
  return { g, x: (read(b.w, at) * d) / (one / 2), y: read(b.y, at), k: d / (one / 2) };
}
export function flatLength(b, line) { let l = 0; for (let i = 1; i < line.length; i++) { const m = onGore(b, mul(add(line[i - 1], line[i]), 0.5)), p = onGore(b, line[i - 1], m.g), q = onGore(b, line[i], m.g); l += Math.hypot(p.x - q.x, p.y - q.y); } return l; }
export const length3 = (line) => { let l = 0; for (let i = 1; i < line.length; i++) l += len(sub(line[i], line[i - 1])); return l; };

// ---- everything together ----
const compose = (m, k) => ({ s: m.s * k.s, t: m.s * k.t + m.t }); // instances are copies, mirrored left to right: x becomes s * x + t
export const carry = (m, p) => [m.s * p[0] + m.t, p[1], p[2]];
export function assemble(recipe) {
  const parts = [], problems = [], by = new Map();
  for (const o of recipe.parts) for (let i = 0; i < (o.repeat?.count ?? 1); i++) {
    const step = o.repeat ? [o.repeat.step[0] * i, o.repeat.step[1] * i] : [0, 0], seat = o.at ?? [0, 90], at = [seat[0] + step[0], seat[1] + step[1]], point = o.point ? [o.point[0] + step[0], o.point[1] + step[1]] : at, say = (t) => problems.push(`"${o.name}"${o.repeat ? ` number ${i + 1}` : ""} ${t}`), on = o.on === null ? null : by.get(o.on);
    const P = { id: parts.length, spec: o, name: o.name, copy: i, on, maps: [{ s: 1, t: 0 }] };
    if (!on) Object.assign(P, round(o.size, o.shape, { gores: o.pieces, flatBottom: o.flat_bottom, tilt: o.tilt }));
    else {
      const flip = { s: -1, t: 2 * on.c[0] }; P.maps = on.maps.flatMap((m) => (o.pair ? [m, compose(m, flip)] : [m]));
      const n = aim(at), S = along(on.c, n, reach(on, n)); P.S = S; P.dir = aim(point);
      if (o.kind === "round") {
        const b = round(o.size, o.shape, { gores: o.pieces, tilt: o.tilt, flatBottom: o.flat_bottom }), mine = reach(b, mul(n, -1)), theirs = reach(on, n), sink = o.sink ?? mine * (0.3 + 0.25 * (1 - Math.min(1, mine / theirs))); b.c = along(S, n, mine - sink); Object.assign(P, b); P.dir = n;
        const e1 = flatten(Math.abs(n[1]) > 0.9 ? FRONT : UP, n), e2 = cross(n, e1), ring = [];
        for (let k = 0; k < RING; k++) {
          const a = (k / RING) * TAU, side = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), spot = (psi) => { const d = add(mul(n, -Math.cos(psi)), mul(side, Math.sin(psi))); return along(P.c, d, reach(P, d)); };
          let lo = 0, hi = null; if (depth(on, spot(0)) <= 0) break; for (let j = 1; j <= 34; j++) { const psi = (j / 34) * 2.7; if (depth(on, spot(psi)) <= 0) { hi = psi; break; } lo = psi; } if (hi === null) break;
          for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (depth(on, spot(m)) > 0) lo = m; else hi = m; } ring.push(spot(hi));
        }
        if (ring.length < RING) { say(ring.length || depth(on, spot0(P, n)) > 0 ? `is swallowed by "${on.name}". Make it bigger or give it a smaller "sink".` : `doesn't touch "${on.name}". Give it a bigger "sink".`); P.ring = null; } else { ring.push(ring[0]); P.ring = ring; }
      } else if (o.kind === "tube") {
        // The open end follows the skin of the other part. If a slanting limb would miss it, its middle is seated a little deeper.
        const r0 = o.size[0] / 2, r1 = o.shape === "cone" || o.tip < 1 ? 0 : o.tip / 2, end = along(S, P.dir, o.size[1]); let miss, buried, Q, ring;
        for (const deep of [0, 0.3, 0.6, 0.9, 1.2]) {
          const s = along(S, n, -deep * r0), d = unit(sub(end, s)), L = len(sub(end, s)), e2 = flatten(Math.abs(d[1]) > 0.9 ? FRONT : UP, d), e1 = cross(e2, d), slant = Math.hypot(L, r0 - r1), k = (r0 - r1) / slant; Q = []; ring = []; miss = buried = 0;
          for (let j = 0; j <= RING; j++) { const a = (j / RING) * TAU - Math.PI, u = add(mul(e1, Math.sin(a)), mul(e2, Math.cos(a))), T = add(end, mul(u, r1)), dir = unit(sub(add(s, mul(u, r0)), T)); if (depth(on, T) > 0) { buried++; Q.push(0); ring.push(T); continue; } const q = enter(on, T, dir, slant + 1.6 * r0 + 1); if (q === null) miss++; Q.push(q ?? slant); ring.push(along(T, dir, q ?? slant)); }
          Q[RING] = Q[0]; ring[RING] = ring[0]; Object.assign(P, { kind: "tube", S: s, dir: d, r0, r1, L, e1, e2, k, Q, slant, ring, c: along(s, d, L / 2) }); if (!miss || buried) break;
        }
        const long = o.size[1];
        if (buried) say(`points into "${on.name}" instead of away from it. Change "point".`); else if (miss) { say(`sticks out past the edge of "${on.name}", so part of its opening has nothing to be sewn to. Make it thinner, move it towards the middle, or let it point straighter out.`); P.ring = null; }
        else if (Math.min(...Q) < Math.min(1.2, 0.3 * long)) say(`lies along "${on.name}" instead of sticking out. Change "point" or make it longer.`);
      } else {
        const d = P.dir, n0 = flatten(Math.abs(d[2]) > 0.9 ? UP : FRONT, d), n1 = add(mul(n0, Math.cos(o.turn * RAD)), mul(cross(d, n0), Math.sin(o.turn * RAD))), e1 = cross(d, n1), line = outline(o.outline, o.size[0], o.size[1]), wide = line[0][0] - line.at(-1)[0], mid = (line[0][0] + line.at(-1)[0]) / 2, sides = o.thick ? [o.thick / 2, -o.thick / 2] : [0];
        // The open edge follows the skin of the part it is sewn to, both ways from the middle, until it is as long as the edge.
        const seat = (deep) => sides.map((off) => {
          const drop = (a) => { const far = on.big, from = along(add(add(along(S, n, -deep), mul(n1, off)), mul(e1, a)), d, far), q = enter(on, from, mul(d, -1), 2 * far); return q === null ? null : along(from, d, -q); }, half = (sign) => { const start = drop(0); if (!start) return null; const pts = [start], l = [0]; for (let a = 0.08; l.at(-1) < wide / 2; a += 0.08) { const p = drop(a * sign); if (!p || a > wide) return null; const e = len(sub(p, pts.at(-1))); if (e > 0.8) return null; l.push(l.at(-1) + e); pts.push(p); } const i = l.length - 1, f = (wide / 2 - l[i - 1]) / (l[i] - l[i - 1]); pts[i] = add(mul(pts[i - 1], 1 - f), mul(pts[i], f)); l[i] = wide / 2; return { pts, l }; }, R = half(1), L = half(-1); return R && L && { R, L };
        });
        let bases; for (const deep of [0, 0.4, 0.8, 1.3, 1.9]) { P.S = along(S, n, -deep); bases = seat(deep); if (bases.every(Boolean)) break; }
        Object.assign(P, { kind: "flat", e1, n1, line, wide, mid, bases: bases.every(Boolean) ? bases : null, c: along(S, d, o.size[1] / 2) });
        if (!P.bases) { say(`doesn't sit on "${on.name}": part of its open edge hangs in the air. Make it narrower, move it, or let it point straight away from "${on.name}".`); P.ring = null; }
        else { const loops = P.bases.map((b) => [...[...b.L.pts].reverse(), ...b.R.pts.slice(1)]); P.ring = loops.length === 1 ? loops[0] : [...loops[0], ...bridge(on, loops[0].at(-1), loops[1].at(-1)), ...[...loops[1]].reverse(), ...bridge(on, loops[1][0], loops[0][0])]; P.opening = loops.length === 1 ? wide : 2 * wide + 2 * o.thick; }
      }
      if (P.ring && on.flatBottom && P.ring.some((p) => dot(sub(p, on.c), on.Y) < on.prof.a[0] + 0.15)) { say(`is sewn partly to the flat bottom of "${on.name}". Move it higher${P.kind === "tube" ? ', or leave out "flat_bottom"' : ""}.`); }
    }
    parts.push(P); if (!i) by.set(o.name, P);
  }
  const features = []; for (const f of recipe.features) { const on = by.get(f.on), made = feature(on, f); if (typeof made === "string") problems.push(`"${f.name}" ${made}`); else features.push(made); }
  return { recipe, parts, features, problems };
}
const spot0 = (P, n) => along(P.c, mul(n, -1), reach(P, mul(n, -1)));
function bridge(on, a, b) { const out = [], n = 6, mid = mul(add(a, b), 0.5), up = normal(on, mid); for (let i = 1; i < n; i++) { const p = along(add(mul(a, 1 - i / n), mul(b, i / n)), up, 2), q = enter(on, p, mul(up, -1), 6); out.push(q === null ? add(mul(a, 1 - i / n), mul(b, i / n)) : along(p, up, -q)); } return out; }

// Eyes, noses, patches and stitched lines: a flat drawing laid onto the skin of a round part.
function feature(on, f) {
  const n = aim(f.at), S = along(on.c, n, reach(on, n)), N = normal(on, S), e2 = flatten(Math.abs(N[1]) > 0.93 ? [0, 0, -Math.sign(N[1])] : UP, N), e1 = cross(e2, N), lay = ([a, b]) => { const from = along(add(S, add(mul(e1, a), mul(e2, b))), N, 2), q = enter(on, from, mul(N, -1), 2 + on.big / 2); return q === null ? null : along(from, N, -q); };
  const move = ([a, b]) => [a + f.shift[0], b + f.shift[1]], out = { ...f, onPart: on, S: lay(f.shift) ?? S, N, e1, e2, C: lay([0, 0]) ?? S, maps: f.pair ? on.maps.flatMap((m) => [m, compose(m, { s: -1, t: 2 * on.c[0] })]) : on.maps }, far = (p) => !p || dot(sub(S, p), N) > 0.42 * Math.hypot(...f.size) + 0.5;
  if (f.lines) { out.paths = f.lines.map((l) => l.map(move).map(lay)); return out.paths.flat().some(far) ? `is too big for "${on.name}", and runs off its edge. Make it smaller.` : out; }
  out.line = patchLine(f.shape, f.size[0], f.size[1], f.turn); out.edge = out.line.map(move).map(lay); out.lay = (p) => lay(move(p));
  return out.edge.some(far) ? `is too big to lie on "${on.name}". Make it smaller, or move it towards the middle.` : out;
}

// Is a point inside a part? Used to find things that are hidden or run into each other.
export function holds(P, p) {
  if (P.kind === "round") return depth(P, p); if (P.kind !== "tube") return -1; const v = sub(p, P.S), a = dot(v, P.dir); if (a < 0 || a > P.L) return -1; return mix(P.r0, P.r1, a / P.L) - len(sub(v, mul(P.dir, a)));
}
export function mass(P) { // volume and middle
  if (P.kind === "round") { let v = 0, m = 0; const { r, a } = P.prof; for (let i = 1; i < r.length; i++) { const h = a[i] - a[i - 1], q = (Math.PI * h * (r[i] ** 2 + r[i] * r[i - 1] + r[i - 1] ** 2)) / 3; v += q; m += (q * (a[i] + a[i - 1])) / 2; } return { v, c: along(P.c, P.Y, m / v) }; }
  if (P.kind === "tube") { const { r0, r1, L } = P, v = (Math.PI * L * (r0 * r0 + r0 * r1 + r1 * r1)) / 3; return { v, c: along(P.S, P.dir, (L * (r0 * r0 + 2 * r0 * r1 + 3 * r1 * r1)) / (4 * (r0 * r0 + r0 * r1 + r1 * r1))) }; }
  let a = 0; const l = P.line; for (let i = 0; i < l.length; i++) { const q = l[(i + 1) % l.length]; a += (l[i][0] * q[1] - q[0] * l[i][1]) / 2; } return { v: P.spec.single ? 0.1 * Math.abs(a) : Math.abs(a) * (P.spec.thick || 0.12 * P.spec.size[0]), c: P.c };
}
