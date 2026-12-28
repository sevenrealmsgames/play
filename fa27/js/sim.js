/* FA27 Ultimate Football: the football itself. Bodies, ball, touches, kicks and the person's controls.
   No drawing in here: it runs the same in a phone, a test or Node, and the same seed always gives the same match.
   Its helpers are shared with ai.js, keeper.js and rules.js through FA.sim. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {};
const { sin, cos, atan2, hypot, abs, min, max, sqrt, PI, sign, exp, atan, ceil, floor } = Math;

/* The pitch and the ball, in metres and seconds */
const HX = 52.5, HZ = 34, GW = 3.66, GH = 2.44, DEEP = 2, R = .11, G = 9.81, DRAG = .0115, MAGNUS = .0042, ROLL = 1.3, HOLD = 5.4, DT = 1 / 60;

/* Small maths helpers. Angles are "face" angles: direction = (sin a, cos a) in (x, z) */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const ang = (x, z) => atan2(x, z), turn = (from, to) => { let d = (to - from) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z), soft = v => 1 / (1 + exp(-v));
const random = seed => { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* Shapes to fall back on when data.js is not loaded (tests) */
const F = s => s.split(' ').map(q => { const [pos, x, z] = q.split(','); return { pos, x: +x, z: +z }; });
const FORMATIONS = { '4-3-3': F('GK,-.95,0 LB,-.55,-.75 CB,-.62,-.26 CB,-.62,.26 RB,-.55,.75 CM,-.05,-.42 CDM,-.2,0 CM,-.05,.42 LW,.5,-.75 ST,.62,0 RW,.5,.75'),
  '4-4-2': F('GK,-.95,0 LB,-.55,-.75 CB,-.62,-.26 CB,-.62,.26 RB,-.55,.75 LM,.05,-.78 CM,-.1,-.25 CM,-.1,.25 RM,.05,.78 ST,.6,-.2 ST,.6,.2') };

/* ---------------------------------------------------------------- the ball */

/* One step of free flight or rolling. Gives back the bounce speed, or 0 */
function fly(b, dt) {
  let hit = 0;
  if (b.y > R + .004 || b.vy > .25) {
    const s = DRAG * sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), ax = -s * b.vx + MAGNUS * (b.wy * b.vz - b.wz * b.vy), ay = -G - s * b.vy + MAGNUS * (b.wz * b.vx - b.wx * b.vz), az = -s * b.vz + MAGNUS * (b.wx * b.vy - b.wy * b.vx);
    b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const k = 1 - .25 * dt; b.wx *= k; b.wy *= k; b.wz *= k;
    if (b.y < R && b.vy < 0) { hit = -b.vy; b.y = R; b.vy = hit < .9 ? 0 : hit * .56; b.vx += (-b.wz * R - b.vx) * .2; b.vz += (b.wx * R - b.vz) * .2; b.wx += (b.vz / R - b.wx) * .6; b.wz += (-b.vx / R - b.wz) * .6; b.wy *= .6; }
  } else {
    b.y = R; b.vy = 0; const s = sqrt(b.vx * b.vx + b.vz * b.vz), k = s > .001 ? max(0, s - (ROLL + DRAG * s * s) * dt) / s : 0;
    b.vx *= k; b.vz *= k; b.x += b.vx * dt; b.z += b.vz * dt; b.wx = b.vz / R; b.wz = -b.vx / R; b.wy *= .97;
  }
  return hit;
}
/* How hard to roll the ball so it covers d metres and still has speed v1, and how long it takes */
const rollSpeed = (d, v1) => sqrt(max(0, (v1 * v1 + ROLL / DRAG) * exp(2 * DRAG * d) - ROLL / DRAG));
const rollTime = (v0, v1) => (atan(v0 * sqrt(DRAG / ROLL)) - atan(v1 * sqrt(DRAG / ROLL))) / sqrt(DRAG * ROLL);
const rollLeft = (v0, d) => sqrt(max(0, (v0 * v0 + ROLL / DRAG) * exp(-2 * DRAG * d) - ROLL / DRAG));

const T = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
const copy = (a, b) => { a.x = b.x; a.y = b.y; a.z = b.z; a.vx = b.vx; a.vy = b.vy; a.vz = b.vz; a.wx = b.wx; a.wy = b.wy; a.wz = b.wz; return a; };
/* Find the launch for a ball in the air that comes down to height ty at (tx, tz), leaving the foot at angle el */
function solveLoft(b, tx, tz, ty, el, curl) {
  const dx = tx - b.x, dz = tz - b.z, d = max(1, hypot(dx, dz)), back = min(45, 10 + d); let v = sqrt(G * d / sin(2 * el)) * 1.08, a = ang(dx, dz), out = null;
  for (let k = 0; k < 6; k++) {
    const h = v * cos(el), ux = sin(a), uz = cos(a); T.x = b.x; T.y = max(b.y, R); T.z = b.z; T.vx = ux * h; T.vz = uz * h; T.vy = v * sin(el); T.wx = -uz * back; T.wz = ux * back; T.wy = curl;
    out = { vx: T.vx, vy: T.vy, vz: T.vz, wx: T.wx, wy: T.wy, wz: T.wz, t: 0 };
    let n = 0; while (n++ < 330) { fly(T, DT); if ((T.vy < 0 && T.y <= ty) || T.y <= R) break; }
    out.t = n * DT; const gx = T.x - b.x, gz = T.z - b.z, g = max(.5, hypot(gx, gz)); if (abs(g - d) < .15 && abs(turn(ang(gx, gz), ang(dx, dz))) < .01) break;
    v = clamp(v * Math.pow(d / g, .6), 4, 36); a += turn(ang(gx, gz), ang(dx, dz));
  }
  return out;
}
/* Find the launch that sends the ball through (gx, ty, tz) at a given speed, whatever the curl */
function solveShot(b, gx, ty, tz, speed, curl, top) {
  let ay = ty, az = tz, out = null; const s = sign(gx - b.x) || 1;
  for (let k = 0; k < 5; k++) {
    const dx = gx - b.x, dy = ay - b.y, dz = az - b.z, d = hypot(dx, dy, dz) || 1, v = speed / d, u = hypot(dx, dz) || 1;
    T.x = b.x; T.y = b.y; T.z = b.z; T.vx = dx * v; T.vy = dy * v; T.vz = dz * v; T.wx = dz / u * top; T.wz = -dx / u * top; T.wy = curl; out = { vx: T.vx, vy: T.vy, vz: T.vz, wx: T.wx, wy: T.wy, wz: T.wz, t: 0 };
    let n = 0; while (n++ < 240 && (gx - T.x) * s > 0) fly(T, DT); out.t = n * DT; if (n > 239) break;
    az += (tz - T.z) * .9; if (ty > .35) ay = clamp(ay + (ty - T.y) * .9, .05, 9); else ay = R;
  }
  return out;
}

/* Where a free ball is going to be: 5 seconds ahead, 30 points a second. The same sums as the real ball, so it is exact until somebody touches it */
const AHEAD = 150;
function foresee(m) {
  const p = m.path; copy(T, m.ball); p.n = m.n; p.out = AHEAD;
  for (let k = 0; k < AHEAD; k++) { p.x[k] = T.x; p.y[k] = T.y; p.z[k] = T.z; p.v[k] = hypot(T.vx, T.vz); if (p.out === AHEAD && (abs(T.x) > HX + .3 || abs(T.z) > HZ + .3)) p.out = k; fly(T, DT); fly(T, DT); }
}

/* The frame of the goal and its net. px, py, pz: where the ball was a moment ago */
function frame(m, b, px, py, pz) {
  const s = b.x < 0 ? -1 : 1, gx = s * HX;
  if (abs(b.x) < HX - 1.2 || abs(b.z) > GW + 1.5 || b.y > GH + 1) return;
  const hit = (nx, ny, nz, l, r) => { nx /= l; ny /= l; nz /= l; const vn = b.vx * nx + b.vy * ny + b.vz * nz; b.x += nx * (r - l); b.y += ny * (r - l); b.z += nz * (r - l); if (vn < 0) { const v = -vn; b.vx += nx * v * 1.62; b.vy += ny * v * 1.62; b.vz += nz * v * 1.62; b.wx *= .3; b.wy *= .3; b.wz *= .3; if (v > 1) { m.say('post', { v }); m.fresh = true; } } };
  const r = R + .06, side = b.z < 0 ? -1 : 1, dx = b.x - gx, dz = b.z - side * (GW + .06), dy = b.y - (GH + .06);
  if (b.y < GH + .1) { const l = hypot(dx, dz); if (l < r && l > 0) hit(dx, 0, dz, l, r); }
  if (abs(b.z) < GW + .1) { const l = hypot(dx, dy); if (l < r && l > 0) hit(dx, dy, 0, l, r); }
  /* the net: a soft box behind the line, felt from inside and outside */
  const deep = (b.x - gx) * s, was = (px - gx) * s; if (deep < .06 && was < .06) return;
  const inside = m.inNet || (was >= 0 && abs(pz) < GW && py < GH && was < DEEP), net = v => { if (v > 1.2 && m.n - m.netN > 9) { m.netN = m.n; m.say('net', { v, side: s > 0 ? 1 : 0 }); } m.fresh = true; };
  if (inside) {
    const back = DEEP - R; if (deep > back) { net(abs(b.vx)); b.x = gx + s * back; b.vx *= -.12; b.vz *= .5; b.vy *= .5; }
    if (abs(b.z) > GW - R) { net(abs(b.vz)); b.z = side * (GW - R); b.vz *= -.12; b.vx *= .6; }
    if (b.y > GH - R && deep > .1) { net(abs(b.vy)); b.y = GH - R; b.vy = -abs(b.vy) * .1; b.vx *= .6; }
    if (deep < .15 && m.inNet) { b.x = gx + s * .15; b.vx = s * abs(b.vx) * .2; }
  } else if (deep > 0 && deep < DEEP + R && b.y < GH + R) {
    if (abs(b.z) < GW + R && abs(pz) >= GW + R - .001) { net(abs(b.vz)); b.z = side * (GW + R); b.vz *= -.15; b.vx *= .6; }
    else if (abs(b.z) < GW + R && py >= GH + R - .01) { net(abs(b.vy)); b.y = GH + R; b.vy = abs(b.vy) * .15; b.vx *= .8; }
    else if (abs(b.z) < GW + R && was >= DEEP + R - .01) { net(abs(b.vx)); b.x = gx + s * (DEEP + R); b.vx *= -.15; }
  }
}

