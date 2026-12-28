/* The pitch, its lines, the goals and nets, the corner flags, real blades of grass for close-ups, and the match ball.
   Used by stadium.js:  const p = FA.pitch.make({ quality, seed, look, tint }); p.group; p.update(dt, camera, state); p.net(goal, hit); p.dispose() */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, T = root.THREE;
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* smooth noise that repeats every n cells, so pictures made from it can be tiled */
  function tileNoise(n, r) {
    const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const i = (a % n + n) % n, j = (b % n + n) % n, k = (i + 1) % n, l = (j + 1) % n;
      return (g[j * n + i] * (1 - u) + g[j * n + k] * u) * (1 - v) + (g[l * n + i] * (1 - u) + g[l * n + k] * u) * v; };
  }
  /* picture of grass from straight above. Red = how bright each blade is, green and blue = which way it leans, alpha = patches and clumps */
  function grassPicture(size, r) {
    const h = new Float32Array(size * size).fill(.12), k = size / 512, N = 15000;
    for (let i = 0; i < N; i++) { // each blade is a short tapering stroke, later ones on top
      const x = r() * size, y = r() * size, a = r() * 6.283, L = (9 + r() * 17) * k, w = (.7 + r() * .9) * k, top = .3 + .7 * r() * (.35 + .65 * i / N), dx = Math.cos(a), dy = Math.sin(a), st = Math.ceil(L * 1.5);
      for (let q = 0; q <= st; q++) { const t = q / st, px = x + dx * L * t, py = y + dy * L * t, hw = Math.max(.5, w * (1 - t * .75)), v = top * (.45 + .55 * t);
        for (let s = -hw; s <= hw; s += .7) { const X = Math.round(px - dy * s + size * 2) % size, Y = Math.round(py + dx * s + size * 2) % size, j = Y * size + X; h[j] = h[j] * .25 + v * .75 * (1 - .3 * Math.abs(s) / hw) + .05; } } }
    const d = new Uint8Array(size * size * 4), n1 = tileNoise(6, r), n2 = tileNoise(17, r), n3 = tileNoise(43, r); let sum = 0; for (const v of h) sum += v; const mean = sum / h.length;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, l = h[y * size + (x + size - 1) % size], q = h[y * size + (x + 1) % size], u = h[(y + size - 1) % size * size + x], b = h[(y + 1) % size * size + x], X = x / size, Y = y / size;
      d[i * 4] = Math.min(255, h[i] / mean * 118); d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + (l - q) * 190)); d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + (u - b) * 190)); d[i * 4 + 3] = 255 * (n1(X * 6, Y * 6) * .45 + n2(X * 17, Y * 17) * .33 + n3(X * 43, Y * 43) * .22); }
    const t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  }

  /* shared by the ground and by the 3D blades, so that they always match: lines, mowing, wear and colour at a place on the pitch */
  const GLSL = `
    uniform sampler2D uGrass; uniform vec3 uDeep, uTip, uDry, uSoil; uniform float uStripe, uShade, uGlowB; uniform vec4 uSun;
    float ln(float d, float aa) { float w = .06; return clamp(.5 - (abs(d) - w) / max(aa, .002), 0., 1.) * min(1., .22 + .14 / max(aa, .002)); }
    /* how much white paint there is at p (metres from the centre spot); f = size of one screen dot on the ground */
    float paint(vec2 p, vec2 f) {
      vec2 a = abs(p); float g = 52.5 - a.x, m = 0.; vec2 s = vec2(g - 11., a.y); float rs = length(s), rc = length(a), lf = max(f.x, f.y);
      if (a.x > 53. || a.y > 34.5) return 0.;
      float inY = step(a.y, 34.), inX = step(a.x, 52.5);
      m = max(ln(a.x - 52.44, f.x) * inY, ln(a.y - 33.94, f.y) * inX);
      m = max(m, ln(a.x, f.x) * inY);
      m = max(m, ln(rc - 9.09, dot(a / max(rc, .01), f)));
      m = max(m, clamp(.5 - (rc - .12) / lf, 0., 1.));
      m = max(m, ln(g - 16.44, f.x) * step(a.y, 20.16)); m = max(m, ln(a.y - 20.10, f.y) * step(g, 16.5) * step(0., g));
      m = max(m, ln(g - 5.44, f.x) * step(a.y, 9.16)); m = max(m, ln(a.y - 9.10, f.y) * step(g, 5.5) * step(0., g));
      m = max(m, clamp(.5 - (rs - .12) / lf, 0., 1.));
      m = max(m, ln(rs - 9.09, dot(abs(s) / max(rs, .01), f)) * step(16.5, g));
      vec2 c = vec2(52.5, 34.) - a; m = max(m, ln(length(c) - .94, lf) * step(0., min(c.x, c.y)));
      return m;
    }
    /* tired grass: goalmouths, penalty spots, the centre and the assistant referees' paths */
    float worn(vec2 p) { vec2 a = abs(p); float g = 52.5 - a.x; return max(max(.86 * exp(-(g - 1.6) * (g - 1.6) / 7. - a.y * a.y / 11.), .5 * exp(-((g - 11.) * (g - 11.) + a.y * a.y) / 1.6)), max(.45 * exp(-dot(a, a) / 7.), .4 * exp(-(a.y - 34.7) * (a.y - 34.7) * 3.) * step(a.x, 52.))); }
    /* mowing: each band's blades lean one way. Seen along the lean they shine, seen against it they look dark; it swaps as the camera moves */
    float band(float x, float w, float aa) { float t = abs(fract(x / (2. * w)) - .5) * 2. - .5; return clamp(t * 2. * w / max(.10, aa * 1.2), -1., 1.); }
    float mown(vec2 p, vec3 V, vec2 f, float wob) {
      float on = step(abs(p.x), 56.) * step(abs(p.y), 36.8);
      float a = band(p.x + 2.625 + wob * .05, 5.25, f.x), b = band(p.y + 2.8333 + wob * .05, 5.6667, f.y);
      vec2 v = V.xz; return on * uStripe * (a * v.y + b * v.x * .8 + .16 * a + .13 * b);
    }`;

  /* the ground itself: one flat sheet, everything on it worked out per dot of the screen so that it is sharp from any height */
  function ground(o, tex, U) {
    const g = new T.PlaneGeometry(o.hx * 2, o.hz * 2); g.rotateX(-Math.PI / 2); const m = new T.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; vec2 gN;${GLSL}`)
        .replace('#include <map_fragment>', `
          vec2 p = vW.xz, f = fwidth(p) + 1e-4; vec3 V = cameraPosition - vW; float far = length(V); V /= far;
          vec4 big = texture2D(uGrass, p * .021), mid = texture2D(uGrass, mat2(.8, .6, -.6, .8) * p * .131), near = texture2D(uGrass, p * .62), tiny = texture2D(uGrass, mat2(.6, -.8, .8, .6) * p * 1.9);
          float clump = big.a * .55 + mid.a * .45, close = smoothstep(26., 5., far);
          float blade = mix(near.r, mix(near.r, tiny.r, .62), close) / .463, on = step(abs(p.x), 58.) * step(abs(p.y), 39.);
          float w = clamp(worn(p) * (1.7 * mid.a + .55 * near.a - .32), 0., 1.) * on;
          float stripe = mown(p, V, f, (mid.a - .5) * 2.) * (1. - .7 * w);
          vec3 c = mix(uDeep, uTip, clamp(.40 + (blade - 1.) * .75 + (clump - .5) * .55 + stripe * .42 - close * .05, 0., 1.4));
          c = mix(c, uDry * (.62 + .38 * blade), clamp(w * .85 + (big.a - .56) * .55, 0., .8)); c = mix(c, uSoil * (.5 + .5 * blade), smoothstep(.62, 1.05, w + near.a * .3) * .75);
          c *= (1. + stripe * .30) * (.90 + .22 * mid.a) * (.93 + .16 * big.r / .463 * .9);
          float wp = paint(p + (mid.rg - .5) * .016, f); c = mix(c, vec3(.80, .83, .79) * (.72 + .28 * min(1.25, blade)), wp * (.93 - .30 * smoothstep(.9, .2, blade) * close - .35 * w));
          /* outside the grass: a dark rubber surround, with the technical areas marked on it */
          vec3 r = vec3(.030, .036, .042) * (.75 + .5 * tiny.a) * (.8 + .4 * mid.a); c = mix(r, c, on);
          vec2 q = abs(vec2(abs(p.x) - 13.5, p.y - 37.9)); float box = max(q.x - 8., q.y - 1.6), dash = step(.35, fract((p.x + p.y) * .8)); c = mix(c, vec3(.7), clamp(.5 - (abs(box) - .035) / max(f.x, f.y), 0., 1.) * dash * .8);
          c *= 1. - uShade * smoothstep(20., 66., length(p * vec2(.8, 1.15)));
          gN = ((near.gb - .5) * .55 + (tiny.gb - .5) * .9 * close) * on * (1. - .5 * wp);
          totalEmissiveRadiance += c * uGlowB * (exp(-max(0., 38.7 + p.y) * .8) * step(abs(p.x), 54.) + exp(-max(0., 58.2 - abs(p.x)) * .8) * step(abs(p.y), 34.)); diffuseColor.rgb = c;`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz);');
      /* in the day the roof's shadow lies along one side */
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= mix(1., smoothstep(-.8, .8, dot(vW.xz, uSun.xy) + uSun.z), uSun.w);'); };
    const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'pitch'; return mesh;
  }

  /* real blades near a low camera. A small patch of tufts that wraps round as the camera moves, so nothing is ever created during play */
  function blades(q, r, U) {
    const tufts = [1700, 2600, 3300][q], per = 7, R = [2.3, 2.7, 3.0][q], P = [], C = [], I = [];
    for (let b = 0; b < per; b++) { const a = r() * 6.283, d = .02 + r() * .085, x = Math.cos(b * 2.4) * d, z = Math.sin(b * 2.4) * d, w = .0024 + r() * .0016, h = .017 + r() * .009, l = .008 + r() * .016, ca = Math.cos(a), sa = Math.sin(a), n = P.length / 3;
      for (const [s, t] of [[-1, 0], [1, 0], [-.75, .55], [.75, .55], [0, 1]]) { P.push(x + ca * w * s + sa * l * t * t, h * t, z - sa * w * s + ca * l * t * t); C.push(t, .72 + r() * .1 + b / per * .5); }
      I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
    const g = new T.InstancedBufferGeometry(), at = new Float32Array(tufts * 4); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aT', new T.Float32BufferAttribute(C, 2)); g.setIndex(I);
    for (let i = 0; i < tufts; i++) at.set([r(), r(), r() * 6.283, .75 + r() * .55], i * 4); g.setAttribute('aI', new T.InstancedBufferAttribute(at, 4)); g.instanceCount = tufts;
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide }), u = { uMid: { value: new T.Vector3() }, uSize: { value: R * 2 }, uNear: { value: 0 }, uTime: U.uTime };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aT; attribute vec4 aI; uniform vec3 uMid; uniform float uSize, uNear, uTime; varying vec3 vC; varying float vT;${GLSL}`)
        .replace('#include <begin_vertex>', `vec2 c = (fract(aI.xy - uMid.xz / uSize) - .5) * uSize + uMid.xz; float cs = cos(aI.z), sn = sin(aI.z); vec3 transformed = position; transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz;
          vec2 q = (c - uMid.xz) / (uSize * .5); float fade = smoothstep(1., .55, length(q)); vec4 big = textureLod(uGrass, c * .021, 2.), mid = textureLod(uGrass, mat2(.8, .6, -.6, .8) * c * .131, 2.); float w = clamp(worn(c) * (1.7 * mid.a + .55 * mid.r - .32), 0., 1.);
          float on = step(abs(c.x), 58.) * step(abs(c.y), 39.), grow = aI.w * fade * uNear * on * (1. - .8 * w); transformed *= vec3(1.15, grow, 1.15) * step(.02, grow);
          transformed.xz += (sin(uTime * 1.7 + c * 2.3) * .0022 + vec2(.004, .002) * band(c.x + 2.625, 5.25, .01)) * aT.x * aT.x; transformed.xz += c;
          vec3 V = normalize(cameraPosition - vec3(c.x, 0., c.y)); float st = mown(c, V, vec2(.01), (mid.a - .5) * 2.); vC = mix(uDeep, uTip, clamp(.34 + ((big.a * .55 + mid.a * .45) - .5) * .55 + st * .42 + (aT.y - 1.) * .5, 0., 1.4)); vC = mix(vC, uDry, clamp(w * .85 + (big.a - .56) * .55, 0., .8)); vC *= 1. + st * .3;
          vC = mix(vC, vec3(.78, .81, .77), paint(c, vec2(.02)) * .9) * (1. - uShade * smoothstep(20., 66., length(c * vec2(.8, 1.15)))); vT = aT.x;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vT;').replace('#include <map_fragment>', 'diffuseColor.rgb = vC * mix(.66, 1.28, vT);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);'); };
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'blades'; const dir = new T.Vector3();
    return { mesh, update(cam) { // the patch sits just in front of the camera, and only grows when the camera is low
      cam.getWorldDirection(dir); const y = cam.position.y, k = Math.hypot(dir.x, dir.z) || 1, zoom = Math.min(1, 38 / (cam.fov || 38)), on = Math.max(0, Math.min(1, (2.6 - y) / 1.2)); mesh.visible = on > 0; if (!on) return; const d = Math.min(R * .8 + y * .9, y / Math.max(.05, -dir.y) || 9) * Math.max(1, zoom); u.uNear.value = on; u.uMid.value.set(cam.position.x + dir.x / k * d, 0, cam.position.z + dir.z / k * d); } };
  }

  /* joins simple shapes that share one material into a single mesh, each with its own colour */
  function join(list) {
    let n = 0, ni = 0; for (const [g] of list) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new (n > 65535 ? Uint32Array : Uint16Array)(ni), c = new T.Color(); let a = 0, b = 0;
    for (const [g, col] of list) { const k = g.attributes.position.count; P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); c.set(col); for (let i = 0; i < k; i++) c.toArray(C, (a + i) * 3); const ix = g.index ? g.index.array : null, m = ix ? ix.length : k; for (let i = 0; i < m; i++) I[b + i] = a + (ix ? ix[i] : i); a += k; b += m; g.dispose(); }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('color', new T.BufferAttribute(C, 3)); o.setIndex(new T.BufferAttribute(I, 1)); return o;
  }
  const _u = new T.Vector3(0, 1, 0);
  /* a round bar from a to b */
  function bar(a, b, r, seg = 12) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(_u, d.clone().normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; }
  function box(x, y, z, w, h, d) { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }

  /* both goals' posts, bars and rear supports, and the corner poles, as one mesh */
  function frames(q) {
    const L = [], W = 3.72, H = 2.5, s = q ? 16 : 10;
    for (const k of [-1, 1]) { const x = 52.5 * k + .06 * k; for (const z of [-W, W]) { L.push([bar([x, 0, z], [x, H, z], .06, s), '#f4f6f5']); const b = new T.SphereGeometry(.06, s, 6); b.translate(x, H, z); L.push([b, '#f4f6f5']); L.push([bar([x + 3.1 * k, 0, z * 1.04], [x + 3.1 * k, 2.75, z * 1.04], .024, 6), '#3a4247']); L.push([bar([x + 3.1 * k, 2.72, z * 1.04], [x + 1.95 * k, 2.42, z], .006, 4), '#c8cdd0']); }
      L.push([bar([x, H, -W], [x, H, W], .06, s), '#f4f6f5']); L.push([bar([x + 1.98 * k, .03, -W], [x + 1.98 * k, .03, W], .025, 6), '#cfd4d6']); for (const z of [-W, W]) L.push([bar([x, .03, z], [x + 1.98 * k, .03, z], .025, 6), '#cfd4d6']); }
    for (const x of [-52.5, 52.5]) for (const z of [-34, 34]) L.push([bar([x, 0, z], [x, 1.55, z], .016, 6), '#f2f4ee']);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: 0, envMapIntensity: 1 }), mesh = new T.Mesh(join(L), m); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'goals'; return mesh;
  }

  /* one goal's net: a hanging sheet over the top and back and one at each side. The cords are drawn by the shader; the hits move the points */
  function net(side, q, U) {
    const P = [], G = [], F = [], I = [], W = 3.70, H = 2.47, D = 1.98, nu = [26, 40, 52][q], nv = [16, 24, 32][q], ns = [8, 12, 16][q], x0 = 52.56 * side;
    const sheet = (n, m, f) => { const a = P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) f(i / n, j / m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = a + j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } };
    const put = (x, y, z, u, v, free) => { P.push(x0 + x * side, y, z); G.push(u, v); F.push(free); };
    const top = 1.85, len = top + H + .15;
    sheet(nu, nv, (u, v) => { const z = (u * 2 - 1) * W, s = v * len, edge = Math.min(1, Math.min(u, 1 - u) * 7); let x, y; const c = Math.sin(Math.PI * u) ** .6; // sags along the top, turns a soft corner, and hangs with a little slack
      if (s < top) { const t = s / top; x = t * (D - .12); y = H - .05 * t - .10 * Math.sin(Math.PI * t) * c; } else { const t = (s - top) / (len - top); x = D - .12 + .12 * Math.min(1, t * 3) + .05 * Math.sin(Math.PI * t) * c; y = (H - .05) * (1 - t) + .01; }
      put(x, y, z, z, s, edge * Math.min(1, v * 6) * Math.min(1, (1 - v) * 9)); });
    for (const k of [-1, 1]) sheet(ns, nv >> 1, (u, v) => { const x = u * D, y = (H - .05 * u - .06 * Math.sin(Math.PI * u) * (v > .5 ? v * 2 - 1 : 0)) * v; put(x, y, k * (W + .04 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)), x, y, Math.min(1, Math.min(u, 1 - u) * 5) * Math.min(1, Math.min(v, 1 - v) * 6)); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G, 2)); g.setAttribute('aFree', new T.Float32BufferAttribute(F, 1)); g.setIndex(I);
    const u = { uTime: U.uTime, uNetLight: U.uNetLight, uHit: { value: [new T.Vector4(0, 0, 0, 99), new T.Vector4(0, 0, 0, 99)] }, uPush: { value: [new T.Vector3(), new T.Vector3()] }, uOut: { value: side } };
    const m = new T.ShaderMaterial({ uniforms: Object.assign(u, T.UniformsUtils.clone(T.UniformsLib.fog)), fog: true, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `
      attribute float aFree; uniform float uTime, uOut; uniform vec4 uHit[2]; uniform vec3 uPush[2]; varying vec2 vU; varying float vS; varying vec3 vV;
      #include <common>\n#include <fog_pars_vertex>
      void main() { vec3 p = position; vU = uv; float s = 0.;
        p += aFree * vec3(uOut * sin(uTime * 1.1 + position.z * 1.3 + position.y * 2.) * .010, sin(uTime * .9 + position.z * 2.1) * .006, sin(uTime * 1.3 + position.y * 3.) * .006);
        for (int i = 0; i < 2; i++) { float t = uHit[i].w; if (t < 6.) { float d = distance(position, uHit[i].xyz), b = exp(-d * d * 1.25), k = smoothstep(0., .09, t) * (exp(-t * 1.7) * .86 + .14 * exp(-t * .5)) * (1. + .22 * sin(t * 15. - 1.) * exp(-t * 2.4));
            p += uPush[i] * b * k * aFree; float w = sin(d * 7.5 - t * 21.) * exp(-t * 2.3) * exp(-d * .45) * smoothstep(0., .1, t) * smoothstep(t * 9. + .4, t * 9. - .2, d); p += normalize(uPush[i] + 1e-4) * w * length(uPush[i]) * .30 * aFree; s += b * k; } }
        vS = s; vec4 mvPosition = modelViewMatrix * vec4(p, 1.); vV = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `
      uniform vec3 uNetLight; varying vec2 vU; varying float vS; varying vec3 vV;
      #include <common>\n#include <fog_pars_fragment>
      float cord(float x, float f) { float d = abs(fract(x / .12 + .5) - .5) * .12, w = .0034; return clamp(.5 + (w - d) / f, 0., 1.) * min(1., 1.5 * w * 2. / f + step(f, w)); }
      void main() { vec2 f = fwidth(vU) + 1e-5; float a = cord(vU.x, f.x), b = cord(vU.y, f.y), k = 1. - (1. - min(1., a)) * (1. - min(1., b)); if (k < .01) discard;
        gl_FragColor = vec4(uNetLight * (1. + .12 * vS), min(1., k * 1.02));
        #include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>
      }` });
    const mesh = new T.Mesh(g, m); mesh.name = 'net'; mesh.renderOrder = 3; let turn = 0; g.computeBoundingSphere(); g.boundingSphere.radius += 1;
    return { mesh, step(dt) { u.uHit.value[0].w += dt; u.uHit.value[1].w += dt; }, hit(h) { const i = turn++ % 2, v = Math.hypot(h.vx || 0, h.vy || 0, h.vz || 0) || 1, k = Math.min(.72, .10 + v * .026) / v; u.uHit.value[i].set(h.x, Math.max(.1, h.y), h.z, 0); u.uPush.value[i].set((h.vx || 0) * k, (h.vy || 0) * k * .6, (h.vz || 0) * k); } };
  }

  /* four corner flags in the club's colour, moving in a light wind */
  function flags(U, colour) {
    const P = [], N = [], G = [], I = []; for (const x of [-52.5, 52.5]) for (const z of [-34, 34]) { const a = P.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 8; i++) { P.push(x + .016 + i / 8 * .46, 1.53 - j / 4 * .34, z); N.push(0, 0, 1); G.push(i / 8, x + z); } for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const k = a + j * 9 + i; I.push(k, k + 9, k + 1, k + 1, k + 9, k + 10); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G, 2)); g.setIndex(I);
    const m = new T.MeshLambertMaterial({ color: colour, side: T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <beginnormal_vertex>', 'float fw = uv.x * 5.5 - uTime * 6. + uv.y; vec3 objectNormal = normalize(vec3(-cos(fw) * .5 * uv.x, 0., 1.));').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += sin(fw) * .07 * uv.x; transformed.y -= uv.x * uv.x * .06 + .02 * uv.x * sin(uTime * 2.3 + uv.y);'); };
    const mesh = new T.Mesh(g, m); mesh.name = 'flags'; return mesh;
  }

  /* floodlights on four sides give each player four faint shadows. The strongest is the real one; these soft ones are the other three, plus the dark spot under the boots */
  function softShadows(max) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const a = new T.InstancedBufferAttribute(new Float32Array(max * 4 * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('aS', a); g.instanceCount = 0;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 aS; varying vec3 vP; void main() { float L = abs(aS.w), c = cos(aS.z), s = sin(aS.z), r = L > 1. ? .36 : L; vec2 q = L > 1. ? vec2(position.x * L - .1, position.z * r * (.75 + .5 * position.x)) : vec2(position.x * 2. - 1., position.z) * r; vP = vec3(position.x, position.z, L); gl_Position = projectionMatrix * viewMatrix * vec4(aS.x + c * q.x - s * q.y, .006, aS.y + s * q.x + c * q.y, 1.); }',
      fragmentShader: 'varying vec3 vP; void main() { float a = vP.z > 1. ? .20 * (1. - smoothstep(.15, 1., abs(vP.y))) * (1. - smoothstep(.2, 1., vP.x)) : .42 * (1. - smoothstep(.1, 1., length(vec2(vP.x * 2. - 1., vP.y)))); gl_FragColor = vec4(0., .01, .0, a); }' });
    const mesh = new T.Mesh(g, m), A = a.array, dirs = [2.2, -2.5, .75]; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'soft shadows';
    return { mesh, set(list, night) { let n = 0; if (list) for (let i = 0; i < list.length && i < max; i++) { const p = list[i]; if (!p || p.off) continue; const lift = Math.min(1, (p.y || 0) * .8); A[n * 4] = p.x; A[n * 4 + 1] = p.z; A[n * 4 + 2] = 0; A[n * 4 + 3] = .42 + lift * .2; n++; if (night) for (let k = 0; k < 3; k++) { A[n * 4] = p.x + Math.cos(dirs[k]) * lift; A[n * 4 + 1] = p.z + Math.sin(dirs[k]) * lift; A[n * 4 + 2] = dirs[k]; A[n * 4 + 3] = 1.9 + k * .25; n++; } } g.instanceCount = n; mesh.visible = n > 0; a.needsUpdate = n > 0; } };
  }

  /* the match ball: twelve swirling three-armed panels in white and ink with a volt-green edge. Colour, bumps and shine are worked out point by point on the sphere */
  function ball(q) {
    const W = [512, 768, 1024][q], H = W / 2, col = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4), h = new Float32Array(W * H), rou = new Uint8Array(W * H * 4), gr = (1 + Math.sqrt(5)) / 2, C = [];
    for (const a of [-1, 1]) for (const b of [-gr, gr]) C.push([0, a, b], [a, b, 0], [b, 0, a]); for (const c of C) { const l = Math.hypot(...c); c[0] /= l; c[1] /= l; c[2] /= l; }
    const E = C.map(c => { const u = Math.abs(c[1]) < .9 ? [c[2], 0, -c[0]] : [1, 0, 0], l = Math.hypot(...u); u[0] /= l; u[2] /= l; const d = u[0] * c[0] + u[1] * c[1] + u[2] * c[2]; for (let i = 0; i < 3; i++) u[i] -= c[i] * d; const m = Math.hypot(...u); for (let i = 0; i < 3; i++) u[i] /= m; return [u, [c[1] * u[2] - c[2] * u[1], c[2] * u[0] - c[0] * u[2], c[0] * u[1] - c[1] * u[0]]]; });
    const st = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const th = y / (H - 1) * Math.PI, ph = x / W * 2 * Math.PI, sx = -Math.cos(ph) * Math.sin(th), sy = Math.cos(th), sz = Math.sin(ph) * Math.sin(th); let b1 = -2, b2 = -2, k = 0;
      for (let i = 0; i < 12; i++) { const c = C[i]; let d = c[0] * sx + c[1] * sy + c[2] * sz; if (d > .55) { const [u, v] = E[i], a = Math.atan2(v[0] * sx + v[1] * sy + v[2] * sz, u[0] * sx + u[1] * sy + u[2] * sz); d += .030 * Math.sin(5 * a + 9 * (1 - d)) * st(1, .8, d); } if (d > b1) { b2 = b1; b1 = d; k = i; } else if (d > b2) b2 = d; }
      const i = y * W + x, seam = (b1 - b2) / .62, r = Math.acos(Math.min(1, b1)), c = C[k], [u, v] = E[k], a = Math.atan2(v[0] * sx + v[1] * sy + v[2] * sz, u[0] * sx + u[1] * sy + u[2] * sz), arm = Math.cos(3 * (a + r * 2.6) + k * 2.1);
      const groove = 1 - st(.012, .05, seam), wide = .02 + .62 * st(.02, .5, r) ; let ink = st(wide, wide + .05, arm) * st(.60, .55, r) * st(.05, .09, seam), volt = st(wide - .26, wide - .21, arm) * st(.60, .56, r) * st(.05, .09, seam) * st(.17, .2, r) - ink; volt = Math.max(0, volt); if (r < .075) { ink = st(.075, .068, r); volt = 0; }
      const flip = k % 4 === 1, pr = [[.030, .035, .06], [.10, .13, .55]][flip ? 1 : 0], dirt = .97; let R = .90 * dirt, G = .915 * dirt, B = .93 * dirt; const mx = (t, q) => { R += (q[0] - R) * t; G += (q[1] - G) * t; B += (q[2] - B) * t; }; mx(ink, pr); mx(volt, [.62, .95, .10]); mx(groove * .72, [.16, .17, .19]);
      const s = z => 255 * Math.pow(Math.max(0, Math.min(1, z)), 1 / 2.2); col[i * 4] = s(R * R); col[i * 4 + 1] = s(G * G); col[i * 4 + 2] = s(B * B); col[i * 4 + 3] = 255; rou[i * 4] = 255; rou[i * 4 + 1] = 255 * (.42 + .3 * groove - .12 * (ink + volt)); rou[i * 4 + 2] = 0; rou[i * 4 + 3] = 255;
      const e = 150, gx = Math.sin(sx * e) * Math.sin(sy * e) * Math.sin(sz * e); h[i] = -groove * 1.5 + st(.05, .3, seam) * .5 + gx * .11 * (1 - groove) + (ink + volt) * .06; }
    const kx = W / 512 * 1.6; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, sn = Math.max(.12, Math.sin(y / (H - 1) * Math.PI)), dx = (h[y * W + (x + W - 1) % W] - h[y * W + (x + 1) % W]) * kx / sn, dy = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) * kx, l = Math.hypot(dx, dy, 1); nor[i * 4] = 127.5 + 127.5 * dx / l; nor[i * 4 + 1] = 127.5 + 127.5 * dy / l; nor[i * 4 + 2] = 127.5 + 127.5 / l; nor[i * 4 + 3] = 255; }
    const tx = (d, srgb) => { const f = new Uint8Array(d.length); for (let y = 0; y < H; y++) f.set(d.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4); const t = new T.DataTexture(f, W, H, T.RGBAFormat); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
    const m = new T.MeshStandardMaterial({ map: tx(col, true), normalMap: tx(nor), roughnessMap: tx(rou), roughness: 1, metalness: 0, normalScale: new T.Vector2(.7, .7) }), mesh = new T.Mesh(new T.SphereGeometry(.11, [24, 36, 48][q], [16, 24, 32][q]), m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'ball'; mesh.position.y = .11; return mesh;
  }

  /* everything together. look: the colours and light for the time of day (from stadium.js) */
  function make({ quality = 2, seed = 7, look, colour = '#c8ff2e', hx = 62.4, hz = 43.4 }) {
    const r = rng(seed * 77 + 5), tex = grassPicture(quality ? 512 : 256, r), group = new T.Group(), U = { uGrass: { value: tex }, uDeep: { value: new T.Color(...look.deep) }, uTip: { value: new T.Color(...look.tip) }, uDry: { value: new T.Color(...look.dry) }, uSoil: { value: new T.Color(...look.soil) }, uStripe: { value: look.stripe }, uShade: { value: look.shade }, uSun: { value: new T.Vector4(...look.sunEdge) }, uGlowB: { value: look.night ? 1.1 : 0 }, uTime: { value: 0 }, uNetLight: { value: new T.Color(...look.net) } };
    const g = ground({ hx, hz }, tex, U), b = blades(quality, r, U), f = frames(quality), nets = [net(-1, quality, U), net(1, quality, U)], fl = flags(U, colour), sh = softShadows(26); group.add(g, b.mesh, f, nets[0].mesh, nets[1].mesh, fl, sh.mesh); group.name = 'pitch';
    const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return { group, blades: b.mesh, update(dt, cam, st) { U.uTime.value = (U.uTime.value + dt * (calm ? .4 : 1)) % 6283.185; nets[0].step(dt); nets[1].step(dt); if (cam) b.update(cam); sh.set(st && st.players, look.night); }, net(i, h) { nets[i ? 1 : 0].hit(h); }, dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); tex.dispose(); } };
  }
  FA.pitch = { make, ball, join, bar, box, rng, tileNoise };
})(typeof window !== 'undefined' ? window : globalThis);
