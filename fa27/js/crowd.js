/* The crowd: tens of thousands of people drawn as small pictures of real-looking spectators, a few draw calls for the whole ground.
   Used by stadium.js:  await FA.crowd.load(quality); const c = FA.crowd.make({ blocks, look, tints, quality, phones }); c.group; c.update(dt, state); c.dispose()
   blocks = one list of seats for each part of the ground: [{ x, y, z, light 0..1, who:'home'|'away'|'steward'|'photo'|'medic'|'bench', stand:0..1 }] */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, T = root.THREE;
  const COLS = 16, ROWS = 10, FANS = 38, W = 1.24, H = W * 204 / 128, LOW = .42; // the same numbers as in making/crowd.py
  const base = 'models/', cache = {};

  const picture = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('missing ' + url)); i.src = url; });
  /* joins the colour sheet with its outline (alpha), and keeps a smaller picture of which cloth is in the club's colour */
  async function load(quality = 2, path = base) {
    const k = quality ? 1 : .5; if (cache[k]) return cache[k];
    return cache[k] = (async () => { let L = null; try { L = await Promise.all([picture(path + 'crowd-people.webp'), picture(path + 'crowd-mask.webp')]); } catch (e) { cache[k] = null; return null; }
      const w = L[0].width * k, h = L[0].height * k, D = L.map(i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }), a = D[0], m = D[1], out = new Uint8Array(w * h * 4), hw = w >> 1, hh = h >> 1, tint = new Uint8Array(hw * hh);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; out[o] = a[i]; out[o + 1] = a[i + 1]; out[o + 2] = a[i + 2]; out[o + 3] = m[i]; }
      for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) { const i = (y * 2 * w + x * 2) * 4 + 1; tint[(hh - 1 - y) * hw + x] = (m[i] + m[i + 4] + m[i + w * 4] + m[i + w * 4 + 4]) >> 2; }
      return { data: out, w, h, tint, hw, hh }; })();
  }
  /* if the pictures can't be loaded, plain figures stand in, so the ground is never empty */
  function standIn() { const w = 512, h = 510, d = new Uint8Array(w * h * 4), tint = new Uint8Array(w * h), cw = w / COLS, ch = h / ROWS; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const px = (x % cw) / cw * W - W / 2, py = (y % ch) / ch * H + LOW, sit = Math.floor(x / cw) % 4 === 0, t = sit ? 1.22 : 1.62, head = Math.hypot(px, py - t) < .11, body = Math.abs(px) < .22 && py < t - .13, i = (y * w + x) * 4; d[i] = head ? 190 : 150; d[i + 1] = head ? 140 : 150; d[i + 2] = head ? 110 : 150; d[i + 3] = head || body ? 255 : 0; tint[y * w + x] = body ? 255 : 0; } return { data: d, w, h, tint, hw: w, hh: h }; }

  const VERT = `
    attribute vec3 aP; attribute vec4 aQ; attribute vec4 aR; /* aQ: person, chance, light, tint. aR: always standing, team, staff, height */
    uniform float uTime, uCalm; uniform vec2 uEx; uniform vec3 uTint[13]; varying vec2 vU; varying vec3 vC; varying vec4 vL;
    #include <common>\n#include <fog_pars_vertex>
    void main() {
      float who = floor(aQ.x * 255. + .5), r1 = aQ.y, r2 = fract(r1 * 57.31 + who * .173), r3 = fract(r1 * 131.7 + who * .371); int ti = int(aQ.w * 255. + .5);
      float ang = atan(aP.z, aP.x), roll = sin(ang * 3. - uTime * 1.25) * .5 + sin(ang * 7. + uTime * .7 + aP.y * .12) * .3;
      float ex = mix(uEx.x, uEx.y, aR.y); ex = clamp(ex * (1. + .35 * roll * uCalm), 0., 1.);
      float fidget = step(.985, fract(r3 + uTime * .013)) * .8;                               /* now and then somebody gets up */
      float up = max(max(smoothstep(r2 * .8, r2 * .8 + .14, ex), aR.x * step(r2, .93)), fidget) * (1. - aR.z);
      float beat = fract(uTime * (.32 + .3 * r2) + r1 * 7.), pose = 0.;
      if (up > .5) pose = ex > .42 + r3 * .4 ? (beat < .62 ? 2. : 3.) : (ex > .2 + r3 * .5 && beat < .3 ? 3. : 1.);
      float cell = aR.z > .5 ? 152. + who : who * 4. + pose, top = aR.z > .5 ? .86 : pose < .5 ? .57 : pose < 1.5 ? .75 : 1.;
      vec2 c = vec2(mod(cell, 16.), floor(cell / 16.)); float flip = r3 > .5 ? 1. : -1.; vec2 q = position.xy; q.y *= top;
      vU = vec2((c.x + .5 + q.x * flip * .985) / 16., 1. - (c.y + 1. - q.y * .992 - .004) / 10.);
      vec3 to = cameraPosition - aP; vec3 right = normalize(vec3(to.z, 0., -to.x) + 1e-5); float s = .93 + aR.w * .15;
      float rise = pose < .5 ? up * .7 : (up - 1.) * .5, hop = up * ex * abs(sin(uTime * (4.6 + r2 * 1.6) + r1 * 6.28)) * .11 * uCalm;
      float lean = (sin(uTime * (.5 + r2 * .5) + r1 * 6.28) * .022 + up * ex * sin(uTime * (2. + r3) + r1 * 9.) * .05 * uCalm) * q.y;
      vec3 p = aP + right * (q.x * ${W.toFixed(4)} * s + lean) + vec3(0., ${LOW} * s + q.y * ${H.toFixed(4)} * s + rise + hop, 0.);
      vC = uTint[ti]; vL = vec4(vec3(aQ.z * 1.5 * (.55 + .75 * r3)), q.y); vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const FRAG = `
    uniform sampler2D uMap, uMask; uniform vec3 uLight, uLow; varying vec2 vU; varying vec3 vC; varying vec4 vL;
    #include <common>\n#include <fog_pars_fragment>
    void main() { vec4 t = texture2D(uMap, vU); if (t.a < .42) discard; float m = texture2D(uMask, vU).r; vec3 c = t.rgb * t.rgb * (t.rgb * .35 + .65);
      float l = dot(c, vec3(.3, .55, .15)); c = mix(c, vC * (l * 2.1 + .02), m); c *= vL.rgb * mix(uLow, uLight, smoothstep(-.1, .42, vL.a));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>
    }`;

  /* tints: { home:[c1, c2], away:[c1, c2] }. light and low: colour of the light on heads and down between the rows */
  function make({ blocks, tints, light, low, quality = 2, sheet, phones = 0, seed = 5 }) {
    const r = FA.pitch.rng(seed * 31 + 7), pic = sheet || standIn(), map = new T.DataTexture(pic.data, pic.w, pic.h, T.RGBAFormat); map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
    const mask = new T.DataTexture(pic.tint, pic.hw, pic.hh, T.RedFormat); mask.unpackAlignment = 1; mask.magFilter = T.LinearFilter; mask.minFilter = T.LinearMipmapLinearFilter; mask.generateMipmaps = true; mask.needsUpdate = true;
    const lin = c => new T.Color(c), dim = (c, a) => { const q = lin(c), l = Math.max(q.r, q.g, q.b), g = q.r * .3 + q.g * .59 + q.b * .11; if (l < .05) q.addScalar(.02); return q.lerp(new T.Color(g, g, g), .18).multiplyScalar(a); };
    const cols = [dim(tints.home[0], 1), dim(tints.home[1], .9), lin('#d9dcdd'), dim(tints.away[0], 1), dim(tints.away[1], .9), lin('#ff7a1a'), lin('#d8f02a'), lin('#1f9a55'), lin('#1b2436'), lin('#5b626b'), lin('#16181b'), lin('#8a7a63'), lin('#6c2430')];
    const U = { uMap: { value: map }, uMask: { value: mask }, uTime: { value: 0 }, uCalm: { value: 1 }, uEx: { value: new T.Vector2() }, uTint: { value: cols }, uLight: { value: new T.Color(...light) }, uLow: { value: new T.Color(...low) } };
    const mat = new T.ShaderMaterial({ uniforms: Object.assign(U, T.UniformsUtils.clone(T.UniformsLib.fog)), fog: true, vertexShader: VERT, fragmentShader: FRAG }), group = new T.Group(); group.name = 'crowd'; let count = 0;
    const quad = new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), dot = [];
    for (const seats of blocks) { const n = seats.length; if (!n) continue; count += n; const P = new Float32Array(n * 3), Q = new Uint8Array(n * 4), R = new Uint8Array(n * 4), b = new T.Box3(), v = new T.Vector3(); let last = -1;
      for (let i = 0; i < n; i++) { const s = seats[i]; P[i * 3] = s.x; P[i * 3 + 1] = s.y; P[i * 3 + 2] = s.z; b.expandByPoint(v.set(s.x, s.y, s.z)); const staff = { steward: 1, photo: 4, medic: 7 }[s.who] || 0, away = s.who === 'away';
        let p = Math.floor(r() * FANS); if (p === last) p = (p + 7) % FANS; last = p; const k = r(); let t = k < .50 ? 0 : k < .58 ? 1 : k < .62 ? 2 : 8 + Math.floor(r() * 5); if (t < 2 && away) t += 3; if (s.who === 'bench') { p = 15 + Math.floor(r() * 13); t = 8; }
        if (staff) { p = staff === 1 ? Math.floor(r() * 3) : staff === 4 ? 3 + Math.floor(r() * 4) : 7; t = staff === 1 ? 6 : staff === 7 ? 7 : 10; }
        Q[i * 4] = p; Q[i * 4 + 1] = r() * 255; Q[i * 4 + 2] = Math.min(255, s.light * 170); Q[i * 4 + 3] = t; R[i * 4] = (s.stand || 0) * 255; R[i * 4 + 1] = away ? 255 : 0; R[i * 4 + 2] = staff ? 255 : 0; R[i * 4 + 3] = r() * 255; if (phones && !staff && s.who !== 'bench' && r() < phones) dot.push(s.x, s.y + 1.05, s.z, r()); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new T.InstancedBufferAttribute(P, 3)); g.setAttribute('aQ', new T.InstancedBufferAttribute(Q, 4, true)); g.setAttribute('aR', new T.InstancedBufferAttribute(R, 4, true)); g.instanceCount = n;
      g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += 2.5; const m = new T.Mesh(g, mat); m.name = 'crowd part'; group.add(m); }
    /* phone lights: tiny, warm-white, each fading slowly in and out on its own */
    let pm = null; if (dot.length) { const g = new T.BufferGeometry(), k = dot.length / 4, P = new Float32Array(k * 3), A = new Float32Array(k); for (let i = 0; i < k; i++) { P.set(dot.slice(i * 4, i * 4 + 3), i * 3); A[i] = dot[i * 4 + 3]; } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aA', new T.BufferAttribute(A, 1));
      pm = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: U.uTime, uDot: { value: 900 } }, vertexShader: 'attribute float aA; uniform float uTime, uDot; varying float vA; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); m.z += .5; gl_Position = projectionMatrix * m; float s = uDot * .16 * projectionMatrix[1][1] / -m.z; gl_PointSize = clamp(s, 1.6, 16.); float w = sin(uTime * (.22 + aA * .3) + aA * 40.); vA = smoothstep(.15, .8, w) * (.45 + .4 * fract(aA * 13.)) * min(1., s * .7); }', fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .96, .88) * (exp(-d * d * 5.) - .007), vA); }' })); pm.name = 'phones'; pm.frustumCulled = false; pm.onBeforeRender = rn => { pm.material.uniforms.uDot.value = rn.domElement.height; }; group.add(pm); }
    const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; U.uCalm.value = calm ? .25 : 1; let h = .08, a = .08;
    return { group, count, update(dt, st) { U.uTime.value = (U.uTime.value + dt) % 10000; const e = st && st.excite || 0, s = st ? st.side : null, own = s === 0 || s === 1; // the celebrating side rises, the other stays down
        const H1 = own ? (s === 0 ? e : e * .12) : e * .42, A1 = own ? (s === 1 ? e : e * .12) : e * .42, k = 1 - Math.exp(-dt * 2.6); h += (H1 - h) * (H1 > h ? k * 1.5 : k * .5); a += (A1 - a) * (A1 > a ? k * 1.5 : k * .5); U.uEx.value.set(h, a); },
      dispose() { group.traverse(o => o.geometry && o.geometry.dispose()); mat.dispose(); map.dispose(); mask.dispose(); if (pm) pm.material.dispose(); } };
  }
  FA.crowd = { load, make };
})(typeof window !== 'undefined' ? window : globalThis);