/* ---------------------------------------------------------------- bodies */

const rate = (p, k) => (p.card[k] == null ? 60 : p.card[k]) / 100;
const topSpeed = (m, p) => p.top * m.lv[p.team].speed * (.9 + .1 * min(1, p.stam * 1.7));
/* Roughly how long a player needs to get within r of a point, from how he is moving now */
function runTime(m, p, x, z, r) {
  const dx = x - p.x - p.vx * .15, dz = z - p.z - p.vz * .15, l = hypot(dx, dz), d = l - r; if (d <= 0) return 0;
  const V = p.vmax, v0 = clamp((p.vx * dx + p.vz * dz) / l, -3, V), a = 5.6, d1 = (V * V - v0 * v0) / (2 * a);
  return .06 + (d < d1 ? (sqrt(v0 * v0 + 2 * a * d) - v0) / a : (V - v0) / a + (d - d1) / V);
}
/* Speeds change by pushing on the ground, so there is a limit to speeding up, braking and turning */
function move(m, p, dt) {
  const V = p.vmax, w = hypot(p.wx, p.wz); let wx = p.wx, wz = p.wz; if (w > V) { wx *= V / w; wz *= V / w; }
  const s = p.speed, keen = p.act && !p.act.done && (p.act.at || p.act.run) ? 22 : 8; let ax = (wx - p.vx) * keen, az = (wz - p.vz) * keen;
  if (s > .4) {
    const ux = p.vx / s, uz = p.vz / s, go = (p.push * (1 - .78 * s / p.top) + .7) * (p.burst > m.n ? 1.3 : 1); let f = ax * ux + az * uz, sx = ax - f * ux, sz = az - f * uz; const q = hypot(sx, sz), lat = 8.6;
    f = clamp(f, -8.4, go); if (q > lat) { sx *= lat / q; sz *= lat / q; } ax = f * ux + sx; az = f * uz + sz;
  } else { const q = hypot(ax, az); if (q > p.push) { ax *= p.push / q; az *= p.push / q; } }
  p.vx += ax * dt; p.vz += az * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.speed = hypot(p.vx, p.vz);
  /* turning the body: quick when standing, slower at a sprint, and never a jump */
  if (p.act && p.act.rate != null) p.fr = p.act.rate; /* spinning with the ball */ else { const f = p.wf != null ? p.wf : p.speed > .7 ? ang(p.vx, p.vz) : p.face, e = turn(p.face, f), mr = p.gentle ? 5 : 8.5 - 3.4 * min(1, p.speed / 8);
  p.fr += clamp(clamp(e * 9, -mr, mr) - p.fr, -70 * dt, 70 * dt); } p.face = turn(0, p.face + p.fr * dt);
  /* breath: sprinting costs, everything else gives a little back */
  const eff = p.speed / p.top; p.stam = clamp(p.stam + (eff > .82 ? -.0085 * (1.5 - rate(p, 'phy')) : eff > .55 ? -.0012 : .0035) * dt, .05, 1);
  p.look.x += (m.eye.x - p.look.x) * min(1, 7 * dt); p.look.z += (m.eye.z - p.look.z) * min(1, 7 * dt);
}
/* Nobody stands on anybody else: close bodies ease apart, and strong ones give less ground */
function apart(m) {
  const P = m.players;
  for (let i = 0; i < 22; i++) { const a = P[i]; if (a.off) continue; for (let j = i + 1; j < 22; j++) { const b = P[j], dx = b.x - a.x, dz = b.z - a.z; if (dx > .95 || dx < -.95 || dz > .95 || dz < -.95 || b.off) continue;
    const low = a.down || b.down, gap = low ? .5 : .72, l = hypot(dx, dz) || .001; if (l > gap + .2) continue;
    const nx = l > .002 ? dx / l : 1, nz = l > .002 ? dz / l : 0, share = clamp(.5 + (rate(b, 'phy') - rate(a, 'phy')) * .9, .2, .8);
    /* shoulders meeting: take away the speed that brings them together */
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vn < 0) { const k = min(.2, -vn * (l < gap ? .4 : .1)); a.vx -= nx * k * share; a.vz -= nz * k * share; b.vx += nx * k * (1 - share); b.vz += nz * k * (1 - share); }
    if (l < gap) { const k = min(.06, (gap - l) * .4); a.x -= nx * k * share; a.z -= nz * k * share; b.x += nx * k * (1 - share); b.z += nz * k * (1 - share); a.bump = b.bump = m.n; }
  } }
  for (const p of P) { p.speed = hypot(p.vx, p.vz); const X = HX + 4.4, Z = HZ + 3.6; if (p.x > X || p.x < -X) { p.x = clamp(p.x, -X, X); p.vx = 0; } if (p.z > Z || p.z < -Z) { p.z = clamp(p.z, -Z, Z); p.vz = 0; }
    /* and nobody walks through the goal */
    if (abs(p.x) > HX - .3 && abs(p.z) < GW + .3 && !m.inNet) for (const s of [-1, 1]) { const q = hypot(p.x - sign(p.x) * HX, p.z - s * (GW + .06)); if (q < .38 && q > 0) { p.x += (p.x - sign(p.x) * HX) / q * .02; p.z += (p.z - s * (GW + .06)) / q * .02; } } }
}
/* Run (or walk) to a spot and settle there without shuffling about. sp: how fast he would like to go */
function goTo(m, p, x, z, sp, face) {
  const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz);
  if (p.settled && d < 1.1) { p.wx = p.wz = 0; } else if (d < .3) { p.settled = true; p.wx = p.wz = 0; }
  else { p.settled = false; const v = min(sp, sqrt(2 * 3.4 * d), d * 2.2 + .3); p.wx = dx / d * v; p.wz = dz / d * v; }
  /* running men look where they run, slow ones side-step and keep looking at the play. Two speeds, so that nobody dithers between the two */
  const back = face != null && abs(turn(face, ang(p.vx, p.vz))) > 1.9; const run = p.speed > (back ? 2.7 : 4.4) ? true : p.speed < (back ? 1.7 : 3) ? false : p.ahead; if (run !== p.ahead && m.n - p.changed > 40) { p.ahead = run; p.changed = m.n; } p.gentle = true; p.wf = face != null && !p.ahead ? face : p.speed > 1.2 ? ang(p.vx * .7 + p.wx * .3, p.vz * .7 + p.wz * .3) : hypot(p.wx, p.wz) > .6 ? ang(p.wx, p.wz) : null;
}
const toBall = (m, p) => ang(m.ball.x - p.x, m.ball.z - p.z);
/* How crowded a player is: 0 free, 1 somebody is right on him */
function pressure(m, p, x, z) { let q = 0; const at = x == null; if (at) { x = p.x; z = p.z; } for (const o of m.players) if (o.team !== p.team && !o.off && !o.down) { const d = hypot(o.x + o.vx * .2 - x, o.z + o.vz * .2 - z); if (d < 4) q = max(q, clamp((4 - d) / 3, 0, 1)); } return q; }

/* ---------------------------------------------------------------- acts: kicks, traps, tackles... */

