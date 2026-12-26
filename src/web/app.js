import { parseRecipe, RecipeError } from "../core/recipe.js";
import { build, judge, colorName } from "../core/report.js";
import { bookPages, patternPages } from "../core/sheets.js";
import { paint, half } from "../core/render.js";
import { bounds, hex, threadFor } from "../core/mesh.js";
import { thumb } from "../core/thumb.js";
import { ANIMALS, COLOURS, EARS, NAMES, earsOnly, makeOne } from "../core/pick.js";
import { add, cross, dot, measure, mul, pointAt } from "../core/shapes.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { viewer } from "./view.js";
import { wake, mute, isMuted, squeeze, release, unpicking, sewing, landing, match } from "./sound.js";
import { send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";

const $ = (id) => document.getElementById(id), stage = $("stage"), over = $("lines"), pen = over.getContext("2d"), online = location.protocol.startsWith("http"), D = Math.PI / 180;
const eyes = viewer(stage), calm = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, rest = () => new Promise((r) => setTimeout(r));
const MAT = [0.969, 0.686, 0.757], FOV = 26 * D, LIGHTS = ["#ffd83d", "#5fe3ff", "#ff9be4", "#a6f26b", "#ffab5e", "#c9b0ff", "#ffffff"];
let current = null, built = null, report = null, problems = [], failed = null, link = "", job = 0, paperFor = null;
let turn = { a: 24, b: 12, va: 0, vb: 0 }, touched = false, goal = 0, u = 0, blink = 0, nextBlink = 2, lit = null, hot = -1, tour = null, width = 1, height = 1, area = [0, 0, 1, 1], now = 0, last = 0, seen = true, plain = null, film = 0;
const soft = { x: 0, vx: 0, y: 0, vy: 0, z: 0, vz: 0 }, dents = [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], dir: [0, 0, 0], w: 0, v: 0, held: false })); let slot = 0;

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
const mine = shelfOf("stuffling"), chatter = () => typeof failed === "string" && !/\{\s*["\u201c\u201d]/.test(failed); // ordinary chat text, not a recipe
let shown = null, reveal = null, twirl = null, own = false, antic = 0, making = null; // reveal: the pieces fly in and sew themselves together
function trouble(title, list, { fixable = true } = {}) {
  $("print").textContent = list.length && failed && report?.works && current?.name ? `Print “${current?.name}” instead` : "Print the pattern"; problems = list; $("fix").hidden = !fixable; $("fix").textContent = chatter() ? "Copy my request again" : "Copy a fix request for my AI"; $("trouble").hidden = !list.length; $("trouble").querySelector("h3").textContent = title;
  $("trouble").querySelector("ul").replaceChildren(...list.map((p) => Object.assign(document.createElement("li"), { textContent: p.replace(/ \(In the recipe:.*?\)(?= |$)/g, "") })));
}

// ---- What you see ----
let quality = 1, slow = 0; // a weak graphics chip gets fewer pixels, not fewer frames
function measureScreen() {
  const r = stage.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), phone = innerWidth <= 820; width = r.width; height = r.height; for (const c of [stage, over]) { const k = c === stage ? dpr * quality : dpr, w = Math.round(width * k), h = Math.round(height * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  const words = $("words").offsetTop + $("words").offsetHeight, side = phone ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--side")); area = [12, Math.min(words + 8, height * 0.4), width - side - 12, making && phone ? Math.min(height, innerHeight - $("maker").offsetHeight) - 14 : making ? height - 40 : height - (phone ? 154 : 172) - (phone || $("welcome").hidden ? 0 : 70)]; if (eyes?.scene) settle();
}
function settle() { const aspect = (area[2] - area[0]) / Math.max(1, area[3] - area[1]); if (!eyes.scene.aspect || Math.abs(aspect / eyes.scene.aspect - 1) > 0.06) eyes.lay(aspect); }
const look = (a, b) => ({ d: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], up: [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)] });
function sight() {
  const s = eyes.scene, aw = area[2] - area[0], ah = area[3] - area[1], f = smooth((u - 0.34) / 0.56), tan = Math.tan(FOV / 2), near = (s.size * 0.8) / Math.sin(FOV / 2) * Math.max(1, ah / aw), far = (Math.max(s.spread[1], (s.spread[0] * ah) / aw) / 2 / tan) * 1.03; let a = ((turn.a + 180) % 360 + 360) % 360 - 180; a *= 1 - f; const b = turn.b * (1 - f) + 90 * f, { d, up } = look(a * D, b * D), target = [s.middle[0] * (1 - f), s.middle[1] * (1 - f) + s.lo[1] * f, s.middle[2] * (1 - f)], dist = near * (1 - f) + far * f, eye = add(target, mul(d, dist)); return { eye, view: eyes.camera(eye, target, up, area, width, height, FOV), f };
}
const begin = (i) => 0.3 + 0.32 * (reveal ? 1 - reveal.order[i] : ((i * 37) % 101) / 101), morph = (i) => clamp((u - begin(i)) / 0.36);
function tick(t) {
  if (!film) requestAnimationFrame(tick); const real = film || Math.min(0.15, (t - last) / 1000 || 0.016), dt = Math.min(0.04, real); last = t; now += dt; if (!seen || !built?.made || document.hidden) return; if (!eyes) return;
  if (reveal && !reveal.wait) { reveal.t += real; if (goal && reveal.t > FLY + 0.35) { goal = 0; sewing(3.2); $("title").textContent = "Stitch, stitch, stitch."; $("line").textContent = ""; } }
  if (u !== goal) { u = clamp(u + ((goal > u ? 1 : -1) * real) / (goal ? 3 : reveal ? 3.4 : 2.1)); if (calm.matches) u = goal; if (u === goal) arrived(); }
  if (report) { slow = slow * 0.9 + (real > 0.045 ? 0.1 : 0); if (slow > 0.75 && quality > 0.4) { quality *= 0.7; slow = 0; measureScreen(); } }
  const still = calm.matches, before = turn.va; if (!drag?.turning) { turn.a += turn.va * dt; turn.b = clamp(turn.b + turn.vb * dt, -8, 62); turn.va *= Math.exp(-dt * 2.4); turn.vb *= Math.exp(-dt * 4); if (twirl) { twirl.t += dt; turn.a = twirl.from + 360 * smooth(twirl.t / 1.3); if (twirl.t >= 1.3) { turn.a = twirl.from; twirl = null; } } else if (!touched && !still && u === 0) turn.va = 9 * Math.cos(now * 0.5); }
  physics(dt, turn.va - before, still); if (own && !touched && !still && u === 0 && !twirl && now > antic) play(); if (now > nextBlink) { nextBlink = now + 2.4 + Math.random() * 3.2; blink = now; } const lid = still ? 0 : Math.max(0, 1 - Math.abs(now - blink - 0.09) / 0.09), { eye, view, f } = sight();
  eyes.show({ view, eye, dents, soft: [soft.x + (still ? 0 : 0.009 * Math.sin(now * 1.9)), soft.y, soft.z], unpick: clamp(u / 0.42), morph, flatness: f, blink: lid, hot: u === 1 ? hot : -1, back: MAT, flying: reveal && goal ? (t) => eyes.flight(t, reveal.wait ? 0 : 1 - (1 - clamp((reveal.t - reveal.order[t.index] * (FLY - 0.7)) / 0.7)) ** 3) : null }); if (tour !== null && u === 1 && !still && now - tour.at > 1.7) { tour.at = now; tour.k = (tour.k + 1) % tour.list.length; light(tour.list[tour.k], true); } drawLines(view);
}
const FLY = 1.9; // seconds until the last piece has landed
// Bodies are sewn first, then heads, then what hangs on them, and faces last.
function startReveal() { const l = [...eyes.scene.insts].sort((a, b) => !!a.feature - !!b.feature || a.P.id - b.P.id || a.index - b.index), order = []; l.forEach((t, i) => { order[t.index] = l.length > 1 ? i / (l.length - 1) : 0; }); reveal = { t: 0, wait: true, order }; document.body.classList.add("poked"); goal = u = 1; $("title").textContent = `${l.length} pieces of cloth.`; $("line").textContent = "Watch this."; }
function endReveal() { reveal = null; words(); }
// Left alone, your own animal hops, wiggles and gets a tickle.
let trick = 0; function play() { antic = now + 3 + Math.random() * 1.5; trick++; if (trick % 3 === 0) { twirl = { t: 0, from: turn.a }; return; } if (trick % 3 === 1) { soft.vx += 3.6; soft.vy += 0.3 * (Math.random() < 0.5 ? -1 : 1); } else { const hit = eyes.pick(sight().view, (area[0] + area[2]) / 2, area[1] + (area[3] - area[1]) * 0.66, width, height); if (hit) poke(hit, { quiet: true }); } for (const l of eyes.scene.limbs) if (l.parent) { l.va += (Math.random() - 0.5) * 7 * l.give; l.vb += (Math.random() - 0.5) * 7 * l.give; } }
function physics(dt, kick, still) {
  for (let n = 0; n < 2; n++) { const h = dt / 2; for (const [x, k, c] of [["x", 230, 7.5], ["y", 150, 5.5], ["z", 150, 5.5]]) { soft[`v${x}`] += (-k * (soft[x] - (x === "x" && dents.some((d) => d.held) ? (still ? 0.05 : 0.17) : 0)) - c * soft[`v${x}`]) * h; soft[x] = clamp(soft[x] + soft[`v${x}`] * h, -0.3, 0.42); }
    for (const d of dents) { d.v += (d.held ? 420 * (3.3 - d.w) - 34 * d.v : -260 * d.w - 9 * d.v) * h; d.w += d.v * h; }
    const e = look(turn.a * D, 0).d, right = [e[2], 0, -e[0]], F = mul(right, -(turn.va * 0.05 + kick * 0.6)); for (const l of eyes.scene.limbs) { if (!l.parent) continue; const out = cross(l.x, l.y), T = cross(out, still ? [0, 0, 0] : add(F, [0.5 * Math.sin(now * 1.3 + l.pivot[0]), 0.7 * Math.sin(now * 1.9 + l.pivot[1]), 0])); l.va += (-l.k * l.a - l.damp * l.va + l.give * dot(T, l.x)) * h; l.vb += (-l.k * l.b - l.damp * l.vb + l.give * dot(T, l.y)) * h; l.a = clamp(l.a + l.va * h, -0.6, 0.6); l.b = clamp(l.b + l.vb * h, -0.6, 0.6); } }
}
function poke(hit, { hold = false, quiet = false } = {}) {
  const d = dents[slot = (slot + 1) % 4], inward = mul(hit.n, -1); d.p = hit.p; d.dir = inward; d.held = hold; if (!hold) d.v += 42; const k = calm.matches ? 0.3 : 1; soft.vx += (2.2 + 1.8 * Math.max(0, -inward[1])) * k; soft.vy += inward[0] * 0.16 * k; soft.vz += inward[2] * 0.16 * k; document.body.classList.add("poked");
  for (const l of eyes.scene.limbs) if (l.parent) { const out = cross(l.x, l.y), T = cross(out, add(mul(inward, l.P === hit.part ? 4 : 1.4), [0, 1.2, 0])); l.va += dot(T, l.x) * l.give * k; l.vb += dot(T, l.y) * l.give * k; } if (!quiet) squeeze(report?.size[1] ?? 25); return d;
}

// ---- The pieces on the mat ----
function drawLines(view) {
  const dpr = over.width / width; pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, width, height); const show = reveal ? 0 : smooth((u - 0.93) / 0.07); if (show <= 0) return; const s = eyes.scene, P = (t, q) => { const v = eyes.project(view, eyes.spot(t, q), width, height); return [v[0], v[1]]; }, line = (t, pts, close) => { pen.beginPath(); pts.forEach((q, i) => pen[i ? "lineTo" : "moveTo"](...P(t, q))); if (close) pen.closePath(); }, scale = Math.abs(P(s.insts[0], [1, 0])[0] - P(s.insts[0], [0, 0])[0]) + Math.abs(P(s.insts[0], [1, 0])[1] - P(s.insts[0], [0, 0])[1]);
  pen.globalAlpha = show; pen.lineJoin = pen.lineCap = "round"; for (const t of s.insts) if (t.piece.by) { pen.setLineDash([Math.max(3, scale * 0.28), Math.max(2.5, scale * 0.22)]); pen.lineWidth = 1.3; pen.strokeStyle = "#1236"; line(t, t.piece.sew, true); pen.stroke(); }
  pen.setLineDash([]); pen.lineWidth = 1.4; pen.strokeStyle = "#6b1f3fa6"; for (const t of s.insts) { line(t, t.piece.cutLine, true); pen.stroke(); }
  pen.setLineDash([]); if (!lit) return; const heart = lit.ends.map((e) => { const g = e[Math.floor(e.length / 2)]; if (!g) return null; const L = measure(g.pts), { p, n } = pointAt(g.pts, L / 2), off = lit.hand ? 0 : Math.max(0, 11 - L * scale * 0.09) / scale; return P(s.insts[g.i], [p[0] + n[0] * off * 1.9, p[1] + n[1] * off * 1.9]); }), w = clamp(scale * 0.42, 5, 9);
  if (heart[0] && heart[1]) { const [a, b] = heart, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.18]; for (const [c, k] of [["#123f36", 5], [lit.color, 2.4]]) { pen.beginPath(); pen.moveTo(...a); pen.quadraticCurveTo(...m, ...b); pen.setLineDash([1, 9]); pen.lineWidth = k + 1; pen.strokeStyle = c; pen.stroke(); } pen.setLineDash([]); }
  for (const [c, k] of [["#123f36", w + 4], [lit.color, w]]) for (const e of lit.ends) for (const { i, pts } of e) { line(s.insts[i], pts); pen.lineWidth = k; pen.strokeStyle = c; pen.stroke(); }
  for (const q of heart) if (q) { pen.beginPath(); pen.arc(q[0], q[1], 14, 0, 7); pen.fillStyle = "#123f36"; pen.fill(); pen.fillStyle = lit.color; pen.font = `800 ${lit.code.length > 1 ? 13 : 17}px Rockwell, "Roboto Slab", Georgia, serif`; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(lit.code, q[0], q[1] + 1); } pen.globalAlpha = 1;
}
function light(l, quiet = false) {
  if (lit?.of === l) return; const i = eyes.scene.links.indexOf(l); lit = l && { ...l, of: l, color: LIGHTS[i % LIGHTS.length] }; if (l && !quiet) match(i); flatWords();
}
function nearest(x, y) { // the edge under the finger
  const { view } = sight(), s = eyes.scene; let best = null, d = 30; for (const l of s.links) for (const e of l.ends) for (const { i, pts } of e) { let a = null; for (let k = 0; k < pts.length; k += Math.max(1, pts.length >> 5)) { const v = eyes.project(view, eyes.spot(s.insts[i], pts[k]), width, height); if (a) { const vx = v[0] - a[0], vy = v[1] - a[1], f = clamp(((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)), q = Math.hypot(a[0] + vx * f - x, a[1] + vy * f - y); if (q < d) { d = q; best = { l, i }; } } a = v; } } return best;
}
const cm = (v) => `${v.toFixed(1)} cm`;
function flatWords() {
  $("title").textContent = `${built.pattern.insts.length} pieces. Every seam matches.`; const p = $("line"); p.setAttribute("aria-live", tour ? "off" : "polite"); if (!lit) { p.textContent = u < 1 ? "Snip, snip, snip." : matchMedia("(hover: hover)").matches ? "Point at an edge." : "Tap an edge."; return; }
  const em = document.createElement("em"); em.style.background = "#123f36"; em.style.color = lit.color; em.textContent = lit.hand ? `${lit.code}  ${cm(lit.a)} on ${cm(lit.b)}` : `${lit.code}  ${cm(lit.a)} = ${cm(lit.b)}`; p.replaceChildren(em, lit.hand ? " sewn on by hand" : "");
}
function words() { if (goal) return flatWords(); $("title").textContent = current?.name ?? ""; $("line").textContent = current?.line ?? ""; }
function arrived() {
  if (!goal && reveal) { endReveal(); own = true; trick = 0; antic = now + 3; if (!touched) twirl = { t: 0, from: turn.a }; [0, 2, 4, 7].forEach((n, i) => setTimeout(() => match(n), i * 110)); }
  if (goal) { const good = eyes.scene.links.filter((l) => l.ends.every((e) => e.length)); eyes.scene.links = good; tour = { at: now, k: 0, list: good.filter((l, i) => !l.hand && i % 2 === 0).slice(0, 12) }; if (!tour.list.length) tour.list = good; if (tour.list.length) light(tour.list[0], true); else tour = null; } else if (!calm.matches) { soft.vx += 2.4; release(report?.size[1] ?? 25); }
}
function unpick(on) {
  if (!eyes?.scene) return; if (reveal) { on = false; u = 0; endReveal(); } twirl = null; goal = on ? 1 : 0; lit = null; hot = -1; tour = null; touched = true; turn.va = turn.vb = 0; for (const d of dents) d.held = false; wake(); if (on) unpicking(1.25); else sewing(1.7); document.body.classList.toggle("flat", on); document.body.classList.add("poked"); $("go").textContent = on ? "Sew it back" : "Unpick it"; words(); measureScreen(); label();
}
$("go").onclick = () => unpick(!goal);
const label = () => stage.setAttribute("aria-label", goal ? `The ${built?.pattern?.insts.length} flat pieces of ${current?.name}. Arrow keys go from edge to edge.` : `${current?.name}, a stuffed animal. Arrow keys turn it, Enter squishes it.`);

// ---- Fingers, mouse and keys ----
let drag = null; const at = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
stage.addEventListener("pointerdown", (e) => { wake(); if (!eyes?.scene) { drag = { x: e.clientX, y: e.clientY, turning: true }; return; } if (reveal) return; const [x, y] = at(e); if (goal) { if (u === 1) { tour = null; const n = nearest(x, y); hot = n?.i ?? -1; light(n?.l ?? null); flatWords(); } return; } if (u > 0) return; stage.setPointerCapture(e.pointerId); const hit = eyes.pick(sight().view, x, y, width, height); touched = true; twirl = null; turn.va = 0; drag = { x: e.clientX, y: e.clientY, turning: !hit, dent: hit && poke(hit, { hold: true }) }; });
stage.addEventListener("pointermove", (e) => {
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.turning && Math.hypot(dx, dy) > 9) { drag.turning = true; letGo(); } if (drag.turning) { const dt = Math.max(0.008, (e.timeStamp - (drag.t ?? e.timeStamp - 16)) / 1000); drag.t = e.timeStamp; turn.a -= dx * 0.45; turn.b = clamp(turn.b + dy * 0.3, -8, 62); turn.va = clamp(turn.va * 0.6 + (-dx * 0.45 / dt) * 0.4, -260, 260); drag.x = e.clientX; drag.y = e.clientY; if (!eyes) plainDraw(); } return; }
  if (e.pointerType !== "mouse" || !eyes?.scene || reveal) return; const [x, y] = at(e); if (goal && u === 1) { const n = nearest(x, y); if (n) { tour = null; hot = n.i; light(n.l); } stage.classList.toggle("soft", !!n); } else if (!goal && now - (drag0 ?? 0) > 0.08) { drag0 = now; stage.classList.toggle("soft", !!eyes.pick(sight().view, x, y, width, height)); }
}); let drag0 = 0;
function letGo() { if (drag?.dent?.held) { drag.dent.held = false; soft.vx -= 1.5; release(report?.size[1] ?? 25); } }
for (const n of ["pointerup", "pointercancel"]) stage.addEventListener(n, () => { letGo(); drag = null; });
stage.addEventListener("keydown", (e) => {
  const s = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], go = e.key === "Enter" || e.key === " "; if ((!s && !go) || !built?.made || reveal) return; e.preventDefault(); wake(); twirl = null;
  if (goal) { if (u < 1 || !s) return; tour = null; const L = eyes.scene.links, k = L.indexOf(lit?.of), n = (k + (s[0] < 0 || s[1] < 0 ? 1 : -1) + L.length) % L.length; light(L[n]); flatWords(); return; }
  touched = true; if (s) { if (!eyes) { turn.a += s[0] * 15; plainDraw(); } else if (calm.matches) { turn.a += s[0] * 12; turn.b = clamp(turn.b + s[1] * 6, -8, 62); } else { turn.va = s[0] * 70; turn.vb = s[1] * 60; } } else if (eyes && !u) { const hit = eyes.pick(sight().view, (area[0] + area[2]) / 2, (area[1] + area[3]) / 2, width, height); if (hit) poke(hit); }
});
addEventListener("resize", () => { measureScreen(); if (!eyes) plainDraw(); }); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(stage);

