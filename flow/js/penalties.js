/* The penalty shootout, and ST.kit: the on-screen things both games share (score, banners, pause, the Flow strip, target pictures). */
(function () {
'use strict';
const T = THREE, ST = window.ST, E = () => ST.engine, L = ST.look, R = () => ST.rules;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, f) => a + (b - a) * f, smooth = f => { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); };
const hudBox = () => document.getElementById('hud');

/* ======================================================= shared by both games */
const K = ST.kit = {};
K.V = V; K.clamp = clamp; K.lerp = lerp; K.smooth = smooth;
const el = K.el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; (parent || hudBox()).append(e); return e; };
/* a tap on a button works on finger down, needs no canvas, and can't fire twice */
K.tap = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(e); }); b.addEventListener('click', e => { if (e.detail === 0) fn(e); }); return b; };
K.snd = (name, o) => { const s = ST.sound; s && s.play && s.play(name, o); };
/** the crowd's "whhhuuuoooaa", loudest in `secs`, when the ball gets there */
K.whoa = (secs, v) => { const s = ST.sound; s && s.whoa && s.whoa(secs, v); };
K.crowd = v => { const s = ST.sound; s && s.crowd && s.crowd(v); };
K.music = v => { const s = ST.sound; s && s.music && s.music(v); };
K.flowSound = (id, what) => { const s = ST.sound; s && s.flow && s.flow(id, what); };
K.stopLoop = () => { const s = ST.sound; s && s.stopLoop && s.stopLoop(); };
/* little things to remember between games: which hints have been understood, which side the buttons are on, which awakenings have been seen */
const KEY = 'spacetime.play.1'; let prefs = null;
K.prefs = () => { if (!prefs) { try { prefs = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!prefs || typeof prefs !== 'object') prefs = {}; for (const k of ['knows', 'seen']) if (!prefs[k] || typeof prefs[k] !== 'object') prefs[k] = {}; } return prefs; };
K.savePrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} };
K.knows = k => !!K.prefs().knows[k];
K.learn = k => { if (!K.knows(k)) { prefs.knows[k] = 1; K.savePrefs(); } };
/** which goalie plays for Team Nana, 'robot' or 'alien' */
/** what your team wears today, and a line saying who is at home */
K.rival = r => { r = typeof r === 'string' ? ST.rival[r] : r || ST.RIVALS[0]; return r.squad || !ST.lineup ? r : ST.lineup(r, ST.save && ST.save.sides ? ST.save.sides().them : 'alien'); };       // a team that hasn't been told who turns up brings whoever you chose to play against
K.kit = () => ST.save && ST.save.kit ? ST.save.kit() : ST.NANA.kit;
K.fixture = () => { if (!(ST.save && ST.save.sides)) return ''; const { us, them, home } = ST.save.sides(), n = ST.SIDE; return home ? `${n[us]} at home to ${n[them]}` : `${n[us]} away to ${n[them]}`; };
K.goalie = () => ST.save && ST.save.goalie ? ST.save.goalie() : 'robot';
/** makes every shader a scene will need, hidden things too, so nothing stutters the first time it shows. ids = the Flows that may turn up */
K.warm = (scene, camera, ids) => { try { E().renderer.compile(scene, camera); if (ST.fx && ST.fx.warm) for (const id of ids) if (id) ST.fx.warm(id); if (ST.sound && ST.sound.warm) for (const id of ids) if (id) ST.sound.warm(id); } catch (e) {} };
/** who you are: your player, its stars and your Flow (the first game lends Cosmic) */
K.me = () => { const m = ST.save && ST.save.me ? ST.save.me() : {}; return { alien: ST.alien[m.alien] ? m.alien : 'zoom', flow: ST.flow[m.flow] ? m.flow : 'cosmic', stars: m.stars || 1, flowStars: m.flowStars || 1 }; };

/** the two brightest colours of a Flow, so its lettering can be read on anything */
const bright = {}; K.ink2 = id => { if (bright[id]) return bright[id]; const l = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .55 + (n & 255) * .15; }, c = ST.flow[id].c.filter(x => l(x) > 80).sort((a, b) => l(a) - l(b)); return bright[id] = c.length > 1 ? [c[0], c[c.length - 1]] : [c[0] || '#ffffff', '#ffffff']; };
/** big lettering. o: { sub, color, color2, secs, size 'big'|'mid' } */
K.banner = (box, text, o = {}) => { if (box.now) box.now.remove(); const b = box.now = el('div', `banner ${o.size || 'big'}`, box); b.style.setProperty('--c', o.color || '#fff'); b.style.setProperty('--c2', o.color2 || o.color || '#fff'); const longest = Math.max(...text.split(/\n/).map(x => x.length));
  const w = el('div', 'words', b); w.style.setProperty('--n', Math.max(5, longest)); for (const line of text.split('\n')) el('b', '', w, line); if (o.sub) el('i', '', b, o.sub); box.left = o.secs || 1.4; return b; };
K.bannerTick = (box, real) => { if (box.now && (box.left -= real) <= 0) { const b = box.now; box.now = null; b.classList.add('gone'); setTimeout(() => b.remove(), 260); } };
/** manga speed lines bursting out from a place on the screen (px), for goals and great saves */
K.lines = (at, color) => { if (E().reduced) return; const n = el('div', 'lines'); n.style.setProperty('--x', at.x.toFixed() + 'px'); n.style.setProperty('--y', at.y.toFixed() + 'px'); n.style.setProperty('--c', color || '#fff'); setTimeout(() => n.remove(), 620); };
/** one short line of help. Same words twice in a row do nothing */
K.hint = (box, text) => { if (box.said === text) return; box.said = text; box.textContent = text || ''; box.classList.toggle('on', !!text); };
/** black ink sweeps across the screen; fn runs while it is covered */
K.wipe = fn => { const w = el('div', 'wipe'); if (E().reduced) { fn(); w.remove(); return; } let t = 0; return { step(real) { t += real; if (fn && t >= .17) { const f = fn; fn = null; f(); } if (t >= .46) { w.remove(); return true; } return false; }, node: w }; };