/* Begin a movement. contact: when ball and body meet; more: anything else the act should carry */
function act(m, p, name, contact, dur, more) {
  p.act = Object.assign({ name, t: 0, dur, contact, foot: p.card.foot || 'R', dx: 0, dz: 0, h: 0, power: 0, id: ++m.ids, done: false, go: null, at: null }, more); p.settled = false; return p.act;
}
const FOLLOW = { pass: .26, longpass: .4, shoot: .46, volley: .42, header: .34, throwin: .4, gk_kick: .5, gk_throw: .4 };
/* Plan a kick. k = { kind:'ground'|'loft'|'shot', name, tx, tz, ty, v1, speed, el, to, use }; meet: the moment of a first-time hit, if the ball is still coming */
function startKick(m, p, k, meet) {
  const b = m.ball, bx = meet ? meet.x : b.x, bz = meet ? meet.z : b.z, a = ang(k.tx - bx, k.tz - bz), off = abs(turn(p.face, a)), side = turn(p.face, ang(bx - p.x, bz - p.z));
  let name = k.name || (k.kind === 'shot' ? 'shoot' : k.kind === 'loft' ? 'longpass' : 'pass'), c = { pass: .16, longpass: .25, shoot: .22, throwin: .42, gk_kick: .5, gk_throw: .42 }[name] || .2;
  if (meet) { c = max(.1, (meet.n - m.n) * DT); k.first = true; if (meet.y > 1.35) name = 'header'; else if (meet.y > .45) name = 'volley'; }
  else if (name !== 'throwin') { c += max(0, off - 1) * .1; if (name === 'shoot' && p.speed < 6 && !m.near) c += .05; }
  const natural = p.card.foot === 'L' ? 'L' : 'R', foot = abs(side) > .5 && abs(side) < 2.6 ? (side > 0 ? 'L' : 'R') : natural; k.weak = foot !== natural && name !== 'header'; k.off = off;
  const A = act(m, p, name, c, c + (FOLLOW[name] || .3), { foot, dx: sin(a), dz: cos(a), power: k.power || 0, h: meet ? meet.y : name === 'throwin' ? 2.1 : name === 'gk_kick' ? .5 : R, k, meet: meet || null, go: strike, drift: p.speed });
  if (k.to >= 0 && !k.box) { /* the one it is meant for sees it coming and goes to the place */ const q = m.players[k.to], g = q.spot; if (!m.isUser(q)) { g.x = k.tx; g.z = k.tz; g.sp = 6.2; g.n = m.n + 40; q.run = null; } }
  if (meet) A.at = { x: meet.x, y: meet.y, z: meet.z }; if (name === 'header') A.jump = clamp(meet.y - (p.card.height || 1.8) + .06, 0, .75);
  return A;
}
/* Two players going for the same ball at the same moment: the stronger, taller one usually wins it */
function duel(m, p, A) {
  if (A.lost) return false;
  for (const q of m.players) { const B = q.act; if (q.team === p.team || !B || !B.at || B.done || abs(B.at.n - A.at.n) > 3) continue; const edge = (rate(p, 'phy') - rate(q, 'phy')) * 1.4 + ((p.card.height || 1.8) - (q.card.height || 1.8)) * (A.h > 1.3 ? 1.6 : 0) + (m.lv[p.team].win - m.lv[q.team].win); if (m.rnd() > clamp(.5 + edge, .15, .85)) { A.lost = true; return false; } B.lost = true; }
  return true;
}
/* Send the ball away for good. Everything that can spoil a kick is in here */
function strike(m, p, A) {
  const b = m.ball, k = A.k, held = m.held === p.i, r = A.name === 'header' ? .15 : .42, gap = hypot(b.x - p.x - sin(p.face) * r, b.z - p.z - cos(p.face) * r); if (!held && (gap > .8 || (m.ball.owner >= 0 && m.ball.owner !== p.i) || m.kickN === m.n || (A.meet && !duel(m, p, A)))) return;
  const L = m.lv[p.team], shot = k.kind === 'shot', skill = shot ? rate(p, 'sho') : A.name === 'header' ? rate(p, 'phy') * .5 + .3 : p.slot ? rate(p, 'pas') : max(rate(p, 'pas'), rate(p, 'kic') * .85), pr = held ? 0 : pressure(m, p);
  if (k.lead) { const q = k.lead(m, p); if (q) { k.tx = q.x; k.tz = q.z; if (q.v1) k.v1 = q.v1; } }
  let e = (shot ? .021 + (1 - skill) * .1 : .008 + (1 - skill) * .06) * (1 + .75 * pr) * (k.weak ? 1.35 : 1) * (k.first ? 1.35 : 1) * (1 + max(0, k.off - 1.2) * .3) * (k.calm ? .7 : 1) * L.err * (A.name === 'throwin' || held ? .5 : 1); if (k.over) e *= 1 + k.over * 1.2;
  const dx = k.tx - b.x, dz = k.tz - b.z, d = max(.6, hypot(dx, dz)); let a = ang(dx, dz) + m.gauss() * e;
  if (k.kind === 'ground') { let v = clamp(rollSpeed(d, k.v1 || 6) * (1 + m.gauss() * e * 1.2), 3.5, 27); const up = held || b.y > .3; if (!up) b.y = R; b.vx = sin(a) * v; b.vz = cos(a) * v; b.vy = up ? -1.5 : 0; b.wy = m.gauss() * 3;  }
  else if (k.kind === 'loft') { if (A.name === 'throwin') b.z = clamp(b.z, -HZ + .05, HZ - .05); const tx = b.x + sin(a) * d * (1 + m.gauss() * e * 1.6), tz = b.z + cos(a) * d * (1 + m.gauss() * e * 1.2), q = solveLoft(b, tx, tz, k.ty || R, k.el || .55, k.curl || 0); b.vx = q.vx; b.vy = q.vy; b.vz = q.vz; b.wx = q.wx; b.wy = q.wy; b.wz = q.wz; }
  else { const gx = k.tx, far = max(3, hypot(gx - b.x, k.tz - b.z)), pace = A.name === 'header' ? min(k.speed, 12 + rate(p, 'phy') * 7) : k.speed, q = solveShot(b, gx, max(R, k.ty + abs(m.gauss()) * e * far * .55 + m.gauss() * e * far * .35 + (k.over || 0) * far * .09), k.tz + m.gauss() * e * far, pace * (1 + m.gauss() * .03), k.curl || 0, k.top || 0); b.vx = q.vx; b.vy = q.vy; b.vz = q.vz; b.wx = q.wx; b.wy = q.wy; b.wz = q.wz; }
  release(m, p, k, A);
}
/* The ball is away: remember who hit it, for whom, and who was offside */
function release(m, p, k, A) {
  const b = m.ball, v = hypot(b.vx, b.vy, b.vz); b.owner = -1; b.last = p.i; m.held = -1; m.loft = null; m.fresh = true; m.kickN = m.n; p.free = m.n + 24; p.hasBall = false; m.lastKick = { i: p.i, n: m.n, use: k.use || k.kind };
  m.say('kick', { i: p.i, power: clamp(v / 32, 0, 1), kind: A.name, use: k.use || k.kind });
  m.recv = k.to != null && k.to >= 0 ? k.to : -1; FA.rules.kicked(m, p, k, A);
  if (m.is(p.team) && m.recv >= 0 && m.state !== 'shootout') { m.setCtl(m.recv); }
  if (m.buf && m.buf.i === p.i) m.buf = null;
}
/* Who is about to get to a loose ball, and where. Worked out a few times a second */
function race(m) {
  const pt = m.path, k0 = (m.n - pt.n) >> 1, last = min(pt.out, AHEAD), P = m.players, old0 = m.best[0], old1 = m.best[1]; m.best[0] = m.best[1] = -1; let t0 = 1e9, t1 = 1e9;
  for (const p of P) {
    const c = p.ic; if (p.off) { c.n = 1e9; continue; }
    if (p.act && p.act.at) continue;                               // already committed to a spot
    if (p.i !== m.recv && m.lastKick && m.kickN + m.lv[p.team].react * 60 > m.n && m.lastKick.i !== p.i && c.n > m.n && c.seen !== m.kickN) { c.n = 1e9; c.wait = true; continue; }
    c.wait = false; c.seen = m.kickN; c.n = 1e9; c.low = -1; let ground = -1, any = -1; const busy = p.act ? max(0, p.act.dur - p.act.t) : 0, gk = p.slot === 0;
    for (let k = max(k0, 0); k < last; k += k - k0 < 20 ? 1 : 2) {
      const y = pt.y[k]; if (y > 2.45) continue; const t = (k * 2 + pt.n - m.n) * DT, dx = pt.x[k] - p.x, dz = pt.z[k] - p.z; if (dx * dx + dz * dz > (t * p.vmax + 1.2) * (t * p.vmax + 1.2)) continue;
      if (busy + runTime(m, p, pt.x[k], pt.z[k], .42) > t) continue;
      if (any < 0) any = k; if (y < .7) { ground = k; break; } if (k - any > 45) break;
    }
    if (any < 0) { /* it will stop, or roll out, before he gets there: go to the end of the road */ if (last < AHEAD || last <= k0) { c.x = pt.x[max(0, last - 1)]; c.z = pt.z[max(0, last - 1)]; c.y = R; c.n = 1e8; c.never = true; continue; } c.x = pt.x[AHEAD - 1]; c.z = pt.z[AHEAD - 1]; c.y = R; c.n = m.n + ceil(max(runTime(m, p, c.x, c.z, .5), (AHEAD - k0) / 30) * 60); c.never = false; }
    else { const k = ground >= 0 && ground - any < 4 && !gk ? ground : any; if (ground > k && !gk) c.low = ground; c.x = pt.x[k]; c.y = pt.y[k]; c.z = pt.z[k]; c.v = pt.v[k]; c.n = pt.n + k * 2; c.never = false; }
    const s = c.n - (p.i === m.recv ? 14 : 0) + (gk ? 10 : 0) + (p.down ? 60 : 0) - (p.i === old0 || p.i === old1 ? 8 : 0);
    if (p.team === 0) { if (s < t0) { t0 = s; m.best[0] = p.i; } } else if (s < t1) { t1 = s; m.best[1] = p.i; }
  }
  m.first = t0 <= t1 ? 0 : 1; m.lead = abs(t0 - t1) * DT;
  /* nobody near enough to steal it? then let a high ball come down before playing it */
  for (let t = 0; t < 2; t++) { const i = m.best[t], j = m.best[1 - t]; if (i < 0) continue; const c = P[i].ic, k = c.low; if (k >= 0 && !(P[i].act && P[i].act.at) && (j < 0 || pt.n + k * 2 + 5 < P[j].ic.n)) { c.x = pt.x[k]; c.y = pt.y[k]; c.z = pt.z[k]; c.v = pt.v[k]; c.n = pt.n + k * 2; } }
}
/* Run to meet a ball that is on its way, and get the body ready to play it */
function meet(m, p) {
  const c = p.ic, b = m.ball; if (c.n >= 1e8 && !c.never) { goTo(m, p, b.x + b.vx * .5, b.z + b.vz * .5, p.vmax, toBall(m, p)); return; }
  const rem = (c.n - m.n) * DT, bv = hypot(b.vx, b.vz); let dx = c.x - p.x, dz = c.z - p.z; const d = hypot(dx, dz), slow = bv < 1.5, fx = d > 1.2 || slow || bv < .1 ? dx / (d || 1) : -b.vx / bv, fz = d > 1.2 || slow || bv < .1 ? dz / (d || 1) : -b.vz / bv, back = c.y > 1.3 ? .18 : .42;
  dx -= fx * back; dz -= fz * back; const q = hypot(dx, dz) || .001, need = q / max(rem, .06), v = min(p.vmax, rem < .25 ? need : max(need * 1.12, min(q * 2.4, c.never || slow ? p.vmax : 6.2)));
  p.wx = dx / q * v; p.wz = dz / q * v; p.settled = false; p.wf = d < 4 || v < 3.5 ? ang(b.x - p.x, b.z - p.z) : ang(dx, dz);
  if (p.act || rem > .27 || c.never || c.n >= 1e8 || (rem > .12 && q - hypot(p.vx, p.vz) * rem - 4 * rem * rem > .4)) return;
  const rel = hypot(b.vx - p.vx, b.vz - p.vz), spot = { x: c.x, y: c.y, z: c.z, n: c.n };
  /* a kick asked for before the ball came: hit it first time */
  if (m.is(p.team) && p.i === m.ctl && m.buf && m.buf.up && m.n - m.buf.n < 60) { const k = userKick(m, p, m.buf.what, m.buf.power, spot); if (k) { m.buf = null; startKick(m, p, k, spot); return; } }
  if (!m.isUser(p)) { const k = FA.ai.first(m, p, spot); if (k) { startKick(m, p, k, spot); return; } }
  if (c.y > 1.35) { const k = FA.ai.nod(m, p, spot); startKick(m, p, k, spot); return; }
  if (c.y > .8) act(m, p, 'chest', rem, rem + .22, { at: spot, h: c.y, go: trap }); else if (rel > 5 || c.y > .4) act(m, p, 'trap', rem, rem + .16, { at: spot, h: c.y, go: trap, foot: turn(p.face, ang(c.x - p.x, c.z - p.z)) > 0 ? 'L' : 'R' });
}
const trap = (m, p, A) => { const b = m.ball; if (m.kickN === m.n || (A && A.at && !duel(m, p, A))) return; const rel = hypot(b.vx - p.vx, b.vz - p.vz); /* reading a hard pass is one thing, reaching it is another */ if (m.passing && m.passing.team !== p.team && m.rnd() > clamp(1.18 - rel * .045 + (rate(p, 'def') - .75) * .8 + m.lv[p.team].win, .25, .97)) { p.free = m.n + 20; return; } if (b.owner < 0 && m.held < 0 && hypot(b.x - p.x, b.z - p.z) < 1.05) take(m, p, true); };
/* First touch: the ball becomes his. A fast ball, a crowd or poor control make it run away from him a little */
function take(m, p, soft) {
  const b = m.ball; if (FA.rules.touched(m, p)) return; const rel = hypot(b.vx - p.vx, b.vz - p.vz), pr = pressure(m, p), bad = clamp((rel - 9) * .014 + pr * .09 + (.82 - rate(p, 'dri')) * .38, .01, .42) * m.lv[p.team].err * (soft ? .7 : 1);
  const was = b.owner; b.owner = p.i; b.last = p.i; b.vy = 0; m.recv = -1; m.fresh = true; p.got = m.n; p.think = m.isUser(p) ? 0 : m.lv[p.team].react * (.15 + m.rnd() * .45); m.near = pr > .4;
  const q = m.isUser(p) ? m.stick() : FA.ai.touchTo(m, p); touch(m, p, q.x, q.z, q.sp, m.rnd() < bad ? 1.5 + m.rnd() * 1.4 : 1); if (b.y > R) { b.y = max(R, b.y); b.vy = b.y > .25 ? -.5 : 0; }
  FA.rules.gained(m, p, was);
}
/* One touch of a dribble: roll the ball so that it is just in front of him again when he has taken his next strides */
function touch(m, p, dx, dz, sp, heavy) {
  const b = m.ball, dri = rate(p, 'dri'); heavy = heavy || 1; if (hypot(dx, dz) < .1) { dx = sin(p.face); dz = cos(p.face); }
  let time = (sp < .6 ? .3 : .31 + .42 * Math.pow(min(1, sp / 9), 1.5)) * (1 + (.8 - dri) * .25), near = .5 + .014 * sp; const ex = dx * sp - p.vx, ez = dz * sp - p.vz, e = hypot(ex, ez), ta = min(time, e / 6.6), gain = e > .01 ? 6.6 * (ta * time - ta * ta / 2) / e : 0;
  const tx = p.x + p.vx * time + ex * gain + dx * near, tz = p.z + p.vz * time + ez * gain + dz * near; let vx = (tx - b.x) / time, vz = (tz - b.z) / time; const v = hypot(vx, vz), n = 1 + m.gauss() * (.015 + (1 - dri) * .12 * min(1, sp / 7)); let w = v > .25 ? (v + HOLD * time / 2 * min(1, v / 2)) * n / v : 1; if (heavy > 1) w = max(w, 1) * heavy + .6;
  const wob = m.gauss() * (1 - dri) * .1, c = cos(wob), s = sin(wob); vx *= w; vz *= w; const cap = min(1, 15 / (hypot(vx, vz) || 1)); b.vx = (vx * c - vz * s) * cap; b.vz = (vz * c + vx * s) * cap; b.vy = 0;
  p.tn = m.n; p.tt = time * (heavy > 1 ? 1.35 : 1); p.ta = ang(dx, dz); p.foot = p.foot === 'L' ? 'R' : 'L'; const rel = hypot(b.vx - p.vx, b.vz - p.vz); if (rel > .5) m.say('touch', { i: p.i, v: rel });
}
/* Running with the ball: a chain of touches, chasing it in between */
function carry(m, p, dx, dz, sp) {
  const b = m.ball, gx = b.x - p.x, gz = b.z - p.z, gap = hypot(gx, gz), since = (m.n - p.tn) * DT; sp = min(sp, p.vmax * (.86 + .09 * rate(p, 'dri'))); const still = sp < .4 || hypot(dx, dz) < .1; if (still) { sp = 0; dx = sin(p.face); dz = cos(p.face); }
  const bend = abs(turn(p.ta, ang(dx, dz))), nx = b.x + b.vx * .22, nz = b.z + b.vz * .22;
  if (gap > (p.knock > m.n ? .9 : 1.25)) { const ex = nx - p.x, ez = nz - p.z, l = hypot(ex, ez) || 1, v = min(p.vmax, max(sp + 1.2, 4.5)); p.wx = ex / l * v; p.wz = ez / l * v; }
  else { /* stay in line with the ball */ const lx = -dz, lz = dx, side = gx * lx + gz * lz, k = still ? 0 : clamp(side * 2.6, -1.6, 1.6), slow = !still && gx * dx + gz * dz < -.1 ? .75 : 1; p.wx = dx * sp * slow + lx * k; p.wz = dz * sp * slow + lz * k; }
  p.wf = still ? null : ang(p.wx, p.wz);
  if (b.y > .5 || gap > .98) return; const bv = hypot(b.vx, b.vz);
  if (still) { if (since > .2 && (bv > 1 || gap > .8)) touch(m, p, dx, dz, 0); return; }
  if (since >= p.tt - .02 || (since > .16 && (bend > .45 || (gap < .36 && gx * dx + gz * dz < .3)))) touch(m, p, dx, dz, sp);
}
/* What the body does while an act runs, and the moment ball and body meet */
function runAct(m, p, dt) {
  const A = p.act, b = m.ball; if (!A) return false; A.t += dt; const rem = A.contact - A.t, a = ang(A.dx, A.dz), n = A.name;
  if (!A.done && A.go) {
    if (A.at) { /* first-time: be there when the ball is */ const bv = hypot(b.vx, b.vz) || 1, back = A.h > 1.3 ? .15 : .42, f = A.k ? a : ang(-b.vx, -b.vz), ux = A.k ? sin(f) : -b.vx / bv, uz = A.k ? cos(f) : -b.vz / bv, ex = A.at.x - ux * back - p.x, ez = A.at.z - uz * back - p.z, v = 1 / max(rem, .05); p.wx = ex * v; p.wz = ez * v; p.wf = A.k ? a : ang(b.x - p.x, b.z - p.z); }
    else if (A.k) { /* own ball: slow into the kick and let it roll to the striking foot */
      const run = n === 'throwin' || m.held === p.i ? .0 : A.k.kind === 'shot' ? .72 : .66, f = sin(p.face), g = cos(p.face); p.wx = f * A.drift * run; p.wz = g * A.drift * run; p.wf = a;
      if (b.owner === p.i && m.held !== p.i && rem > .001) { const tx = p.x + p.vx * rem + sin(p.face) * .42, tz = p.z + p.vz * rem + cos(p.face) * .42, vx = (tx - b.x) / max(rem, .03), vz = (tz - b.z) / max(rem, .03), ex = vx - b.vx, ez = vz - b.vz, l = hypot(ex, ez), c = min(1, 1.1 / (l || 1)); b.vx += ex * c; b.vz += ez * c; }
      if (A.run) A.run(m, p, A, rem); }
    if (A.jump) { const s = A.t / A.contact; p.y = A.jump * sin(min(1, s) * PI / 2); }
    if (rem <= 1e-6) { A.done = true; const go = A.go; go(m, p, A); }
  } else if (A.jump) { p.y = max(0, A.jump - G / 2 * (A.t - A.contact) * (A.t - A.contact)); if (!A.k || A.t > A.contact) { p.wx = p.vx * .9; p.wz = p.vz * .9; } }
  else if (n === 'pass' || n === 'longpass' || n === 'shoot' || n === 'volley') { p.wx = p.vx * .97; p.wz = p.vz * .97; p.wf = a; if (A.t > A.contact + .14) A.easy = true; }
  else if (n === 'trap' || n === 'chest' || n === 'skill') A.easy = true;
  if (A.move) A.move(m, p, A, dt);
  if (p.act === A && A.t >= A.dur) { p.act = null; p.y = 0; p.down = false; if (A.then) A.then(m, p, A); }
  return A.easy && !A.move ? 'free' : true;
}

