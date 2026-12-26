// The soft creature on its cutting mat, drawn with plain WebGL. It wobbles, and it can fall apart into its flat pieces.
import { add, cross, dot, len, mul, sub, unit } from "../core/shapes.js";
import { carry } from "../core/body.js";
import { bounds, threadMesh, BAR } from "../core/mesh.js";
import { blobs } from "../core/render.js";
import { nest } from "../core/nest.js";

const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const BENT = `uniform mat4 view, limb; uniform vec2 map; uniform vec4 dent[4]; uniform vec3 push[4]; uniform vec4 soft; uniform float floorY;
vec3 dimple(vec3 p, vec3 n){ for(int i=0;i<4;i++){ vec3 d=p-dent[i].xyz; float w=dent[i].w, k=7.+2.*abs(w); n-=d*2.*w/k*exp(-dot(d,d)/k)*1.15; } return normalize(n); }
vec3 squash(vec3 p){ for(int i=0;i<4;i++){ vec3 d=p-dent[i].xyz; float r2=dot(d,d), w=dent[i].w; if(w!=0.){ float g=exp(-r2/(7.+2.*abs(w))); p+=push[i]*w*g; p+=normalize(d+1e-4)*w*.24*exp(-r2/34.)*(1.-g); } } p=(limb*vec4(p,1.)).xyz; float h=p.y-floorY; p.y=floorY+h*(1.-soft.x); p.xz*=1.+soft.x*.55; p.x+=soft.y*h*(.35+h*.022); p.z+=soft.z*h*(.35+h*.022); return p; }`;
const CLOTH_V = `#version 300 es
in vec3 pos, nrm; in vec2 flat2; in float edge; ${BENT}
uniform vec4 seat; uniform float mirror, T, lift, seed, shadow; uniform vec4 blink; uniform vec3 blinkUp; out vec3 W, N; out vec2 F; out float E, Fl;
void main(){ vec3 q=pos; if(blink.w>0.) q-=blinkUp*dot(q-blink.xyz,blinkUp)*blink.w; vec3 p=squash(vec3(map.x*q.x+map.y,q.yz)), n=normalize(mat3(limb)*dimple(vec3(map.x*q.x+map.y,q.yz),vec3(map.x*nrm.x,nrm.yz)));
 vec2 f=vec2(mirror*flat2.x,flat2.y); f=vec2(seat.x*f.x-seat.y*f.y,seat.y*f.x+seat.x*f.y)+seat.zw; vec3 g=vec3(f.x,floorY+.06+lift,-f.y); float t=T*T*(3.-2.*T); p=mix(p,g,t); p.y+=sin(3.14159*t)*(5.+4.*seed); p.x+=sin(3.14159*t)*sin(seed*40.)*3.; n=normalize(mix(n,vec3(0,1,0),t)+vec3(0,.001,0));
 if(shadow>0.){ float up=p.y-floorY; p=vec3(p.x+up*.25+.18*t,floorY+.02,p.z+up*.2+.2*t); } W=p; N=n; F=flat2; E=edge; Fl=t; gl_Position=view*vec4(p,1.); }`;
const LOOK = `uniform vec4 ball[18]; uniform vec3 eye, sun; uniform float whole;
float dim(vec3 p, vec3 n, float skip){ float a=1.; for(int i=0;i<18;i++){ if(ball[i].w<=0.||float(i)==skip) continue; vec3 d=ball[i].xyz-p; float l=length(d), k=dot(n,d)/l; a*=1.-.72*whole*clamp(k*.75+.25,0.,1.)*min(1.,pow(ball[i].w/max(l,ball[i].w),2.4)); } return a; }`;
const CLOTH_F = `#version 300 es
precision highp float; in vec3 W, N; in vec2 F; in float E, Fl; uniform vec3 color; uniform float kind, own, shadow, seed, hot; ${LOOK} ${NOISE} out vec4 O;
void main(){ if(shadow>0.){ O=vec4(.33,.04,.16,shadow); return; } vec3 n=normalize(N), v=normalize(eye-W); if(dot(n,v)<0.&&kind<1.5) n=-n;
 vec2 u=F+seed*17.; float fz=vn(u*9.)*.5+vn(u*21.+3.)*.32+vn(vec2(u.x*46.+u.y*13.,u.y*9.-u.x*4.))*.3, big=vn(u*1.7); vec3 c=color; if(kind<1.5){ float e=.02; float dx=vn((u+vec2(e,0))*14.)-vn((u-vec2(e,0))*14.), dy=vn((u+vec2(0,e))*14.)-vn((u-vec2(0,e))*14.); n=normalize(n+.16*vec3(dx,dy,dx-dy)); c*=.9+.17*fz+.05*big; }
 float a=dim(W,n,own), up=clamp((W.y-0.)*.12+.62,.0,1.); float lit=clamp((dot(n,sun)+.45)/1.45,0.,1.); float s=kind<.5?1.-.34*(1.-Fl)*exp(-E*E/.075):1.; float below=n.y<0.?1.+.35*n.y*(1.-Fl):1.;
 float rim=pow(1.-max(0.,dot(n,v)),2.6); vec3 k=c*(.35+.8*lit)*a*s*below*vec3(1.03,.99,.99); if(kind<1.5) k+=(.1+.32*c)*rim*a*(.7+.6*fz)*(1.-Fl*.8); else k+=.25*pow(max(0.,dot(reflect(-sun,n),v)),18.); k=mix(k,c*(.93+.12*fz),Fl*.75); k+=hot*.12; O=vec4(pow(clamp(k,0.,1.),vec3(.92)),1.); }`;