// Without WebGL the animal is a painted picture that still turns.
function plainDraw() { if (!built?.made) return; clearTimeout(plain); plain = setTimeout(() => { const side = 420, im = half(paint(built.made, built.model, { width: side * 2, height: side * 2, around: turn.a, up: turn.b, zoom: 1.2, ground: MAT })), c = document.createElement("canvas"); c.width = c.height = side; c.getContext("2d").putImageData(new ImageData(im.data, side, side), 0, 0); const x = stage.getContext("2d"), k = stage.width / width, z = Math.min(area[2] - area[0], area[3] - area[1]); if (!x) return; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = "#f7afc1"; x.fillRect(0, 0, width, height); x.drawImage(c, (area[0] + area[2] - z) / 2, (area[1] + area[3] - z) / 2, z, z); }, 16); }

// ---- Opening a creature ----
// entrance: it arrives as flat pieces. live: it is still being picked, so only what you see is made.
async function open(input, { key = null, shared = false, entrance = false, live = false } = {}) {
  let recipe, made;
  try { recipe = parseRecipe(input); made = build(recipe); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input;
    trouble(chatter() ? "That isn't a stuffed animal yet" : "This recipe needs a fix first", e instanceof RecipeError ? e.problems : ["stuffling couldn't cut this into pieces. Ask your AI for a simpler animal."], { fixable: !shared }); return false;
  }
  current = recipe; failed = null; link = ""; report = null; reveal = twirl = null; own = false; const turnNow = ++job, wow = entrance && !!eyes && !!made.made && !calm.matches; if (!live) { trouble("", []); mark(key); } goal = u = 0; lit = tour = null; hot = -1; document.body.classList.remove("flat"); $("go").textContent = "Unpick it";
  if (made.made) { built = made; eyes?.load(made); if (eyes) eyes.scene.links = made.pattern.links; if (!live) { touched = false; Object.assign(turn, { a: 15, b: 12, va: 0, vb: 0 }); } soft.x = 0.22; soft.vx = -1; for (const d of dents) Object.assign(d, { w: 0, v: 0, held: false }); } document.title = `${recipe.name}, a stuffling pattern`; words(); label(); measureScreen(); if (!eyes) plainDraw(); if (live) return true; if (entrance) $("toast").classList.remove("on"); if (wow) startReveal();
  $("go").disabled = !made.made || !eyes; $("print").disabled = true; $("facts").textContent = "Checking every seam…"; await rest(); await rest(); if (turnNow !== job) return true; report = judge(recipe, made); $("print").disabled = !report.works;
  if (reveal && turnNow === job) { if (report.works) { reveal.wait = false; landing(FLY - 0.7); } else { goal = u = 0; endReveal(); } }
  if (!report.works) trouble("This can't be sewn yet", report.problems); $("facts").textContent = report.works ? `About ${Math.round(report.size[1])} cm high. ${report.pieces} pieces on ${report.sheets} pattern sheets. All ${report.seams} seams match in length. Nobody has sewn this one yet, so try cheap fabric first.` : "You can print it when every seam fits."; makeLink(); return true;
}

