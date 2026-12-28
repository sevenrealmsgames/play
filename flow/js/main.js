/* The engine: one renderer, one clock, one screen at a time. Loaded last. */
(function () {
'use strict';
const T = THREE, ST = window.ST, cv = document.getElementById('c'), hud = document.getElementById('hud');
const E = ST.engine = { time: 0, scale: 1, quality: 2, reduced: matchMedia('(prefers-reduced-motion:reduce)').matches, w: 393, h: 852 };
let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, stencil: true, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('boot').textContent = 'This phone or browser can’t show 3D, which this game needs. Try it in Safari or Chrome.'; throw e; }
E.renderer = R; R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NoToneMapping; R.autoClear = true; R.setClearColor(0x0a0818);
const DPR = [1, 1.5, 2];
E.fit = () => { E.w = innerWidth || 393; E.h = innerHeight || 852; R.setPixelRatio(Math.min(devicePixelRatio || 1, DPR[E.quality])); R.setSize(E.w, E.h, false); if (ST.scene) { const c = ST.scene.camera; if (c) { c.aspect = E.w / E.h; c.updateProjectionMatrix(); } ST.scene.resize && ST.scene.resize(E.w, E.h); } };
addEventListener('resize', E.fit);

/* camera shake and slow motion, for any scene */
let shake = 0, slowT = 0, slowS = 1; const off = new T.Vector3();
E.shake = a => { if (!E.reduced) shake = Math.max(shake, a); };
E.slowmo = (s, secs) => { slowS = s; slowT = secs; };                     // secs are real seconds

/* screens. ST.scenes[name] = { enter(opts), exit(), update(dt, realDt), scene, camera, down(p), move(p), up(p), cancel(p), resize(w,h) } */
ST.scenes = ST.scenes || {}; ST.scene = null; ST.sceneName = '';
ST.go = (name, opts = {}) => { const next = ST.scenes[name]; if (!next) throw Error('no scene ' + name); if (ST.scene && ST.scene.exit) ST.scene.exit(); hud.replaceChildren(); slowT = 0; shake = 0; slowS = 1; ST.scene = next; ST.sceneName = name; document.body.dataset.scene = name; next.enter(opts); E.fit(); };

/* one finger on the picture; p = { x, y (px), nx, ny (-1..1), id, t } */
const pt = e => ({ x: e.clientX, y: e.clientY, nx: e.clientX / E.w * 2 - 1, ny: 1 - e.clientY / E.h * 2, id: e.pointerId, t: E.time });
for (const [ev, fn] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'cancel']]) cv.addEventListener(ev, e => { if (ev === 'pointerdown') { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} ST.sound && ST.sound.unlock && ST.sound.unlock(); } ST.scene && ST.scene[fn] && ST.scene[fn](pt(e)); });
addEventListener('pointerdown', () => ST.sound && ST.sound.unlock && ST.sound.unlock(), true);
document.addEventListener('gesturestart', e => e.preventDefault()); cv.addEventListener('contextmenu', e => e.preventDefault());

/* turns a finger position into a point on a plane */
const ray = new T.Raycaster(), v2 = new T.Vector2(); E.pick = (p, plane, out = new T.Vector3()) => { v2.set(p.nx, p.ny); ray.setFromCamera(v2, ST.scene.camera); return ray.ray.intersectPlane(plane, out); };
/* where a 3D point is on the screen, in px */
const v3 = new T.Vector3(); E.toScreen = v => { v3.copy(v).project(ST.scene.camera); return { x: (v3.x + 1) / 2 * E.w, y: (1 - v3.y) / 2 * E.h, behind: v3.z > 1 }; };

/** one step of the game. Tests call this themselves to run the game faster than real time. */
E.step = (real) => { real = Math.min(real, .05); if (slowT > 0) { slowT -= real; if (slowT <= 0) slowS = 1; } const dt = real * (slowT > 0 ? slowS : 1) * E.scale; E.time += dt; const s = ST.scene; if (!s) return; s.update(dt, real); ST.fx && ST.fx.update && ST.fx.update(dt, real); };
E.draw = () => { const s = ST.scene; if (!s || !s.scene || !s.camera) return; const c = s.camera; if (shake > .001) { off.set((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0); c.position.add(off); c.updateMatrixWorld(); R.render(s.scene, c); c.position.sub(off); shake *= .88; } else R.render(s.scene, c); };

/* if frames are slow for a while, draw fewer pixels, then fewer effects. fx.js and stadium.js read E.quality */
let last = 0, frames = 0, avg = 1 / 60, base = 0, from = -1, hold = 0, touched = false; E.auto = true; E.paused = false;
addEventListener('pointerdown', () => { touched = true; }, { capture: true, once: true });
/* phones hold a page at 30 to save power, however little there is to draw. So if drawing less doesn't help, go back up and leave it alone */
const judge = real => { if (!E.auto || !touched || real > .25) return; avg += (real - avg) * .03; if (++frames < 90) return;
  if (avg < .024) { from = -1; if (avg < .02) hold = 0; return; } if (avg < hold) return;
  if (E.quality > 0) { if (from < 0) { from = E.quality; base = avg; } E.quality--; frames = 0; E.fit(); }
  else if (from > 0) { if (avg > base * .9) { E.quality = from; hold = avg * 1.3; E.fit(); } from = -1; frames = 0; } };
const loop = now => { requestAnimationFrame(loop); const real = (now - last) / 1000; last = now; if (E.paused || real <= 0) return; judge(real); E.step(real); E.draw(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) ST.sound && ST.sound.hush && ST.sound.hush(true); else { last = performance.now(); ST.sound && ST.sound.hush && ST.sound.hush(false); } });

/* the lettering comes from Google Fonts. Never wait more than a second and a half for it: the title draws itself again if it turns up late */
ST.fonts = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'lettering/lettering.css'; l.onload = l.onerror = () => { ST.fontsIn = true; ok(); }; document.head.append(l); });
window.addEventListener('DOMContentLoaded', async () => { await Promise.race([ST.fonts, new Promise(ok => setTimeout(ok, 1500))]); document.getElementById('boot').remove(); ST.save && ST.save.load && ST.save.load(); E.fit(); ST.start ? ST.start() : null; last = performance.now(); requestAnimationFrame(loop); });
})();
