// A small painter without a graphics card: used for the preview an AI looks at, the little pictures and the step drawings.
import { add, cross, dot, len, mul, sub, unit } from "./shapes.js";
import { bounds, threadMesh } from "./mesh.js";

const clamp = (v) => Math.max(0, Math.min(1, v));
// Soft balls that stand for the parts. They darken the places where parts meet, and the ground.
export function blobs(model) { const out = []; for (const P of model.parts) { const r = P.kind === "round" ? (Math.max(...P.prof.r) * 2 + (P.prof.a.at(-1) - P.prof.a[0])) / 4 : P.kind === "tube" ? (P.r0 + P.r1) * 0.55 : 0; if (r) for (const m of P.maps) out.push({ part: P, c: [m.s * P.c[0] + m.t, P.c[1], P.c[2]], r }); } return out; }
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export function paint(made, model, { width = 640, height = 640, around = 24, up = 14, only = null, lines = false, mark = null, ground = [0.98, 0.72, 0.79], zoom = 1, box = null, clear = false } = {}) {
  const [lo, hi] = box ?? bounds(made), mid = mul(add(lo, hi), 0.5), size = len(sub(hi, lo)) / 2, a = (around * Math.PI) / 180, b = (up * Math.PI) / 180, look = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], X = unit(cross([0, 1, 0], look)), Y = cross(look, X), dist = size * 4.6, LIGHT = unit(add(add(mul(X, -0.5), [0, 0.85, 0]), mul(look, 0.6))), eye = add(mid, mul(look, dist)), f = (Math.min(width, height) / 2) * 4.35 * zoom;
  const Z = new Float32Array(width * height).fill(Infinity), rgb = new Float32Array(width * height * 3), id = new Int32Array(width * height).fill(-1), shade = lines ? null : blobs(model);
  const project = (p) => { const v = sub(p, eye), z = -dot(v, look); return [width / 2 + (f * dot(v, X)) / z, height / 2 - (f * dot(v, Y)) / z, z]; };
  const draw = (mesh, map, color, tag, kind) => {
    const n = mesh.pos.length / 3, s = new Float32Array(n * 3), c = lines ? null : new Float32Array(n * 3), w = lines ? null : new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const p = [map.s * mesh.pos[i * 3] + map.t, mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]], q = project(p); s.set(q, i * 3); if (lines) continue; let m = [map.s * mesh.nrm[i * 3], mesh.nrm[i * 3 + 1], mesh.nrm[i * 3 + 2]]; const v = unit(sub(eye, p)); if (dot(m, v) < 0 && kind !== "thread") m = mul(m, -1);
      let dark = 1; for (const o of shade) if (o.part !== mesh.part) { const d = sub(o.c, p), l = len(d), k = dot(m, d) / l; dark *= 1 - 0.75 * clamp(k * 0.75 + 0.25) * Math.min(1, (o.r / Math.max(l, o.r)) ** 2.4); } const floor = clamp(0.55 + (p[1] - lo[1]) / 7); if (m[1] < 0) dark *= 1 + 0.45 * m[1] * (1 - floor * 0.6);
      const lit = clamp((dot(m, LIGHT) + 0.45) / 1.45), rim = (1 - Math.max(0, dot(m, v))) ** 3, seam = kind === "cloth" ? 1 - 0.3 * Math.exp(-(((mesh.edge?.[i] ?? 9) / 0.28) ** 2)) : 1, e = (0.36 + 0.78 * lit) * dark * seam; for (let k = 0; k < 3; k++) c[i * 3 + k] = color[k] * e * [1.02, 0.99, 0.99][k] + rim * 0.2 * dark; w.set(p, i * 3);
    }
    for (let t = 0; t < mesh.idx.length; t += 3) {
      const [A, B, C] = [mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]], ax = s[A * 3], ay = s[A * 3 + 1], bx = s[B * 3], by = s[B * 3 + 1], cx = s[C * 3], cy = s[C * 3 + 1], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, q = 1 - u - v; if (u < -1e-6 || v < -1e-6 || q < -1e-6) continue; const z = u * s[A * 3 + 2] + v * s[B * 3 + 2] + q * s[C * 3 + 2], i = y * width + x; if (z >= Z[i]) continue; Z[i] = z; id[i] = tag; if (lines) continue;
        let g = 1; if (kind !== "thread") { const wx = u * w[A * 3] + v * w[B * 3] + q * w[C * 3], wy = u * w[A * 3 + 1] + v * w[B * 3 + 1] + q * w[C * 3 + 1], wz = u * w[A * 3 + 2] + v * w[B * 3 + 2] + q * w[C * 3 + 2]; g = 0.95 + 0.1 * hash(Math.round(wx * 9), Math.round(wy * 9), Math.round(wz * 9)); } for (let k = 0; k < 3; k++) rgb[i * 3 + k] = (u * c[A * 3 + k] + v * c[B * 3 + k] + q * c[C * 3 + k]) * g;
      }
    }
  };
  let tag = 0; const kinds = []; const use = (p) => !only || only.has(p);
  for (const m of made.meshes) if (use(m.part)) m.insts.forEach((t) => { kinds[tag] = { mark: mark?.has(m.part) && !m.feature, dark: m.feature && lines && luma(m.color) < 0.45 }; draw(m, t.map, m.color, tag++, m.feature ? "patch" : "cloth"); });
  for (const m of made.threads) if (use(m.part)) m.insts.forEach((t) => { kinds[tag] = { dark: luma(m.color) < 0.6 }; draw(m, t.map, m.color, tag++, "thread"); });
  if (!lines) { const groups = new Map(); for (const s of made.stitches) if (use(s.part)) for (const map of s.maps) { const k = `${s.color}/${map.s}/${map.t}`; if (!groups.has(k)) groups.set(k, { map, color: s.color, list: [] }); groups.get(k).list.push(s); } for (const g of groups.values()) draw({ ...threadMesh(g.list), part: null }, g.map, g.color, tag++, "thread"); }
  const data = new Uint8ClampedArray(width * height * 4);
  if (lines) {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = y * width + x, j = i + (x < width - 1 ? 1 : 0), k = i + (y < height - 1 ? width : 0), k1 = i + (x < width - 3 ? 3 : 0), k2 = i + (y < height - 3 ? 3 * width : 0), edge = id[i] !== id[j] || id[i] !== id[k] || id[i] !== id[k1] || id[i] !== id[k2] || Math.abs(Z[i] - Z[j]) > size * 0.12 || Math.abs(Z[i] - Z[k]) > size * 0.12, t = kinds[id[i]], v = edge ? 30 : t?.dark ? 40 : t?.mark ? 196 : 255; data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; }
    return { width, height, data };
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x; let c;
    if (Z[i] < Infinity) c = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
    else if (clear) { data.fill(0, i * 4, i * 4 + 4); continue; }
    else { const d = unit(add(mul(look, -1), add(mul(X, (x - width / 2) / f), mul(Y, (height / 2 - y) / f)))); let dark = 1; if (d[1] < -0.01) { const t = (lo[1] - eye[1]) / d[1], p = add(eye, mul(d, t)); for (const o of shade) { const v = sub(o.c, p), l = len(v); dark *= 1 - 0.6 * clamp(v[1] / l) * Math.min(1, (o.r / l) ** 2.6); const s = sub(v, mul(LIGHT, dot(v, LIGHT))), h = len(s) / o.r; dark *= 1 - 0.2 * clamp(1.35 - h); } } c = ground.map((g) => g * (0.42 + 0.58 * dark)); }
    for (let k = 0; k < 3; k++) data[i * 4 + k] = 255 * clamp(c[k]) ** 0.92; data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}
const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
export function half(im) { const width = im.width >> 1, height = im.height >> 1, data = new Uint8ClampedArray(width * height * 4); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 4; k++) { const i = (y * 2 * im.width + x * 2) * 4 + k; data[(y * width + x) * 4 + k] = (im.data[i] + im.data[i + 4] + im.data[i + im.width * 4] + im.data[i + im.width * 4 + 4] + 2) >> 2; } return { width, height, data }; }