/* ---------------------------------------------------------------- winning the ball */

const upAgain = (m, p) => { act(m, p, 'getup', 0, .55, { move: stopping }); }, stopping = (m, p) => { p.wx = p.vx * .5; p.wz = p.vz * .5; p.wf = null; };
/* Knocked over, then up again */
function fall(m, p, dur) { if (m.ball.owner === p.i && m.held !== p.i) { m.ball.owner = -1; m.fresh = true; } p.down = true; p.y = 0; act(m, p, 'fall', 0, dur || .9, { move: (m, p) => { p.wx = p.vx * .8; p.wz = p.vz * .8; p.wf = p.face; }, then: (m, p) => { p.down = true; act(m, p, 'getup', 0, .7, { move: stopping }); } }); }
const stumble = (m, p) => { if (!p.down) act(m, p, 'stumble', 0, .55, { move: (m, p) => { p.wx = p.vx * .75; p.wz = p.vz * .75; } }); };
/* A standing poke or a slide at the ball */
function tackle(m, p, slide, dx, dz) {
  const b = m.ball; if (p.act || p.down || m.n < p.rest) return false; const c = slide ? .26 : .15, tx = b.x + b.vx * c, tz = b.z + b.vz * c; if (dx == null || hypot(tx - p.x, tz - p.z) < (slide ? 4 : 2.2)) { dx = tx - p.x - p.vx * c * .5; dz = tz - p.z - p.vz * c * .5; } const l = hypot(dx, dz) || 1; dx /= l; dz /= l;
  p.rest = m.n + (slide ? 100 : 40); p.down = false;
  return act(m, p, slide ? 'slide' : 'tackle', c, slide ? .85 : .42, { dx, dz, go: resolve, slide, reach: l, foot: turn(p.face, ang(dx, dz)) > 0 ? 'L' : 'R', v: slide ? clamp(max(p.speed, 5.2) + .6, 5, 8) : clamp(l / c * .55, p.speed * .6, 5.2),
    move: (m, p, A) => { if (slide) { const v = A.v * max(0, 1 - A.t / .75); p.wx = A.dx * v; p.wz = A.dz * v; p.wf = ang(A.dx, A.dz); p.down = A.t > .12; } else { const v = A.t < A.contact ? A.v : 1; p.wx = A.dx * v; p.wz = A.dz * v; p.wf = ang(A.dx, A.dz); } }, then: slide ? (m, p) => { p.down = true; upAgain(m, p); } : null });
}
/* Did he get the ball, nothing, or the man? */
function resolve(m, p, A) {
  const b = m.ball, o = b.owner >= 0 ? m.players[b.owner] : null, reach = A.slide ? 1.75 : 1.2, bx = b.x - p.x, bz = b.z - p.z, d = hypot(bx, bz), front = d < .3 || (bx * A.dx + bz * A.dz) / d > .25;
  if (m.held >= 0 || (o && o.team === p.team) || b.y > .8 || m.state !== 'play') return;
  if (!o) { if (d < reach && front) { b.vx = A.dx * 5 + p.vx * .4 + m.gauss() * 1.5; b.vz = A.dz * 5 + p.vz * .4 + m.gauss() * 1.5; b.last = p.i; m.fresh = true; m.recv = -1; FA.rules.touched(m, p); } return; }
  const od = hypot(o.x - p.x, o.z - p.z), behind = (o.x - p.x) * sin(o.face) + (o.z - p.z) * cos(o.face) > .25 && od < d - .1, inWay = od < d && (o.x - p.x) * bx + (o.z - p.z) * bz > 0, gap = hypot(b.x - o.x, b.z - o.z);
  const st = m.stats[p.team]; let win = .46 + (rate(p, 'def') - rate(o, 'dri')) * .8 + (gap - .6) * .45 + (rate(p, 'phy') - rate(o, 'phy')) * .25 + (A.slide ? .16 : 0) - (inWay ? .24 : 0) - (behind ? .16 : 0) - (o.act && o.act.name === 'skill' ? o.act.trick === 'spin' ? .5 : .25 : 0) + m.lv[p.team].win + clamp(((o.slow || 0) - 2.5) / 3, 0, .5); win = d < reach && front ? clamp(win, .08, .9) : 0;
  if (m.rnd() < win) {
    st.tackles++; p.rate += .12; m.say('tackle', { i: p.i, on: o.i, won: true }); m.said(p, o); o.free = m.n + 45; o.act = null; o.y = 0; b.owner = -1; b.last = p.i; m.recv = -1; m.fresh = true; if (m.rnd() < .45 || A.slide) stumble(m, o);
    if (!A.slide && m.rnd() < .55) { p.act = null; take(m, p); } else { const a = ang(A.dx, A.dz) + m.gauss() * .6, v = 3.5 + m.rnd() * 4; b.vx = sin(a) * v; b.vz = cos(a) * v; } return; }
  m.say('tackle', { i: p.i, on: o.i, won: false }); p.rest = m.n + 55;
  /* no ball: was the man in reach? */
  const touchMan = od < (A.slide ? 1.6 : .95), risk = !touchMan ? 0 : (A.slide ? .5 : .5) + (inWay ? .08 : 0) + (behind ? (A.slide ? .4 : .1) : 0); if (m.rnd() < risk) FA.rules.foul(m, p, o, A.slide, behind); else if (touchMan && m.rnd() < .18) stumble(m, o);
}
/* Ball against bodies: blocks, deflections, and picking up a loose one */
function bodies(m) {
  const b = m.ball; if (m.held >= 0 || m.dead) return; let near = null, nd = 9; const bv = hypot(b.vx, b.vz), own = b.owner >= 0 ? m.players[b.owner] : null;
  for (const p of m.players) {
    if (p.off || p === own) continue; const dx = b.x - p.x, dz = b.z - p.z; if (dx > 1.2 || dx < -1.2 || dz > 1.2 || dz < -1.2) continue; const d = hypot(dx, dz);
    if (own) { /* pinching it off a dribbler's toe */ if (p.team !== own.team && !p.act && !p.down && m.n > p.free && b.y < .6 && d < .62 && d < hypot(b.x - own.x, b.z - own.z) - .12 && !own.act && m.n > (p.nick || 0)) { p.nick = m.n + 16; if (m.rnd() < clamp(.4 + (rate(p, 'def') - rate(own, 'dri')) * .9 + m.lv[p.team].win, .1, .75)) { b.owner = -1; own.free = m.n + 40; m.stats[p.team].tackles++; m.said(p, own); m.say('tackle', { i: p.i, on: own.i, won: true }); if (p.slot) take(m, p); else FA.keeper.gather(m, p); return; } } continue; }
    if (m.n < p.free) continue; const A = p.act, high = p.down ? .55 : (p.card.height || 1.8) + p.y; if (b.y > high) continue;
    if (A && A.at && !A.done && !A.block) continue;
    const vx = b.vx - p.vx, vz = b.vz - p.vz, rel = hypot(vx, vz);
    if (p.slot === 0 && FA.keeper.hands(m, p, d, rel)) return;
    if (!A && !p.down && b.y < .75 && d < .8 && rel < 7.5) { if (d < nd) { near = p; nd = d; } continue; }
    if (d < (p.down ? .5 : m.shot && m.shot.team !== p.team ? .46 : .3) && rel > 3 && (dx * vx + dz * vz) < 0) { /* it hits him */
      const nx = dx / (d || 1), nz = dz / (d || 1), vn = vx * nx + vz * nz; if (FA.rules.touched(m, p)) return; b.vx -= nx * vn * 1.32; b.vz -= nz * vn * 1.32; b.vx = b.vx * .72 + m.gauss() * bv * .05; b.vz = b.vz * .72 + m.gauss() * bv * .05; b.vy = abs(b.vy) * .4 + m.rnd() * bv * .12; b.wy += m.gauss() * 10; b.last = p.i; m.recv = -1; m.fresh = true; p.free = m.n + 14; m.say('touch', { i: p.i, v: rel, block: true }); m.blocked(p, rel); return; }
  }
  if (near) { if (m.is(near.team) && near.i === m.ctl && m.buf && m.buf.up && m.n - m.buf.n < 60) { take(m, near); const k = m.ball.owner === near.i && userKick(m, near, m.buf.what, m.buf.power); m.buf = null; if (k) startKick(m, near, k); } else if (near.slot) take(m, near); else FA.keeper.gather(m, near); }
}