/** pause button and menu. o: { onPause, onResume, onLeave, hand:true shows the left/right buttons switch } */
K.pause = o => { const b = K.tap(el('button', 'pause'), () => api.open()); b.setAttribute('aria-label', 'Pause'); el('span', '', b); let m = null;
  const api = { isOpen: () => !!m, open() { if (m) return; o.onPause && o.onPause(); K.snd('click'); m = el('div', 'pausebox'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Paused'); const c = el('div', 'slab', m); el('h2', '', c, 'PAUSED');
      const go = K.tap(el('button', 'btn hot', c), () => { api.close(); o.onResume && o.onResume(); }); el('span', '', go, 'Carry on');
      if (o.hand) { const h = K.tap(el('button', 'btn dark small', c), () => { K.prefs().left = !K.prefs().left; K.savePrefs(); say(); o.hand(); }), s = el('span', '', h), say = () => { s.textContent = 'Buttons: ' + (K.prefs().left ? 'left side' : 'right side'); }; say(); }
      const lv = K.tap(el('button', 'btn dark small', c), () => { if (sure) { api.close(); o.onLeave(); } else { sure = true; ls.textContent = 'Tap again to leave'; } }), ls = el('span', '', lv, 'Leave game'); let sure = false; el('p', '', c, 'Leaving costs nothing.'); },
    close() { if (m) { m.remove(); m = null; } }, button: b }; return api; };

/** the Flow strip: emblem, name and meter, which turns into the AWAKEN button when it's full */
K.flowStrip = (parent, id, onAwaken) => { const f = ST.flow[id], b = el('button', 'flow', parent); b.style.setProperty('--c', f.c[0]); b.style.setProperty('--c2', f.c[1]); b.style.setProperty('--c3', f.c[2]);
  const cv = el('canvas', '', b); cv.width = cv.height = 96; if (ST.flowIcon) ST.flowIcon(cv.getContext('2d'), id, 48, 48, 84); const tx = el('span', 'txt', b), nm = el('b', '', tx, f.name.toUpperCase()), st = el('i', '', tx), bar = el('span', 'fill', b), wd = el('strong', '', b, f.word); let was = '';
  K.tap(b, () => { if (b.classList.contains('full')) onAwaken(); });
  return { node: b, /** mode 'fill'|'full'|'on'|'rest' */ set(mode, pct, text) { pct = Math.round(pct); b.disabled = mode !== 'full'; const now = mode + pct + text; if (now === was) return; was = now; b.className = 'flow ' + mode; bar.style.transform = `scaleX(${pct / 100})`; st.textContent = text; b.setAttribute('aria-label', mode === 'full' ? 'Awaken ' + f.name : `${f.name} ${text}`); } }; };

/** pictures drawn on a see-through square in the 3D world: 0 target, 1 tapped here, 2 foreseen, 3 lock-on, 4 black hole, 5 shock ring, 6 player ring, 7 the arrow over your player's head, 8 a chevron on the grass */
K.sight = (kind, size, color, color2 = '#ffffff') => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: kind === 4 || kind === 6 || kind === 8, side: T.DoubleSide, uniforms: { t: { value: 0 }, p: { value: 0 }, a: { value: 1 }, c: { value: new T.Color(color) }, c2: { value: new T.Color(color2) } }, defines: { KIND: kind },
  vertexShader: 'varying vec2 q; void main(){ q = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 q; uniform float t,p,a; uniform vec3 c,c2; const vec3 INK = vec3(.07,.04,.11);
   float ring(float r,float R,float w){ float e = fwidth(r)*1.2; return 1.-smoothstep(w,w+e,abs(r-R)); }
   void main(){ float r = length(q), g = atan(q.x,q.y), e = fwidth(r)*1.2; vec3 col = INK; float o = 0.;
   #if KIND == 0
     o = ring(r,.62,.1); float fill = step((g/6.28318+.5), p); float w = ring(r,.62,.055); col = mix(INK, mix(vec3(1.), c, fill), w);
     float cr = max(step(abs(q.x),.035)*step(abs(q.y),.2), step(abs(q.y),.035)*step(abs(q.x),.2)), ci = max(step(abs(q.x),.075)*step(abs(q.y),.24), step(abs(q.y),.075)*step(abs(q.x),.24)); o = max(o, ci); col = mix(col, vec3(1.), cr);
     float gl = (1.-smoothstep(.3,.62,r))*.22; if (o < .01) { o = gl; col = c; }
   #elif KIND == 1
     float R = .82-.42*min(1.,t*5.); o = max(ring(r,R,.09), 1.-smoothstep(.16,.16+e,r)); col = mix(INK, c, max(ring(r,R,.05), 1.-smoothstep(.1,.1+e,r))); float d = (1.-smoothstep(.0,R,r))*.25; if (o < .01) { o = d; col = c; }
   #elif KIND == 2
     float eye = max(abs(q.y)-.42*(1.-q.x*q.x*1.6), abs(q.x)-.76); float ln = 1.-smoothstep(.04,.04+e,abs(eye)); float ir = 1.-smoothstep(.2,.2+e,r), pu = 1.-smoothstep(.09,.09+e,r); float ds = ring(r,.88,.035)*step(.5,fract(g*1.91+t*.6));
     o = max(max(1.-smoothstep(.08,.08+e,abs(eye)), max(ir,ds)), step(eye,0.)*.35); col = mix(INK, c, max(max(ln,ds), ir*(1.-pu))); if (o < .36) col = c;
   #elif KIND == 3
     float s = sin(t*1.4)*.12, k = cos(s), l = sin(s); vec2 z = mat2(k,-l,l,k)*q; vec2 n = abs(z); float P = .6+.08*sin(t*9.); float bx = max(n.x,n.y); float br = step(P*.55, min(n.x,n.y))*step(abs(bx-P),.09)*step(bx,P+.09), bi = step(P*.62, min(n.x,n.y))*step(abs(bx-P),.045);
     float dot_ = 1.-smoothstep(.09,.09+e,r), di = 1.-smoothstep(.05,.05+e,r), hl = ring(r,.3,.05), hi = ring(r,.3,.022); o = max(max(br,dot_),hl); col = mix(INK, c, max(max(bi,di),hi));
   #elif KIND == 4
     float sw = sin(g*3.-t*9.+r*16.)*.5+.5; float disc = 1.-smoothstep(.36,.36+e,r); float halo = smoothstep(1.,.36,r); o = max(disc, halo*(.35+.65*sw)); col = mix(mix(c, c2, sw*smoothstep(.75,.4,r)), vec3(0.), disc); col = mix(col, c2, ring(r,.385,.02));
   #elif KIND == 7
     float ax = abs(q.x)*1.15; o = step(ax,q.y+.75)*step(q.y,.55); col = mix(INK, c, step(ax,q.y+.45)*step(q.y,.38));
   #elif KIND == 8
     float cx = -q.y+abs(q.x)*.75; float k8 = step(abs(cx-.25),.34)*step(abs(q.x),.8), k9 = step(abs(cx-.25),.21)*step(abs(q.x),.68); o = k8; col = mix(INK, c, k9);
   #elif KIND == 5
     float w2 = .1*(1.-p)+.02; o = ring(r,p*.92,w2)*(1.-p*p); col = mix(c, c2, ring(r,p*.92,w2*.4));
   #else
     float w3 = ring(r,.72,.075); o = ring(r,.72,.125); col = mix(INK, c, w3); float fl = (1.-smoothstep(.2,.72,r))*.25; if (o < .01) { o = fl; col = c; }
   #endif
     if (o*a < .01) discard; gl_FragColor = vec4(col, o*a);
   #include <colorspace_fragment>
   }` });
  const q = new T.Mesh(new T.PlaneGeometry(size, size), m); q.renderOrder = kind === 4 || kind === 8 ? 2 : 20; q.frustumCulled = false; q.visible = false; q.u = m.uniforms; return q; };

/** throws away everything in a scene that this game made itself */
K.dispose = o => { if (!o) return; o.traverse(x => { if (x.geometry) x.geometry.dispose(); const ms = x.material ? (Array.isArray(x.material) ? x.material : [x.material]) : []; for (const m of ms) if (!x.userData.shadow) { if (m.map) m.map.dispose(); m.dispose(); } if (x.isInstancedMesh) x.dispose(); }); o.removeFromParent(); };

/** the celebration chooser: the seven plus the player's own. done(id or null) */
K.celebs = (alien, done) => { const own = ST.alien[alien].celeb, p = el('div', 'celebs'), last = K.prefs().celeb; el('h2', '', p, 'CELEBRATE!'); const g = el('div', 'grid', p); let picked = false;
  const pick = id => { if (picked) return; picked = true; K.snd('click'); if (id) { K.prefs().celeb = id; K.savePrefs(); } p.remove(); done(id); };
  for (const c of [own, ...ST.CELEBS]) { const b = K.tap(el('button', 'btn' + (c === own ? ' own' : '') + (c.id === last ? ' last' : ''), g), () => pick(c.id)); el('span', '', b, c.name); }
  const s = K.tap(el('button', 'skip', p), () => pick(null)); el('span', '', s, 'Skip'); return { pick, node: p }; };

/** dots and score at the top. rows: [{ name, key }] */
K.strip = rows => { const s = el('div', 'score pens'); const out = rows.map(r => { const w = el('div', 'row', s); el('b', '', w, r.name); const d = el('span', 'dots', w); return { d: Array.from({ length: 5 }, () => el('i', '', d)), n: el('em', '', w, '0'), was: '' }; });
  return { node: s, /** list of true/false kicks, the number to show, and whether the next dot should glow */ set(i, list, n, now, flip) { const o = out[i], from = Math.max(0, Math.floor((list.length - (now ? 0 : 1)) / 5)) * 5, key = list.join() + n + now; if (o.was === key) return; o.was = key; o.d.forEach((e, j) => { const v = list[from + j]; e.className = v === undefined ? (now && from + j === list.length ? 'now' : '') : (flip ? !v : v) ? 'yes' : 'no'; }); if (o.n.textContent !== String(n)) { o.n.textContent = n; o.n.classList.remove('pop'); void o.n.offsetWidth; o.n.classList.add('pop'); } } }; };

/* ======================================================= penalties */
/* camera places: where it stands, where it looks. The kicker, the ball and the goal all fit an upright phone */
const NARROW = .215, SCENE = .212, FLAT = .172, DROP = 56, GX = () => ST.GOAL.w / 2, GY = () => ST.GOAL.h;       // NARROW, SCENE, FLAT = half of what the lens takes in: across an upright phone, the same for scenes, and down a sideways one. NARROW goes with standing close, so the kicker stays big although the goal is wide. DROP = how far above the fingertip the target sits, px
const lying = () => E().w > E().h, HOME = () => lying() ? [-1.2, 3.7, 25, 0, .5, 0] : [-.8, 2.85, 18.1, 0, .72, 0];
const plane = new T.Plane(new T.Vector3(0, 0, 1), 0), tmp = V(), tmp2 = V(), at = { x: 0, y: 0, z: 0 };
const P = ST.scenes.penalties = { scene: null, camera: null };
let G = null;

const buildGloves = () => { const g = new T.Group(), parts = []; const add = (geo, x, y, z, sx, sy, sz, rz = 0) => { geo.scale(sx, sy, sz); geo.rotateZ(rz); geo.translate(x, y, z); parts.push(geo); };
  add(new T.SphereGeometry(.3, 16, 12), 0, 0, 0, 1, 1.05, .5); for (let i = 0; i < 4; i++) add(new T.CapsuleGeometry(.085, .2, 4, 10), -.2 + i * .135, .36 - Math.abs(i - 1.4) * .05, 0, 1, 1, .9, (1.5 - i) * .1); add(new T.CapsuleGeometry(.085, .16, 4, 10), .3, .06, 0, 1, 1, .9, -.9); add(new T.CylinderGeometry(.21, .25, .2, 16), 0, -.34, 0, 1, 1, .6);
  const geo = L.merge(parts); for (const s of [-1, 1]) { const m = new T.Mesh(geo, L.toon(0xffcf3a, { emissive: 0x5a3400 })); m.scale.x = -s; m.position.x = s * .36; m.rotation.z = s * -.15; L.ink(m, .03); g.add(m); } g.visible = false; return g; };
const buildIce = () => { const parts = []; for (let i = 0; i < 11; i++) { const h = .45 + (i * 37 % 10) / 11, c = new T.ConeGeometry(.13 + (i % 3) * .05, h, 5); c.translate(0, h / 2, 0); c.rotateZ((i % 2 ? 1 : -1) * (.1 + (i % 4) * .09)); c.translate(-.95 + i * .19, 0, (i % 3 - 1) * .16 + .12); parts.push(c); } const m = new T.Mesh(L.merge(parts), L.toon(0xc8f4ff, { transparent: true, opacity: .82, emissive: 0x2a6a90 })); L.ink(m, .012, 0x2a6a9a); m.visible = false; return m; };
/* a pale, glowing, see-through copy of your goalie for Phantom Flow. It keeps its outline so it stands out from the purple smoke */
const buildGhost = () => { const r = ST.makeKeeper(K.goalie(), { body: '#e6d8ff', dark: '#8a5aff', glow: '#ffffff' }, { low: true }); r.root.traverse(o => { if (o.userData.shadow) { o.visible = false; return; } if (!o.material || o.userData.ink) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { m.transparent = true; m.opacity = .62; if (m.emissive) { m.emissive.set('#7a4aff'); m.emissiveIntensity = .55; } } }); r.root.visible = false; return r; };

/* the lens. On a sideways phone the score and the bar have the left side to themselves, and the goal, zoomed in, has the rest. u = 1 for that view, 0 for scenes with somebody in the middle (celebrating, awakening) */
const lens = u => { const w = E().w, h = E().h, c = P.camera, sb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sb')) || 0; P.u = u; if (w <= h) u = 0; c.aspect = w / h; c.zoom = G && P.u ? G.zoom : 1; c.fov = 2 * Math.atan(w > h ? lerp(.36, FLAT, u) : Math.max(lerp(SCENE, NARROW, P.u) / c.aspect, .36)) * 57.29578;
  if (sb || u) c.setViewOffset(w, h, -w * .155 * u, sb * .75, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); };       // lifts the picture clear of the phone's home bar
/* a little zoom in and out on an upright phone: close while you wait, back a touch while you aim so both corners show, in for the run-up and the save. Never while you have to tap somewhere in the goal */
const CLOSE = { run: 1.13, fly: 1.05, out: 1.08 }, zoomTo = () => lying() || E().reduced ? 1 : G.phase === 'aim' ? G.drag ? 1 : 1.1 : CLOSE[G.phase] || 1;
const moveZoom = real => { const z = zoomTo(); if (Math.abs(G.zoom - z) < .0005) return false; G.zoom += (z - G.zoom) * (1 - Math.exp(-real * (G.drag ? 9 : z < G.zoom ? 5 : 2.6))); if (Math.abs(G.zoom - z) < .001) G.zoom = z; if (P.u) { P.camera.zoom = G.zoom; P.camera.updateProjectionMatrix(); } return true; };
const SCENES = ['intro', 'awaken', 'pick', 'celeb', 'end'], view = () => SCENES.includes(G.phase) ? 0 : 1;
P.resize = () => { if (!P.camera) return; lens(G ? view() : 0); if (G && G.still) cut(HOME()); };

/* moves the camera towards a place; k is how briskly. cut = jump there */
const cam = (to, k = 3.5) => { G.camTo = to; G.camK = k; G.still = false; };
const cut = to => { G.camTo = to; const c = G.cam; for (let i = 0; i < 6; i++) c[i] = to[i]; };
/* a jolt: the picture jumps towards the goal and springs back, for the moment something is hit */
const jolt = a => { if (!E().reduced) G.jolt = Math.max(G.jolt, a); };
/* where it stands while a ball flies to x: off to the side the ball isn't, so the kicker's back never covers it. The goal still fills the width */
const wide = () => G.info.alien === 'stretch' && G.phase[0] !== 'r' ? 1 : 0;      // the robot kicker is broad, so the camera goes further round it
const flyCam = x => lying() ? [x < -.4 ? -1.9 - wide() : 1.1 + wide(), 3.7, 24.8, x * .05, .5, 0] : [x < -.4 ? -1.7 - wide() * .9 : .95 + wide() * 1.15, 3.1, 17.85, x * .05, .85, 0];
/* a goal: ball, beaten goalie and cheering kicker all in one picture. A save: high over the kicker's head, close enough to enjoy the stretch */
const goalCam = (x, gx) => [x < -.4 ? -1.5 - wide() * .7 : .8 + wide() * .9, 4, lying() ? 24 : 16, (x + gx) * .08 + x * .12, lying() ? .8 : 1.1, 0], saveCam = x => lying() ? [x * .3, 4.4, 22, x * .24, 1.05, 0] : [x * .3, 4.4, 14.1, x * .36, 1.15, 0];
/* a rare player's really special goal: the cameras of film.js take over from the run-up until just after the ball is in */
const filmNow = () => { const ph = G.phase, k = G.kick, c = P.camera, b = G.ball.position; if (ph === 'run') ST.film.runCam(c, clamp(G.t / (G.limit - .8), 0, 1), G.me, b); else if (ph === 'fly' || ph === 'out' && G.t < .75) ST.film.shotCam(c, ph === 'fly' ? G.t / G.flight : 1 + G.t * .5, b, k.end, 0); else { G.film = null; ST.film.bars(false); c.up.set(0, 1, 0); lens(view()); return; }
  { const q = G.me.root.position, near = Math.hypot(q.x - c.position.x, q.z - c.position.z) < 2.3; G.me.root.visible = ph === 'run' || !near; } };
const moveCam = real => { const u = view(); if (P.u !== u) lens(E().w <= E().h || G.phase !== 'aim' && G.phase !== 'ready' && G.phase !== 'intro' || Math.abs(P.u - u) < .004 ? u : P.u + (u - P.u) * (1 - Math.exp(-real * 5))); const c = G.cam, t = G.camTo, k = E().reduced ? 1 - Math.exp(-real * Math.min(G.camK, 4)) : 1 - Math.exp(-real * G.camK); for (let i = 0; i < 6; i++) c[i] += (t[i] - c[i]) * k; if (G.jolt > .002) G.jolt *= Math.exp(-real * 9); else G.jolt = 0; const j = G.jolt / (c[2] || 1); P.camera.position.set(c[0] + (c[3] - c[0]) * j, c[1] + (c[4] - c[1]) * j, c[2] + (c[5] - c[2]) * j); P.camera.lookAt(c[3], c[4], c[5]); };

P.enter = (o = {}) => { const rival = K.rival(o.rival), mode = ['full', 'kick', 'keep'].includes(o.mode) ? o.mode : 'full', me = K.me(), scene = P.scene = new T.Scene(), camera = P.camera = new T.PerspectiveCamera(42, E().w / E().h, .1, 260); P.resize(E().w, E().h);
  G = { rival, mode, info: me, me: null, fromMatch: !!o.fromMatch, carry: o.carry || o.stats || null, rnd: o.rnd || Math.random, scene, phase: '', t: 0, mine: [], theirs: [], streak: 0, meter: 0, on: 0, rest: 0, cam: HOME(), camTo: HOME(), camK: 4, zoom: 1, jolt: 0, stat: { goals: 0, saves: 0, fireGoals: 0, cornerGoals: 0, awakenings: 0 }, taps: [], drag: null, free: false, vel: V(), paused: false, wipes: [], auras: [], trail: null, over: false, rivalKicks: 0, retaken: false, fast: 1, late: [] };
  L.light(scene); G.stadium = ST.makeStadium('penalty', { rival }); scene.add(G.stadium.group);
  G.ball = L.ball(); G.me = ST.makePlayer(me.alien, { kit: K.kit(), num: 7 }); G.theirBot = ST.makeKeeper(rival.goalie, rival.robot, {}); G.myBot = ST.makeKeeper(K.goalie(), ST.NANA.robot, {}); G.theirBot.zaps = rival.goalie === 'alien'; G.myBot.zaps = K.goalie() === 'alien'; G.theirBot.zapColor = rival.robot.glow; G.myBot.zapColor = ST.NANA.robot.glow; G.them = ST.makePlayer(rival.kicker, { kit: rival.kit, num: 9 }); scene.add(G.ball, G.me.root, G.theirBot.root, G.myBot.root, G.them.root);
  /* the drawn helpers */
  G.target = K.sight(0, 1.75, '#ffe14a'); G.tapped = [K.sight(1, 2, '#5af0ff'), K.sight(1, 2, '#c6ff4a')]; G.eye = K.sight(2, 2.1, ST.flow.vision.c[0]); G.lock = K.sight(3, 1.75, '#ff3a3a'); G.hole = K.sight(4, 3.2, ST.flow.eclipse.c[0], '#ffb080'); G.ring = K.sight(5, 7.5, '#ff6a10', '#ffe27a'); scene.add(G.target, ...G.tapped, G.eye, G.lock, G.hole, G.ring);
  G.dots = new T.InstancedMesh(new T.SphereGeometry(.055, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), 16); G.dots.frustumCulled = false; G.dots.visible = false; L.ink(G.dots, .02); scene.add(G.dots);
  if (me.flow === 'golden') scene.add(G.gloves = buildGloves()); scene.add(G.ice = buildIce());
  if (me.flow === 'phantom') { G.ghosts = [L.ball(), L.ball()]; for (const g of G.ghosts) { g.visible = false; scene.add(g); } if (mode !== 'kick') { G.ghostBot = buildGhost(); scene.add(G.ghostBot.root); } }
  ST.fx && ST.fx.use && ST.fx.use(scene, camera);
  /* on screen */
  const hud = G.hud = {}; hud.strip = K.strip(mode === 'full' ? [{ name: ST.NANA.name }, { name: rival.name }] : mode === 'kick' ? [{ name: ST.NANA.name }] : [{ name: 'Saves' }]);
  hud.grav = el('div', 'grav'); hud.shout = el('div', 'shouts'); hud.hint = el('div', 'hint tip'); hud.finger = el('div', 'finger'); hud.you = el('div', 'you'); hud.you.textContent = 'You'; hud.foot = el('div', 'foot'); hud.bar = el('div', 'bar', hud.foot); hud.zones = el('div', 'zones', hud.bar); hud.mark = el('div', 'mark', hud.bar);
  hud.flow = K.flowStrip(hud.foot, me.flow, awaken); hud.pause = K.pause({ onPause() { G.paused = true; stopDrag(); }, onResume() { G.paused = false; }, onLeave() { if (strip().over) { G.paused = false; leave(); return; } ST.ui && ST.ui.home ? ST.ui.home() : ST.start && ST.start(); } });
  G.meter = R().meter.start(R().stats({ alien: me.alien, stars: me.stars, phase: 'kick' })); G.pstats = null;
  K.music('game'); K.crowd(.35); strip(); showFlow(); intro(); K.warm(scene, camera, [me.flow, mode === 'kick' ? null : rival.flow]); };

P.exit = () => { if (!G) return; if (G.film) ST.film.bars(false); for (const a of G.auras) a.a.stop(); G.trail && G.trail.stop(); G.cine && G.cine.skip && G.cine.skip(); K.stopLoop(); ST.fx && ST.fx.weather && ST.fx.weather(null); for (const a of [G.me, G.them, G.myBot, G.theirBot, G.ghostBot]) if (a) { a.root.removeFromParent(); a.dispose(); }
  G.stadium.group.removeFromParent(); G.stadium.dispose(); for (const x of [G.ball, G.target, ...G.tapped, G.eye, G.lock, G.hole, G.ring, G.dots, G.gloves, G.ice, ...(G.ghosts || [])]) K.dispose(x); E().scale = 1; G = null; P.scene = null; P.camera = null; };

/* ---- helpers ---- */
const phase = p => { G.phase = p; G.t = 0; };
const say = (t, o) => K.banner(G.hud.shout, t, o);
const tint = id => { const c = K.ink2(id); return { color: c[0], color2: c[1] }; };
const tip = t => K.hint(G.hud.hint, t);
const behind = () => G.theirs.filter(Boolean).length > G.mine.filter(Boolean).length;
const stats = ph => R().stats({ alien: G.info.alien, stars: G.info.stars, flowStars: G.info.flowStars, flow: flowNow(), phase: ph, streak: G.streak, behind: G.mode === 'full' && behind(), first: ph === 'kick' && !G.mine.length, last: ph === 'kick' && R().mustScore({ mode: G.mode, me: G.mine, them: G.theirs }) });
const flowNow = () => G.on > 0 ? G.info.flow : null;
const strip = () => { const s = R().shootout({ mode: G.mode, me: G.mine, them: G.theirs }), h = G.hud.strip; if (G.mode === 'keep') h.set(0, G.theirs, s.meGoals, s.turn === 'them', true); else { h.set(0, G.mine, s.meGoals, s.turn === 'me'); if (G.mode === 'full') h.set(1, G.theirs, s.themGoals, s.turn === 'them'); } return s; };
const showFlow = () => { const f = G.hud.flow; if (G.on > 0) f.set('on', G.on / G.onMax * 100, G.on === 1 ? 'last turn' : G.on + ' turns left'); else if (G.rest > 0) f.set('rest', 0, 'resting'); else if (G.meter >= 100) f.set('full', 100, 'AWAKEN'); else f.set('fill', G.meter, Math.round(G.meter) + '%'); };
const face = (a, f) => a.face && a.face(f);
const show = (...who) => { for (const a of [G.me, G.them, G.myBot, G.theirBot]) a.root.visible = who.includes(a); if (G.ghostBot) G.ghostBot.root.visible = false; };
const setAura = who => { for (const a of G.auras) { a.a.stop(); a.who.flow && a.who.flow(null); } G.auras.length = 0; if (who) for (const [w, id] of who) { if (!id) continue; w.flow && w.flow(id); if (ST.fx && ST.fx.aura) G.auras.push({ who: w, a: ST.fx.aura(w, id, { power: 1 }) }); } };
const weather = id => { if (G.sky === id) return; G.sky = id; ST.fx && ST.fx.weather && ST.fx.weather(id); if (id) K.flowSound(id, 'loop'); else K.stopLoop(); };
const setTrail = (id, size) => { if (G.trail) { G.trail.stop(); G.trail = null; } if (id && ST.fx && ST.fx.trail) G.trail = ST.fx.trail(G.ball, id, { size, kind: 'ball' }); };
const burst = (v, kind, o) => ST.fx && ST.fx.burst && ST.fx.burst(v, kind, o);
const spot = () => { G.free = G.held = false; G.ball.visible = true; G.ball.position.set(0, ST.BALL_R, 9); G.ball.rotation.set(0, 0, 0); setTrail(null); G.vel.set(0, 0, 0); };
const parked = (a, yaw) => { const s = ST.kickerStart(G.ball.position); a.root.position.set(s.x, 0, s.z); a.root.rotation.set(0, yaw, 0); a.look(null); };
const tidy = () => { finger(false); G.after = null; for (const q of [G.target, ...G.tapped, G.eye, G.lock, G.hole, G.ring, G.dots, G.ice]) q.visible = false; if (G.gloves) G.gloves.visible = false; if (G.ghosts) for (const g of G.ghosts) g.visible = false; if (G.ghostBot) G.ghostBot.root.visible = false; G.hud.bar.classList.remove('on'); G.hud.grav.classList.remove('on'); G.fast = 1; G.zapped = G.breath = G.netted = false; G.bang = null; if (G.dimmed) { G.dimmed = false; G.stadium.dim && G.stadium.dim(0); } };
/* swaps the picture while ink covers the screen */
const wipe = fn => { const w = K.wipe(() => G && fn()); if (w) G.wipes.push(w); };
const next = () => { phase('wipe'); tip(null); wipe(() => { const s = strip(); if (s.over) finish(s); else if (s.turn === 'me') toAim(); else toReady(); }); };

/* ---- the opening ---- */
const intro = () => { show(G.me, G.theirBot); spot(); G.theirBot.root.position.set(0, 0, 0); G.theirBot.root.rotation.y = 0; if (G.mode === 'keep') show(G.them, G.myBot); const a = G.mode === 'keep' ? G.them : G.me; parked(a, Math.PI); a.play('wait'); (G.mode === 'keep' ? G.myBot : G.theirBot).idle(); phase('intro'); G.introCam = 0;
  cut([2.1, 1.1, 5.6, 0, 1.9, 0]); cam([-1.7, 1.5, 7, 0, 2, 0], .9); say(G.mode === 'full' ? 'SHOOTOUT!' : G.mode === 'kick' ? 'SCORE 3\nTO WIN!' : 'SAVE 3\nTO WIN!', { sub: G.mode === 'full' ? K.fixture() || 'against ' + G.rival.name : 'against ' + G.rival.name, secs: 2.1, size: 'mid' }); K.snd('whistle'); G.stadium.excite && G.stadium.excite(.6); };

/* ---- your kick ---- */
const toAim = (again) => { tidy(); show(G.me, G.theirBot); spot(); parked(G.me, Math.PI); G.me.play('wait'); face(G.me, 'focus'); G.me.look(tmp.set(0, 1.2, 0)); G.theirBot.root.position.set(0, 0, 0); G.theirBot.reset(); G.theirBot.idle(); G.theirBot.mood('alert'); G.drag = null; G.retaken = !!again; phase('aim'); cut(HOME()); cam(HOME()); G.still = true; setAura([[G.me, flowNow()]]); weather(flowNow()); G.pstats = stats('kick'); zones(); G.hud.bar.classList.add('on'); showFlow(); K.crowd(.35);
  const s = G.pstats, ab = ST.alien[G.info.alien].ability; if (!again && !s.trick && (s.first < 1 && !G.mine.length || s.last < 1 && R().mustScore({ mode: G.mode, me: G.mine, them: G.theirs }))) say(ab.name.toUpperCase(), { size: 'mid', color: ST.alien[G.info.alien].shot.c, color2: '#fff', secs: 1.2, sub: s.first < 1 ? 'Your first kick is special' : 'This one really matters' }); else if (!again && G.mode === 'full') say('YOUR KICK!', { size: 'mid', secs: 1, color: '#ffe14a', color2: '#fff' });
  if (s.trick === 'foresee') { G.lean = G.rnd() < .5 ? -1 : 1; G.eye.visible = true; G.eye.position.set(G.lean * GX() * .6, GY() * .44, .1); G.eye.u.t.value = 0; }
  if (s.trick === 'lockon') G.lock.visible = true; G.wait = 0; kickTip(); };
/* the very first time, a ghostly finger shows the drag */
const finger = on => { const f = G.hud.finger; f.classList.toggle('on', on); if (!on) return; const a = E().toScreen(tmp.set(0, .16, 9)), b = E().toScreen(tmp.set(1.7, 1.2, 0)); f.style.setProperty('--x0', a.x + 'px'); f.style.setProperty('--y0', a.y + 'px'); f.style.setProperty('--x1', b.x + 'px'); f.style.setProperty('--y1', b.y + DROP + 'px'); };
const kickSay = () => (G.pstats.trick === 'foresee' && !K.knows('foresee') ? 'The goalie will dive to the eye. Shoot the other way!' : !K.knows('fire') ? 'Let go in the orange for a fire shot' : null), kickTip = () => tip(!K.knows('kick') ? 'Drag from the ball to the goal' : kickSay());
/* paints the bar with this alien's own zones */
const zones = () => { const s = G.pstats, a = barAt(s.fireFrom) * 100, b = barAt(s.fireTo) * 100, c = barAt(s.over) * 100; G.hud.zones.style.background = `linear-gradient(90deg,#1f9e4c 0,#46d160 ${a}%,var(--ink) ${a}%,var(--ink) ${a + .8}%,#ff7a1a ${a + .8}%,#ffc02a ${b}%` + (b < 100 ? `,var(--ink) ${b}%,var(--ink) ${b + .8}%,#46d160 ${b + .8}%,#46d160 ${c}%,var(--ink) ${c}%,var(--ink) ${c + .8}%,#e5303d ${c + .8}%,#a01020 100%` : '') + ')'; };
const stopDrag = () => { if (G) { if (G.phase === 'aim' && !K.knows('kick')) { finger(true); kickTip(); } G.drag = null; G.target.visible = G.dots.visible = false; } };
/* turns the finger into a place in the goal. The target sits just above the fingertip */
const readAim = (d, x, y) => { const e = E(); d.sx = x; d.sy = y; x = clamp(x, 0, e.w); y = clamp(y, 0, e.h); const p = { nx: x / e.w * 2 - 1, ny: 1 - (y - DROP) / e.h * 2 }; if (!e.pick(p, plane, tmp)) return; const m = R().LIMIT, c = R().LOCK; d.aim.x = clamp(tmp.x, -m.x, m.x); d.aim.y = clamp(tmp.y, m.low, m.top);
  if (G.pstats.trick === 'lockon') { d.aim.x = (d.aim.x < 0 ? -1 : 1) * c.x; d.aim.y = d.aim.y > GY() / 2 ? c.high : c.low; } };
const shoot = () => { const d = G.drag, s = G.pstats, power = R().bar(d.held, s); G.gravity = R().gravity(G.rnd); const k = G.kick = R().kick({ aim: { x: d.aim.x, y: d.aim.y }, power, stats: s, gravity: G.gravity, level: G.rival.level, flow: flowNow(), rnd: G.rnd, lean: s.trick === 'foresee' ? G.lean : 0, retaken: G.retaken }); k.power = power; K.learn('kick'); G.film = k.outcome === 'goal' && (k.trick || k.zone === 'fire') && ST.film && ST.film.ok(G.info.alien, G.filmed || 0) ? { secs: Math.max(2.2, k.flight * 2.3) } : null; if (G.film) { G.filmed = (G.filmed || 0) + 1; ST.film.bars(true); }
  G.drag = null; G.dots.visible = false; G.target.visible = false; tip(null); G.lock.visible = false; G.hud.bar.classList.remove('on'); phase('run'); G.hud.flow.node.disabled = true; const al = ST.alien[G.info.alien], f = flowNow(), fl = f && ST.flow[f];
  if (f) say(fl.shot.toUpperCase(), { size: 'mid', ...tint(f), secs: 1.3, sub: al.name }); else if (k.zone === 'fire') say(al.shot.name.toUpperCase(), { size: 'mid', color: al.shot.c, secs: 1.2, sub: al.name });
  if (f && ST.fx && ST.fx.trail) G.run = ST.fx.trail(G.me.root, f, { kind: 'run' });
  if (k.trick === 'blackout') { G.dimmed = true; G.stadium.dim && G.stadium.dim(.92); G.theirBot.mood('dizzy'); } if (k.trick === 'command') G.theirBot.mood('sad');
  face(G.me, 'shout'); K.snd('heartbeat'); G.me.runup({ ball: G.ball.position, target: tmp2.set(k.end.x, k.end.y, 0), power, flow: f, hint: .6, onStep: step, onContact: strike }); G.limit = (G.me.runupTime ? G.me.runupTime(power, f) : 1.5) + .8; K.whoa(G.limit - .8 + (G.film ? G.film.secs : k.flight * (k.trick === 'comet' ? 1.45 : 1)) + .1); G.turn = 0; if (k.end.x < -.4 || lying()) cam(flyCam(k.end.x), 1.2); else { G.turn = (G.limit - .8) * .5; G.still = false; } };       // the kicker starts on the left, so the camera only moves right once they have run in from the edge
/* boot meets ball: everything stops for a blink, then the picture jumps */
const thump = big => { E().shake(big ? .24 : .09); jolt(big ? 1.5 : .7); if (!E().reduced) E().slowmo(.04, big ? .12 : .07); };
/* a close thing: time stretches just before the ball gets there */
const holdBreath = f => { if (!G.breath && f > .8 && f < 1) { G.breath = true; if (!E().reduced) E().slowmo(.38, .3); } };
const step = () => { K.snd('step', { v: .5 }); };
/* the alien goalie's big round hands need a little more room, or a ball that beat them looks as if they touched it */
const shy = (bot, x, y, e) => { if (!bot.zaps) return [x, y]; const dx = x - e.x, dy = y - e.y, l = Math.hypot(dx, dy); return l < .05 ? [x, y] : [x + dx / l * .2, Math.max(.2, y + dy / l * .2)]; };
/** the boot has met the ball */
const strike = () => { if (G.phase !== 'run') return; const k = G.kick, f = k.trick ? flowNow() : null, bot = G.theirBot, fire = k.zone === 'fire'; phase('fly'); G.run && (G.run.stop(), G.run = null);
  K.snd(fire || f ? 'firekick' : 'kick'); if (f) K.flowSound(f, 'shot'); burst(G.ball.position, f ? 'shot' : fire ? 'fire' : 'kick', { flow: f, color: ST.alien[G.info.alien].shot.c, scale: 1 }); for (const u of G.auras) if (u.who === G.me) u.a.power(.4); /* the glow goes into the ball, and out of its way */ setTrail(f || (fire ? ST.alien[G.info.alien].shot.c : '#ffffff'), fire || f ? .18 : .1); thump(fire || f); gravityLabel(k.gravity); cam(flyCam(k.end.x), 4);
  const T_ = G.film ? G.film.secs : k.flight * (k.trick === 'comet' ? 1.45 : 1), dive = (x, y, time, result) => bot.dive({ at: V(x, y, .1), time, result, side: x < 0 ? -1 : 1 }); G.flight = T_;
  /* his arms fly out at every shot. When he is nearly there, the fingertips arrive with the ball and stop just short of it */
  if (k.outcome === 'save') dive(k.end.x, k.end.y, T_, k.how);
  else if (k.frozen) { dive(k.end.x * .6, 1.2 + k.end.y * .3, .5, 'miss'); G.late.push({ t: .1, fn: () => { if (!G || G.phase !== 'fly') return; G.ice.visible = true; G.ice.position.copy(bot.root.position); G.ice.scale.setScalar(.01); G.stuck = true; G.iceT = G.t; K.snd('zap'); burst(tmp.set(bot.root.position.x, .4, .3), 'stars', { color: '#c8f0ff' }); } }); }
  else if (k.trick === 'blitz') G.late.push({ t: T_ * .7, fn: () => dive(k.dive.x, k.dive.y, .3, 'miss') });
  else if (k.kneel) dive(0, .3, T_ * .6, 'miss');
  else if (k.burn) dive(k.end.x, k.end.y, T_ * .94, 'punch');
  else { const [x, y] = k.late ? shy(bot, k.dive.x, k.dive.y, k.end) : [k.dive.x, k.dive.y]; dive(x, y, k.late || k.outcome === 'over' ? T_ : T_ * .92, 'miss'); }
  if (k.ghosts && G.ghosts) G.ghosts.forEach((g, i) => { g.visible = true; g.shot = { path: 'ghosts', end: k.ghosts[i], gravity: k.gravity, side: i ? 1 : -1 }; });
  if (k.trick === 'wild') bot.mood('dizzy'); };
const gravityLabel = g => { const v = ST.GRAVITY[g], n = G.hud.grav; n.textContent = v.name; n.style.setProperty('--c', v.color); n.dataset.g = g; n.classList.add('on'); G.gravT = 1.7; };

/* Marlo's trick: the ball isn't there while it hops from place to place, with a puff of smoke at each end */
const HOPS = [[.17, .27], [.43, .53], [.7, .81]], vanish = f => { const gone = HOPS.some(h => f > h[0] && f < h[1]); if (gone === !G.ball.visible) return; G.ball.visible = !gone; burst(G.ball.position, 'dust', { color: '#b48aff', scale: .8 }); };
/** where your kick ended up */
const landed = () => { G.ball.visible = true; const k = G.kick, b = G.ball.position, f = k.trick ? flowNow() : null, al = ST.alien[G.info.alien], bot = G.theirBot; phase('out'); G.stuck = false; if (G.ghosts) for (const g of G.ghosts) if (g.visible) { g.visible = false; burst(g.position, 'dust', { color: '#b48aff' }); }
  if (k.retake && k.outcome !== 'goal') { say('BY DECREE!\nAGAIN!', { size: 'mid', color: ST.flow.royal.c[1], secs: 1.5, sub: 'You take it again' }); K.snd('whistle'); G.again = true; }
  let ev; if (k.outcome === 'goal') { const fire = k.zone === 'fire' || !!f; ev = fire ? 'fire' : 'goal'; G.stat.goals++; if (fire) G.stat.fireGoals++; if (k.corner) G.stat.cornerGoals++; if (k.zone === 'fire') K.learn('fire'); G.streak++; G.mine.push(true);
    soon(bot, 'goal', .75); G.free = true; loose(k, .9); if (k.burn) burst(b, 'fire', { flow: f, scale: 1.4 }); cam(goalCam(k.end.x, k.dive.x), 3.2);
    const top = k.corner && k.end.y > GY() * .62; G.bang = () => { ST.sound && ST.sound.cheer && ST.sound.cheer(); K.crowd(1); G.stadium.excite && G.stadium.excite(1); burst(b, 'goal', { flow: f, color: fire ? al.shot.c : '#ffffff', scale: fire ? 1.5 : 1.15 }); K.lines(E().toScreen(b), f ? ST.flow[f].c[0] : fire ? '#ffb02a' : '#fff'); E().shake(fire ? .3 : .18); jolt(fire ? 1.6 : 1); if (!E().reduced) E().slowmo(.22, .42); face(G.me, 'grin'); G.late.push({ t: .1, fn: () => { if (G.phase === 'out') G.me.play('cheer', { fade: .2 }); } }); say(G.film ? 'WONDER GOAL!' : fire ? (f ? 'FLOW GOAL!' : 'FIRE GOAL!') : 'GOAL!', { ...(f ? tint(f) : { color: fire ? '#ff7a1a' : '#fff', color2: fire ? '#ffe14a' : '#fff' }), secs: 1.5, sub: k.kneel ? 'The goalie bowed down!' : k.frozen ? 'Frozen to the line!' : top ? 'Top corner!' : k.corner ? 'Right in the corner!' : k.late ? 'Just past the gloves!' : null }); }; }
  else { ev = k.outcome === 'over' ? 'over' : 'saved'; G.streak = 0; if (!G.again) G.mine.push(false); face(G.me, 'sad'); { const q = ST.sound; /* saved: so close. Over the bar: oh dear */ q && (k.outcome === 'save' ? q.ooow : q.groan) && (k.outcome === 'save' ? q.ooow() : q.groan()); } K.crowd(.3);
    if (k.outcome === 'save') { savedBy(bot, k.how, k.end.x); const zapped = k.how === 'punch' && bot.zaps; if (!G.again) say(k.how === 'catch' ? 'CAUGHT!' : zapped ? 'ZAPPED!' : 'SAVED!', { secs: 1.2, color: zapped ? '#fff27a' : '#dfe4ea', color2: zapped ? '#5af0ff' : '#dfe4ea' }); soon(bot, 'save', k.how === 'catch' ? 1.05 : .75); cam(saveCam(k.end.x), 3); G.me.look(null); G.late.push({ t: .35, fn: () => { if (G.phase === 'out') G.me.play('sad', { fade: .3 }); } }); }
    else { G.free = true; loose(k, 1); K.snd('miss'); G.me.look(null); G.me.play('sad', { fade: .3 }); cam([k.end.x < -.4 ? -1.75 : .95, 3.5, 19.6, k.end.x * .2, 1.5, 0], 2.5); if (!G.again) say('OVER THE BAR!', { secs: 1.2, color: '#ff8a8a', size: 'mid', sub: K.knows('over') ? null : 'Red is too hard. Let go sooner' }); K.learn('over'); bot.mood('happy'); } }
  if (!G.again) score(ev, k.corner && k.outcome === 'goal', 'kick'); };
/** the ball stays in the gloves, or flies off them */
/* the goalie finishes its catch or its fall, and only then celebrates or slumps */
const soon = (bot, kind, secs) => { G.after = { bot, kind, t: secs }; bot.mood(kind === 'save' ? 'happy' : 'sad'); };
const savedBy = (bot, how, x) => { const b = G.ball.position; jolt(1.1); if (how === 'catch') { G.held = bot; G.holdT = 0; G.holdFrom = b.clone(); setTrail(null); K.snd('catch'); burst(b, 'catch', { scale: 1.2 }); E().shake(.1); if (!E().reduced) E().slowmo(.25, .3); return; }
  /* knocked up and out towards the camera, so you see where it goes */
  G.free = true; G.vel.set((x < 0 ? .4 : -.4) + (G.rnd() - .5) * 1.6, 3.6 + G.rnd() * 1.4, 6.5 + G.rnd() * 1.5); K.snd('punch'); burst(b, 'punch', { scale: 1.3 }); E().shake(.2); if (!E().reduced) E().slowmo(.2, .34);
  if (bot.zaps) { burst(b, 'zap', { color: bot.zapColor, scale: 1.3 }); setTrail(bot.zapColor, .12); } };
/* an alien goalie's lightning finds the ball just before its hand does */
const zapAt = (bot, x, y) => { if (G.zapped || !bot.zaps || !bot.zap) return; G.zapped = true; bot.zap(tmp2.set(x, y, .12), .5); K.snd('zap'); };
/* lets go of the planned path and carries on with the same speed */
const loose = (k, keep) => { const T_ = G.flight; R().at(k, .97, at); const x = at.x, y = at.y, z = at.z; R().at(k, 1, at); const d = T_ * .03; G.vel.set((at.x - x) / d, (at.y - y) / d, (at.z - z) / d).multiplyScalar(keep); G.vel.x = clamp(G.vel.x, -9, 9); G.vel.y = clamp(G.vel.y, -6, 6); G.vel.z = clamp(G.vel.z, -22, -5); };
/* after the goal line: gravity, the net, the ground. Only a goal meets the net: a ball that went over comes down behind it and must not be pulled back in */
const freeBall = dt => { const goal = (G.kick || G.res).outcome === 'goal', b = G.ball.position, v = G.vel, r = ST.BALL_R, W = GX(), H = GY(), D = ST.GOAL.d, g0 = ST.GRAVITY[(G.kick || G.shot).gravity].g, g = G.netted ? 9 : G.bang || (G.phase === 'out' && (G.kick || G.res).outcome === 'save') ? clamp(g0, 4, 11) : g0; let n = Math.max(1, Math.ceil(dt / .008)); dt /= n; while (n--) { v.y -= g * dt; b.addScaledVector(v, dt); const inside = goal && b.z < -.02 && Math.abs(b.x) < W + .05 && b.y < H + .05;
    if (inside) { const back = -D * (1 - .45 * clamp(b.y, 0, H) / H) + r;       /* the net slopes. It gives, holds the ball for a moment and lets it drop */
      if (b.z < back) { if (!G.netted) { G.netted = true; G.stadium.goals[0].ripple(b, clamp(Math.abs(v.z) / 7, .9, 1.6)); K.snd('net'); setTrail(null); if (G.bang) { const f = G.bang; G.bang = null; f(); } } v.z += ((back - b.z) * 170 - v.z * 15) * dt; const q = 1 - 7 * dt; v.x *= q; v.y *= q; } if (Math.abs(b.x) > W - r) { b.x = Math.sign(b.x) * (W - r); v.x *= -.25; } if (b.y > H - r) { b.y = H - r; v.y = -Math.abs(v.y) * .2; } v.x *= 1 - 1.2 * dt; v.z *= 1 - 1.2 * dt; }
    if (b.y < r) { b.y = r; if (v.y < -.8) { v.y *= -.55; v.x *= .8; v.z *= .8; } else { v.y = 0; const q = Math.max(0, 1 - 1.4 * dt); v.x *= q; v.z *= q; } } } roll(dt * 3); };
const roll = dt => { const v = G.vel; G.ball.spin.rotation.x += clamp(v.z, -20, 20) * dt * 2.2; G.ball.spin.rotation.z -= clamp(v.x, -20, 20) * dt * 2.2; };
/* the meter, the turns and the numbers at the top */
const score = (ev, corner, ph) => { if (G.on > 0) { G.on--; if (G.on <= 0) { G.rest = G.endRest; G.meter = 0; G.ending = true; } } else if (G.rest > 0) { G.rest--; } else { const s = stats(ph); G.meter = R().meter.add(G.meter, ev, s); if (corner) G.meter = R().meter.add(G.meter, 'corner', s); if (G.meter >= 100) { K.snd('quest', { v: .6 }); } } strip(); showFlow(); };

/* ---- celebrating ---- */
const toPick = () => { phase('wipe'); wipe(() => { tidy(); G.free = false; spot(); show(G.me); G.me.root.position.set(0, 0, 8); G.me.root.rotation.set(0, 0, 0); G.me.look(null); G.ball.visible = false; G.me.play('cheer'); face(G.me, 'grin'); { const k = E().w > E().h ? 1 : clamp(852 / E().h, 1, 1.7), y = .35 - (k - 1) * .5; cut([.5, 1.15, 8 + 6.6 * k, 0, y, 8]); cam([0, 1.25, 8 + 6.1 * k, 0, y, 8], 2); } phase('pick'); G.hud.foot.classList.add('away'); G.picker = K.celebs(G.info.alien, celebrate); }); };
const celebrate = id => { if (!G || G.phase !== 'pick') return; G.picker = null; G.hud.foot.classList.remove('away'); if (!id) { next(); return; } phase('celeb'); G.done = false; const c = ST.celeb[id] || ST.alien[G.info.alien].celeb; say(c.name.toUpperCase(), { size: 'mid', secs: 1.4 }); G.me.play(id, { onDone: () => { if (G) G.done = true; } }); cam([0, 1.5, 14.6, 0, .95, 8], 2.4); burst(tmp.set(0, 2.6, 8), 'confetti', { flow: flowNow(), scale: 1 }); ST.sound && ST.sound.cheer && ST.sound.cheer(); K.crowd(.9); };

/* ---- the rival's kick ---- */
const rivalFlow = () => G.rival.flow && (G.rivalKicks % 5 === 2 || G.rivalKicks % 5 === 4) ? G.rival.flow : null;
/* YOUR TURN IN GOAL: a close look at your goalie, with a big sign, before the camera goes back behind the kicker. Longer the first time in a game. A tap hurries it along */
const goalieCard = () => { const first = !G.theirs.length, u = lying() ? 1 : 0; G.card = first ? 1.75 : 1.05; G.wait += G.card; cut([1.5, 1.5, 6.4 + u, 0, 1.75 - u * .3, 0]); cam([-.9, 1.7, 5.6 + u, 0, 1.85 - u * .3, 0], 1.2); G.myBot.mood('happy'); K.snd('whistle'); say('YOUR TURN\nIN GOAL!', { secs: G.card - .1, color: '#5af0ff', color2: '#fff', sub: 'You’re the goalie!' }); };
const cardOver = () => { G.card = 0; cam(HOME(), 6); G.myBot.mood('alert'); G.myBot.still = true; const rf = G.shot.flow, name = ST.alien[G.rival.kicker].name; if (rf) { say(ST.flow[rf].name.toUpperCase(), { size: 'mid', ...tint(rf), secs: 1.2, sub: name + ' has awakened!' }); K.flowSound(rf, 'awaken'); } else say('SAVE IT!', { size: 'mid', secs: 1, sub: name + ' to shoot' }); tip(tipKeep()); };
/* HOLD AND DRAG: while a finger is down, his hands go after it, as fast as arms can stretch, and wherever they are when the ball arrives is where he saves. Let go and they stay there */
const handSpeed = () => (R().HANDS - 1.85 * G.rival.level / 7) * clamp(G.pstats.stretch, 1, 2), aimHold = (h, p) => { E().pick(p, plane, tmp); h.x = clamp(tmp.x, -GX(), GX()); h.y = clamp(tmp.y, .15, GY() - .1); };
const grabHold = p => { const h = G.hold = { id: p.id, x: 0, y: 0, x0: p.x, y0: p.y, t: 0, on: G.phase === 'rfly', real: false }; aimHold(h, p); if (!G.hand) G.hand = { ...R().HANDS_AT }; };
const moveHands = dt => { const h = G.hold; if (!h || G.dived || !['ready', 'rrun', 'rfly'].includes(G.phase)) return; h.t += dt; if (h.t > .16 && !h.real) { h.real = true; h.on = true; G.taps.length = 0; K.snd('stretch', { v: .6 }); } if (!h.on) return; const a = G.hand, v = handSpeed() * dt, dx = h.x - a.x, dy = h.y - a.y, l = Math.hypot(dx, dy); if (l > v) { a.x += dx / l * v; a.y += dy / l * v; } else { a.x = h.x; a.y = h.y; }
  G.myBot.track(tmp2.set(a.x, a.y, .14)); const q = G.tapped[0]; q.visible = true; q.position.set(h.x, h.y, .2); G.tapped[1].visible = false; if (G.eye.visible && h.real) tip(null); };
/* the last moment: wherever his hands have got to is his save */
const handsOn = () => { const a = G.hand, h = G.hold, left = Math.max(0, G.plan.flight - G.t), v = handSpeed() * left, dx = h.x - a.x, dy = h.y - a.y, l = Math.hypot(dx, dy) || 1, k = Math.min(1, v / l), x = a.x + dx * k, y = a.y + dy * k; G.hold = null; G.taps.length = 0; G.taps.push({ x, y, t: -9 }); if (G.pstats.trick === 'twotaps') G.taps.push({ x: -x, y, t: -9 }); K.learn('drag'); dive(); };
const toReady = () => { tidy(); G.hold = null; G.hand = null; show(G.them, G.myBot); spot(); parked(G.them, Math.PI); G.them.play('wait'); face(G.them, 'focus'); G.them.look(tmp.set(0, 1.2, 0)); G.myBot.root.position.set(0, 0, 0); G.myBot.reset(); G.myBot.idle(); G.myBot.mood('alert'); phase('ready'); cut(HOME()); cam(HOME()); G.still = true; G.taps.length = 0; G.res = null; G.dived = false; G.sent = 0; const rf = rivalFlow(); G.gravity = R().gravity(G.rnd); G.shot = R().rivalKick({ level: G.rival.level, flow: rf, rnd: G.rnd, gravity: G.gravity, alien: G.rival.kicker }); G.shot.gravity = G.gravity;
  readyFlow(); showFlow(); G.wait = !flowNow() && G.meter >= 100 && G.rest <= 0 ? 3.4 : 1.15;
  tip(null); goalieCard(); K.crowd(.45); };
const readyFlow = () => { G.pstats = stats('keep'); setAura([[G.myBot, flowNow()], [G.them, G.shot.flow]]); weather(flowNow()); };
const rivalRun = () => { phase('rrun'); const s = G.shot; G.plan = R().plan(s, G.pstats); G.hud.flow.node.disabled = true; const pw = G.plan.tremble ? Math.min(s.power, .5) : s.power; G.contact = G.them.runupTime ? G.them.runupTime(pw, s.flow) : 1.4; G.limit = G.contact + .8; K.whoa(G.contact + G.plan.flight + .1);
  if (G.plan.mark) { G.eye.visible = true; G.eye.u.t.value = 0; G.eye.position.set(G.plan.mark.x, G.plan.mark.y, .15); } if (G.plan.tremble) { face(G.them, 'sad'); burst(tmp.set(G.them.root.position.x, .3, G.them.root.position.z), 'stomp', { flow: 'emperor' }); } else face(G.them, 'shout');
  G.them.runup({ ball: G.ball.position, target: tmp2.set(s.end.x, Math.min(s.end.y, GY() - .2), 0), power: pw, flow: s.flow, hint: clamp((.62 - G.rival.level * .035) * G.pstats.hint, .3, 1), onStep: step, onContact: rivalStrike }); };
const rivalStrike = () => { if (G.phase !== 'rrun') return; const s = G.shot, fire = s.zone === 'fire'; phase('rfly'); G.end = { x: s.end.x, y: s.end.y }; G.flying = { path: s.path, end: G.end, gravity: s.gravity, side: s.side }; G.flight = G.plan.flight; K.snd(fire ? 'firekick' : 'kick'); if (s.flow) K.flowSound(s.flow, 'shot'); burst(G.ball.position, s.flow ? 'shot' : fire ? 'fire' : 'kick', { flow: s.flow, color: ST.alien[G.rival.kicker].shot.c }); setTrail(s.flow || (fire ? ST.alien[G.rival.kicker].shot.c : '#ffffff'), fire ? .18 : .1); thump(fire || s.flow); gravityLabel(s.gravity); cam(flyCam(s.end.x), 3);
  if (G.plan.slow) { G.fast = G.pstats.time; K.snd('heartbeat'); } if (s.trick === 'blackout') { G.dimmed = true; G.stadium.dim && G.stadium.dim(.7); } if (G.taps.length) dive(); };
/* seconds from the boot meeting the ball: minus before, plus after */
const tapTime = () => G.phase === 'rfly' ? G.t : G.phase === 'ready' ? -1.5 : G.t - G.contact;
const saveTap = p => { E().pick(p, plane, tmp); const s = G.pstats, x = clamp(tmp.x, -GX(), GX()), y = clamp(tmp.y, .1, GY()), two = s.trick === 'twotaps' || s.trick === 'secondtap', flying = G.phase === 'rfly'; let i = G.taps.length;
  if (!flying && !two && i) { G.taps.length = 0; i = 0; }                          // until the kick you can change your mind
  if (i >= (two ? 2 : 1)) { if (flying) return; G.taps.length = 0; i = 0; } G.taps.push({ x, y, t: tapTime() }); const q = G.tapped[i]; q.visible = true; q.u.t.value = 0; q.position.set(x, y, .2); if (!i) G.tapped[1].visible = false; K.snd('tick'); if (!two || i) tip(null); if (flying) dive(); };
/* where the hands go on a dive that doesn't get it. If he was anywhere near, his fingertips stop just short of the ball: close enough to gasp, clear enough to see it's a goal. Otherwise they went where you sent him */
const beaten = (h, e) => { const a = R().HANDS_AT, near = Math.hypot(h.x - e.x, h.y - e.y) < R().REACH * 2.6; let dx = near ? a.x - e.x : 0, dy = near ? a.y - e.y : 0; const l = Math.hypot(dx, dy); if (!near) return V(h.x, h.y, .12); if (l < .5) { dx = e.x < 0 ? 1 : -1; dy = .2; } else { dx /= l; dy /= l; } const [x, y] = shy(G.myBot, e.x + dx * R().MISS, Math.max(.2, e.y + dy * R().MISS), e); return V(x, y, .12); };
const dive = () => { const s = G.pstats, t = tapTime(), res = G.res = R().keep({ taps: G.taps, shot: G.shot, stats: s }), left = Math.max(.12, G.plan.flight - t), side = x => x < 0 ? -1 : 1, bot = G.myBot, fine = res.saved, f = flowNow(), wrong = 'miss';
  G.end.tx = res.end.x; G.end.ty = res.end.y; const h = res.hands || [res.hand], place = i => fine && h[i] === res.hand ? V(res.end.x, res.end.y, .12) : beaten(h[i], G.shot.end), real = s.trick === 'pounce' ? Math.max(Math.min(left, .32), left - .12) : left;       /* a pounce is there early, but not so early that the arms have sprung back before the ball comes */
 
  if (!(h.length > 1 && G.sent)) bot.dive({ at: res.by === 'ghost' ? V(-res.ghost.x, res.ghost.y, .12) : place(0), time: real * G.fast, result: fine && (h[0] === res.hand) && res.by !== 'ghost' ? res.how : wrong, side: side(h[0].x), flow: f }); if (h.length > 1) (bot.dive2 || bot.dive).call(bot, { at: place(1), time: real * G.fast, result: fine && h[1] === res.hand ? res.how : wrong, side: side(h[1].x), flow: f }); G.dived = true; G.sent = G.taps.length; K.snd('stretch');
  if (res.ghost && G.ghostBot) { const g = G.ghostBot; g.root.visible = true; g.root.position.set(0, 0, .3); g.reset(); g.dive({ at: V(fine && res.by === 'ghost' ? res.end.x : res.ghost.x, fine && res.by === 'ghost' ? res.end.y : res.ghost.y, 0), time: left, result: fine && res.by === 'ghost' ? res.how : wrong, side: side(res.ghost.x) }); }
  if (res.pulled) { G.hole.visible = true; G.hole.position.set(res.hand.x, res.hand.y, -.35); G.hole.u.t.value = 0; } if (res.gold && G.gloves) { G.gloves.visible = true; G.gloves.from = G.t; G.gloves.at0 = V(0, 1.4, .4); G.gloves.to = place(0); G.gloves.position.copy(G.gloves.at0); }
  if (s.trick === 'pounce') burst(tmp.set(h[0].x, h[0].y, .3), 'shot', { flow: 'predator', scale: .7 }); };
const rivalLanded = () => { const s = G.shot, b = G.ball.position, bot = G.myBot; if (!G.res) G.res = R().keep({ taps: [], shot: s, stats: G.pstats }); const r = G.res, out = r.outcome; phase('out'); tip(null); G.fast = 1; G.kick = null; G.rivalKicks++; G.eye.visible = false; G.tapped[0].visible = G.tapped[1].visible = false; G.theirs.push(out === 'goal'); face(G.them, out === 'goal' ? 'grin' : 'sad'); let ev = 'let'; b.x = G.end.x; b.y = Math.max(ST.BALL_R, G.end.y); b.z = 0;
  if (out === 'save') { ev = 'save'; G.stat.saves++; K.learn('save'); if (r.by === 'ghost') { savedBy(G.ghostBot, r.how, r.end.x); soon(bot, 'save', .5); } else { savedBy(bot, r.how, r.end.x); soon(bot, 'save', r.how === 'catch' ? 1.05 : .75); } ST.sound && ST.sound.cheer && ST.sound.cheer(); K.crowd(1); G.stadium.excite && G.stadium.excite(1); G.late.push({ t: .35, fn: () => { if (G.phase === 'out') G.them.play('sad', { fade: .3 }); } });
    K.lines(E().toScreen(b), flowNow() ? ST.flow[flowNow()].c[0] : '#5af0ff'); if (r.blast) { G.ring.visible = true; G.ring.u.p.value = .25; G.ring.position.set(r.end.x, r.end.y, .3); burst(b, 'fire', { flow: 'inferno', scale: 1.6 }); G.vel.multiplyScalar(1.7); } const f = flowNow(); const zapped = r.how === 'punch' && bot.zaps && r.by !== 'ghost'; say(zapped ? 'ZAPPED!' : r.how === 'catch' ? 'CAUGHT IT!' : 'WHAT A SAVE!', { size: zapped || r.how === 'catch' ? 'big' : 'mid', ...(f ? tint(f) : zapped ? { color: '#fff27a', color2: '#5af0ff' } : { color: '#5af0ff', color2: '#fff' }), secs: 1.5, sub: r.gold ? 'Golden gloves!' : r.by === 'ghost' ? 'The ghost got it!' : r.pulled ? 'Pulled in!' : null }); cam(saveCam(r.end.x), 3.2); }
  else if (out === 'goal') { G.free = true; loose({ ...G.flying }, .9); ST.sound && ST.sound.groan && ST.sound.groan(); soon(bot, 'goal', .7); G.bang = () => { E().shake(.1); burst(b, 'dust', { scale: .7 }); }; G.late.push({ t: .3, fn: () => { if (G.phase === 'out') G.them.play('cheer', { fade: .2 }); } }); say('THEY SCORE', { size: 'mid', color: '#ff8a8a', secs: 1.2, sub: !G.taps.length ? 'You’re the goalie! Hold and drag his arms' : K.knows('lean') ? null : 'Watch which way the kicker leans' }); if (G.taps.length && G.rivalKicks > 3) K.learn('lean'); cam(goalCam(s.end.x, r.hand.x), 2); }
  else { G.free = true; loose({ ...G.flying }, 1); K.snd('miss'); ST.sound && ST.sound.cheer && ST.sound.cheer(); G.them.play('sad', { fade: .3 }); say('OVER THE BAR!', { size: 'mid', color: '#8ff7ff', secs: 1.2 }); soon(bot, 'save', .3); }
  score(ev, false, 'keep'); };

/* ---- awakening ---- */
function awaken() { if (!G || G.paused || G.meter < 100 || G.on > 0 || (G.phase !== 'aim' && G.phase !== 'ready')) return; const back = G.phase, who = back === 'aim' ? G.me : G.myBot, id = G.info.flow, f = ST.flow[id]; stopDrag(); tip(null); K.learn('awaken'); const s = R().stats({ alien: G.info.alien, stars: G.info.stars, flowStars: G.info.flowStars, flow: id, phase: back === 'aim' ? 'kick' : 'keep' });
  G.on = G.onMax = R().FLOW_TURNS + (s.flowTurns || 0); G.endRest = Math.round(s.rest * R().REST) * (G.mode === 'full' ? 2 : 1); G.meter = 0; G.stat.awakenings++; phase('awaken'); lens(0); G.back = back; G.taps.length = 0; for (const q of G.tapped) q.visible = false; G.hud.foot.classList.add('away'); G.hud.bar.classList.remove('on'); G.eye.visible = G.lock.visible = false; if (G.hud.shout.now) { G.hud.shout.now.remove(); G.hud.shout.now = null; } who.look && who.look(null);
  const seen = K.prefs().seen[id]; const g = G, done = () => { if (G !== g || G.phase !== 'awaken') return; G.cine = null; K.prefs().seen[id] = 1; K.savePrefs(); G.hud.foot.classList.remove('away'); showFlow(); if (back === 'aim') toAim(); else { phase('ready'); G.card = 0; G.wait = 1; G.hold = null; readyFlow(); showFlow(); tip(tipKeep()); cut(HOME()); G.them.play('wait'); G.myBot.idle(); } };
  if (ST.awaken) { G.cine = ST.awaken({ who, flowId: id, scene: P.scene, camera: P.camera, short: !!seen && back !== 'aim', onDone: done }); } else { say(f.word, { color: f.c[0], color2: f.c[1], secs: 1.2 }); G.late.push({ t: 1, fn: done }); } }
const tipKeep = () => ({ twotaps: 'Tap two places!', secondtap: 'Wrong spot? Tap again!', foresee: 'The eye shows where the ball will go' })[G.pstats.trick] || (K.knows('drag') && K.knows('save') ? null : 'Hold and drag his arms to the ball!');

/* ---- the end ---- */
const finish = s => { tidy(); G.over = true; phase('end'); G.sum = s; weather(null); G.hud.foot.classList.add('away'); const won = s.won; if (won) K.music('win'); G.free = false; spot(); G.ball.visible = false; const hero = G.mode === 'keep' ? G.myBot : G.me; show(hero); hero.root.position.set(0, 0, 8); hero.root.rotation.set(0, 0, 0); setAura(won && G.mode !== 'keep' ? [[G.me, G.info.flow]] : null); if (hero === G.me) { G.me.look(null); G.me.play(won ? ST.alien[G.info.alien].celeb.id : 'sad'); face(G.me, won ? 'grin' : 'sad'); } else { hero.reset(); hero.react(won ? 'save' : 'goal'); hero.mood(won ? 'happy' : 'sad'); }
  { const q = hero.puddle !== undefined ? 1 : 0, u = G.endUp = E().w < E().h && E().h < 700 ? .5 : 0; /* on a short phone the lettering needs more room over their head */ cut([1.6, .8, 13.6 + q * 2.6, 0, 1.05 + u + q * .75, 8]); cam([0, 1.5, 14.4 + q * 2.6, 0, 1.1 + u + q * .75, 8], 1.4); } K.snd('whistle3'); say(won ? 'YOU WIN!' : s.themGoals - s.meGoals < 2 ? 'SO CLOSE!' : 'GOOD TRY!', { secs: 9, color: won ? '#ffe14a' : '#dfe4ea', color2: won ? '#fff' : '#dfe4ea', sub: G.mode === 'full' ? `${s.meGoals} – ${s.themGoals}` : G.mode === 'kick' ? `${s.meGoals} of 5 scored` : `${s.meGoals} of 5 kept out` }); if (won) { burst(tmp.set(0, 3, 8), 'confetti', { scale: 1.6 }); ST.sound && ST.sound.cheer && ST.sound.cheer(); K.crowd(1); G.stadium.excite && G.stadium.excite(1); } else { ST.sound && ST.sound.groan && ST.sound.groan(); K.crowd(.2); } };
P.result = () => { const s = G.sum || R().shootout({ mode: G.mode, me: G.mine, them: G.theirs }), c = G.carry || {}, n = k => (c[k] || 0) + G.stat[k], r = { game: G.fromMatch ? 'match' : 'penalties', mode: G.mode, rival: G.rival, won: s.won, me: s.meGoals, them: s.themGoals, goals: n('goals'), saves: n('saves'), fireGoals: n('fireGoals'), cornerGoals: n('cornerGoals'), awakenings: n('awakenings') }; if (G.fromMatch) { r.fromMatch = true; r.matchScore = [c.me || 0, c.them || 0]; } return r; };
const leave = () => { if (G.left) return; G.left = true; const r = P.result(); ST.ui && ST.ui.results ? ST.ui.results(r) : ST.start && ST.start(); };

/* ---- every frame ---- */
P.update = (dt, real) => { if (!G) return; const e = E(); if (G.paused) { if (G.stadium.update) G.stadium.update(0); return; } const slow = G.fast; G.t += dt; K.bannerTick(G.hud.shout, real);
  for (let i = G.wipes.length; i--;) { if (G.wipes[i].step(real)) G && G.wipes.splice(i, 1); if (!G) return; } for (let i = G.late.length; i--;) if ((G.late[i].t -= dt) <= 0) { const f = G.late[i].fn; G.late.splice(i, 1); f(); if (!G) return; }
  if (G.gravT > 0 && (G.gravT -= real) <= 0) G.hud.grav.classList.remove('on');
  /* the people. A frozen goalie doesn't move at all */
  const ad = dt * slow; if (G.me.root.visible) G.me.update(ad); if (!G) return; if (G.them.root.visible) { G.them.update(ad); if (G.plan && G.plan.tremble && G.phase === 'rrun') G.them.root.position.x += Math.sin(G.t * 70) * .006; } if (G.myBot.root.visible) G.myBot.update(ad); if (G.theirBot.root.visible && !G.stuck) G.theirBot.update(ad); if (G.ghostBot && G.ghostBot.root.visible) G.ghostBot.update(ad); G.stadium.update(ad);
  const b = G.ball.position, ph = G.phase;
  if (ph === 'intro') { if (G.t > 1.25 && !G.introCam) { G.introCam = 1; cam(HOME(), 2.6); } if (G.t > 2.5) begin(); }
  else if (ph === 'aim') { if (G.wait < .5 && G.wait + dt >= .5 && !K.knows('kick') && !G.drag) finger(true); G.wait += dt; if (G.eye.visible) G.eye.u.t.value += dt; if (G.lock.visible) { G.lock.u.t.value += dt; const d = G.drag; G.lock.position.set(d ? d.aim.x : R().LOCK.x * (G.theirBot.root.position.x > 0 ? -1 : 1), d ? d.aim.y : R().LOCK.high, .1); } if (G.drag) aiming(dt); }
  else if (ph === 'run') { if (G.turn && G.t > G.turn) { G.turn = 0; cam(flyCam(G.kick.end.x), 2.6); } if (G.t > G.limit) strike(); }
  else if (ph === 'fly') { const k = G.kick, f = G.t / G.flight; b.copy(R().at(k, Math.min(1, f), b)); if (G.stuck) { const s = clamp((G.t - G.iceT) * 9, .01, 1); G.ice.scale.setScalar(s); } if (G.ghosts) for (const g of G.ghosts) if (g.visible) { R().at(g.shot, Math.min(1, f), g.position); g.spin.rotation.x -= dt * 18; } G.ball.spin.rotation.x -= dt * (k.zone === 'fire' ? 26 : 14); if (k.path === 'blink') vanish(f); if (k.outcome === 'save' || k.late || k.burn) holdBreath(f); if (k.outcome === 'save' && k.how === 'punch' && G.t > G.flight - .1) zapAt(G.theirBot, k.end.x, k.end.y); if (f >= 1) landed(); }
  else if (ph === 'ready') { if (G.card && G.t > G.card) cardOver(); if (G.t > G.wait) rivalRun(); }
  else if (ph === 'rrun') { if (G.eye.visible) G.eye.u.t.value += dt; if (G.t > G.limit) rivalStrike(); }
  else if (ph === 'rfly') { const pl = G.plan, end = G.end; if (end.tx !== undefined) { const q = 1 - Math.exp(-dt * 9); end.x += (end.tx - end.x) * q; end.y += (end.ty - end.y) * q; } let f; if (pl.freeze) { const fl = pl.flight - pl.freeze.secs, hold = pl.freeze.at * fl; f = G.t < hold ? G.t / fl : G.t < hold + pl.freeze.secs ? pl.freeze.at : (G.t - pl.freeze.secs) / fl; const now = G.t >= hold && G.t < hold + pl.freeze.secs; if (now && !G.iced) { G.iced = true; K.snd('zap'); burst(b, 'stars', { flow: 'frost', color: '#c8f0ff' }); G.ice.visible = true; G.ice.scale.setScalar(.42); } if (now) G.ice.position.set(b.x, b.y - .3, b.z); else if (G.iced) { G.iced = false; G.ice.visible = false; burst(b, 'shot', { flow: 'frost', scale: .6 }); } } else f = G.t / pl.flight;
      R().at(G.flying, Math.min(1, f), b); if (!G.iced) G.ball.spin.rotation.x -= dt * 14 * slow; if (G.hold && !G.dived && pl.flight - G.t < .16) handsOn();
       if (G.res && G.dived && !G.iced && G.fast === 1) holdBreath(f); if (G.res && G.res.saved && G.res.how === 'punch' && G.res.by !== 'ghost' && f > .9) zapAt(G.myBot, end.x, end.y); if (f >= 1) rivalLanded(); }
  else if (ph === 'out') { if (G.after && (G.after.t -= dt) <= 0) { G.after.bot.react(G.after.kind); G.after = null; } if (G.free) freeBall(dt); if (G.held) { G.holdT += dt; G.held.hold(tmp); if (Number.isFinite(tmp.x)) b.lerpVectors(G.holdFrom, tmp, smooth(G.holdT / .14)); } if (G.ring.visible) { G.ring.u.p.value += dt * 1.8; if (G.ring.u.p.value >= 1) G.ring.visible = false; } if (G.t > (G.kick && G.kick.outcome === 'goal' ? 1.35 : 1.5)) moveOn(); }
  else if (ph === 'celeb') { const c = G.me.bone ? G.me.bone('hips', tmp) || tmp : tmp.copy(G.me.root.position); if (Number.isFinite(c.x)) { const t = G.camTo = G.chase || (G.chase = [0, 1.5, 14.6, 0, .95, 8]); t[0] = c.x * .8; t[2] = c.z + 6.6; t[3] = c.x; t[4] = clamp(c.y, .7, 2.2); t[5] = c.z; G.camK = 2.4 + clamp(G.t - .3, 0, 1) * 5; } if (G.done || G.t > 6) next(); }
  else if (ph === 'end') { if (G.t > .6 && G.sum.won && G.mode !== 'keep') { const c = G.me.bone('hips', tmp) || tmp; if (Number.isFinite(c.x)) { G.camTo = [c.x * .8, 1.5, c.z + 6.4, c.x, 1.1 + G.endUp, c.z]; G.camK = 4.5; } } if (G.t > 4.2) { leave(); return; } }
  if (!G) return;
  for (const q of G.tapped) if (q.visible) { q.u.t.value += real; if (q.u.t.value > 1.4 && ph !== 'ready' && ph !== 'rrun') q.visible = false; } if (G.hole.visible) { G.hole.u.t.value += dt; if (ph === 'out' && G.t > .5) G.hole.visible = false; }
  if (G.gloves && G.gloves.visible) { const g = G.gloves, q = ph === 'rfly' ? smooth((G.t - g.from) / Math.max(.15, G.plan.flight - g.from)) : 1; g.position.lerpVectors(g.at0, g.to, q); g.scale.setScalar(.35 + q * .37); if (ph === 'out' && G.held) { g.position.copy(b); g.position.z += .02; } if (ph !== 'out' && ph !== 'rfly') g.visible = false; }
  moveHands(dt);
  /* a "YOU" sign over whoever you are playing */ { const y = G.hud.you, bot = (ph === 'ready' && !G.card || ph === 'rrun') && !(G.hold && G.hold.on), me = ph === 'aim' && !G.drag, on = bot || me; y.classList.toggle('on', on); if (on) { const h = bot ? tmp.set(G.myBot.root.position.x, G.myBot.height + .35, 0) : tmp.set(G.me.root.position.x, G.me.height + .28, G.me.root.position.z), q = E().toScreen(h); y.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-100%)`; } }
  if (G.phase !== 'awaken') { moveZoom(real); moveCam(real); if (G.film) filmNow(); if (G.drag) { P.camera.updateMatrixWorld(); readAim(G.drag, G.drag.sx, G.drag.sy); } }
  if (ph === 'out' || ph === 'fly' || ph === 'rfly') for (const a of [G.me, G.them]) if (a.root.visible && G.cam[2] < a.root.position.z + 2.6) { a.root.visible = false; for (const u of G.auras) if (u.who === a) u.a.power(0); } };       // the kicker steps out of the way of the close-ups

/* the bar shows power .3 to 1, so its zones are wide enough to aim for */
const barAt = p => clamp((p - .3) / .7, 0, 1);
const aiming = dt => { const d = G.drag; d.held += dt; const s = G.pstats, p = R().bar(d.held, s), z = R().zone(p, s), hud = G.hud; hud.mark.style.transform = `translateX(${(barAt(p) * hud.barW).toFixed(1)}px)`; if (d.zone !== z) { d.zone = z; hud.bar.dataset.zone = z; if (z === 'fire') K.snd('tick', { v: .5 }); }
  const on = d.moved && !d.back; G.target.visible = G.dots.visible = on; if (!on) return; const t = G.target; t.position.set(d.aim.x, d.aim.y, .06); t.u.p.value = p; t.u.c.value.set(z === 'fire' ? '#ff8a1a' : z === 'over' ? '#e5303d' : '#46d160'); const o = G.dots.instanceMatrix.array, n = G.dots.count, sp = (G.t * 1.2) % 1 / n;
  for (let i = 0; i < n; i++) { const f = (i + .4) / n + sp, k = i * 16, sc = f > .96 ? .001 : .6 + (1 - f) * .3 + f * .9; o[k] = o[k + 5] = o[k + 10] = sc; o[k + 1] = o[k + 2] = o[k + 3] = o[k + 4] = o[k + 6] = o[k + 7] = o[k + 8] = o[k + 9] = o[k + 11] = 0; o[k + 12] = d.aim.x * f; o[k + 13] = .16 + (d.aim.y - .16) * f + Math.sin(f * 3.14) * .25; o[k + 14] = 9 * (1 - f); o[k + 15] = 1; } G.dots.instanceMatrix.needsUpdate = true; };
const begin = () => { if (G.phase !== 'intro') return; const s = strip(); if (s.turn === 'me') { const c = G.cam.slice(); toAim();  for (let i = 0; i < 6; i++) G.cam[i] = c[i]; } else toReady(); };
/* what follows a kick */
const moveOn = () => { if (G.phase !== 'out') return; G.netted = false; if (G.ending) { G.ending = false; setAura(null); weather(null); K.stopLoop(); } if (G.again) { G.again = false; phase('wipe'); wipe(() => toAim(true)); return; } if (G.kick && G.kick.outcome === 'goal') toPick(); else next(); };

/* ---- fingers ---- */
P.down = p => { if (!G || G.paused) return; const ph = G.phase; if (ph === 'aim') { if (G.drag) return; if (p.y < E().h * .4) { tip('Drag from the ball to the goal'); return; } G.hud.barW = G.hud.bar.clientWidth || 300; const d = G.drag = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y, held: 0, moved: false, back: false, aim: { x: 0, y: 1 }, vx: 0, vy: 0, lt: performance.now(), zone: '' }; readAim(d, p.x, p.y); finger(false); return; }
  if (ph === 'ready' && G.card) { if (G.t > .35) { G.wait -= G.card - G.t; cardOver(); } return; }
  if (ph === 'rrun' || ph === 'rfly' || (ph === 'ready' && p.y < E().h * .62)) { if (G.dived) { saveTap(p); return; } if (ph !== 'rfly') saveTap(p); else tip(null); grabHold(p); return; } if (ph === 'awaken') { if (K.prefs().seen[G.info.flow] && G.t > .5) G.cine && G.cine.skip && G.cine.skip(); return; } if (ph === 'intro' && G.t > .25) begin(); else if (ph === 'out' && G.t > .55) moveOn(); else if (ph === 'celeb' && G.t > .35) next(); else if (ph === 'end' && G.t > 1) leave(); };
P.move = p => { if (!G || G.paused) return; if (G.hold && G.hold.id === p.id) { aimHold(G.hold, p); if (Math.hypot(p.x - G.hold.x0, p.y - G.hold.y0) > 12) G.hold.t = Math.max(G.hold.t, .161); return; } const d = G.drag; if (!d || d.id !== p.id) return; const now = performance.now(), q = Math.max(8, now - d.lt); d.vx = d.vx * .5 + (p.x - d.x) / q * .5; d.vy = d.vy * .5 + (p.y - d.y) / q * .5; d.lt = now; d.x = p.x; d.y = p.y; if (Math.hypot(p.x - d.x0, p.y - d.y0) > 14 && !d.moved) { d.moved = true; tip(K.knows('kick') ? kickSay() : 'Let go to kick!'); } d.back = p.y > d.y0 + 30 && p.y > E().h * .66; readAim(d, p.x, p.y); };
P.up = p => { if (!G || G.paused) return; { const h = G.hold; if (h && h.id === p.id) { h.id = null; /* a quick tap: he throws himself there. After a real hold his arms stay where they are */ if (!h.real) { G.hold = null; if (G.phase === 'rfly' && !G.dived) saveTap(p); } return; } } const d = G.drag; if (!d || d.id !== p.id) return; if (!d.moved || d.back || Math.hypot(d.x - d.x0, d.y - d.y0) < 24) { stopDrag(); tip('Drag from the ball to the goal'); return; }
  if (d.held < .3 && d.vy < -.25) readAim(d, d.x + d.vx * 130, d.y + d.vy * 130); shoot(); };       // a quick flick carries on the way it was going
P.cancel = p => { if (G && G.hold && G.hold.id === p.id) G.hold.id = null; if (G && G.drag && G.drag.id === p.id) stopDrag(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.left && G.hud.pause) { stopDrag(); if (G.phase !== 'end' && G.phase !== 'pick') G.hud.pause.open(); } });

/* a window for tests */
ST.debug = ST.debug || {};
ST.debug.penalties = { get state() { if (!G) return null; const s = R().shootout({ mode: G.mode, me: G.mine, them: G.theirs }); return { phase: G.phase, t: G.t, mode: G.mode, mine: G.mine.slice(), theirs: G.theirs.slice(), meter: G.meter, on: G.on, rest: G.rest, turn: s.turn, over: s.over, won: s.won, dragging: !!G.drag, power: G.drag ? R().bar(G.drag.held, G.pstats) : 0, zone: G.drag ? G.drag.zone : '', aim: G.drag ? { ...G.drag.aim } : null, contact: G.contact, plan: G.plan || null, shot: G.shot ? { x: G.shot.end.x, y: G.shot.end.y, zone: G.shot.zone, trick: G.shot.trick } : null, kick: G.kick ? { outcome: G.kick.outcome, zone: G.kick.zone, how: G.kick.how, trick: G.kick.trick } : null, ball: G.ball.position.toArray(), stat: { ...G.stat }, paused: G.paused, trick: G.pstats && G.pstats.trick }; }, get raw() { return G; }, awaken: () => awaken(), fill() { if (G && G.on <= 0) { G.rest = 0; G.meter = 100; showFlow(); if (G.phase === 'ready') G.wait = 3.4; } } };
})();
