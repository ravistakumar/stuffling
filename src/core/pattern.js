// Turns every part into flat pieces, and knows which edge is sewn to which.
import { bends, box, crossesItself, measure, offset, pointAt } from "./shapes.js";
import { RING, length3, onGore } from "./body.js";

const TAU = 2 * Math.PI, fix = (v) => Math.round(v * 1000) / 1000 + 0, fixed = (l) => l.map(([x, y]) => [fix(x), fix(y)]); // a hundredth of a millimetre: what gets printed is what gets checked
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I and O, which look like 1 and 0
export const letters = (i) => (i >= 24 ? ABC[Math.floor(i / 24) - 1] : "") + ABC[i % 24];
const flipX = (l) => l.map(([x, y]) => [-x, y]);

// Cuts a line on the skin of a round part into runs that each lie on one flat piece.
export function onPieces(b, line) {
  const runs = []; for (let i = 1; i < line.length; i++) { const mid = [0, 1, 2].map((k) => (line[i - 1][k] + line[i][k]) / 2), { g } = onGore(b, mid), at = (p) => { const q = onGore(b, p, g), k = Math.max(-1, Math.min(1, q.k)); return [q.k ? (q.x * k) / q.k : 0, q.y]; }, last = runs.at(-1); if (last?.g === g) last.pts.push(at(line[i])); else runs.push({ g, pts: [at(line[i - 1]), at(line[i])] }); }
  if (runs.length > 1 && runs[0].g === runs.at(-1).g && Math.hypot(...[0, 1, 2].map((k) => line[0][k] - line.at(-1)[k])) < 1e-6) { const first = runs.shift(); runs.at(-1).pts.push(...first.pts.slice(1)); }
  return runs.map((r) => ({ g: r.g, pts: fixed(r.pts) }));
}