/* ---------------------------------------------------------------- the person's buttons */

/* The team-mate a pass should go to: in the direction of the stick, a sensible distance, and free */
function pick(m, p, x, z, power, how) {
  const l = hypot(x, z), a = l > .25 ? ang(x, z) : p.face, d0 = how === 'lob' ? 14 + power * 34 : power < .12 ? 12 : 6 + power * 34, s = m.dirs[p.team]; let best = -1, top = -9;
  for (const q of m.players) { if (q.team !== p.team || q === p || q.off || q.down || (q.slot === 0 && l < .3)) continue; const dx = q.x + q.vx * .5 - p.x, dz = q.z + q.vz * .5 - p.z, d = hypot(dx, dz); if (d < 2.5 || d > (how === 'lob' ? 60 : 45)) continue; const e = abs(turn(a, ang(dx, dz))); if (e > (l > .25 ? 1.05 : 1.9)) continue;
    let v = -e * e * 2.6 - abs(d - d0) / (how === 'lob' ? 26 : 24) + FA.ai.lane(m, p, q.x, q.z, d) * (how === 'lob' ? .15 : .55) + (how === 'through' ? clamp(dx * s / 25, -.6, .6) + (q.run ? .5 : 0) : 0) - pressure(m, q) * .2 - (q.slot === 0 ? .4 : 0) - (FA.rules.isOff(m, q) ? .35 : 0) + (q.i === m.target ? .12 : 0); if (v > top) { top = v; best = q.i; } }
  return best;
}
/* Turn a button into a kick */
function userKick(m, p, what, power, spot) {
  const I = m.input, s = m.dirs[p.team], b = spot || m.ball, l = hypot(I.x, I.z), ax = l > .25 ? I.x / l : sin(p.face), az = l > .25 ? I.z / l : cos(p.face), hands = m.held === p.i, name = hands ? m.state === 'throw' ? 'throwin' : what === 'lob' || what === 'shoot' ? 'gk_kick' : 'gk_throw' : null;
  if (m.state === 'throw' && what === 'shoot') what = 'lob';
  if (what === 'shoot' && !hands) {
    /* the corner the stick points to; a straight or empty stick picks the open side */
    const gx = s * HX, far = hypot(gx - b.x, b.z), K = m.players[(1 - p.team) * 11]; let tz; if (l < .3 || abs(I.z) < .22 * l || I.x * s < -.2) tz = far < 30 && l >= .3 && I.x * s < -.2 && abs(I.z) > .3 ? sign(I.z) * 2.9 : (K.z > b.z * .12 ? -1 : 1) * 2.75; else tz = clamp(b.z + I.z / max(.08, abs(I.x)) * abs(gx - b.x), -3.05, 3.05);
    if (far > 48) return { kind: 'loft', name, tx: p.x + ax * 38, tz: clamp(p.z + az * 38, -30, 30), el: .6, power, use: 'clear', to: -1 };
    const over = max(0, power - .88) / .12 * (.3 + .14 * m.difficulty), tap = power < .2, close = far < 14; return { kind: 'shot', tx: gx, tz, ty: tap ? .25 : lerp(.25, 2.05, clamp(power, 0, .9)) * (close ? .75 : 1), speed: tap ? 15.5 + far * .3 : lerp(18, 31, power) + rate(p, 'sho') * 2, over, calm: tap && close, power, curl: -sign(tz) * s * (12 + power * 18) * (tap ? 1.4 : 1), top: 8, use: 'shoot', to: -1 };
  }
  const wide = abs(b.z) > 15 && b.x * s > 24; let i = what === 'lob' && wide ? -1 : pick(m, p, I.x, I.z, power, what);
  if (what === 'lob') {
    if (wide) { /* a cross: the best placed team-mate in the box */ i = FA.ai.crossTo(m, p, l > .3 ? I : null, power); const q = i >= 0 ? m.players[i] : null; if (q) return { kind: 'loft', name, tx: q.x + q.vx * 1.05, tz: q.z + q.vz * 1.05, ty: 1.7, el: .42 + .12 * (1 - power), curl: sign(b.z) * s * 22, power, use: 'cross', to: i }; return { kind: 'loft', name, tx: s * (HX - 8), tz: -sign(b.z) * 2, ty: 1.6, el: .45, curl: 0, power, use: 'cross', to: -1 }; }
    if (i >= 0) { const q = m.players[i]; return { kind: 'loft', name, tx: q.x, tz: q.z, ty: R, el: m.state === 'throw' ? .5 : .62, lead: (m, p) => { const d = dist(p, q), t = .5 + d * .055; return { x: clamp(q.x + q.vx * t, -51, 51), z: clamp(q.z + q.vz * t, -33, 33) }; }, power, use: 'lob', to: i }; }
    return { kind: 'loft', name, tx: clamp(b.x + ax * (15 + power * 30), -51, 51), tz: clamp(b.z + az * (15 + power * 30), -33, 33), el: .62, power, use: 'lob', to: -1 };
  }
  const v1 = lerp(5, 9.5, power);
  if (i >= 0) { const q = m.players[i]; if (m.state === 'throw') { const d = min(22, dist(b, q)); return { kind: 'loft', name, tx: q.x + q.vx * .6, tz: q.z + q.vz * .6, ty: d < 9 ? .5 : R, el: .28 + d * .008, power, use: 'pass', to: i }; }
    return { kind: 'ground', name, v1, tx: q.x, tz: q.z, lead: (m, p) => FA.ai.leadOf(m, p, q, what === 'through', v1, l > .25 ? { x: ax, z: az } : null), power, use: what, to: i }; }
  return m.state === 'throw' ? { kind: 'loft', name, tx: clamp(b.x + ax * 9, -51, 51), tz: clamp(b.z + (abs(az) > .2 ? az : -sign(b.z)) * 9, -33, 33), el: .35, power, use: 'pass', to: -1 } : { kind: 'ground', name, tx: b.x + ax * (10 + power * 20), tz: b.z + az * (10 + power * 20), v1: 3, power, use: what, to: -1 };
}
/* The player under the thumb */
function human(m, p) {
  const I = m.input, b = m.ball, l = min(1, hypot(I.x, I.z)), has = b.owner === p.i, dx = l > .12 ? I.x / hypot(I.x, I.z) : 0, dz = l > .12 ? I.z / hypot(I.x, I.z) : 0, sp = l < .12 ? 0 : I.sprint ? p.vmax : l * 5.9;
  if (has) {
    if (m.held === p.i) { /* a keeper with the ball: aim with the stick, or he gives it to somebody himself after a while */ p.wx = p.wz = 0; p.wf = l > .2 ? ang(dx, dz) : m.dirs[p.team] * PI / 2; if (!p.act && !m.charge && m.n - p.got > 210) FA.keeper.give(m, p); return; }
    if (m.tapped && l > .3 && !p.act && dist(p, b) < 1) { /* a sharp tap of sprint: knock it past him */ m.tapped = false; p.knock = m.n + 75; act(m, p, 'skill', .1, .34, { dx, dz, foot: p.foot, go: (m, p) => { if (m.ball.owner !== p.i) return; const v = p.vmax * 1.02 + 2.2; m.ball.vx = dx * v; m.ball.vz = dz * v; p.tn = m.n; p.tt = .85; p.ta = ang(dx, dz); m.say('touch', { i: p.i, v: v - p.speed }); } }); }
    if (FA.tricks && FA.tricks.go(m, p)) return;
    carry(m, p, dx, dz, sp); return;
  }
  const loose = b.owner < 0 && !m.dead, mine = loose && (p.i === m.recv || p.i === m.best[p.team]);
  if (mine) { /* help him onto the ball unless the stick clearly says otherwise */ const c = p.ic, ex = c.x - p.x, ez = c.z - p.z, e = hypot(ex, ez), soon = c.n - m.n < 45; if (l < .2 || p.i === m.recv || e < 2.5 || (ex * dx + ez * dz) / (e || 1) > (soon ? -.4 : .25)) { meet(m, p); if (!p.act && l > .2 && e > 5 && !I.sprint) { p.wx *= .9; p.wz *= .9; } return; } }
  if (m.down.contain && b.owner >= 0 && m.players[b.owner].team !== p.team) { FA.ai.jockey(m, p, m.players[b.owner], l > .3 ? { x: dx, z: dz } : null, I.sprint); return; }
  if (l < .12 && !m.dead) { /* thumb off: he keeps a sensible place by himself */ FA.ai.move(m, p, .8); return; }
  p.settled = false; p.wx = dx * sp; p.wz = dz * sp; p.wf = sp > 4.6 || !sp ? sp ? ang(dx, dz) : toBall(m, p) : ang(dx, dz);
}
/* The most useful defender to change to: near the ball, goal side, not the one you have */
function useful(m, t, not) {
  const b = m.ball, s = m.dirs[t], own = b.owner >= 0 ? m.players[b.owner] : null, x = b.x + b.vx * .4, z = b.z + b.vz * .4; let best = -1, top = 1e9;
  for (const p of m.players) { if (p.team !== t || p.slot === 0 || p.off || p.i === not || p.down) continue; const v = runTime(m, p, x, z, .5) + ((p.x - x) * s > .5 ? .8 : 0) + (own && own.team === t ? 0 : 0) + (p.i === m.recv ? -3 : 0); if (v < top) { top = v; best = p.i; } } return best;
}
const KICKS = { pass: 1, through: 1, shoot: 1, lob: 1 };
function press(m, what) {
  if (m.user == null || m.down[what]) return; m.down[what] = m.n || 1; const p = m.players[m.ctl];
  if (KICKS[what]) { if (!m.charge) m.charge = { what, n: m.n }; return; }
  if (!p || m.state !== 'play') return;
  if (what === 'switch') { const i = useful(m, m.user, m.ctl); if (i >= 0 && (m.ball.owner < 0 || m.players[m.ball.owner].team !== m.user)) { m.setCtl(i); m.hand = m.n + 90; } }
  else if (what === 'tackle' || what === 'slide') { if (m.ball.owner !== p.i && m.held < 0) { const I = m.input, l = hypot(I.x, I.z); tackle(m, p, what === 'slide', l > .2 ? I.x / l : sin(p.face), l > .2 ? I.z / l : cos(p.face)); } }
}
function letGo(m, what) {
  if (m.user == null) return; delete m.down[what]; const c = m.charge; if (!c || c.what !== what) return; const power = clamp((m.n - c.n - 4) / 44, 0, 1); m.charge = null; m.power = -1;
  if (m.state === 'shootout' || m.state === 'penalty') { FA.rules.spot(m, power); return; }
  const p = m.players[m.ctl]; if (!p) return; if (m.state !== 'play') { FA.rules.userTake(m, what, power); return; }
  if (m.ball.owner === p.i && !(p.act && !p.act.easy && p.act.name !== 'trap' && p.act.name !== 'chest')) { const k = userKick(m, p, what, power); if (k) startKick(m, p, k); } else m.buf = { what, power, n: m.n, up: true, i: -1 };
}