const THREAD_V = `#version 300 es
in vec3 pos, nrm, mid, out3; in float when; ${BENT} uniform float U; out vec3 N, W; out float gone;
void main(){ float t=clamp((U-when*.62)/.38,0.,1.); vec3 q=pos-mid; float a=t*(6.+when*9.), c=cos(a), s=sin(a); q=mix(q,vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z),step(.0001,t)); vec3 m=squash(vec3(map.x*mid.x+map.y,mid.yz)); vec3 o=mat3(limb)*vec3(map.x*q.x,q.yz); vec3 fly=vec3(map.x*out3.x,out3.yz); m+=fly*t*(5.+6.*fract(when*31.)); m.y+=t*5.-t*t*16.; m.y=max(m.y,floorY+.1); vec3 p=m+o*(1.-smoothstep(.75,1.,t)); N=mat3(limb)*vec3(map.x*nrm.x,nrm.yz); W=p; gone=t; gl_Position=view*vec4(p,1.); }`;
const THREAD_F = `#version 300 es
precision highp float; in vec3 N, W; in float gone; uniform vec3 color; uniform float own; ${LOOK} out vec4 O; void main(){ if(gone>=.999) discard; vec3 n=normalize(N); float a=dim(W,n,own); O=vec4(pow(clamp(color*(.5+.75*clamp((dot(n,sun)+.5)/1.5,0.,1.))*a,0.,1.),vec3(.92)),1.); }`;
const MAT_V = `#version 300 es
in vec2 at; uniform mat4 view; uniform float floorY; out vec3 W; void main(){ W=vec3(at.x*400.,floorY,at.y*400.); gl_Position=view*vec4(W,1.); }`;
const MAT_F = `#version 300 es
precision highp float; in vec3 W; uniform vec3 back, ink; uniform float flatness; ${LOOK} out vec4 O;
float grid(vec2 p,float s,float w){ vec2 q=p/s, d=fwidth(q); vec2 g=abs(fract(q-.5)-.5)/max(d,vec2(1e-5)); vec2 k=clamp(1.-(g-w*.5+.5),0.,1.)*clamp(.45/d-.5,0.,1.); return max(k.x,k.y); }
void main(){ float far=length(W.xz); float a=1.; for(int i=0;i<18;i++){ if(ball[i].w<=0.) continue; vec3 d=ball[i].xyz-W; float l=length(d); a*=1.-.62*whole*clamp(d.y/l,0.,1.)*min(1.,pow(ball[i].w/l,2.5)); vec3 s=d-sun*dot(d,sun); a*=1.-.17*whole*(1.-smoothstep(.55,1.35,length(s)/ball[i].w)); }
 vec3 c=back; float fade=mix(exp(-far*far/2600.),1.,flatness); c=mix(c,vec3(1),(.34*grid(W.xz,1.,1.)+.6*grid(W.xz,5.,1.6))*fade*mix(.55,.8,flatness)); O=vec4(mix(ink,c,a),1.); }`;