const mode = () => document.querySelector("[name=mode]:checked").value, hints = { new: "Our cat Pickle as a very important wizard", change: "Longer ears, a tiny cape, and make it grumpy" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[mode()]; })); $("wish").placeholder = hints.new;
const request = () => (mode() === "change" && current ? changePrompt($("wish").value, current) : chatPrompt($("wish").value));
const travel = chatTrip({ shelf: mine, say: toast, request, answer: async (t) => { $("answer").value = t; await readAnswer(); if (problems.length) $("trouble").scrollIntoView({ block: "center" }); } });
new MutationObserver(measureScreen).observe($("welcome"), { attributes: true, attributeFilter: ["hidden"] });
$("fix").onclick = () => travel.leave(chatter() ? request() : fixPrompt(problems, failed ?? current));
const toTop = () => { if (innerWidth <= 820) scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); }, bare = () => history.replaceState(null, "", location.pathname + location.search);
let typing;
async function readAnswer() {
  if (!$("answer").value.trim()) { failed = null; trouble("", []); return; } if (travel.own($("answer").value)) return; wake();
  if (await open($("answer").value, { entrance: true })) { bare(); travel.home(!problems.length); if (problems.length) toast("Almost. Copy the fix request for your AI."); else if (report?.works) { toTop(); keepIt(); } }
}
$("answer").addEventListener("paste", () => setTimeout(readAnswer));
$("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });
const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="${d}"/></svg>`, ON = SVG("M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"), OFF = SVG("m17 9 5 6m0-6-5 6");
$("sound").innerHTML = ON; $("sound").onclick = () => { const m = !isMuted(); mute(m); $("sound").innerHTML = m ? OFF : ON; $("sound").setAttribute("aria-label", m ? "Turn the sound on" : "Turn the sound off"); };

// ---- Paper ----
const picture = (box) => (o, z) => { const im = half(paint(built.made, built.model, { ...o, box, width: z * 2, height: z * 2, lines: true })), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").putImageData(new ImageData(im.data, im.width, im.height), 0, 0); return c.toDataURL("image/png"); };
function fillPaper() { if (!report?.works || paperFor === built) return; $("paper").innerHTML = [...bookPages(built.pattern, report, colorName, picture(bounds(built.made))), ...patternPages(built.pattern, colorName)].join(""); paperFor = built; }
$("print").onclick = async () => { if (!report?.works) return; const b = $("print"); const says = b.textContent; b.disabled = true; b.textContent = "Cutting the paper…"; await rest(); await rest(); try { fillPaper(); await Promise.all([...$("paper").querySelectorAll("img")].map((i) => i.decode().catch(() => {}))); print(); } finally { b.disabled = !report?.works; b.textContent = says; } };
addEventListener("beforeprint", fillPaper);

// ---- Sharing. A link holds the whole recipe after the #, which browsers never send to a server. ----
const through = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(data) { const z = await through(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(data))); return btoa(String.fromCharCode(...z)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder(); let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 60000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
// The link is made as soon as a creature opens, because Safari only allows copying right at the click.
function makeLink() { const r = current; if (online) pack(r).then((z) => { if (r === current) link = `${location.origin}${location.pathname}#plush=${z}`; }, () => {}); }
$("share").onclick = () => { if (current) send({ title: `${current.name}, a stuffed animal to sew`, url: link, text: JSON.stringify(current, null, 2), say: toast, copied: link ? "Link copied. Send it to someone soft." : "Copied. Your friend can paste it into step 2." }); };
const brokenLink = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new animal."], { fixable: false });
async function fromLink() {
  if (!location.hash.startsWith("#plush=")) return false; const m = location.hash.match(/^#plush=([\w-]+)$/) ?? [];
  try { if (!m[1] || m[1].length > 20000) throw new Error("too long"); return await open(JSON.parse(await unpack(m[1])), { shared: true, entrance: true }); } catch { brokenLink(); return false; }
}
addEventListener("hashchange", fromLink);

// ---- Little pictures. A worker paints them, made from this page's own code, so the animal never stutters. ----
const jobs = new Map(); let painter = null, ready = false, count = 0;
function picturing(recipe) { const c = document.createElement("canvas"); c.width = c.height = 140; const id = ++count; jobs.set(id, { c, recipe }); if (ready) painter.postMessage([id, recipe]); else if (painter === false) slowly(); return c; }
const showPicture = (id, im) => { const j = jobs.get(id); jobs.delete(id); if (j && im) j.c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(im.data), 140, 140), 0, 0); };
let slow_ = false; async function slowly() { if (slow_) return; slow_ = true; while (jobs.size) { await new Promise((q) => setTimeout(q, 150)); const [id, { recipe }] = jobs.entries().next().value; let im = null; try { im = thumb(recipe); } catch { /* an empty patch */ } showPicture(id, im); } slow_ = false; }
function hirePainter() {
  try {
    const code = [...document.scripts].find((s) => s.type === "module").textContent.split("// src/web/view.js\n")[0], id = code.match(/\/\/ src\/core\/thumb\.js\nconst (m\d+)/)[1]; painter = new Worker(URL.createObjectURL(new Blob([`${code}\nonmessage = ({ data: [i, r] }) => { let im = null; try { im = ${id}.thumb(r); } catch { /* an empty patch */ } postMessage([i, im]); }; postMessage([0]);`], { type: "text/javascript" })), { type: "module" });
    painter.onmessage = ({ data: [i, im] }) => { if (i) showPicture(i, im); else { ready = true; for (const [n, j] of jobs) painter.postMessage([n, j.recipe]); } }; painter.onerror = (e) => { e.preventDefault(); if (!ready) { painter = false; slowly(); } };
  } catch { painter = false; slowly(); }
}