export function makePattern(model) {
  const { recipe, parts, features } = model, seam = recipe.seam, pieces = [], seams = [], joins = [], insts = [], links = []; let used = 0; const code = () => letters(used++);
  const piece = (o) => {
    const edges = o.edges.map((e) => ({ ...e, pts: fixed(e.pts) })), sew = edges.flatMap((e) => e.pts.slice(0, -1)), by = o.by ?? seam, { cut, pair } = offset(sew, by);
    const p = { cut: 1, flip: 0, marks: [], notches: [], ...o, edges, sew, by, cutLine: fixed(cut), ring: pair, area: 0 }; p.index = pieces.length; pieces.push(p); return p;
  };
  const edge = (p, k) => p.edges.find((e) => e.k === k);
  // An end of a seam is a piece, one of its edges, and the direction to walk along it.
  const sew = (codeOf, name, a, b, notches, more = {}) => {
    const s = { code: codeOf, name, a, b, ...more }, L = measure(edge(a.p, a.k).pts); s.notches = notches.map((f) => f * L); seams.push(s);
    for (const e of [a, b]) { const E = edge(e.p, e.k); E.code = codeOf; const l = measure(E.pts); for (const d of s.notches) { const at = e.rev ? l - d : d, { p, n } = pointAt(E.pts, at); if (!e.p.notches.some((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 0.05)) e.p.notches.push({ k: e.k, at, p, n, code: codeOf }); } }
    return s;
  };
  const copies = (P, p, cut, flip) => { let c = 0, f = 0; for (const m of P.maps) { c += m.s > 0 ? cut : flip; f += m.s > 0 ? flip : cut; } if (p.even) { c += f; f = 0; } p.cut = c; p.flip = f; };
  const put = (P, p, flip, o = {}) => { const list = P.maps.map((m, i) => { const t = { piece: p, P, map: m, copy: i, flip, turned: flip !== (m.s < 0), ...o }; t.index = insts.length; insts.push(t); return t; }); return list; };
  const link = (c, A, ka, B, kb) => A.forEach((a, i) => links.push({ code: c, ends: [{ i: a.index, k: a.flip && ka === "l" ? "r" : a.flip && ka === "r" ? "l" : ka }, { i: B[i].index, k: B[i].flip && kb === "l" ? "r" : B[i].flip && kb === "r" ? "l" : kb }] }));

  // Lines to draw on round parts: where the other parts and the patches go.
  const drawn = new Map(parts.map((P) => [P, []])), turn = (P, l) => l.map((p) => [2 * P.c[0] - p[0], p[1], p[2]]);
  for (const Q of parts) if (Q.on && Q.ring) { Q.join = { child: Q, on: Q.on, name: `${Q.name} to ${Q.on.name}` }; joins.push(Q.join); }
  const together = new Map(); for (const j of joins) { const k = j.child.name; if (!together.has(k)) together.set(k, null); }
  const joinCode = (Q) => { if (!together.get(Q.name)) together.set(Q.name, code()); return together.get(Q.name); };

  for (const P of parts) {
    const title = P.name, o = P.spec, first = pieces.length;
    if (P.kind === "round") {
      const lines = drawn.get(P); if (P.ring) lines.push({ who: P.join, label: P.on.name, line: P.ring, own: true });
      for (const Q of parts) if (Q.on === P && Q.ring) { lines.push({ who: Q.join, label: Q.name, line: Q.ring, main: true }); if (Q.spec.pair) lines.push({ who: Q.join, label: Q.name, line: turn(P, Q.ring), main: true }); }
      for (const f of features) if (f.onPart === P) for (const l of f.edge ? [[...f.edge, f.edge[0]]] : f.paths) { if (f.stitched && f.size[0] < 0.9 && f.same) continue; lines.push({ label: f.name, line: l, patch: true, layer: f.layer }); if (f.pair) lines.push({ label: f.name, line: turn(P, l), patch: true, layer: f.layer }); }
      const N = P.N, marks = Array.from({ length: N }, () => []); for (const l of lines) for (const r of onPieces(P, l.line)) marks[r.g].push({ pts: r.pts, label: l.label, who: l.who, main: l.main || l.own, patch: l.patch });
      for (const Q of parts) if (Q.on === P && Q.ring && Q.kind === "tube") for (const l of Q.spec.pair ? [Q.ring, turn(P, Q.ring)] : [Q.ring]) { const q = onGore(P, l[RING / 2]); marks[q.g].push({ pts: fixed([[q.x, q.y], [q.x, q.y]]), label: Q.name, dot: true }); }
      const paint = (g) => (o.front && Math.min(g, N - g) <= (o.front_pieces - 1) / 2 ? o.front : o.color);
      const same = (g) => near(marks[g], marks[(N - g) % N]), even = marks.every((_, g) => same(g)), plain = marks.every((m) => !m.length);
      const edges = () => [...(P.flatBottom ? [{ k: "base", pts: [[-P.w[0], 0], [P.w[0], 0]] }] : []), { k: "r", pts: P.w.map((w, i) => [w, P.y[i]]) }, { k: "l", pts: P.w.map((w, i) => [-w, P.y[i]]).reverse() }];
      const at = [], codes = [], back = N / 2;
      if (plain) { const c = code(), kinds = new Map(); for (let g = 0; g < N; g++) { const col = paint(g); if (!kinds.has(col)) kinds.set(col, { p: piece({ part: P, name: title, role: "side", color: col, even: true, edges: edges() }), n: 0 }); kinds.get(col).n++; at.push({ p: kinds.get(col).p, flip: false }); codes.push(c); } for (const { p, n } of kinds.values()) copies(P, p, n, 0); }
      else {
        const half = even ? back : N - 1, where = (g) => (g === 0 ? "front" : g === back ? "back" : N === 4 ? "side" : g < back / 2 ? "front side" : g > back / 2 ? "back side" : "side");
        for (let g = 0; g <= half; g++) { const middle = even && (g === 0 || g === back), p = piece({ part: P, name: title, role: even ? where(g) : `piece ${g + 1} of ${N}`, color: paint(g), even: even && (middle || !marks[g].length), edges: edges(), marks: marks[g] }); copies(P, p, 1, even && !middle ? 1 : 0); at.push({ p, flip: false }); }
        if (even) for (let g = back + 1; g < N; g++) at.push({ p: at[N - g].p, flip: true });
        for (let g = 0; g < N; g++) codes.push(even && g >= back ? codes[N - 1 - g] : code());
      }
      P.at = at; const on = at.map(({ p, flip }, g) => put(P, p, flip, { g })), seen = new Set(); P.gores = on;
      for (let g = 0; g < N; g++) { // the right edge of one piece meets the left edge of the next
        const h = (g + 1) % N, A = at[g], B = at[h], a = { p: A.p, k: A.flip ? "l" : "r", rev: A.flip }, b = { p: B.p, k: B.flip ? "r" : "l", rev: !B.flip }, id = [`${a.p.index}${a.k}`, `${b.p.index}${b.k}`].sort().join(); if (!seen.has(id)) { seen.add(id); const L = measure(edge(a.p, a.k).pts), gap = h === back ? [0.45 * L - Math.min(6, 0.42 * L) / 2, 0.45 * L + Math.min(6, 0.42 * L) / 2] : null, s = sew(codes[g], `${title}: ${A.p.role} to ${B.p.role}`, a, b, [0.3, 0.75], { part: P }); if (gap) s.gap = gap; } link(codes[g], on[g], "r", on[h], "l"); }
      for (const p of plain ? [at[0].p] : [at[back].p, at[back - 1].p]) { const s = seams.find((q) => q.gap && (q.a.p === p || q.b.p === p)) ?? seams.at(-1), e = s.a.p === p ? s.a : s.b, L = measure(edge(p, e.k).pts), g = s.gap ?? [0.45 * L - Math.min(6, 0.42 * L) / 2, 0.45 * L + Math.min(6, 0.42 * L) / 2]; p.gap = { k: e.k, from: e.rev ? L - g[1] : g[0], to: e.rev ? L - g[0] : g[1], one: plain }; P.gapSize = g[1] - g[0]; }
      if (P.flatBottom) {
        const c = code(), R = P.prof.r[0], arcs = Array.from({ length: N }, (_, i) => ({ k: `a${i}`, pts: Array.from({ length: 25 }, (_, j) => { const a = ((i + j / 24 - 0.5) / N) * TAU - Math.PI / 2; return [R * Math.cos(a), R * Math.sin(a)]; }) })), p = piece({ part: P, name: title, role: "bottom", color: o.color, even: true, edges: arcs }); copies(P, p, 1, 0);
        const done = new Set(), C = put(P, p, false, { disc: "bottom" }); at.forEach((A, i) => { edge(p, `a${i}`).code = c; if (!done.has(A.p)) { done.add(A.p); sew(c, `${title}: ${A.p.role} to bottom`, { p: A.p, k: "base", rev: false }, { p, k: `a${i}`, rev: true }, [], { part: P }); } link(c, on[i], "base", C, `a${(N - i) % N}`); });
        p.notches = arcs.map((a, i) => ({ k: a.k, at: 0, p: edge(p, a.k).pts[0], n: [Math.cos(((i - 0.5) / N) * TAU - Math.PI / 2), Math.sin(((i - 0.5) / N) * TAU - Math.PI / 2)], code: c }));
      }
      if (P.join) P.join.code = joinCode(P);
    } else if (P.kind === "tube") {
      const { k, r1, Q } = P, spot = (j, q) => { const t = (j / RING) * TAU - Math.PI, r = r1 + k * q; return Math.abs(k) < 1e-4 ? [r1 * t, q] : [(r / k) * Math.sin(k * t), (r / k) * Math.cos(k * t) - r1 / k]; }, all = Array.from({ length: RING + 1 }, (_, j) => j), even = Q.every((q, j) => Math.abs(q - Q[RING - j]) < 0.05), own = code(); P.spot = spot;
      const p = piece({ part: P, name: title, role: "", color: o.color, even, edges: [...(r1 ? [{ k: "tip", pts: all.map((j) => spot(j, 0)) }] : []), { k: "r", pts: [spot(RING, 0), spot(RING, Q[RING])] }, { k: "base", pts: all.map((j) => spot(j, Q[j])).reverse() }, { k: "l", pts: [spot(0, Q[0]), spot(0, 0)] }] }); copies(P, p, 1, 0);
      const A = put(P, p, false, { skin: true }); sew(own, `${title}: long seam`, { p, k: "r", rev: false }, { p, k: "l", rev: true }, [0.4], { part: P }); link(own, A, "r", A, "l");
      if (r1) { const c = code(), disc = piece({ part: P, name: title, role: "end", color: o.sole, even: true, edges: [{ k: "o", pts: all.map((j) => { const a = (j / RING) * TAU - Math.PI / 2; return [r1 * Math.cos(a), r1 * Math.sin(a)]; }) }] }); copies(P, disc, 1, 0); const D = put(P, disc, false, { disc: "tip" }); sew(c, `${title}: end`, { p, k: "tip", rev: false }, { p: disc, k: "o", rev: false }, [0.25, 0.5, 0.75], { part: P }); link(c, A, "tip", D, "o"); }
      if (P.join) { P.join.code = joinCode(P); const e = edge(p, "base"); e.code = P.join.code; const { p: q, n } = pointAt(e.pts, measure(e.pts) / 2); p.notches.push({ k: "base", at: 0, p: q, n, code: e.code, top: true }); P.join.open = measure(e.pts); }
    } else {
      const base = { k: "base", pts: [P.line.at(-1), P.line[0]] }, rim = { k: "o", pts: P.line }, even = P.line.every(([x], i) => Math.abs(x + P.line[P.line.length - 1 - i][0]) < 0.06), two = !o.single, sameColor = o.inside === o.color, make = (role, color) => piece({ part: P, name: title, role, color, even, by: two ? undefined : 0, single: o.single, edges: [base, rim] });
      const front = make(two && !sameColor ? "inside" : "", o.inside), rear = !two ? null : sameColor ? front : make("outside", o.color); if (rear === front) copies(P, front, 1, 1); else { copies(P, front, 1, 0); if (rear) copies(P, rear, 0, 1); }
      const A = put(P, front, false, { face: 1 }), B = rear && put(P, rear, true, { face: -1 });
      if (two && !o.thick) { const c = code(); sew(c, `${title}: round the edge`, { p: front, k: "o", rev: false }, { p: rear, k: "o", rev: false }, [0.25, 0.5, 0.75], { part: P }); link(c, A, "o", B, "o"); }
      if (o.thick) { const L = measure(front.edges[1].pts), c = code(), T = o.thick, strip = piece({ part: P, name: title, role: "strip", color: o.color, even: true, edges: [{ k: "b", pts: [[0, 0], [L, 0]] }, { k: "e1", pts: [[L, 0], [L, T]] }, { k: "t", pts: [[L, T], [0, T]] }, { k: "e2", pts: [[0, T], [0, 0]] }] }); copies(P, strip, 1, 0); const S = put(P, strip, false, { strip: true }); sew(c, `${title}: strip to front`, { p: front, k: "o", rev: false }, { p: strip, k: "t", rev: true }, [0.25, 0.5, 0.75], { part: P }); sew(c, `${title}: strip to back`, { p: rear, k: "o", rev: false }, { p: strip, k: "b", rev: false }, [0.25, 0.5, 0.75], { part: P }); link(c, A, "o", S, "t"); link(c, B, "o", S, "b"); }
      if (P.join) { P.join.code = joinCode(P); for (const p of new Set([front, rear ?? front])) p.edges[0].code = P.join.code; P.join.open = measure(front.edges[0].pts) * (o.thick ? 2 : 1) + 2 * (o.thick || 0); }
    }
    // Copies in a row often need the same pieces. Then one paper piece is enough.
    if (P.copy) { const before = pieces.slice(0, first).filter((p) => p.part.name === P.name); for (const p of pieces.slice(first)) { const twin = before.find((q) => !q.twin && q.role === p.role && q.color === p.color && q.sew.length === p.sew.length && !p.marks.length && !q.marks.length && q.sew.every((a, i) => Math.hypot(a[0] - p.sew[i][0], a[1] - p.sew[i][1]) < 0.05)); if (twin) { twin.cut += p.cut; twin.flip += p.flip; p.twin = twin; } } }
  }
  for (const f of features) if (!f.stitched) { const p = piece({ part: f.onPart, feature: f, name: f.name, role: "", color: f.color, by: 0, single: true, edges: [{ k: "o", pts: [...f.line, f.line[0]] }] }); p.cut = f.maps.length; f.maps.forEach((m, i) => { const t = { piece: p, P: f.onPart, feature: f, map: m, copy: i, turned: m.s < 0 }; t.index = insts.length; insts.push(t); }); }
  // The openings, measured on the printed lines of both sides.
  const drawnOn = (P, j) => P.at.reduce((a, { p }) => a + p.marks.reduce((l, m) => (m.who === j && m.main ? l + measure(m.pts) : l), 0), 0);
  for (const j of joins) { j.hole = drawnOn(j.on, j) / (j.child.spec.pair ? 2 : 1); j.real = length3(j.child.ring); if (j.child.kind === "round") j.open = drawnOn(j.child, j); }
  for (const p of pieces) for (const m of p.marks) if (m.who) m.code = m.who.code;
  // What the page lights up: which edges belong together, on every single piece of fabric.
  const lit = links.map((l) => ({ code: l.code, ends: l.ends.map(({ i, k }) => [{ i, pts: edge(insts[i].piece, k).pts }]) })); lit.forEach((l) => { l.a = l.b = 0; l.ends.forEach((e, n) => { l[n ? "b" : "a"] = measure(e[0].pts); }); });
  for (const j of new Set(joins)) { const kids = insts.filter((t) => t.P === j.child && !t.feature), open = j.child.kind === "round" ? kids.flatMap((t) => t.piece.marks.filter((m) => m.who === j && m.main).map((m) => ({ i: t.index, pts: m.pts }))) : kids.filter((t) => edge(t.piece, "base")).map((t) => ({ i: t.index, pts: edge(t.piece, "base").pts })); lit.push({ code: j.code, hand: true, a: j.open, b: j.hole, ends: [open, insts.filter((t) => t.P === j.on && !t.feature && t.g !== undefined).flatMap((t) => t.piece.marks.filter((m) => m.who === j && m.main).map((m) => ({ i: t.index, pts: m.pts })))] }); }
  return { recipe, model, pieces, sheet: pieces.filter((p) => !p.twin), seams, joins, insts, links: lit };
}
function near(a, b) { // is one set of marks the mirror image of the other?
  const key = (l, m) => l.filter((k) => !k.dot).map((k) => { const q = box(k.pts); return { n: k.label, b: m > 0 ? q : [-q[2], q[1], -q[0], q[3]] }; }), A = key(a, 1), B = key(b, -1); return A.length === B.length && A.every((x) => B.some((y) => x.n === y.n && x.b.every((v, i) => Math.abs(v - y.b[i]) < 0.12)));
}

// Measures the finished pattern, exactly as it is printed. Works on any pattern, also on one that somebody spoiled.
export function inspect(pattern) {
  const bad = [], edge = (e) => e.p.edges.find((x) => x.k === e.k), rows = []; let worst = 0, off = 0;
  for (const s of pattern.seams) {
    const a = measure(edge(s.a).pts), b = measure(edge(s.b).pts), d = Math.abs(a - b); worst = Math.max(worst, d); rows.push({ code: s.code, name: s.name, a, b });
    if (d > Math.max(0.05, 0.003 * Math.min(a, b))) bad.push({ kind: "length", s, text: `Seam ${s.code} (${s.name}) doesn't match: one edge is ${a.toFixed(1)} cm and the other ${b.toFixed(1)} cm.` });
    const from = (e, l) => e.p.notches.filter((n) => n.k === e.k && !n.top).map((n) => (e.rev ? l - n.at : n.at)).sort((x, y) => x - y), A = from(s.a, a), B = from(s.b, b); if (s.notches.length) { if (A.length !== B.length) bad.push({ kind: "notch", s, text: `Seam ${s.code} (${s.name}) has ${A.length} notches on one side and ${B.length} on the other.` }); else A.forEach((x, i) => { const e = Math.abs(x - B[i]); off = Math.max(off, e); if (e > 0.1) bad.push({ kind: "notch", s, text: `The notches on seam ${s.code} (${s.name}) don't meet: they are ${e.toFixed(1)} cm apart.` }); }); }
  }
  for (const p of pattern.sheet) {
    const what = `"${p.name}"${p.role ? ` (${p.role})` : ""}`; for (const e of p.edges) { if (e.pts.length < 8 || measure(e.pts) < 1.5) continue; const r = bends(e.pts); if (p.by && r.into < p.by * 1.05) bad.push({ kind: "bend", p, text: `${what} has an inward bend with a radius of only ${r.into.toFixed(1)} cm, too tight for the ${p.by} cm seam allowance. Make the part bigger or choose a simpler shape.` }); if (p.by && r.out < 0.32) bad.push({ kind: "bend", p, text: `${what} has a bend with a radius of only ${(r.out * 10).toFixed(0)} mm, too tight to sew and turn. Make the part bigger.` }); }
    if (p.by && crossesItself(p.cutLine)) bad.push({ kind: "cross", p, text: `The cutting line of ${what} crosses itself, because the piece is too small or too bent for the ${p.by} cm seam allowance. Make the part bigger.` });
  }
  return { bad, rows, worst, off };
}
