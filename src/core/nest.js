// Fits pieces onto sheets like a careful cutter: tries every spot, from the top left, and also turns them by a quarter.
import { box, within } from "./shapes.js";

export function nest(items, { width, height, cell = 0.2, gap = 0.08 }) {
  const W = Math.floor(width / cell + 1e-6), H = Math.floor(height / cell + 1e-6), sheets = [], out = [];
  const mask = (item, turn) => {
    const pts = turn ? item.pts.map(([x, y]) => [-y, x]) : item.pts, b = box(pts), w = Math.ceil((b[2] - b[0] + 2 * gap) / cell), h = Math.ceil((b[3] - b[1] + 2 * gap) / cell), on = new Uint8Array(w * h), cells = [];
    const mark = (x, y) => { for (const q of [-gap, gap]) for (const p of [-gap, gap]) { const i = Math.floor((x - b[0] + gap + p) / cell), j = Math.floor((y - b[1] + gap + q) / cell); if (i >= 0 && i < w && j >= 0 && j < h) on[j * w + i] = 1; } };
    pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / cell) + 1; for (let t = 0; t <= n; t++) mark(p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n); });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on[j * w + i] || within([b[0] - gap + (i + 0.5) * cell, b[1] - gap + (j + 0.5) * cell], pts)) cells.push([i, j]);
    return { turn, w, h, cells, b };
  };
  const order = items.map((item, index) => ({ item, index, size: box(item.pts) })).sort((a, b) => Math.max(b.size[2] - b.size[0], b.size[3] - b.size[1]) - Math.max(a.size[2] - a.size[0], a.size[3] - a.size[1]) || a.index - b.index), known = new Map();
  for (const { item, index } of order) {
    if (!known.has(item.pts)) known.set(item.pts, [mask(item, false), mask(item, true)]); const both = known.get(item.pts).filter((m) => m.w <= W && m.h <= H); let best = null; if (!both.length) { out[index] = null; continue; }
    for (let s = 0; !best; s++) {
      if (s === sheets.length) sheets.push(new Uint8Array(W * H)); const full = sheets[s];
      for (const m of both) search: for (let y = 0; y + m.h <= H; y++) { if (best && y + m.h >= best.y + best.m.h) break; for (let x = 0; x + m.w <= W; x++) { let ok = true; for (let k = 0; k < m.cells.length; k++) { const c = m.cells[k]; if (full[(y + c[1]) * W + x + c[0]]) { ok = false; break; } } if (ok) { best = { s, x, y, m }; break search; } } }
      if (best) for (const [i, j] of best.m.cells) full[(best.y + j) * W + best.x + i] = 1;
    }
    out[index] = { sheet: best.s, turn: best.m.turn, dx: best.x * cell + gap - best.m.b[0], dy: best.y * cell + gap - best.m.b[1], bottom: (best.y + best.m.h) * cell, right: (best.x + best.m.w) * cell };
  }
  return { sheets: sheets.length, places: out };
}