// ---- The shelf: what you made comes first, then the examples. ----
const chips = new Map(); function mark(key) { shown = key; for (const b of $("shelf").children) b.setAttribute("aria-current", String(b.dataset.key === key)); }
function chip(key, raw) {
  if (chips.has(key)) return chips.get(key); const r = parseRecipe(raw), b = document.createElement("button"); b.dataset.key = key; b.setAttribute("aria-label", r.name); b.title = r.name; b.append(picturing(raw));
  b.onclick = () => { bare(); $("answer").value = ""; wake(); open(raw, { key }); squeeze(20); toTop(); }; chips.set(key, b); return b;
}
function fillShelf() {
  const l = mine.list().flatMap((r) => { try { return [chip(JSON.stringify(r), r)]; } catch { return []; } }); $("forget").hidden = !l.length && !mine.wish; $("shelf").replaceChildren(...l, ...Object.entries(EXAMPLES).map(([k, r]) => chip(k, r))); mark(shown);
}
function keepIt() { mine.keep(current); shown = JSON.stringify(current); fillShelf(); $("shelf").scrollLeft = 0; }
$("forget").onclick = () => { mine.clear(); $("wish").value = ""; travel.home(); fillShelf(); $("answer").value = ""; failed = null; trouble("", []); choice.name = NAMES[0]; if (!(shown in EXAMPLES)) document.querySelector("#shelf [data-key]").click(); /* yours leaves the screen too */ toast("Forgotten. Nothing of yours is kept here now."); }; $("wish").addEventListener("input", () => { $("forget").hidden = !mine.wish && !mine.list().length; });

