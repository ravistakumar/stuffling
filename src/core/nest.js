// Fits pieces onto sheets like a careful cutter: tries every spot, from the top left, and also turns them by a quarter.
import { box } from "./shapes.js";

export function nest(items, { width, height, cell = 0.2, gap = 0.08 }) {
  const W = Math.floor(width / cell + 1e-6), H = Math.floor(height / cell + 1e-6), sheets = [], out = [];
  // What a piece covers, as runs of cells: [row, first, last].
  const mask = (item, turn) => {
    const pts = turn ? item.pts.map(([x, y]) => [-y, x]) : item.pts, b = box(pts), w = Math.ceil((b[2] - b[0] + 2 * gap) / cell), h = Math.ceil((b[3] - b[1] + 2 * gap) / cell); if (w > W || h > H) return null; const on = new Uint8Array(w * h), runs = [];
    const mark = (x, y) => { for (const q of [-gap, gap]) for (const p of [-gap, gap]) { const i = Math.floor((x - b[0] + gap + p) / cell), j = Math.floor((y - b[1] + gap + q) / cell); if (i >= 0 && i < w && j >= 0 && j < h) on[j * w + i] = 1; } };
    pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / cell) + 1; for (let t = 0; t <= n; t++) mark(p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n); });
    for (let j = 0; j < h; j++) {
      const y = b[1] - gap + (j + 0.5) * cell, cuts = []; pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; if (p[1] > y !== q[1] > y) cuts.push(((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]); }); cuts.sort((m, n) => m - n);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let i = Math.max(0, Math.ceil((cuts[k] - b[0] + gap) / cell - 0.5)); i < w && b[0] - gap + (i + 0.5) * cell < cuts[k + 1]; i++) on[j * w + i] = 1;
      for (let i = 0; i < w; i++) if (on[j * w + i]) { const from = i; while (i + 1 < w && on[j * w + i + 1]) i++; runs.push([j, from, i]); }
    }
    return { turn, w, h, runs, b };
  };
  // A sheet knows, for every cell, the last taken cell up to there in its row. One look then tells whether a run is free, and how far to jump if it isn't.
  const fits = (last, m, x, y, first) => { for (let n = 0; n < m.runs.length; n++) { const k = n ? (n <= first ? n - 1 : n) : first, [j, a, b] = m.runs[k], t = last[(y + j) * W + x + b]; if (t >= x + a) { m.hit = k; return t - a + 1; } } return x; };
  const order = items.map((item, index) => ({ item, index, size: box(item.pts) })).sort((a, b) => Math.max(b.size[2] - b.size[0], b.size[3] - b.size[1]) - Math.max(a.size[2] - a.size[0], a.size[3] - a.size[1]) || a.index - b.index), known = new Map();
  for (const { item, index } of order) {
    if (!known.has(item.pts)) known.set(item.pts, [mask(item, false), mask(item, true)].filter(Boolean)); const both = known.get(item.pts); let best = null; if (!both.length) { out[index] = null; continue; }
    for (let s = 0; !best; s++) {
      if (s === sheets.length) sheets.push(new Int32Array(W * H).fill(-1)); const last = sheets[s];
      for (const m of both) search: for (let y = 0; y + m.h <= H; y++) { if (best && y + m.h >= best.y + best.m.h) break; for (let x = 0; x + m.w <= W; ) { const to = fits(last, m, x, y, m.hit ?? 0); if (to === x) { best = { s, x, y, m }; break search; } x = to; } }
      if (best) for (const [j, a, b] of best.m.runs) { const row = (best.y + j) * W; for (let i = best.x + a; i <= best.x + b; i++) last[row + i] = i; for (let i = best.x + b + 1; i < W && last[row + i] < best.x + b; i++) last[row + i] = best.x + b; }
    }
    out[index] = { sheet: best.s, turn: best.m.turn, dx: best.x * cell + gap - best.m.b[0], dy: best.y * cell + gap - best.m.b[1], bottom: (best.y + best.m.h) * cell, right: (best.x + best.m.w) * cell };
  }
  return { sheets: sheets.length, places: out };
}
