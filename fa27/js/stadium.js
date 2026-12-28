/* The ground: a 55,000-seat bowl with two tiers and a roof, floodlights, advertising boards, big screens, sky and city. FA.stadium.build(...) puts it together
   with the pitch (pitch.js) and the crowd (crowd.js). Shapes and names are described in ARCHITECTURE.md. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, T = root.THREE;

  /* ---------- the plan of the bowl. d = metres outwards from the front wall; every ring is a rectangle with round corners ---------- */
  const LX = 53.4, LZ = 34.4, R0 = 9, ROOF = 10, EDGE = 48, PI = Math.PI;
  const LOWER = { rows: 28, d0: .9, deep: .82, y0: 1.15, blocks: [8, 3, 5, 3, 8, 3, 5, 3], rise: i => .33 * i + .0032 * i * i }, UPPER = { rows: 26, d0: 21.7, deep: .8, y0: 18.0, blocks: [8, 5, 5, 5, 8, 5, 5, 5], rise: i => .53 * i + .001 * i * i };
  const rowD = (t, i) => t.d0 + i * t.deep, rowY = (t, i) => t.y0 + t.rise(i);
  /* a place on side s (0 far, 1 far right, 2 right, 3 near right, 4 near, 5 near left, 6 left, 7 far left), t = 0..1 along it */
  function at(s, t, d, o) { o = o || {}; if (s % 2) { const a = ((s - 3) / 2 + t) * PI / 2, r = R0 + d, cx = s === 1 || s === 3 ? LX : -LX, cz = s === 1 || s === 7 ? -LZ : LZ; o.nx = Math.cos(a); o.nz = Math.sin(a); o.x = cx + o.nx * r; o.z = cz + o.nz * r; }
    else if (s === 0) { o.x = -LX + 2 * LX * t; o.z = -(LZ + R0 + d); o.nx = 0; o.nz = -1; } else if (s === 2) { o.x = LX + R0 + d; o.z = -LZ + 2 * LZ * t; o.nx = 1; o.nz = 0; } else if (s === 4) { o.x = LX - 2 * LX * t; o.z = LZ + R0 + d; o.nx = 0; o.nz = 1; } else { o.x = -(LX + R0 + d); o.z = LZ - 2 * LZ * t; o.nx = -1; o.nz = 0; } return o; }
  const wide = (s, d) => s % 2 ? (R0 + d) * PI / 2 : s % 4 ? 2 * LZ : 2 * LX;
  /* how far outside the roof opening a point is (less than nothing: open sky above) */
  const outside = (x, z) => { const a = Math.max(0, Math.abs(x) - LX), b = Math.max(0, Math.abs(z) - LZ); return Math.hypot(a, b) - R0 - ROOF; };

  /* ---------- the three times of day: every colour and strength of light in one place (linear colours) ---------- */
  const LOOK = {
    night: { night: true, exposure: 1.0, key: [1, .975, .93], keyPower: 3.1, dir: [15, 36, 21], sky: [.80, .90, 1], ground: [.17, .21, .13], hemi: 1.15, rim: .75, env: .8, fog: '#0c121b', near: 90, far: 900,
      deep: [.021, .066, .010], tip: [.086, .178, .031], dry: [.120, .150, .042], soil: [.075, .058, .033], stripe: .32, shade: .20, net: [1.0, 1.02, 1.05], sunEdge: [0, -1, 100, 0],
      crowd: [.98, .97, 1.0], low: [.20, .22, .27], spill: .46, amb: .13, glass: [1, .72, .42], glow: 1.1, led: .98, lamps: 14, glare: 1, zenith: [.0035, .0055, .012], horizon: [.040, .036, .042], cloud: [.030, .028, .034], city: 1 },
    dusk: { night: true, exposure: 1.0, key: [1, .90, .78], keyPower: 2.7, dir: [-22, 32, 20], sky: [.86, .80, .98], ground: [.20, .22, .11], hemi: 1.35, rim: .7, env: .95, fog: '#46404f', near: 90, far: 1100,
      deep: [.024, .066, .011], tip: [.090, .182, .028], dry: [.130, .148, .044], soil: [.080, .060, .034], stripe: .32, shade: .14, net: [1.05, 1.02, 1.02], sunEdge: [0, -1, 100, 0],
      crowd: [1.0, .92, .90], low: [.25, .24, .30], spill: .42, amb: .24, glass: [1, .74, .46], glow: .9, led: .98, lamps: 12, glare: .75, zenith: [.050, .085, .22], horizon: [1.05, .42, .16], cloud: [.95, .34, .24], city: .8 },
    day: { night: false, exposure: 1.0, key: [1, .955, .87], keyPower: 4.3, dir: [6.2, 37, 18.7], sky: [.72, .87, 1.1], ground: [.22, .27, .13], hemi: 1.45, rim: 0, env: 1, fog: '#a9bccd', near: 140, far: 1500,
      deep: [.020, .060, .009], tip: [.080, .176, .025], dry: [.125, .148, .042], soil: [.080, .062, .036], stripe: .30, shade: .04, net: [1.2, 1.2, 1.2], sunEdge: [0, -1, 34.9, 1],
      crowd: [1.15, 1.11, 1.05], low: [.33, .36, .42], spill: 0, amb: .42, glass: [.10, .13, .16], glow: 0, led: 1.15, lamps: 1.6, glare: 0, zenith: [.10, .26, .62], horizon: [.62, .76, .90], cloud: [1.25, 1.25, 1.25], city: 0 } };

  /* light that reaches a place in the stands (0..1), worked out once: floodlight spill and bounce from the turf at night, sun and roof shade by day */
  function litBy(L) { const [dx, dy, dz] = L.dir; return (x, y, z, d, covered) => { let v = L.amb * (covered ? .55 : 1); if (L.night) v += L.spill * (d < 21.5 ? Math.exp(-Math.max(0, d) / 17) * (covered ? .55 : 1) : .62 * Math.exp(-(d - 21.5) / 20)); else { const k = (37 - y) / dy, sun = -outside(x + dx * k, z + dz * k); v += covered ? .04 : .50 * Math.max(0, Math.min(1, sun / 1.5 + .5)); } return v; }; }

  /* ---------- the concrete, seats, glass and roof: one mesh, one shader. kind: 0 concrete, 1 step, 2 riser, 3 seat backs, 4 boxes behind glass, 5 roof underside, 6 outside wall, 7 front wall, 8 lit doorway, 9 plaza ---------- */
  function bowl(L, home, q) {
    const P = [], A = [], C = [], I = [], lit = litBy(L), p = {}, seg = s => s % 2 ? [6, 8, 10][q] : 4;
    const ring = (d1, y1, d2, y2, kind, v1, v2, tier, f = 1, covered = false, only) => { for (let s = 0; s < 8; s++) { if (only && !only(s)) continue; const n = seg(s), B = (tier || LOWER).blocks[s], a = P.length / 3; for (let i = 0; i <= n; i++) for (const [d, y, v] of [[d1, y1, v1], [d2, y2, v2]]) { at(s, i / n, d, p); P.push(p.x, y, p.z); A.push(i / n * B, wide(s, d) / B, v, kind); C.push(lit(p.x, y, p.z, d, covered) * f); } for (let i = 0; i < n; i++) { const k = a + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } };
    const quad = (pts, uv, kind, l) => { const a = P.length / 3; pts.forEach((c, i) => { P.push(...c); A.push(uv[i][0], 1, uv[i][1], kind); C.push(l); }); I.push(a, a + 1, a + 2, a, a + 2, a + 3); };
    ring(0, 0, 0, 1.12, 7, 0, 1.12, LOWER); ring(0, 1.12, LOWER.d0, 1.15, 0, 0, 1, LOWER, .8);
    for (const t of [LOWER, UPPER]) for (let i = 0; i < t.rows; i++) { const d = rowD(t, i), y = rowY(t, i), e = d + t.deep, y2 = i + 1 < t.rows ? rowY(t, i + 1) : y + .5, cov = t === LOWER && d > 21; ring(d, y, e, y, 1, 0, t.deep, t, .62, cov); ring(e, y, e, y2, 2, 0, y2 - y, t, .5, cov); ring(d + .50, y + .38, d + .57, y + .84, 3, 0, .46, t, .9, cov); }
    const ly = rowY(LOWER, 27), le = rowD(LOWER, 28), ue = rowD(UPPER, 26), uy = rowY(UPPER, 25);
    ring(le, ly + .5, le, ly + 1.0, 0, 0, 1, LOWER, .7, true); ring(le + .9, ly + 1.0, le + .9, 17.1, 4, 0, 17.1 - ly - 1, UPPER, 1, true); ring(le, ly + 1, le + .9, ly + 1, 0, 0, 1, LOWER, .7, true); // the boxes between the tiers
    ring(21, 16.5, le + .9, 17.1, 5, 0, 5, UPPER, .75, true); ring(21, 16.5, 21, 16.75, 0, 0, .3, UPPER, .9); ring(21, 17.95, 21, 18.15, 0, 0, .3, UPPER, 1.1); ring(21, 18.15, UPPER.d0, 18, 0, 0, 1, UPPER, .8); ring(21.05, 18.15, 21.05, 18.85, 10, 0, .7, UPPER, 1);
    ring(ue, uy + .5, ue, 36.4, 6, 0, 5, UPPER, .45, false); // back wall under the roof
    ring(ROOF, 36.2, ue + .1, 36.4, 5, 0, 32, UPPER, .9, true); ring(ROOF, 36.2, ROOF, 38.2, 0, 0, 2, UPPER, L.night ? .5 : 1.4); ring(ROOF, 38.2, EDGE, 41, 0, 0, 1, UPPER, L.night ? .10 : 1.5); ring(EDGE, 41, EDGE, 0, 6, 41, 0, UPPER, 1); ring(EDGE, -.05, 420, -.05, 9, 0, 372, UPPER, 1);
    /* doorways up into the stands, and the players' tunnel */
    const door = (s, tc, half, d1, y1, h, d2, big) => { const w = wide(s, d1), a = {}, b = {}, a2 = {}, b2 = {}; at(s, tc - half / w, d1, a); at(s, tc + half / w, d1, b); const w2 = wide(s, d2); at(s, tc - half / w2, d2, a2); at(s, tc + half / w2, d2, b2); const l = lit(a.x, y1, a.z, d1, false), y = y1 + h;
      quad([[a.x, y1, a.z], [b.x, y1, b.z], [b.x, y - .3, b.z], [a.x, y - .3, a.z]], [[0, 0], [1, 0], [1, 1], [0, 1]], 8, 1); quad([[a.x, y - .3, a.z], [b.x, y - .3, b.z], [b.x, y, b.z], [a.x, y, a.z]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, l * .75); quad([[a.x, y, a.z], [b.x, y, b.z], [b2.x, y, b2.z], [a2.x, y, a2.z]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, l * .6);
      for (const [m, n] of [[a, a2], [b, b2]]) quad([[m.x, y1, m.z], [n.x, y1, n.z], [n.x, y, n.z], [m.x, y, m.z]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, l * .5); };
    for (const [t, a] of [[LOWER, 11], [UPPER, 4]]) for (let s = 0; s < 8; s++) for (let b = 0; b < t.blocks[s]; b++) if (hasDoor(t, s, b)) door(s, (b + .5) / t.blocks[s], 1.15, rowD(t, a), rowY(t, a), 2.35, rowD(t, a + (t === LOWER ? 7 : 5)), false);
    door(4, .5, 2.7, -.06, 0, 3.0, 5.6, true);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(A, 4)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 1)); g.setIndex(P.length / 3 > 65535 ? new T.Uint32BufferAttribute(I, 1) : new T.Uint16BufferAttribute(I, 1));
    const m = new T.ShaderMaterial({ side: T.DoubleSide, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { uSeat: { value: seatColour(home) }, uSeat2: { value: new T.Color(home.secondary || '#ffffff') }, uGlass: { value: new T.Color(...L.glass) }, uGlow: { value: L.glow }, uNight: { value: L.night ? 1 : 0 } }),
      vertexShader: 'attribute vec4 aA; attribute float aC; varying vec4 vA; varying float vC; varying vec3 vP;\n#include <common>\n#include <fog_pars_vertex>\nvoid main() { vA = aA; vC = aC; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `varying vec4 vA; varying float vC; varying vec3 vP; uniform vec3 uSeat, uSeat2, uGlass; uniform float uGlow, uNight;
      #include <common>\n#include <fog_pars_fragment>
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float no(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
      float edge(float x, float w) { float f = fwidth(x) + 1e-4; return clamp(.5 + (w - abs(x)) / f, 0., 1.); }
      void main() { float k = floor(vA.w + .5), fb = fract(vA.x), m = min(fb, 1. - fb) * vA.y, v = vA.z; vec3 light = vC * mix(vec3(1.10, 1.06, 1.), vec3(1., 1.03, 1.07), uNight), c; float grain = .82 + .36 * no(vP.xz * 1.7 + vP.y * 2.3);
        if (k == 1. || k == 2.) { float aisle = edge(m, .62); c = mix(vec3(.13, .135, .145), vec3(.36, .36, .36), aisle) * grain; if (k == 1.) c = mix(c, vec3(.72, .60, .10), aisle * edge(v - .03, .03) * .8); c *= k == 2. ? .62 + aisle * .3 : 1.; }
        else if (k == 3.) { if (m < .64) discard; float s = fract(fb * vA.y / .5), w = abs(s - .5) * .5, f = fwidth(fb * vA.y); if (f < .12 && (w > .225 || (v > .40 && w > .19))) discard; c = mix(uSeat, uSeat2, step(.985, h1(floor(vec2(vA.x * 1., vP.y * 9.))) * 0.)) * (.55 + v * 1.0) * (.85 + .3 * h1(vec2(floor(fb * vA.y / .5), vP.y))); }
        else if (k == 4.) { float w = fract(vA.x * 3.), n = h1(floor(vec2(vA.x * 3., 1.))), fr = edge(min(w, 1. - w) * vA.y / 3., .05), sill = edge(v - .55, .05) + edge(v, .28) + edge(v - 3.2, .22); float in1 = smoothstep(.2, 2.9, v) * (.55 + .6 * n) * (.8 + .4 * no(vec2(vA.x * 9., v * 1.6))); float gx = vA.x * 15. + n * 3., gi = floor(gx), hh = 1.45 + .25 * h1(vec2(gi, 2.)), xx = (fract(gx) - .5) * vA.y / 15.; float who = step(.5, h1(vec2(gi, 7.))) * max(smoothstep(.13, .10, length(vec2(xx, (v - hh - .17) * .85))), smoothstep(.04, -.02, abs(xx) - .24 + max(0., v - hh + .16) * .9) * step(v, hh + .04)); c = mix(uGlass, vec3(.62, .70, .80), step(.7, fract(n * 7.3)) * uNight * .8) * in1 * in1 * (.35 + .9 * fract(n * 5.1)) * (1. - .8 * who) * mix(.9, uGlow * .50, uNight); c = mix(c, vec3(.045, .05, .056) * (1. + 4. * light), clamp(fr + sill, 0., 1.)); light = vec3(1.); }
        else if (k == 5.) { float pan = edge(fract(v / 3.) * 3. - 1.5, .05) + edge(m, .09), sp = edge(m - vA.y * .25, .22) * edge(fract(v / 6.) * 6. - 3., .22); c = vec3(.20, .21, .225) * (1. - .45 * clamp(pan, 0., 1.)); light *= 1.15; c = mix(c, vec3(1.4, 1.3, 1.15) / max(vC, .05) * .5, sp * uNight); }
        else if (k == 6.) { float fin = abs(fract(vA.x * 10.) - .5) * 2.; c = vec3(.22, .235, .26) * (.45 + .7 * fin); if (v > 5.5 || vP.y < 14.) { light = mix(vec3(.75), vec3(.03) + (uSeat * 1.6 + .10) * exp(-vP.y * .045) * (.35 + 1.3 * fin) + vec3(.5, .55, .6) * edge(vP.y - 38.5, .35), uNight); } }
        else if (k == 7.) { c = mix(vec3(.035, .04, .05), uSeat * .5, edge(v - .98, .06)) * (.9 + .2 * grain); light *= 1.3; }
        else if (k == 8.) { float w = vA.x; vec2 q = vec2(abs(w - .5) * 2., v); float in1 = max(q.x, max((v - .42) / .58, (.30 - v) / .30)), far1 = smoothstep(.42, .36, in1), up = step(q.x, (v - .42) / .58), dn = step(q.x, (.30 - v) / .30); vec3 wall = mix(vec3(.20, .19, .18), vec3(.09, .09, .095), dn); wall += vec3(.30, .27, .22) * up; c = wall * mix(.35, .95, 1. - in1); c = mix(c, vec3(.30, .265, .21) * (.75 + .5 * v), far1); c *= mix(.6, .5, uNight); light = vec3(1.); }
        else if (k == 9.) { float dt = smoothstep(.22, .0, length(fract(vP.xz / 22.) - .5) * 4.); c = mix(vec3(.22), vec3(.012, .013, .016) + vec3(1., .74, .42) * dt * .16, uNight); light = vec3(1.); }
        else if (k == 10.) { if (fract((vP.x + vP.y * 2. + vP.z) * 40.) > .12 && v < .64) discard; c = vec3(.5, .55, .58) * (v > .64 ? 1.6 : .8); }
        else c = vec3(.30, .305, .31) * grain;
        gl_FragColor = vec4(c * light, 1.);
        #include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>
      }` });
    const mesh = new T.Mesh(g, m); mesh.name = 'bowl'; mesh.frustumCulled = false; return mesh;
  }
  const seatColour = h => { const c = new T.Color(h.primary || '#1b3f8b'), l = c.r * .3 + c.g * .59 + c.b * .11; if (l > .55) c.multiplyScalar(.55); if (l < .02) c.lerp(new T.Color('#39424e'), .7); const g = c.r * .3 + c.g * .59 + c.b * .11; return c.lerp(new T.Color(g, g, g), .45).multiplyScalar(.5); };
  /* is a colour so light that writing on it must be dark? */
  const pale = c => { const q = new T.Color(c); return q.r * .21 + q.g * .72 + q.b * .07 > .36; };
  const hasDoor = (t, s, b) => s % 2 ? b === (t.blocks[s] >> 1) : b % 2 === (s % 4 ? 0 : 1) && !(t === LOWER && s === 4 && Math.abs(b - 3.5) < 1);

  /* ---------- every seat with somebody in it, one list for each of the eight sides ---------- */
  function seats(L, q, r) {
    const step = [.92, .68, .565][q], lit = litBy(L), out = Array.from({ length: 8 }, () => []), p = {};
    for (const t of [LOWER, UPPER]) for (let i = 0; i < t.rows; i++) { const d = rowD(t, i) + .42, y = rowY(t, i), cov = t === LOWER && d > 21; for (let s = 0; s < 8; s++) { const B = t.blocks[s], w = wide(s, d), bw = w / B; for (let b = 0; b < B; b++) {
      const n = Math.floor((bw - 1.35) / step), door = hasDoor(t, s, b), a = t === LOWER ? 11 : 4, away = s === 1 || s === 2 && b === 0, gap = s === 2 && b === 1 || s === 0 && b === B - 1; // the away fans sit in the far right corner, with a few empty seats on each side of them
      for (let k = 0; k < n; k++) { const m = .675 + (bw - 1.35) * (k + .5) / n + (r() - .5) * .05; if (door && i >= a && i < a + (t === LOWER ? 7 : 5) && Math.abs(m - bw / 2) < 1.35) continue; if (gap && (s === 2 ? m < 2.6 : m > bw - 2.6)) continue; if (r() < (t === LOWER ? .025 : .05)) continue;
        const T1 = (b + m / bw) / B; at(s, T1, d, p); if (s === 4 && Math.abs(p.x) < 3.1 && i < 7 && t === LOWER) continue; out[s].push({ x: p.x, y, z: p.z, light: lit(p.x, y + 1, p.z, d, cov), who: away ? 'away' : 'home', stand: s === 6 && t === LOWER ? 1 : away && t === LOWER ? .9 : 0 }); } } } }
    /* people working beside the pitch */
    const put = (s, x, z, who, y = 0, light) => out[s].push({ x, y, z, light: light || L.amb + L.spill * 1.25 + (L.night ? 0 : .45), who, stand: 0 });
    for (let x = -46; x <= 46; x += 13.2) { put(0, x + r() * 2, -39.9, 'steward'); if (Math.abs(x) > 24) put(4, x + r() * 2, 41.6, 'steward'); } for (const k of [-1, 1]) { const s = k > 0 ? 2 : 6; for (let z = -28; z <= 28; z += 14) put(s, k * 60.6, z + r() * 2, 'steward'); for (let i = 0; i < 11; i++) { const z = (5.4 + i * 1.35 + r() * .5) * (i % 2 ? 1 : -1); put(s, k * 59.25, z, 'photo'); } }
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) if (r() < .92) put(4, k * 13.5 + (i - 4) * .92, 41.55, 'bench', .1, .5); put(4, 21.5 + 1, 41.3, 'medic'); put(4, -23, 41.3, 'medic'); return out;
  }

  /* ---------- advertising: made-up brands, each drawn as a wide panel ---------- */
  function adverts(home, q) {
    const S = q ? 1 : .5, c = document.createElement('canvas'); c.width = 2048 * S; c.height = 512 * S; const g = c.getContext('2d'); g.scale(S, S); const F = '"Barlow Condensed", "Avenir Next Condensed", "Helvetica Neue", "Arial Narrow", Arial, sans-serif';
    const p1 = home.primary || '#1b3f8b', p2 = home.secondary || '#ffffff', dark = !pale(p1);
    const word = (t, x, y, size, col, weight = 700, gap = 0, align = 'left') => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = gap + 'px'; g.fillText(t, x, y + size * .04); const w = g.measureText(t).width; if ('letterSpacing' in g) g.letterSpacing = '0px'; return w; };
    /* the brand's name with its slogan after it, made smaller together if they don't fit */
    const pair = (x, a, b) => { const wd = ([t, size, , weight, gap]) => { g.font = `${weight} ${size}px ${F}`; return g.measureText(t).width + t.length * gap; }, room = 1024 - x - 70, full = wd(a) + 44 + wd(b), k = Math.min(1, room / full), y = 66, put = (o, X) => word(o[0], X, y + (o === b ? 3 : 0), o[1] * k, o[2], o[3], o[4] * k); put(a, x); put(b, x + (wd(a) + 44) * k); };
    const shape = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); }, line = (col, w, f) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); f(); g.stroke(); };
    const D = [
      ['#c22129', () => { shape('#fff', () => { g.moveTo(70, 104); g.lineTo(118, 24); g.lineTo(156, 24); g.lineTo(108, 104); g.closePath(); g.moveTo(130, 104); g.lineTo(178, 24); g.lineTo(216, 24); g.lineTo(168, 104); g.closePath(); }); pair(262, ['KESTRO', 104, '#ffffff', 800, 2], ['TYRES THAT HOLD ON', 42, '#ffffff', 600, 3]); }],
      ['#07131f', () => { for (let i = 0; i < 5; i++) line(['#ffb21a', '#ff9a1a', '#ff7f1a', '#ff631f', '#ff4726'][i], 7, () => g.arc(150, 96, 74 - i * 14, PI, 0)); pair(270, ['SOLVARA', 92, '#ffffff', 700, 10], ['Power from daylight', 40, '#ffb21a', 500, 1]); }],
      ['#16267f', () => { line('#fff', 9, () => { g.arc(112, 74, 26, 1.6, 5.2); g.arc(150, 54, 30, 3.6, 6.4); g.arc(186, 78, 22, 5, 7.9); g.closePath(); }); pair(252, ['NIMBRA', 96, '#ffffff', 700, 14], ['Your work, everywhere', 42, '#c7d0ff', 500, 1]); }],
      ['#101014', () => { for (let i = 0; i < 9; i++) shape('#f2f2f2', () => g.rect(76 + i * 15, 64 - [14, 26, 40, 22, 46, 30, 18, 34, 12][i], 7, [28, 52, 80, 44, 92, 60, 36, 68, 24][i])); pair(246, ['orlune', 100, '#f2f2f2', 300, 6], ['Hear every blade', 42, '#9da3ad', 400, 1]); }],
      ['#0b5a58', () => { shape('#bff3e6', () => { g.moveTo(130, 18); g.bezierCurveTo(176, 62, 182, 108, 130, 110); g.bezierCurveTo(78, 108, 84, 62, 130, 18); }); shape('#0b5a58', () => g.arc(142, 84, 15, 0, 7)); pair(216, ['Tarnwell', 96, '#ffffff', 600, 1], ['mountain spring water', 42, '#bff3e6', 400, 1]); }],
      ['#f3efe6', () => { shape('#4a1f12', () => { g.arc(134, 64, 46, 0, 7); }); line('#f3efe6', 7, () => { g.moveTo(134, 16); g.bezierCurveTo(100, 50, 168, 80, 134, 112); }); pair(216, ['Pavoré', 98, '#4a1f12', 600, 1], ['Slow roasted coffee', 44, '#8a5a3c', 500, 1]); }],
      ['#0a0d10', () => { shape('#c8ff2e', () => { g.moveTo(92, 26); g.lineTo(176, 26); g.lineTo(158, 50); g.lineTo(116, 50); g.lineTo(116, 60); g.lineTo(150, 60); g.lineTo(134, 82); g.lineTo(116, 82); g.lineTo(116, 104); g.lineTo(92, 104); g.closePath(); }); pair(222, ['ELITE SQUAD', 100, '#c8ff2e', 800, 4], ['BUILD YOUR ELEVEN', 44, '#ffffff', 600, 4]); }],
      [p1, () => { shape(p2, () => { g.rect(0, 0, 1024, 7); g.rect(0, 121, 1024, 7); }); word((home.name || 'HOME').toUpperCase(), 512, 66, Math.min(92, 1500 / Math.max(8, (home.name || 'HOME').length)), dark ? '#ffffff' : '#101418', 800, 8, 'center'); }]];
    D.forEach(([bg, f], i) => { g.save(); g.translate(i % 2 * 1024, (i >> 1) * 128); g.beginPath(); g.rect(0, 0, 1024, 128); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); f(); g.restore(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  /* the boards round the pitch and the ribbon on the upper tier: one mesh. Panels hold still, then roll over to the next pair every 12 seconds */
  function boards(L, home, q, calm) {
    const P = [], G = [], I = [], add = (pts, u0, u1, k) => { const a = P.length / 3; pts.forEach(c => P.push(...c)); G.push(u0, 0, k, u1, 0, k, u1, 1, k, u0, 1, k); I.push(a, a + 1, a + 2, a, a + 2, a + 3); }, H = 1.0, y = .06, b = .10;
    add([[-54, y, -38.7], [54, y, -38.7], [54, y + H, -38.7 - b], [-54, y + H, -38.7 - b]], 0, 13.5, 0); for (const k of [-1, 1]) add([[58.2 * k, y, -34 * k], [58.2 * k, y, 34 * k], [(58.2 + b) * k, y + H, 34 * k], [(58.2 + b) * k, y + H, -34 * k]], 0, 8.5, 0);
    for (const k of [-1, 1]) add([[k > 0 ? 54 : -23.5, y, 38.9], [k > 0 ? 23.5 : -54, y, 38.9], [k > 0 ? 23.5 : -54, y + H, 38.9 + b], [k > 0 ? 54 : -23.5, y + H, 38.9 + b]], 0, 3.8125, 0);
    const p = {}; let u = 0; for (let s = 0; s < 8; s++) { const n = s % 2 ? 10 : 1, w = wide(s, 21) / 9.6; for (let i = 0; i < n; i++) { const a = at(s, i / n, 20.96, {}), c = at(s, (i + 1) / n, 20.96, p); add([[a.x, 16.75, a.z], [c.x, 16.75, c.z], [c.x, 17.95, c.z], [a.x, 17.95, a.z]], u, u + w / n, 1); u += w / n; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aG', new T.Float32BufferAttribute(G, 3)); g.setIndex(I); const map = adverts(home, q);
    const m = new T.ShaderMaterial({ fog: true, side: T.DoubleSide, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { uMap: { value: map }, uTime: { value: 0 }, uPower: { value: L.led }, uSlide: { value: calm ? 0 : 1 } }), vertexShader: 'attribute vec3 aG; varying vec3 vG;\n#include <common>\n#include <fog_pars_vertex>\nvoid main() { vG = aG; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `uniform sampler2D uMap; uniform float uTime, uPower, uSlide; varying vec3 vG;
      #include <common>\n#include <fog_pars_fragment>
      vec3 panel(float n, float u, float v, vec2 dx, vec2 dy) { float id = mod(n, 8.); vec2 o = vec2(mod(id, 2.), floor(id / 2.)); vec2 uv = vec2((o.x + clamp(fract(u), .004, .996)) / 2., 1. - (o.y + 1. - clamp(v, .02, .98)) / 4.); vec2 k = vec2(.5, .25); return textureGrad(uMap, uv, dx * k, dy * k).rgb; }
      void main() { vec2 s = vec2(vG.x + (vG.z > .5 ? uTime * .010 * uSlide : 0.), vG.y), dx = dFdx(vec2(vG.x, vG.y)), dy = dFdy(vec2(vG.x, vG.y)); float t = uTime / 12. + vG.z * .5, k = floor(t), a = fract(t) * 12., i = floor(s.x);
        float e = smoothstep(0., 1.1, a - mod(i, 14.) * .05); float v = s.y + e - 1.; float n = v < 0. ? k - 1. : k; v = v < 0. ? v + 1. : v; if (vG.z > .5) { n = mod(k + i, 2.) < .5 ? 7. : 6.; v = s.y; } else n = mod(n * 3. + mod(i, 2.) * (2. + mod(n, 3.)), 8.);
        vec3 c = gl_FrontFacing ? panel(n, s.x, v, dx, dy) : vec3(.012); vec2 px = vec2(vG.x * 512., vG.y * 64.), f = fwidth(px); float dots = smoothstep(.55, .2, max(f.x, f.y)); vec2 q = abs(fract(px) - .5); c *= mix(1., 1.35 * smoothstep(.5, .3, max(q.x, q.y)), dots * .8);
        gl_FragColor = vec4(c * uPower * (gl_FrontFacing ? 1. : .2), 1.);
        #include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>
      }` });
    const mesh = new T.Mesh(g, m); mesh.name = 'boards'; mesh.frustumCulled = false; return { mesh, map };
  }

  /* ---------- steelwork: roof beams, board backs, camera gantry, dugouts, tunnel cover, screen frames: one mesh ---------- */
  function steel(q) {
    const { join, bar, box } = FA.pitch, L = [], p = {}, a = {}, W = '#84788a', K = '#15191d', n = [5, 7, 9][q], N = [2, 4, 5][q];
    const beam = (x1, y1, z1, x2, y2, z2, w, h, col) => { const g = new T.BoxGeometry(w, h, Math.hypot(x2 - x1, y2 - y1, z2 - z1)), o = new T.Object3D(); o.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); o.lookAt(x2, y2, z2); o.updateMatrix(); g.applyMatrix4(o.matrix); L.push([g, col]); };
    for (let s = 0; s < 8; s++) for (let i = 0; i < (s % 2 ? N : n); i++) { const t = (i + .5) / (s % 2 ? N : n); at(s, t, ROOF + .3, p); at(s, t, 42, a); beam(p.x, 35.9, p.z, a.x, 34.6, a.z, .34, .42, W); if (q) for (let k = 1; k < 5; k++) { const f = k / 5, g = (k - .5) / 5; beam(p.x + (a.x - p.x) * f, 35.9 - 1.3 * f, p.z + (a.z - p.z) * f, p.x + (a.x - p.x) * g, 36.2, p.z + (a.z - p.z) * g, .16, .16, W); } }
    for (let s = 0; s < 8; s++) { const m = s % 2 ? 6 : 1; for (let i = 0; i < m; i++) { at(s, i / m, ROOF + 1.2, p); at(s, (i + 1) / m, ROOF + 1.2, a); beam(p.x, 34.9, p.z, a.x, 34.9, a.z, .5, .12, K); beam(p.x, 35.9, p.z, a.x, 35.9, a.z, .14, .14, W); } } // lamp walkway
    const bb = (x, y, z, w, h, d, c) => L.push([box(x, y, z, w, h, d), c]); bb(0, .55, -38.95, 108.2, 1.1, .22, K); for (const k of [-1, 1]) { bb(58.46 * k, .55, 0, .22, 1.1, 68.2, K); bb(38.75 * k, .55, 39.16, 30.7, 1.1, .22, K); bb(76.6 * k, 31.6, 0, .5, 7.3, 12.6, K); for (const z of [-4, 4]) bb(76.6 * k, 35.6, z, .2, 1.4, .2, W); }
    bb(0, 19.4, 66, 26, .25, 3.4, K); bb(0, 20.1, 64.4, 26, .08, .08, W); bb(0, 20.6, 64.4, 26, .06, .06, W); bb(0, 22.9, 66, 26, .2, 3.6, K); for (const x of [-6, -2, 2, 6]) { bb(x, 21, 65.2, .3, .4, .8, '#0c0e10'); bb(x, 20.2, 65.4, .12, 1.4, .12, K); }
    for (const k of [-1, 1]) { const x = 13.5 * k; bb(x, .06, 41.4, 10, .12, 2.4, K); bb(x, 1.15, 42.6, 10, 2.1, .08, '#2b333b'); bb(x, 2.24, 41.7, 10.1, .07, 1.9, '#39434d'); for (const e of [-5, 5]) bb(x + e, 1.15, 41.7, .07, 2.1, 1.8, '#39434d'); for (let i = 0; i < 9; i++) { bb(x + (i - 4) * .92, .62, 42.1, .62, .95, .12, '#101418'); bb(x + (i - 4) * .92, .5, 41.85, .62, .14, .5, '#101418'); } bb(x, .95, 38.6, .02, .02, .02, K); }
    for (const e of [-2.6, 2.6]) bb(e, 1.35, 41.6, .08, 2.6, 3.4, '#39434d'); bb(0, 2.7, 41.6, 5.3, .1, 3.5, '#39434d'); // the end of the tunnel reaches out towards the pitch
    for (const k of [-1, 1]) for (const z of [-4.2, 4.2]) { bb(58.9 * k, .5, z * 2.6, .5, .5, .5, '#0c0e10'); } // cameras behind the goals
    const mesh = new T.Mesh(join(L), new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1, envMapIntensity: .3 })); mesh.name = 'steel'; mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
  }

  /* ---------- floodlights: lamp banks under the roof's edge, a soft glare round each, and faint shafts of light in the haze ---------- */
  function floods(L, q) {
    const lamps = [], banks = [], p = {}, c = new T.Vector3(), group = new T.Group();
    for (let s = 0; s < 8; s++) { const list = s % 2 ? [.25, .75] : s % 4 ? [.14, .38, .62, .86] : [.07, .21, .35, .5, .65, .79, .93]; for (const t of list) { at(s, t, ROOF + 1.2, p); const tx = -p.nz, tz = p.nx; banks.push([p.x, 34.5, p.z, p.nx, p.nz]); for (let j = 0; j < 2; j++) for (let i = -4; i <= 4; i++) lamps.push([p.x + tx * i * 1.02, 34.72 - j * .82, p.z + tz * i * 1.02, p.nx, p.nz]); } }
    const P = [], G = [], I = []; for (const [x, y, z, nx, nz] of lamps) { const a = P.length / 3, tx = -nz * .44, tz = nx * .44; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + tx * u + nx * -.22 * v, y + v * .28, z + tz * u + nz * -.22 * v); G.push(u, v); } I.push(a, a + 1, a + 2, a, a + 2, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G, 2)); g.setIndex(I);
    const lm = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uP: { value: L.lamps } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uP; varying vec2 vU; void main() { float f = max(fwidth(vU.x), fwidth(vU.y)); vec2 q = abs(fract(vU * vec2(2.5, 1.5) + .5) - .5); float d = mix(smoothstep(.5, .22, length(q)) * 1.5, 1., smoothstep(.15, .6, f)); gl_FragColor = vec4(vec3(1., .985, .95) * uP * (.10 + d * .9), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); lm.name = 'lamps'; lm.frustumCulled = false; group.add(lm);
    if (L.glare > 0) {
      const inst = (n, vs, fs, k) => { const h = new T.InstancedBufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); const A = new Float32Array(banks.length * 3), B = new Float32Array(banks.length * 2); banks.forEach((b, i) => { A.set(b.slice(0, 3), i * 3); B.set(b.slice(3), i * 2); }); h.setAttribute('aP', new T.InstancedBufferAttribute(A, 3)); h.setAttribute('aN', new T.InstancedBufferAttribute(B, 2)); h.instanceCount = banks.length; const m = new T.Mesh(h, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uK: { value: k } }, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = 6; m.name = n; group.add(m); return m; };
      const glare = inst('glare', 'attribute vec3 aP; attribute vec2 aN; varying vec2 vQ; varying float vF; void main() { vQ = position.xy; vec3 to = cameraPosition - aP; float d = length(to); to /= d; vF = smoothstep(-.1, .75, dot(to, normalize(vec3(-aN.x, -.55, -aN.y)))); vec4 m = viewMatrix * vec4(aP + to * 2.5, 1.); m.xy += position.xy * vec2(1.25, 1.) * (4.5 + d * .085); gl_Position = projectionMatrix * m; }',
        'uniform float uK; varying vec2 vQ; varying float vF; void main() { float d = length(vQ), h = exp(-d * d * 7.) * .34 + exp(-d * 3.6) * .20 + .20 * exp(-abs(vQ.y) * 34.) * exp(-abs(vQ.x) * 3.2); h *= smoothstep(1., .6, d); gl_FragColor = vec4(vec3(.86, .93, 1.) * h * vF * uK, 1.); }', L.glare);
      if (q) inst('shafts', 'attribute vec3 aP; attribute vec2 aN; varying vec2 vQ; varying float vF; void main() { vec3 dir = normalize(vec3(-aN.x, -.62, -aN.y)), to = normalize(cameraPosition - aP), side = normalize(cross(dir, to)); float t = position.y * .5 + .5; vQ = vec2(position.x, t); vF = 1. - pow(abs(dot(dir, to)), 3.); vec3 w = aP + dir * t * 44. + side * position.x * mix(4.6, 15., t); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
        'uniform float uK; varying vec2 vQ; varying float vF; void main() { float a = pow(1. - vQ.y, 1.7) * smoothstep(1., .1, abs(vQ.x)) * smoothstep(0., .04, vQ.y); gl_FragColor = vec4(vec3(.62, .78, 1.) * a * vF * uK, 1.); }', L.glare * .040);
      group.glare = glare; }
    group.name = 'floodlights'; return group;
  }

  /* ---------- sky, clouds and the city outside, all on one dome that always stays behind everything ---------- */
  function sky(L, r, seed) {
    const w = 2048, h = 64, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); // red = building, green = lit windows
    for (let k = 0; k < 2; k++) for (let x = 0; x < w;) { const b = 6 + r() * 17, tall = (k ? 7 : 12) + r() * (k ? 15 : 22) + (r() < .06 ? 20 : 0); g.fillStyle = k ? 'rgb(255,0,0)' : 'rgb(150,0,0)'; g.fillRect(x, h - tall, b, tall); for (let wx = x + 1.5; wx < x + b - 2; wx += 2) for (let y = h - tall + 2; y < h - 1; y += 2) if (r() < .20) { g.fillStyle = `rgb(${k ? 255 : 150},${Math.floor(90 + r() * 165)},0)`; g.fillRect(wx, y, 1, 1); } x += b + r() * 3; }
    const map = new T.CanvasTexture(c); map.wrapS = T.RepeatWrapping; const V = a => new T.Vector3(...a);
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uMap: { value: map }, uZ: { value: V(L.zenith) }, uH: { value: V(L.horizon) }, uC: { value: V(L.cloud) }, uCity: { value: L.city }, uSun: { value: V(L.dir).normalize() }, uNight: { value: L === LOOK.night ? 1 : 0 }, uS: { value: seed % 17 } }, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uZ, uH, uC, uSun; uniform float uCity, uNight, uS; varying vec3 vD;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float no(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
      void main() { vec3 d = normalize(vD); float e = max(0., d.y); vec3 c = mix(uZ, uH, pow(1. - e, 5.)); vec2 q = d.xz / (e + .22) * 1.6 + uS; float n = no(q) * .5 + no(q * 2.1 + 3.) * .27 + no(q * 4.3) * .15 + no(q * 9.1) * .08; float cl = smoothstep(.48, .78, n) * smoothstep(.02, .18, e); c = mix(c, uC * (.65 + .6 * n), cl * mix(.8, .7, uNight));
        c += vec3(1., .9, .7) * pow(max(0., dot(d, uSun)), 700.) * 8. * (1. - uCity); vec3 s = vec3(step(.9985, h1(floor(d.xz / (e + .4) * 160.)))); c += s * .10 * uNight * (1. - cl) * smoothstep(.15, .5, e);
        float a = atan(d.z, d.x) / 6.28318 * 2., el = d.y / .15 + .04; if (el < 1.) { vec4 t = texture2D(uMap, vec2(a, clamp(el, 0., 1.))); float b = smoothstep(.2, .5, t.r); c = mix(c, mix(uH * .55, uH * .10 + .004, uCity) * (t.r > .8 ? .7 : 1.) + vec3(1., .76, .46) * t.g * step(.055, el) * .42 * uCity, b); }
        gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const mesh = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'sky'; mesh.map = map; return mesh;
  }

  /* ---------- the two big screens ---------- */
  function screens(home, away, L) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const P = [], G = [], I = []; for (const k of [-1, 1]) { const a = P.length / 3, x = 76.3 * k; P.push(x, 28.2, -6.1 * k, x, 28.2, 6.1 * k, x - .5 * k, 35.05, 6.1 * k, x - .5 * k, 35.05, -6.1 * k); G.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(a, a + 1, a + 2, a, a + 2, a + 3); }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(G, 2)); b.setIndex(I); const m = new T.MeshBasicMaterial({ map, side: T.DoubleSide, fog: false }); m.color.setScalar(L.night ? 1.1 : 1.3); const mesh = new T.Mesh(b, m); mesh.name = 'big screens'; let was = '';
    const F = '"Barlow Condensed", "Avenir Next Condensed", "Helvetica Neue", "Arial Narrow", Arial, sans-serif', side = (v, t) => typeof v === 'number' ? { n: v, s: t.short } : v && typeof v === 'object' ? { n: v.score ?? 0, s: v.short || t.short } : { n: v ?? 0, s: t.short };
    /* home and away: the score (a number), or { short, score } */
    const draw = (o = {}) => { const h = side(o.home, home), a = side(o.away, away), k = `${h.s}${h.n}${a.s}${a.n}${o.clock}`; if (k === was) return; was = k; g.fillStyle = '#06090d'; g.fillRect(0, 0, 512, 288); [[0, home, h], [256, away, a]].forEach(([x, t, v]) => { g.fillStyle = t.primary || '#24469b'; g.fillRect(x + (x ? 4 : 0), 0, 252, 88); g.fillStyle = t.secondary || '#fff'; g.fillRect(x + (x ? 4 : 0), 82, 252, 6); g.fillStyle = pale(t.primary || '#24469b') ? '#0b0e12' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 62px ${F}`; g.fillText(v.s || '', x + 128, 44); g.fillStyle = '#fff'; g.font = `800 130px ${F}`; g.fillText(v.n, x + 128, 164); }); g.fillStyle = '#c8ff2e'; g.font = `700 46px ${F}`; g.fillText(o.clock || '', 256, 258); map.needsUpdate = true; };
    draw({ home: 0, away: 0, clock: 'WELCOME' }); return { mesh, draw, map };
  }

  /* ---------- what shiny things reflect until (or unless) the real ground is photographed by bake(): turf below, crowd, roof, a ring of lamps, sky ---------- */
  function reflection(L) {
    const w = 128, h = 64, d = new Uint16Array(w * h * 4), H = T.DataUtils.toHalfFloat, N = L.night, up = N ? 1 : 1.7, gr = [.055 * up, .118 * up, .030 * up], v = [0, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const el = (y + .5) / h * PI - PI / 2, az = (x + .5) / w * 2 * PI - PI, cx = Math.abs(Math.cos(az)), cz = Math.abs(Math.sin(az)), D = Math.min(72 / Math.max(.01, cx), 53 / Math.max(.01, cz)), e = Math.tan(el), roof = 34.5 / D, wall = 1 / (D - 10), i = (y * w + x) * 4, dg = el / PI * 180;
      if (el < 0) { v[0] = gr[0]; v[1] = gr[1]; v[2] = gr[2]; } else if (e < wall) { v[0] = v[1] = .10; v[2] = .14; } else if (e < roof * .92) { const k = (N ? .085 : .30) * (1 - .55 * e / roof); v[0] = k * 1.05; v[1] = k; v[2] = k * 1.05; } else if (e < roof * 1.09 && N) { const on = Math.sin(az * 14) > -.2 ? 1 : .15; v[0] = 17 * on; v[1] = 16.8 * on; v[2] = 16 * on; } else { const k = Math.pow(1 - Math.min(1, dg / 90), 3); for (let j = 0; j < 3; j++) v[j] = L.zenith[j] * (1 - k) + L.horizon[j] * k + (N ? .012 : .10); }
      for (let j = 0; j < 3; j++) d[i + j] = H(v[j]); d[i + 3] = H(1); }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
  }

  /* ---------- everything together ---------- */
  async function build({ time = 'night', home = {}, away = {}, quality = 2, seed = 1, renderer = null, path } = {}) {
    const L = LOOK[time] || LOOK.night, q = Math.max(0, Math.min(2, quality | 0)), r = FA.pitch.rng(seed * 101 + 13), group = new T.Group(), calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); group.name = 'stadium';
    home = Object.assign({ name: 'Home', short: 'HOM', primary: '#1d3f91', secondary: '#ffffff' }, home); away = Object.assign({ name: 'Away', short: 'AWY', primary: '#b3202c', secondary: '#ffffff' }, away);
    const sheet = await FA.crowd.load(q, path), pitch = FA.pitch.make({ quality: q, seed, look: L, colour: home.primary }), crowd = FA.crowd.make({ blocks: seats(L, q, r), tints: { home: [home.primary, home.secondary], away: [away.primary, away.secondary] }, light: L.crowd, low: L.low, quality: q, sheet, phones: L.night ? .011 : 0, seed });
    const bw = bowl(L, home, q), bd = boards(L, home, q, calm), st = steel(q), fl = floods(L, q), sk = sky(L, r, seed), sc = screens(home, away, L); group.add(pitch.group, crowd.group, bw, bd.mesh, st, fl, sk, sc.mesh);

    /* light: one strong lamp that casts the sharp shadow, a soft fill from sky and turf, and a gentle light from behind that lifts players off the background */
    const dir = new T.Vector3(...L.dir).normalize(), key = new T.DirectionalLight(new T.Color(...L.key), L.keyPower), hemi = new T.HemisphereLight(new T.Color(...L.sky), new T.Color(...L.ground), L.hemi), rim = new T.DirectionalLight(new T.Color(.86, .93, 1), L.rim); rim.position.set(-24, 30, -40); rim.visible = L.rim > 0; hemi.position.set(0, 1, 0);
    const size = q === 2 ? 2048 : 1024, half = 23, cam = key.shadow.camera; key.castShadow = true; key.shadow.mapSize.set(size, size); cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 5; cam.far = 130; key.shadow.bias = -.0005; key.shadow.normalBias = .045; key.shadow.radius = q === 2 ? 2.2 : 1.6; group.add(key, key.target, hemi, rim, rim.target);
    const side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), dir).normalize(), upw = new T.Vector3().crossVectors(dir, side), dot = 2 * half / size; let told = false;
    /* the shadow's square follows the play in steps of whole shadow dots, so its edges never crawl */
    const focus = (x, z, own) => { if (!own) told = true; const a = Math.round((side.x * x + side.z * z) / dot) * dot, b = Math.round((upw.x * x + upw.z * z) / dot) * dot, c = dir.x * x + dir.z * z; key.target.position.set(side.x * a + upw.x * b + dir.x * c, side.y * a + upw.y * b + dir.y * c, side.z * a + upw.z * b + dir.z * c); key.position.copy(key.target.position).addScaledVector(dir, 70); }; focus(0, 0, true);

    const fog = new T.Fog(L.fog, L.near, L.far), plain = reflection(L), ball = FA.pitch.ball(q); let baked = null;
    const s = { group, lights: { key, hemi, rim }, environment: plain, envPower: L.env, fog, exposure: L.exposure, toneMapping: T.ACESFilmicToneMapping, time: L === LOOK[time] ? time : 'night', people: crowd.count, ball, pitch,
      focus: (x, z) => focus(x, z), net: (g, h) => pitch.net(g, h), big: o => sc.draw(o),
      update(dt, camera, state) { if (!told && state && state.ball) focus(Math.max(-40, Math.min(40, state.ball.x)), state.ball.z, true); pitch.update(dt, camera, state); crowd.update(dt, state); bd.mesh.material.uniforms.uTime.value = (bd.mesh.material.uniforms.uTime.value + dt) % 9600; },
      /* photographs the finished ground once from the middle, so players and ball reflect the place they are in. Returns the texture and keeps it in s.environment */
      bake(rn) { if (baked || !rn) return s.environment; const scene = new T.Scene(), was = group.parent, gen = new T.PMREMGenerator(rn), hide = []; group.traverse(o => { if (['blades', 'soft shadows', 'glare', 'shafts', 'phones', 'flags', 'net'].includes(o.name) && o.visible) { o.visible = false; hide.push(o); } }); const sh = rn.shadowMap.enabled; rn.shadowMap.enabled = false; const first = gen.fromEquirectangular(plain); scene.environment = first.texture; scene.add(group); baked = gen.fromScene(scene, .015, .5, 600, { size: q ? 256 : 128, position: new T.Vector3(0, 1.6, 0) }); first.dispose(); rn.shadowMap.enabled = sh; hide.forEach(o => o.visible = true); if (was) was.add(group); else scene.remove(group); gen.dispose(); s.environment = baked.texture; return s.environment; },
      dispose() { pitch.dispose(); crowd.dispose(); for (const o of [bw, bd.mesh, st, sk, sc.mesh]) { o.geometry.dispose(); o.material.dispose(); } fl.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); bd.map.dispose(); sc.map.dispose(); sk.map.dispose(); plain.dispose(); if (baked) baked.dispose(); key.shadow.map && key.shadow.map.dispose(); ball.geometry.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap']) ball.material[k].dispose(); ball.material.dispose(); group.removeFromParent(); } };
    if (renderer) s.bake(renderer); return s;
  }
  FA.stadium = { build, LOOK };
})(typeof window !== 'undefined' ? window : globalThis);