/* ---------------------------------------------------------------- the match */

/* How clever, quick and careful a side is, for difficulty 0 to 5 */
const LEVELS = { react: [1.15, .75, .58, .49, .42, .35], err: [3, 2, 1.3, 1.12, .97, .85], press: [0, .25, .5, .72, .86, 1], noise: [.075, .03, .016, .01, .006, .003], win: [-.5, -.27, -.1, 0, .05, .1], keep: [-.8, -.36, -.08, 0, .04, .07], shy: [.07, .35, .65, .82, .92, 1], tight: [0, .15, .3, .45, .6, .75], speed: [.96, .97, .985, 1, 1.02, 1.04] };
const level = d => { const o = { d }, i = min(4, floor(d)); for (const k in LEVELS) o[k] = lerp(LEVELS[k][i], LEVELS[k][i + 1], d - i); return o; };
const role = pos => pos === 'GK' ? 'GK' : /B$/.test(pos) ? 'DF' : /^(ST|CF|LW|RW|LF|RF|SS)$/.test(pos) ? 'FW' : 'MF';
const zeroStats = () => ({ shots: 0, onTarget: 0, passes: 0, passesOk: 0, tackles: 0, corners: 0, fouls: 0, offsides: 0, saves: 0, possession: .5, yellow: 0, red: 0 });

