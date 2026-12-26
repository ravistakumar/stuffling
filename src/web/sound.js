// Every sound is made here from plain waves and noise. There are no audio files.
let ctx = null, out = null, hiss = null, muted = false;
export const isMuted = () => muted;
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.8; }
export function wake() {
  if (!ctx) { try { ctx = new AudioContext(); } catch { return; } out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; const stop = ctx.createDynamicsCompressor(); out.connect(stop).connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === "suspended") ctx.resume();
}
function puff(freq, q, loud, long, wait = 0, type = "bandpass") { const t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.2); s.stop(t + long); }
function squeal(path, loud, long, wait = 0) { // a toy squeaker: a buzzy reed whose pitch slides, through a small box
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), wob = ctx.createOscillator(), wg = ctx.createGain(); o.type = "triangle"; o2.type = "square"; const q = ctx.createGain(); q.gain.value = 0.13;
  path.forEach(([at, hz], i) => { for (const [x, k] of [[o, 1], [o2, 2]]) i ? x.frequency.exponentialRampToValueAtTime(hz * k, t + at * long) : x.frequency.setValueAtTime(hz * k, t); }); wob.frequency.value = 34; wg.gain.value = path[1][1] * 0.022; wob.connect(wg); wg.connect(o.frequency); wg.connect(o2.frequency); f.type = "bandpass"; f.frequency.value = path[1][1] * 1.5; f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.02); g.gain.setValueAtTime(loud, t + long * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(f); o2.connect(q).connect(f); f.connect(g).connect(out); for (const x of [o, o2, wob]) { x.start(t); x.stop(t + long + 0.02); }
}
export function squeeze(size) { if (!ctx) return; const k = Math.max(0.7, Math.min(1.5, 18 / size)) * (0.95 + Math.random() * 0.1); squeal([[0, 760 * k], [0.35, 1320 * k], [1, 980 * k]], 0.4, 0.17); puff(300, 0.7, 0.35, 0.16, 0, "lowpass"); }
export function release(size) { if (!ctx) return; const k = Math.max(0.7, Math.min(1.5, 18 / size)); squeal([[0, 880 * k], [0.4, 1500 * k], [1, 1150 * k]], 0.22, 0.12, 0.03); puff(900, 0.8, 0.07, 0.2); }
export function unpicking(long) { if (!ctx) return; for (let i = 0; i < 30; i++) { const w = ((i + Math.random() * 0.8) / 30) * long; puff(1800 + 1800 * (i / 30) + Math.random() * 500, 6, 0.45, 0.035, w); } for (let i = 0; i < 9; i++) puff(260, 0.8, 0.28, 0.16, long + 0.35 + i * 0.13 + Math.random() * 0.05, "lowpass"); }
export function sewing(long) { if (!ctx) return; const n = Math.round(long * 17); for (let i = 0; i < n; i++) { const w = (i / n) * long; puff(i % 2 ? 950 : 1300, 3, 0.26, 0.04, w); puff(170, 1, 0.3, 0.05, w, "lowpass"); } }
export function landing(long) { if (!ctx) return; for (let i = 0; i < 16; i++) puff(240 + Math.random() * 120, 0.8, 0.22, 0.12, 0.45 + (i / 16) * long, "lowpass"); }
export function match(i) { if (!ctx) return; const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12), t = ctx.currentTime; [0, 0.09].forEach((w) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = f * (w ? 1.5 : 1); g.gain.setValueAtTime(0.16, t + w); g.gain.exponentialRampToValueAtTime(0.0001, t + w + 0.35); o.connect(g).connect(out); o.start(t + w); o.stop(t + w + 0.36); }); }
