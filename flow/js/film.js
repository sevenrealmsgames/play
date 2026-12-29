/* WONDER GOALS: a short film for each of the rarest players. Some score from the halfway line, some straight from a corner that curves in.
   ST.go('film', { id, done }) plays one, about eleven seconds; a tap skips to the end. ST.film.has(id) says who has one. Loaded after match.js.
   The kicker always runs up towards -Z, because that's how runup() works. So for a corner the whole stadium is turned round under them: `L()` puts a place in the stadium into the world. */
(function () {
'use strict';
const T = THREE, ST = window.ST, K = ST.kit, E = () => ST.engine, { el, clamp, lerp, V } = K, R = () => ST.rules, smooth = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, { sin, cos, PI, abs, max, min, hypot } = Math;
/* from: 'half' or 'corner'. side: which corner, or which top corner of the goal. bow: how far it swings out (m). rise: how high it climbs. flow: what burns round them. foe: whose goalie is beaten. sky: the weather of that Flow fills the stadium
   shape: how strongly their own special shot shows in the flight. line: what the crowd can't believe */
const FILMS = {
  saber:  { from: 'half', side: 1, bow: 3.5, rise: 5.5, flow: 'predator', foe: 'dark', shape: .7, line: 'FROM HALFWAY?!', end: 'One chance was all it took' },
  lyra:   { from: 'corner', side: 1, bow: 7.5, rise: 6.5, flow: 'emperor', foe: 'galaxy', shape: 1.2, line: 'A CORNER...', end: 'Once is enough' },
  rune:   { from: 'corner', side: -1, bow: 9, rise: 5.5, flow: 'vision', foe: 'ice', shape: 1, line: 'A CORNER...', end: 'It was already written' },
  blaise: { from: 'half', side: -1, bow: 5, rise: 4.5, flow: 'inferno', foe: 'sun', shape: 1.3, line: 'FROM HALFWAY?!', end: 'Too hot to hold' },
  nebula: { from: 'corner', side: 1, bow: 11, rise: 6.8, flow: 'cosmic', foe: 'saturn', shape: 1.8, sky: true, line: 'A CORNER...', end: 'All the way round the moon' },
  zenith: { from: 'half', side: 1, bow: 2.5, rise: 9.5, flow: 'emperor', foe: 'comet', shape: .8, sky: true, line: 'FROM HALFWAY?!', end: 'Everyone, behind me' },
  orion:  { from: 'half', side: -1, bow: 7.5, rise: 8, flow: 'cosmic', foe: 'dark', shape: 1.6, sky: true, line: 'FROM HALFWAY?!', end: 'Look up. That one was mine' },
  kaida:  { from: 'corner', side: -1, bow: 8.5, rise: 7, flow: 'inferno', foe: 'ice', shape: 1.7, sky: true, line: 'A CORNER...', end: 'Dragons do not ask twice' },
  mine:   { from: 'half', side: 1, bow: 9, rise: 9, flow: 'cosmic', foe: 'galaxy', shape: 1.6, sky: true, line: 'FROM HALFWAY?!', end: 'And you made them' },
  stretch: { from: 'corner', side: 1, bow: 9, rise: 6, flow: 'cosmic', foe: 'crater', shape: 1.5, sky: true, line: 'A CORNER...', end: 'Boing!' } };
ST.film = { has: id => !!FILMS[id], ids: Object.keys(FILMS), about: id => FILMS[id].from === 'half' ? 'A goal from the halfway line' : 'A goal straight from a corner' };

/* ---- FILM MOMENTS IN A GAME: when one of the rarest players scores something really special, the goal itself turns into a film: black bars, slow motion, and these cameras. penalties.js and match.js decide when ---- */
ST.film.MOST = 5;       // in one game
/** may this player have one now? Not with reduced motion */
ST.film.ok = (id, n) => !!FILMS[id] && n < ST.film.MOST && !E().reduced;
const aimAt = (c, p, l, fov, roll = 0) => { c.position.copy(p); c.up.set(sin(roll), cos(roll), 0); c.lookAt(l); if (c.zoom !== 1 || c.view && c.view.enabled || abs(c.fov - fov) > .01) { c.zoom = 1; if (c.view && c.view.enabled) c.clearViewOffset(); c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); };
let bars = null; ST.film.bars = on => { document.body.classList.toggle('cine', !!on); if (on && !bars) { const a = el('div', 'fbar top'), b = el('div', 'fbar low'); bars = [a, b]; requestAnimationFrame(() => { a.classList.add('on'); b.classList.add('on'); }); } else if (!on && bars) { const old = bars; bars = null; for (const x of old) { x.classList.remove('on'); setTimeout(() => x.remove(), 520); } } };
/** the run-up. q 0..1: first their face, then down in the grass beside the ball */
ST.film.runCam = (c, q, who, ball) => { if (q < .52) { const h = who.bone('head', t2), k = q / .52, far = who.data.robot ? 1.75 : 1; aimAt(c, t1.set(h.x + .6 - k * .28, h.y - .06, h.z - (2.1 - k * .5) * far), t3.set(h.x, h.y - .02, h.z), 31, .05 - .08 * k); } else { const k = smooth((q - .52) / .48), m = who.root.position; aimAt(c, t1.set(ball.x + 2.05 - k * .45, .34, ball.z - 2.4 + k * .4), t3.set(lerp(ball.x, m.x, .55), .78, lerp(ball.z, m.z, .55)), 50, -.05); } };
/** the flight. u 0..1 of the way (over 1 = it's in). end = where it goes in, z = the goal line. The goal opens towards +Z */
ST.film.shotCam = (c, u, ball, end, z) => { const s = end.x < 0 ? -1 : 1; if (u < .42) { const k = u / .42; t2.set(end.x, end.y, z); t3.copy(ball).sub(t2).setY(0).normalize(); t1.copy(ball).addScaledVector(t3, lerp(1.35, 2.5, smooth(k * 1.5))); t1.y = max(.5, ball.y + lerp(.3, .75, k)); t1.x -= s * .35 * k; aimAt(c, t1, t2.lerp(ball, lerp(.86, .45, smooth(k * 1.2))), lerp(54, 64, k), s * .08 * sin(k * PI)); }
  else if (u < .8) { const k = (u - .42) / .38; aimAt(c, t1.set(-s * (1.5 - k * .3), 1.4, z - 4.3 + k * .3), t3.copy(ball).lerp(t2.set(s * .7, 1.4, z), .58), 58, -.03 * s); }
  else { const k = clamp((u - .8) / .7, 0, 1); aimAt(c, t1.set(s * (.1 + .3 * k), 1.75 + .2 * k, z + 8.2 - k * 1.5), t3.set(end.x * .62, lerp(1.4, end.y, .45), z), 54, .03 * s); } };

const S = ST.scenes.film = { scene: null, camera: null }; let G = null; const t1 = V(), t2 = V(), t3 = V(), own = { x: 0, y: 0 };
/* when things happen (s). The run-up's own length is added to HIT */
const OPEN = 1.7, FACE = 1.45, RUN = OPEN + FACE, FLY = { half: 2.5, corner: 2.7 };
const L = (x, y, z, out = V()) => G.place.group.localToWorld(out.set(x, y, z));

S.enter = ({ id, done }) => { const f = FILMS[id], x = ST.alien[id], scene = S.scene = new T.Scene(), camera = S.camera = new T.PerspectiveCamera(50, E().w / E().h, .1, 420), hl = ST.FIELD.hl, hw = ST.FIELD.hw, foe = ST.rival[f.foe], g = ST.GOAL;
  G = { id, f, x, scene, done, t: 0, step: 0, left: false, wild: [], shot: null }; ST.look.light(scene); G.place = ST.makeStadium('match', { rival: foe }); scene.add(G.place.group); G.place.excite(.25); G.place.dim(.82);
  const corner = f.from === 'corner', s = f.side; G.from = corner ? [s * (hw - 1.3), ST.BALL_R, -hl + .9] : [0, ST.BALL_R, 0]; G.to = corner ? [-s * (g.w / 2 - .55), g.h - .5, -hl - .15] : [s * (g.w / 2 - .6), g.h - .45, -hl - .15];
  if (corner) { const dx = -s * .9, dz = .436, q = Math.atan2(dx, -dz); /* turn the place until "out from the corner flag" is straight ahead */ const a = G.place.group; a.rotation.y = Math.PI - Math.atan2(dx, dz); a.updateMatrixWorld(true); const p = a.localToWorld(t1.set(...G.from)); a.position.set(-p.x, 0, -p.z); void q; }
  G.place.group.updateMatrixWorld(true); G.ball = ST.look.ball(); scene.add(G.ball); G.ball.position.set(0, ST.BALL_R, 0);
  /* the swing: out towards `mid`, then in. A smooth curve through three points */
  G.mid = corner ? [G.from[0] - s * (hw - 1.3) * .62, f.rise * 1.7, -hl + f.bow * 1.35] : [-s * f.bow * 1.6, f.rise * 1.55, -hl * .55];
  G.me = ST.makePlayer(id, { kit: ST.save && ST.save.kit && x.kind === 'human' ? ST.NANA.away : ST.NANA.kit, num: 7 }); const k = ST.kickerStart(G.ball.position); G.me.root.position.set(k.x, 0, k.z); G.me.root.rotation.y = PI; scene.add(G.me.root); G.me.play('ready', { fade: 0 }); G.me.face('focus'); G.me.blinkT = 99;
  G.bot = ST.makeKeeper(foe.goalie, foe.robot, {}); scene.add(G.bot.root); G.bot.root.rotation.y = G.place.group.rotation.y; L(corner ? s * .9 : 0, 0, -hl + .45, G.bot.root.position); G.bot.idle(); G.bot.mood('alert'); G.bot.still = true;
  /* two of the beaten team, who can only watch */
  const them = x.kind === 'human' ? foe.lines.alien : foe.lines.human; G.foes = [0, 1].map(i => { const a = ST.makePlayer(them[i], { kit: foe.kit, num: 3 + i * 2, low: true }), p = corner ? [s * (3.4 - i * 5.2), 0, -hl + 5.2 + i * 1.6] : [(i ? 1 : -1) * 3.1 - s * .6, 0, -hl * (.42 + i * .16)]; L(...p, a.root.position); scene.add(a.root); a.play('ready', { fade: 0 }); a.root.rotation.y = G.place.group.rotation.y + (corner ? s * 1.2 : 0); return a; });
  ST.fx.use(scene, camera); ST.fx.warm(f.flow); ST.sound && ST.sound.warm && ST.sound.warm(f.flow); G.me.update(.016);
  const h = document.getElementById('hud'); document.body.classList.add('film'); G.top = el('div', 'fbar top'); G.low = el('div', 'fbar low'); G.shout = el('div', 'shouts'); G.skip = el('div', 'fskip', h, 'Tap to skip'); requestAnimationFrame(() => { if (G) { G.top.classList.add('on'); G.low.classList.add('on'); } });
  K.music(null); K.crowd(.25); G.hit = RUN + G.me.runupTime(.8, null); G.land = G.hit + FLY[f.from]; look(0, 0); };
S.exit = () => { if (!G) return; document.body.classList.remove('film'); for (const w of G.wild) w.stop && w.stop(); K.stopLoop && K.stopLoop(); ST.fx.weather && ST.fx.weather(null); for (const a of [G.me, G.bot, ...G.foes]) { a.root.removeFromParent(); a.dispose(); } G.place.dispose(); K.dispose(G.ball); E().scale = 1; G = null; S.scene = S.camera = null; };
S.down = () => { if (G && G.t > .4) finish(); };
const finish = () => { if (!G || G.left) return; G.left = true; const d = G.done; ST.go2 = 0; d && d(); };

/* where the ball is, f 0..1 of its flight, in the stadium */
const curve = (f, out) => { const a = G.from, m = G.mid, b = G.to, q = 1 - f, w = f < 1 ? sin(PI * f) : 0, p = R().path(G.x.shot.path, f, own), k = G.f.shape; for (const [i, c] of [['x', 0], ['y', 1], ['z', 2]]) out[i] = q * q * a[c] + 2 * q * f * m[c] + f * f * b[c]; const dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1; out.x += -dz / l * p.x * k; out.z += dx / l * p.x * k; out.y = max(ST.BALL_R, out.y + p.y * k * w); return out; };
const say = (t, o) => K.banner(G.shout, t, o), burst = (at, kind, o) => ST.fx.burst(at, kind, o);

/* ---- the camera: [when it cuts in, place, looking at, lens] ---- everything eases inside a shot and cuts between them */
const see = (p, l, fov, roll = 0) => { const c = S.camera, w = E().w / E().h; c.position.copy(p); c.up.set(sin(roll), cos(roll), 0); c.lookAt(l); const v = w > 1 ? fov * .78 : fov; if (abs(c.fov - v) > .01) { c.fov = v; c.updateProjectionMatrix(); } };
const look = (t, dt) => { const f = G.f, corner = f.from === 'corner', s = f.side, hl = ST.FIELD.hl, me = G.me.root.position, b = G.ball.position, H = G.me.height, calm = E().reduced;
  if (t < OPEN) { /* 1. small against the whole stadium, dark, the goal far away */ const q = calm ? .5 : smooth(t / OPEN); if (corner) see(L(s * (ST.FIELD.hw - 5.6 + q * .7), .45 + q * .25, -hl + 4.6 - q * .5, t1), t2.set(me.x * .55, 1.6, me.z * .55), 50, .03 * s); else see(t1.set(-1.75 + q * .5, .5 + q * .35, 8.1 - q * .9), t2.set(-.55, 1.7, -8), 52, -.03); return; }
  if (t < RUN) { /* 2. their face, and the Flow catches fire */ const q = calm ? .5 : (t - OPEN) / FACE, h = G.me.bone('head', t2); const far = G.x.robot ? 1.75 : 1; see(t1.set(h.x + .62 - q * .3, h.y - .06, h.z - (2.15 - q * .55) * far), t3.set(h.x, h.y - .02, h.z), 30, .05 - .08 * q); return; }
  if (t < G.hit - .02) { /* 3. down in the grass beside the ball while they run at it */ const q = calm ? .5 : smooth((t - RUN) / (G.hit - RUN)); see(t1.set(2.1 - q * .5, .34, -2.5 + q * .5), t3.set(me.x * .55, .75 + .12 * q, me.z * .55), 50, -.05); return; }
  const u = (t - G.hit) / (G.land - G.hit);
  if (u < .5) { /* 4. chasing the ball, close behind it */ const q = min(1, u / .5); curve(min(1, u + .16), t2); L(t2.x, t2.y, t2.z, t2); t3.copy(b).sub(t2).normalize(); const d = lerp(1.5, 3.4, smooth(q * 2)); t1.copy(b).addScaledVector(t3, d); t1.y = max(.5, t1.y + lerp(.35, 1.5, smooth(q * 1.6))); if (!G.eye) G.eye = t1.clone(); G.eye.lerp(t1, calm ? 1 : 1 - Math.exp(-dt * (corner ? 15 : 9))); t2.lerp(b, corner ? .8 : .55); t2.lerp(L(0, 1.4, -hl, t3), (corner ? .08 : .3) * smooth(q * 1.5)); see(G.eye, t2, lerp(56, 66, q), (corner ? -s : s) * .10 * sin(q * PI)); return; }
  if (u < .84 && corner) { /* 5. from the edge of the box, turning with the ball: it goes wide, wide... and bends back in */ const q = (u - .5) / .34; see(L(-s * (3.4 - q), 1.25 + q * .3, -hl + 12.5 - q * 1.6, t1), t3.copy(b).lerp(L(-s * .6, 1.5, -hl, t2), .1 + .34 * q * q), 62, -.04 * s); return; }
  if (u < .84) { /* 5. behind the net: it comes straight at you, and the goalie takes off */ const q = (u - .5) / .34; see(L(-s * (1.5 - q * .3), 1.45, -hl - 4.6 + q * .3, t1), t3.copy(b).lerp(L(s * .8, 1.4, -hl, t2), .62), 56, -.03 * s); return; }
  if (t < G.land + 1.15) { /* 6. the last metres, slowly, from in front */ const q = clamp((t - (G.land - .16 * (G.land - G.hit))) / 1.5, 0, 1); see(L((corner ? -s : s) * (.2 + .3 * q), 1.7 + .25 * q, -hl + 8.6 - q * 1.5, t1), L((corner ? -s : s) * 2, ST.GOAL.h * .7, -hl, t2), 54, .03 * s); return; }
  /* 7. the celebration */ const c = G.me.bone('hips', t2), q = smooth((t - G.land - 1.15) / 3.6); if (!G.end) G.end = c.clone(); G.end.lerp(c, 1 - Math.exp(-dt * 4)); const a = lerp(-.55, .3, calm ? .5 : q), d = lerp(4.9, 4.1, q); see(t1.set(G.end.x + sin(a) * d, .85 + .25 * q, G.end.z - cos(a) * d), t3.set(G.end.x, max(.95, G.end.y * .9) + .32, G.end.z), 46); };

/* ---- what happens when ---- */
const CUES = [
  [.2, () => { say(G.f.line, { size: 'mid', secs: 1.35, color: '#fff', sub: G.x.name }); K.snd('heartbeat'); }],
  [.95, () => K.snd('heartbeat')],
  [OPEN, () => { const f = G.f; G.me.flow(f.flow); G.wild.push(ST.fx.aura(G.me, f.flow, { power: 1 })); K.flowSound(f.flow, 'awaken'); G.me.face('focus'); G.place.dim(.35); K.crowd(.6); G.place.excite(.6); if (f.sky && ST.fx.weather) ST.fx.weather(f.flow); }],
  [OPEN + .85, () => G.me.face('cool')],
  [RUN, () => { const f = G.f; G.me.face('shout'); G.wild.push(ST.fx.trail(G.me.root, f.flow, { kind: 'run' })); L(...G.to, t1); curve(.2, t2); L(t2.x, .2, t2.z, t2); G.me.runup({ ball: G.ball.position, target: t2.clone().setY(1.2), power: .8, flow: null, hint: .4, onStep: () => K.snd('step', { v: .7 }), onContact: strike }); }]];
const strike = () => { if (!G || G.shot) return; const f = G.f; G.shot = { t: G.t }; G.hit = G.t; G.land = G.hit + FLY[f.from]; K.snd('firekick'); K.flowSound(f.flow, 'shot'); burst(G.ball.position, 'shot', { flow: f.flow, scale: 1.3 }); E().shake(.3); if (!E().reduced) E().slowmo(.12, .42); G.wild.push(ST.fx.trail(G.ball, f.flow, { kind: 'ball', size: .3 })); G.place.dim(0); K.whoa && K.whoa(FLY[f.from] + .4); say(G.x.shot.name.toUpperCase(), { size: 'mid', secs: 1.1, color: K.ink2(f.flow)[0], color2: K.ink2(f.flow)[1] }); for (const a of G.foes) a.look(G.ball.position); };
const AFTER = [ // seconds from the ball reaching the goal (minus = before)
  [-1.15, () => { if (G.f.from === 'corner') say('IT’S CURVING IN!', { size: 'mid', secs: 1, color: '#fff' }); }],
  [-.62, () => { L(...G.to, t1); L(G.to[0], G.to[1], G.to[2] + .5, t1); const c = L(0, 1.2, -ST.FIELD.hl + .5, t2); t1.lerp(c, .16); G.bot.dive({ at: t1, time: .66, result: 'miss', side: G.to[0] < 0 ? -1 : 1 }); K.snd('stretch'); }],
  [-.36, () => { if (!E().reduced) E().slowmo(.32, 1.0); K.snd('heartbeat'); }],
  [0, () => { const f = G.f, b = G.ball.position; G.place.goals[0].ripple(b, 1.6); K.snd('net'); burst(b, 'goal', { flow: f.flow, scale: 1.9 }); ST.sound && ST.sound.cheer && ST.sound.cheer(); K.crowd(1); G.place.excite(1); E().shake(.35); K.lines(E().toScreen(b), ST.flow[f.flow].c[0]); say('WHAT A GOAL!', { secs: 1.5, color: K.ink2(f.flow)[0], color2: K.ink2(f.flow)[1] }); for (const a of G.foes) { a.look(null); a.play('sad', { fade: .3 }); } G.bot.mood('sad'); }],
  [1.15, () => { const f = G.f, r = ST.rarity[G.x.rarity]; G.me.play(G.x.celeb.id, { fade: .12 }); G.me.face('grin'); K.snd('win' + (r.i >= 6 ? 5 : 4), { v: .7 }); const p = G.me.root.position; burst(t1.set(p.x, 2.4, p.z - .4), 'confetti', { scale: 1.5 }); say(G.x.name.toUpperCase(), { secs: 9, color: r.color, color2: r.color2, sub: G.f.end }); }],
  [1.9, () => { const p = G.me.root.position; burst(t1.set(p.x + .8, 2.7, p.z - .6), 'confetti', { scale: 1.3 }); }],
  [4.9, () => finish()]];
S.update = (dt, real) => { if (!G) return; G.t += dt; const t = G.t, b = G.ball.position; while (G.step < CUES.length && t >= CUES[G.step][0]) CUES[G.step++][1](); G.me.update(dt); if (!G) return;
  if (G.shot) { const u = (t - G.hit) / (G.land - G.hit); if (u < 1) { curve(clamp(u, 0, 1), t1); L(t1.x, t1.y, t1.z, b); G.ball.spin.rotation.x -= dt * 16; G.ball.spin.rotation.y += dt * 9 * G.f.side; } else { /* into the net, and down it */ if (!G.drop) { curve(.97, t1); G.drop = { v: V(G.to[0] - t1.x, G.to[1] - t1.y, G.to[2] - t1.z).multiplyScalar(6), p: V(...G.to) }; G.drop.v.z = -7; } const d = G.drop, back = -ST.FIELD.hl - ST.GOAL.d + .35; d.v.y -= 5.5 * dt; d.p.addScaledVector(d.v, dt); if (d.p.z < back) { d.p.z = back; d.v.z *= -.12; d.v.x *= .3; } if (d.p.y < ST.BALL_R) { d.p.y = ST.BALL_R; d.v.y *= -.35; d.v.x *= .7; } d.p.x = clamp(d.p.x, -ST.GOAL.w / 2 + .3, ST.GOAL.w / 2 - .3); L(d.p.x, d.p.y, d.p.z, b); }
    G.after = G.after || 0; while (G && G.after < AFTER.length && t - G.land >= AFTER[G.after][0]) AFTER[G.after++][1](); if (!G) return; }
  G.bot.update(dt); for (const a of G.foes) a.update(dt); G.place.update(dt); K.bannerTick(G.shout, real); look(G.t, dt); { const c = S.camera.position; for (const a of [G.me, ...G.foes]) { const q = a.root.position, near = hypot(q.x - c.x, q.z - c.z); a.root.visible = !(G.shot && t < G.land + 1.1 && near < 2.4); } } };
S.resize = () => { if (S.camera) S.camera.updateProjectionMatrix(); };
ST.debug = ST.debug || {}; ST.debug.film = { get raw() { return G; } };
})();