/* A player's own notebook: the shared fields first, then what the engine keeps for itself */
const person = (t, slot, card, f, q) => ({ i: t * 11 + slot, team: t, slot, card, x: 0, z: 0, y: 0, vx: 0, vz: 0, face: 0, speed: 0, stam: 1, hasBall: false, off: false, act: null, look: { x: 0, z: 0 },
  pos: f.pos, role: role(f.pos), q, fz: f.z, wx: 0, wz: 0, wf: null, fr: 0, top: 8, vmax: 8, push: 7, settled: false, down: false, free: 0, rest: 0, tn: 0, tt: .3, ta: 0, foot: 'R', think: 0, plan: null, run: null, spot: { x: 0, z: 0, n: -1, sp: 4 }, to: { x: 0, z: 0, n: -9 }, mark: -1,
  ic: { x: 0, y: 0, z: 0, v: 0, n: 1e9, never: false, wait: false, seen: 0, low: -1 }, rate: 6, got: 0, knock: 0, burst: 0, fool: 0, foolX: 0, foolZ: 0, yellow: 0, nick: 0, bump: 0, ahead: false, gentle: false, changed: -99, pace: 2 });
/* Pace 40 is about 7 m/s flat out, pace 99 about 9.6 */
const legs = p => { p.top = clamp(7 + (rate(p, p.slot ? 'pac' : 'pac') * 100 - 40) / 59 * 2.6, p.slot ? 7 : 7.2, 9.6); p.push = 6.4 + rate(p, 'pac') * 1.6; };

/* What belongs to a person: his man, his thumb, his buttons. There is one seat for each person who plays. m.user, m.ctl, m.input and so on
   are those of the seat being looked at; m.is(team) moves to a team's seat if a person plays that team, and says whether one does.
   With one person there is only his seat, so all of this changes nothing */
const SEAT = () => ({ user: null, input: { x: 0, z: 0, sprint: false }, power: -1, ctl: -1, target: -1, trick: null, mode: 'defend', down: {}, charge: null, buf: null, hand: 0, tapped: false, tapN: -99, was: false, lost: undefined });