// ---- Make your own, with a few taps and no AI. ----
const choice = { animal: "cat", colour: "ginger", ears: "pointy", name: NAMES[0] }; let earsChosen = false, before = null, soon = 0;
function options(box, name, all, fill) { for (const [k, o] of Object.entries(all)) { const l = document.createElement("label"), i = Object.assign(document.createElement("input"), { type: "radio", name, value: k }); i.setAttribute("aria-label", o.say ?? k); l.title = o.say ?? k; l.append(i, fill(k, o)); i.onchange = () => picked(name, k); $(box).append(l); } }
const tick_ = () => { for (const n of ["animal", "ears", "colour"]) for (const i of document.querySelectorAll(`#maker [name=${n}]`)) i.checked = i.value === choice[n]; };
function picked(name, k) {
  const old = COLOURS[choice.colour]; choice[name] = k; if (name === "ears") earsChosen = true; if (name === "animal" && !earsChosen) choice.ears = ANIMALS[k].ears; tick_(); wake(); squeeze(22);
  if (name === "colour" && eyes?.scene && !soon) { const now_ = COLOURS[k]; eyes.dye(old.flatMap((c, i) => [[hex(c), hex(now_[i])], [threadFor(c), threadFor(now_[i])]])); soft.vx += 2; current = parseRecipe(makeOne(choice)); return; }
  clearTimeout(soon); soon = setTimeout(() => { soon = 0; if (making) open(makeOne(choice), { live: true }); }, 30);
}
function maker(on) {
  making = on ? {} : null; $("maker").hidden = !on; document.body.classList.toggle("making", on); for (const e of [$("panel"), $("shelf"), $("controls")]) e.inert = on; clearTimeout(soon); soon = 0;
  if (!on) { measureScreen(); return; } before = { recipe: current, key: shown }; if (!$("animals").querySelector("label")) furnish(); tick_(); $("name").value = choice.name; scrollTo({ top: 0 }); open(makeOne(choice), { live: true }); $("animals").querySelector(":checked").focus({ preventScroll: true });
}
function furnish() {
  const pic = (r) => { const s = document.createElement("span"); s.append(picturing(r)); return s; }, dot_ = (k) => { const s = document.createElement("i"); s.style.background = COLOURS[k][0]; return s; };
  options("animals", "animal", ANIMALS, (k, o) => { const s = pic(makeOne({ animal: k, colour: { cat: "ginger", dog: "brown", bunny: "purple", bear: "cherry", elephant: "blue", dino: "green" }[k] })); s.append(o.say); return s; }); options("ears", "ears", EARS, (k, o) => { const s = pic(earsOnly(k)); s.append(o.say); return s; }); options("colours", "colour", COLOURS, dot_);
}
$("mine").onclick = () => { wake(); maker(true); };
const leaveMaker = () => { maker(false); open(before.recipe ?? Object.values(EXAMPLES)[0], { key: before.key }); $("mine").focus({ preventScroll: true }); };
$("nomaker").onclick = leaveMaker; $("maker").addEventListener("keydown", (e) => { if (e.key === "Escape") leaveMaker(); });
$("name").oninput = () => { choice.name = $("name").value; $("title").textContent = choice.name.trim() || NAMES[0]; };
$("another").onclick = () => { choice.name = $("name").value = NAMES[(NAMES.indexOf(choice.name) + 1) % NAMES.length]; $("title").textContent = choice.name; };
$("maker").onsubmit = async (e) => { e.preventDefault(); wake(); document.activeElement?.blur(); maker(false); bare(); $("answer").value = ""; scrollTo({ top: 0 }); stage.focus({ preventScroll: true }); if ((await open(makeOne(choice), { entrance: true })) && report?.works) keepIt(); };

if (!eyes) toast("This browser can't show the soft animal, but printing works.");
fillShelf(); requestAnimationFrame(tick);
const given = $("given-recipe"); // set when an AI agent saved this page with a creature inside
if (!(await fromLink())) { const broken = location.hash.startsWith("#plush="), [key, r] = Object.entries(EXAMPLES)[0]; if (!(given && (await open(given.textContent, { shared: true, entrance: true })))) await open(r, { key }); if (broken) brokenLink(); }
hirePainter(); setTimeout(() => { if (!$("animals").querySelector("label")) furnish(); }, calm.matches ? 0 : 400); // the maker's small pictures are painted before anybody opens it
window.stuffling = { film(step) { film = step; tick(0); }, turn, unpick, open, get u() { return u; }, get report() { return report; }, get lit() { return lit; }, get reveal() { return reveal; }, area: () => area };