export function viewer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, stencil: true, powerPreference: "low-power" }); if (!gl) return null;
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  let cloth, thread, mat; try { cloth = program(CLOTH_V, CLOTH_F); thread = program(THREAD_V, THREAD_F); mat = program(MAT_V, MAT_F); } catch (e) { console.error(e); return null; }
  const pack = (prog, attributes, idx) => { const vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao); for (const [n, size, data] of attributes) { const l = gl.getAttribLocation(prog.p, n); if (l < 0) continue; const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); } const e = gl.createBuffer(); bufs.push(e); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, count: idx.length, free() { gl.deleteVertexArray(vao); bufs.forEach((b) => gl.deleteBuffer(b)); } }; };
  const ground = pack(mat, [["at", 2, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1])]], [0, 1, 2, 0, 2, 3]); let scene = null, bags = [];

  function load(built) {
    bags.forEach((b) => b.free()); bags = []; const { made, model, pattern } = built, keep = (b) => { bags.push(b); return b; }, arrays = (m) => [["pos", 3, m.pos], ["nrm", 3, m.nrm], ["flat2", 2, m.flat], ["edge", 1, m.edge]], balls = blobs(model).sort((a, b) => b.r - a.r).slice(0, 18), draws = [], strings = [];
    // One entry per copy of every part, so that ears flop on a head that nods.
    const limbs = new Map(); for (const P of model.parts) limbs.set(P, P.maps.map((map, i) => { const parent = P.on ? limbs.get(P.on)[P.spec.pair ? i >> 1 : i] : null, side = map.s, pivot = P.on ? carry(map, P.S) : [0, 0, 0], d = P.on ? unit([side * P.dir[0], P.dir[1], P.dir[2]]) : [0, 1, 0], x = unit(cross(Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], d)), y = cross(d, x), flat = P.kind === "flat", big = P.kind === "round" ? 0.35 : 1, l = P.on ? (P.L ?? P.spec.size[1]) : 1; return { P, map, parent, pivot, x, y, a: 0, b: 0, va: 0, vb: 0, k: flat ? 90 : P.kind === "round" ? 260 : 170, damp: flat ? 5 : 8, give: big * Math.min(1.6, l / 6), m: null, own: balls.findIndex((q) => q.part === P && q.c[0] === carry(map, P.c)[0]) }; }));
    const enter = (m, body, kind) => m.insts.forEach((t, i) => { const f = m.feature, C = f?.blink ? f.C : null; draws.push({ body, kind, color: m.color, limb: limbs.get(m.part)[f && !m.thread ? (f.pair ? i >> 1 : i) : i], map: t.map, inst: t, seed: ((t.index * 37) % 101) / 101, sparkle: !!m.spill, lift: kind === 1 ? 0.03 : kind === 2 ? 0.05 : 0, blink: C && [...(m.center && m.center[0] !== f.S[0] && Math.abs(m.center[0] - f.S[0]) > 1e-6 ? [2 * m.part.c[0] - C[0], C[1], C[2]] : C), 0], up: f?.e2 }); });
    for (const m of made.meshes) { enter(m, keep(pack(cloth, arrays(m), m.idx)), m.feature ? 1 : 0); if (m.hem) { const from = draws.length; enter(m, keep(pack(cloth, arrays(m.hem), m.hem.idx)), 0.6); for (const d of draws.slice(from)) d.hem = true; } }
    for (const m of made.threads) enter(m, keep(pack(cloth, arrays(m), m.idx)), 2);
    const groups = new Map(); for (const s of made.stitches) { if (!groups.has(s.part)) groups.set(s.part, new Map()); const g = groups.get(s.part), k = s.color.join(); if (!g.has(k)) g.set(k, []); g.get(k).push(s); }
    for (const [P, g] of groups) for (const list of g.values()) { const t = threadMesh(list), n = BAR.v.length, mid = new Float32Array(t.pos.length), out = new Float32Array(t.pos.length), when = new Float32Array(list.length * n); list.forEach((s, j) => { const w = Math.min(0.999, Math.max(0, (j / list.length) * 0.75 + 0.25 * ((j * 0.618) % 1))); for (let i = 0; i < n; i++) { mid.set(s.p, (j * n + i) * 3); out.set(s.n, (j * n + i) * 3); when[j * n + i] = w; } }); const body = keep(pack(thread, [["pos", 3, t.pos], ["nrm", 3, t.nrm], ["mid", 3, mid], ["out3", 3, out], ["when", 1, when]], t.idx)); P.maps.forEach((map, i) => strings.push({ body, color: list[0].color, limb: limbs.get(P)[i], map })); }
    const [lo, hi] = bounds(made); scene = { built, draws, strings, limbs: [...limbs.values()].flat(), balls, lo, hi, middle: mul(add(lo, hi), 0.5), size: len(sub(hi, lo)) / 2, seats: null, insts: pattern.insts }; return scene;
  }
  // Lays every single piece on the mat, in the shape of the space that is free on the screen.
  function lay(aspect) {
    const items = scene.insts.map((t) => { const s = (t.flip ? -1 : 1) * t.map.s; t.side = s; return { pts: t.piece.cutLine.map(([x, y]) => [x * s, y]) }; }), area = items.reduce((a, { pts }) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return a + (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)); }, 0); let W = Math.sqrt(area * 0.9 * aspect), H, laid; const least = Math.max(...items.map(({ pts }) => Math.min(Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]))))) + 1.5; W = Math.max(W, least);
    // A bigger spread gets a coarser grid, so a huge creature is laid out as fast as a small one.
    for (let i = 0; i < 12; i++) { H = W / aspect; laid = nest(items, { width: W, height: H, cell: Math.max(0.45, Math.sqrt(W * H) / 150), gap: 0.3 }); if (laid.sheets === 1 && laid.places.every(Boolean)) break; W *= 1.09; }
    const right = Math.max(...laid.places.map((p) => p?.right ?? 0)), bottom = Math.max(...laid.places.map((p) => p?.bottom ?? 0)); scene.insts.forEach((t, i) => { const p = laid.places[i] ?? { turn: false, dx: 0, dy: 0 }; t.seat = [p.turn ? 0 : 1, p.turn ? 1 : 0, p.dx - right / 2, p.dy - bottom / 2]; }); scene.spread = [right, bottom]; scene.aspect = aspect;
  }
  // Where a piece is on its way to its place on the mat: k goes from 0, outside the picture, to 1.
  function flight(t, k) {
    const [c, s, dx, dy] = t.seat, left = 1 - k, h = ((t.index * 53) % 97) / 97, far = Math.max(...scene.spread), a = left * (h - 0.5) * 7, C = Math.cos(a), S = Math.sin(a); if (!t.heart) { const l = t.piece.cutLine, n = l.length; t.heart = [(t.side * l.reduce((q, p) => q + p[0], 0)) / n, l.reduce((q, p) => q + p[1], 0) / n]; }
    const [mx, my] = t.heart, x = c * mx - s * my + dx, y = s * mx + c * my + dy, out = Math.hypot(x, y) > 1 ? Math.atan2(y, x) : h * 6.28, nc = C * c - S * s, ns = S * c + C * s; return [nc, ns, x + Math.cos(out + left * 0.9) * far * 1.5 * left - (nc * mx - ns * my), y + Math.sin(out + left * 0.9) * far * 1.5 * left - (ns * mx + nc * my), 7 * Math.sin(Math.PI * left) * left];
  }
  function dye(pairs) { for (const d of [...scene.draws, ...scene.strings]) for (const [a, b] of pairs) if (d.color.every((v, i) => Math.abs(v - a[i]) < 1e-4)) { d.color = b; break; } }
  const spot = (t, [x, y]) => { const a = x * t.side, [c, s, dx, dy] = t.seat; return [c * a - s * y + dx, scene.lo[1] + 0.12, -(s * a + c * y + dy)]; };

  function camera(eye, target, up, area, w, h, fov) { // area is the part of the screen that is not covered, in pixels
    const f = unit(sub(target, eye)), r = unit(cross(f, up)), u = cross(r, f), n = 1, z = 900, k = 1 / Math.tan(fov / 2), aw = area[2] - area[0], ah = area[3] - area[1], sx = (k * ah) / w, sy = (k * ah) / h, ox = (area[0] + area[2]) / w - 1, oy = 1 - (area[1] + area[3]) / h; void aw;
    const A = [sx, 0, 0, 0, 0, sy, 0, 0, -ox, -oy, -(z + n) / (z - n), -1, 0, 0, (-2 * z * n) / (z - n), 0], B = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]; return times(A, B);
  }
  const project = (m, p, w, h) => { const v = [0, 1, 2, 3].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]); return [((v[0] / v[3] + 1) / 2) * w, ((1 - v[1] / v[3]) / 2) * h, v[3]]; };

  function show({ view, eye, dents, soft, unpick, morph, flatness, blink, hot, back, flying = null }) {
    const { width: w, height: h } = canvas; gl.viewport(0, 0, w, h); gl.clearColor(...back, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); if (!scene) return;
    for (const l of scene.limbs) l.m = l.parent ? times(l.parent.m, bend(l)) : IDENTITY; const right = unit(cross([0, 1, 0], sub(eye, scene.middle))), sun = unit(add(add(mul(right, -0.5), [0, 0.88, 0]), mul(unit(sub(eye, scene.middle)), 0.55 * (1 - flatness)))), balls = new Float32Array(72); scene.balls.forEach((b, i) => balls.set([...b.c, b.r], i * 4)); const D = new Float32Array(16), P = new Float32Array(12); dents.forEach((d, i) => { D.set([...d.p, d.w], i * 4); P.set(d.dir, i * 3); });
    const common = (u) => { gl.uniformMatrix4fv(u.view, false, view); gl.uniform1f(u.floorY, scene.lo[1]); gl.uniform4fv(u.ball, balls); gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.sun, sun); gl.uniform1f(u.whole, 1 - Math.min(1, unpick * 1.6)); gl.uniform4fv(u.dent, D); gl.uniform3fv(u.push, P); gl.uniform4f(u.soft, ...soft, 0); };
    gl.useProgram(mat.p); common(mat.u); gl.uniform3fv(mat.u.back, back); gl.uniform3f(mat.u.ink, back[0] * 0.5, back[1] * 0.2, back[2] * 0.36); gl.uniform1f(mat.u.flatness, flatness); gl.depthMask(false); gl.bindVertexArray(ground.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0); gl.depthMask(true);
    gl.useProgram(cloth.p); common(cloth.u); const U = cloth.u, draw = (d) => { const fly = flying?.(d.inst), s = fly ?? d.inst.seat ?? [1, 0, 0, 0]; gl.uniformMatrix4fv(U.limb, false, d.limb.m); gl.uniform2f(U.map, d.map.s, d.map.t); gl.uniform4f(U.seat, s[0], s[1], s[2], s[3]); gl.uniform1f(U.mirror, d.map.s); gl.uniform1f(U.T, morph(d.inst.index)); gl.uniform1f(U.seed, d.seed); gl.uniform1f(U.lift, d.lift + (fly?.[4] ?? 0)); gl.uniform1f(U.kind, d.kind); gl.uniform1f(U.own, d.limb.own); gl.uniform3fv(U.color, d.color); gl.uniform1f(U.hot, hot === d.inst.index ? 1 : 0); if (d.blink) { gl.uniform4f(U.blink, d.blink[0], d.blink[1], d.blink[2], blink * 0.93); gl.uniform3fv(U.blinkUp, d.up); } else gl.uniform4f(U.blink, 0, 0, 0, 0); gl.bindVertexArray(d.body.vao); gl.drawElements(gl.TRIANGLES, d.body.count, gl.UNSIGNED_INT, 0); };
    if (flatness > 0.02 || unpick > 0.2) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.uniform1f(U.shadow, 0.26 * Math.min(1, unpick * 2)); for (const d of scene.draws) if (d.kind < 1.5) draw(d); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); }
    gl.uniform1f(U.shadow, 0); for (const d of scene.draws) if (d.hem ? morph(d.inst.index) > 0 : !d.sparkle || morph(d.inst.index) < 0.3) draw(d);
    if (unpick < 1) { gl.useProgram(thread.p); common(thread.u); gl.uniform1f(thread.u.U, unpick); for (const s of scene.strings) { gl.uniformMatrix4fv(thread.u.limb, false, s.limb.m); gl.uniform2f(thread.u.map, s.map.s, s.map.t); gl.uniform3fv(thread.u.color, s.color); gl.uniform1f(thread.u.own, s.limb.own); gl.bindVertexArray(s.body.vao); gl.drawElements(gl.TRIANGLES, s.body.count, gl.UNSIGNED_INT, 0); } }
    gl.bindVertexArray(null);
  }
  // Which point of the creature is under the finger?
  function pick(view, x, y, w, h) {
    let best = null, near = Infinity; for (const m of scene.built.made.meshes) for (const { map } of m.insts) for (let i = 0; i < m.pos.length; i += 3) { const p = [map.s * m.pos[i] + map.t, m.pos[i + 1], m.pos[i + 2]], q = project(view, p, w, h), d = Math.hypot(q[0] - x, q[1] - y); if (d < 16 && q[2] + d * 0.05 < near) { near = q[2] + d * 0.05; best = { p, n: [map.s * m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]], part: m.part }; } } return best;
  }
  return { load, lay, show, camera, project, pick, spot, flight, dye, get scene() { return scene; } };
}
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function times(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = v; } return o; }
function bend(l) { const w = add(mul(l.x, l.a), mul(l.y, l.b)), t = len(w); if (t < 1e-5) return IDENTITY; const [x, y, z] = mul(w, 1 / t), c = Math.cos(t), s = Math.sin(t), k = 1 - c, R = [x * x * k + c, y * x * k + z * s, x * z * k - y * s, 0, x * y * k - z * s, y * y * k + c, y * z * k + x * s, 0, x * z * k + y * s, y * z * k - x * s, z * z * k + c, 0, 0, 0, 0, 1], p = l.pivot, q = [0, 1, 2].map((i) => p[i] - (R[i] * p[0] + R[4 + i] * p[1] + R[8 + i] * p[2])); R[12] = q[0]; R[13] = q[1]; R[14] = q[2]; return new Float32Array(R); }