class Match {
  constructor(o) {
    const d = o.difficulty == null ? 3 : o.difficulty, user = o.user == null ? null : o.user, users = o.users || (user == null ? [] : [user]), rnd = random((o.seed || 1) * 7919 + 13), F64 = () => new Float64Array(AHEAD);
    this.seats = [user, ...users.filter(t => t !== user)].map(t => Object.assign(SEAT(), { user: t })); this.seat = this.seats[0];
    /* what everybody may read */
    Object.assign(this, { teams: [o.home, o.away], difficulty: d, halfSecs: o.halfSecs || 180, knockout: !!o.knockout, t: 0, state: 'pre', clock: { half: 1, secs: 0, label: '00:00', added: 0 }, score: [0, 0], dirs: [1, -1], players: [],
      ball: { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, owner: -1, last: -1 }, events: [], stats: [zeroStats(), zeroStats()], scorers: [], pens: null, held: -1 });
    /* the engine's own notebook */
    Object.assign(this, { n: 0, st: 0, rnd, lv: [0, 1].map(t => !users.includes(t) ? level(d) : Object.assign(level(3), { err: lerp(.5, 1.1, min(1, d / 3)), keep: .06 - .02 * min(3, d) })), path: { n: 0, out: AHEAD, x: F64(), y: F64(), z: F64(), v: F64() }, best: [-1, -1], first: 0, lead: 0, recv: -1, ids: 0, kickN: -99, lastKick: null, netN: -99, fresh: true, inNet: false, dead: false,
      eye: { x: 0, z: 0 }, poss: [0, 0], near: false, shape: [null, null], re: null, shot: null, passing: null, aid: null, flag: [], autoSubs: o.autoSubs !== false, bench: [[], []] });
    const shapes = (FA.data && FA.data.FORMATIONS) || FORMATIONS;
    this.teams.forEach((team, t) => { const f = shapes[team.formation] || FORMATIONS[team.formation] || FORMATIONS['4-3-3'], xs = f.slice(1).map(q => q.x), lo = min(...xs), hi = max(...xs); f.forEach((q, slot) => { const p = person(t, slot, team.players[slot], q, slot ? (q.x - lo) / max(.1, hi - lo) : 0); legs(p); this.players.push(p); }); this.bench[t] = (team.subs || []).slice(); });
    FA.ai.setup(this); FA.rules.setup(this);
  }
  /* a bell-curve random number, never wilder than about 3.4 */
  gauss() { const r = this.rnd; return (r() + r() + r() + r() - 2) * 1.73; }
  say(type, more) { this.events.push(Object.assign({ type, at: this.t }, more)); if (this.events.length > 600) this.events.splice(0, 200); }
  is(t) { for (const s of this.seats) if (s.user === t && t != null) { this.seat = s; return true; } return false; }
  /* does something once for every person, each time from his own seat, and leaves things as they were */
  each(f) { const was = this.seat; for (const s of this.seats) { this.seat = s; if (s.user != null) f(s.user); } this.seat = was; }
  isUser(p) { return this.is(p.team) && p.i === this.ctl; }
  stick() { const I = this.input, l = min(1, hypot(I.x, I.z)); return l > .12 ? { x: I.x / hypot(I.x, I.z), z: I.z / hypot(I.x, I.z), sp: I.sprint ? this.players[this.ctl].vmax : l * 5.9 } : { x: 0, z: 0, sp: 0 }; }
  setCtl(i) { if (this.user != null && i >= 0 && i !== this.ctl && !this.players[i].off) { this.ctl = i; this.players[i].settled = false; this.say('control', { i }); } }
  /* the ball has changed hands in a tackle */
  said(p, o) { this.passing = null; this.recv = -1; }
  /* a kick has hit a body on its way */
  blocked(p, rel) { if (this.shot && this.shot.team !== p.team) { this.shot.block = true; p.rate += .1; } }
  /* a new man for player i, at the next dead ball */
  sub(i, n) { const p = this.players[i], bench = this.bench[p.team]; if (p.off || !bench[n]) return false; const off = p.card, on = bench.splice(n, 1)[0]; p.card = on; p.stam = 1; legs(p); this.say('sub', { team: p.team, i, off, on }); return true; }
  /* t: whose button it is, when two people play. Without it, the first one's */
  press(what, t) { this.from(t, press, what); }
  release(what, t) { this.from(t, letGo, what); }
  from(t, f, what) { const was = this.seat; this.seat = this.seats.find(s => s.user === t) || this.seats[0]; f(this, what); this.seat = was; }
  /* skip what is left of the build-up or half-time */
  resume() { if (this.state === 'pre') FA.rules.kickoff(this, this.kick1); else if (this.state === 'half') FA.rules.next(this); }
  result() { return FA.rules.result(this); }

  step() {
    const m = this, b = m.ball, P = m.players; m.n++; m.t += DT; if (m.state === 'end' && m.over++ > 900) return;
    /* the person's buttons */
    m.each(() => { const s = !!m.input.sprint; if (s && !m.was) { m.tapped = m.n - m.tapN < 22; m.tapN = m.n; } else if (m.n - m.tapN > 20) m.tapped = false; m.was = s; m.power = m.charge ? clamp((m.n - m.charge.n - 4) / 44, 0, 1) : -1; if (FA.tricks && m.state === 'play') FA.tricks.read(m); });
    m.eye.x = b.x; m.eye.z = b.z; for (const p of P) p.vmax = topSpeed(m, p);
    FA.rules.tick(m);
    if (m.fresh) { foresee(m); m.fresh = false; FA.keeper.read(m); if (b.owner < 0) race(m); } else if (b.owner < 0 && m.n % 4 === 0) { if (m.n - m.path.n > 240) { foresee(m); FA.keeper.read(m); } race(m); }
    const play = m.state === 'play' && !m.dead; if (play) FA.ai.team(m, m.n);
    for (const p of P) { if (p.off) continue; m.is(p.team); p.gentle = false; const busy = runAct(m, p, DT); if (busy === true) continue;
      if (!play) FA.rules.walk(m, p); else if (m.isUser(p)) human(m, p); else if (p.slot === 0) FA.keeper.act(m, p); else FA.ai.act(m, p); if (p.fool > m.n && !p.act) { /* sent the wrong way by a trick */ p.wx = p.foolX; p.wz = p.foolZ; } }
    for (const p of P) if (!p.off) move(m, p, DT); apart(m);
    /* the ball: in somebody's hands, or rolling and flying by itself */
    if (m.held >= 0) hold(m, P[m.held]);
    else {
      const v = hypot(b.vx, b.vy, b.vz), near = abs(b.x) > HX - 2, n = near ? max(1, ceil(v * DT / .1)) : 1; let hit = 0;
      if (b.owner >= 0 && b.y <= R + .01) { const s = hypot(b.vx, b.vz), k = s > .01 ? max(0, s - HOLD * DT) / s : 0; b.vx *= k; b.vz *= k; }
      for (let k = 0; k < n; k++) { const x = b.x, y = b.y, z = b.z; hit = max(hit, fly(b, DT / n)); if (near) { FA.rules.line(m, x, y, z); frame(m, b, x, y, z); } }
      if (hit > 1.2) m.say('bounce', { v: hit });
      if (b.owner >= 0) { const p = P[b.owner], g = hypot(b.x - p.x, b.z - p.z); if (g > (p.knock > m.n ? 6.5 : 2.3) || p.down) { b.owner = -1; m.fresh = true; } }
      if (play) bodies(m);
    }
    FA.rules.after(m);
    for (const p of P) p.hasBall = b.owner === p.i || m.held === p.i;
    m.seat = m.seats[0]; m.each(() => { const o = b.owner >= 0 ? P[b.owner].team : m.re && m.state !== 'play' ? m.re.team : b.last >= 0 ? P[b.last].team : 0; m.mode = o === m.user ? 'attack' : 'defend'; const p = P[m.ctl]; if (m.mode === 'attack' && p && (p.hasBall || m.recv === p.i || m.re)) { if (m.n % 6 === 0) m.target = pick(m, p, m.input.x, m.input.z, max(.15, m.power), m.charge ? m.charge.what : 'pass'); } else m.target = -1; });
  }
}
/* The ball in somebody's hands: gathered in after a catch, up over the head for a throw, dropped for a kick */
function hold(m, p) {
  const b = m.ball, A = p.act, f = sin(p.face), g = cos(p.face); let y = 1.12, r = .34; if (p.down) { y = .35; r = .3; } if (A && A.name === 'throwin') { y = 2.12; r = .1 + .25 * clamp(A.t / A.contact, 0, 1); } else if (A && A.name === 'gk_throw') { y = 1.75; r = .1; } else if (A && A.name === 'gk_kick') { const s = clamp(A.t / A.contact, 0, 1); y = lerp(1.15, .4, s * s); r = .5; }
  if (A && A.name === 'getup') { const u = clamp(A.t / A.dur, 0, 1); y = lerp(.35, 1.12, u * u); }
  const h = A && A.name === 'gk_dive' && A.t >= A.contact ? FA.keeper.grasp(p, A) : null, ex = (h ? h.x : p.x + f * r) - b.x, ey = (h ? h.y : y) - b.y, ez = (h ? h.z : p.z + g * r) - b.z, k = min(14 * DT, .1 / (hypot(ex, ey, ez) || 1)); b.x += ex * k + p.vx * DT; b.y += ey * k; b.z += ez * k + p.vz * DT; b.vx = p.vx; b.vy = 0; b.vz = p.vz; b.wx = b.wy = b.wz = 0; b.owner = p.i; b.last = p.i;
}

for (const k of Object.keys(SEAT())) Object.defineProperty(Match.prototype, k, { get() { return this.seat[k]; }, set(v) { this.seat[k] = v; } });
FA.Match = { create: o => new Match(o) };
FA.sim = { random, HX, HZ, GW, GH, DEEP, R, G, DT, HOLD, FORMATIONS, AHEAD, clamp, lerp, mix, ang, turn, dist, soft, rate, legs, fly, rollSpeed, rollTime, rollLeft, solveLoft, solveShot, runTime, topSpeed, goTo, meet, toBall, pressure, act, startKick, tackle, take, touch, carry, fall, stumble, useful, pick, userKick, foresee, race };
})(typeof window !== 'undefined' ? window : globalThis);
