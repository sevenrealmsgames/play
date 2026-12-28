/* FA 27: goalkeepers. Where to stand, when to come out, how far a dive can reach, and what to do with the ball afterwards.
   A dive's dx is measured from where his feet are at the moment of contact, positive towards his own left; h is how high the hands are. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, S = FA.sim, gk = FA.keeper = {};
const { hypot, abs, min, max, sin, cos, sign } = Math, { HX, HZ, GW, GH, R, DT, clamp, lerp, ang, dist, rate, runTime, goTo, act } = S;

const skill = (p, k, alt) => p.card[k] == null ? rate(p, alt || 'phy') : p.card[k] / 100;
const own = (m, p) => -m.dirs[p.team] * HX;                                                  // the x of his goal line
const inBox = (m, p, x, z) => abs(x - own(m, p)) < 16.5 && abs(z) < 20.16;
/* Is the ball on its way into a goal? Worked out once whenever its path changes */
gk.read = m => {
  const p = m.path, was = m.danger; m.danger = null; if (m.ball.owner >= 0 || m.held >= 0) return;
  for (let k = 1; k < S.AHEAD; k++) if (abs(p.x[k]) >= HX + R) { const f = (HX + R - abs(p.x[k - 1])) / (abs(p.x[k]) - abs(p.x[k - 1]) || 1), z = lerp(p.z[k - 1], p.z[k], f), y = lerp(p.y[k - 1], p.y[k], f); if (abs(p.x[k - 1]) > HX + R) return; if (abs(z) < GW + .7 && y < GH + .5) { m.danger = { n: p.n + k * 2, side: sign(p.x[k]), z, y, on: abs(z) < GW && y < GH, seen: was && abs(was.z - z) < .5 && abs(was.y - y) < .6 ? was.seen : m.n, touched: m.ball.last !== (m.lastKick ? m.lastKick.i : -1) }; } break; }
  if (m.shot && m.shot.on == null) m.shot.on = !!(m.danger && m.danger.on);
};
/* How far to the side he can have his hands, this long after pushing off */
const reach = (m, p, t) => .62 + clamp((t - .1) * (4.5 + skill(p, 'div') * 1.3), 0, 1.72 + .62 * skill(p, 'div') + m.lv[p.team].keep * .8);
const quick = (m, p) => clamp(.33 - .16 * skill(p, 'ref') - m.lv[p.team].keep * .55, .11, .4);
/* Get in the way of a ball that is going in. Gives back true while he is busy with it */
function save(m, p) {
  const D = m.danger, s = sign(own(m, p)); if (!D || D.side !== s || m.held >= 0) return false; const left = (D.n - m.n) * DT; if (left < -.05) return false;
  const seen = (m.n - D.seen) * DT, pt = m.path; if (seen < quick(m, p) * (D.touched ? .75 : 1)) { p.wx *= .9; p.wz *= .9; p.wf = S.toBall(m, p); return true; }
  /* the place on the ball's path that is easiest to get a hand to */
  let best = null, v = 9; const k0 = max(0, (m.n - pt.n) >> 1), lx = cos(p.face), lz = -sin(p.face);
  for (let k = k0 + 1; k < S.AHEAD && pt.n + k * 2 <= D.n + 1; k++) { const x = pt.x[k], y = pt.y[k], z = pt.z[k], t = (pt.n + k * 2 - m.n) * DT, l = hypot(x - p.x, z - p.z); if (l > 5.5 || y > 2.95) continue; const up = y > 1.3 ? (y - 1.3) * .85 : y < .4 ? .12 : 0, q = hypot(l, up) / reach(m, p, t); if (q < v - .02) { v = q; best = { n: pt.n + k * 2, x, y, z, t, l }; } }
  if (!best) return false;
  /* time to spare: shuffle across first and leave the dive until it is needed */
  if (best.t > .5) { goTo(m, p, best.x + (own(m, p) - best.x) * .1, clamp(best.z, -3.4, 3.4), 6, S.toBall(m, p)); return true; }
  if (v > 1.75 && best.l > 2) { p.wx = p.wz = 0; p.wf = S.toBall(m, p); return true; }
  const sx = best.x - p.x, sz = best.z - p.z, side = sx * lx + sz * lz, dive = abs(side) > .75 || (best.y < .45 && abs(side) > .5) || best.y > 2.25, travel = dive ? clamp(abs(side) - 1.95, 0, 1) + min(.32 * abs(side), .5 * 6 * best.t * best.t) : abs(side) * .8, dx = side - sign(side) * travel;
  act(m, p, dive ? 'gk_dive' : best.t < .3 || best.y < .7 ? 'gk_block' : 'gk_catch', max(.08, best.t), max(.08, best.t) + (dive ? .75 : .4), { dx, h: best.y, foot: 'R', at: null, ratio: v, side, go: handsOn, end: { x: p.x + lx * sign(side) * travel, z: p.z + lz * sign(side) * travel }, block: true,
    move: (m, p, A) => { if (!A.done) { const r = max(.05, A.contact - A.t); p.wx = (A.end.x - p.x) / r; p.wz = (A.end.z - p.z) / r; } else { p.wx = p.vx * .86; p.wz = p.vz * .86; if (dive) p.down = true; } p.wf = p.face; if (dive) p.y = A.h > 1.1 ? min(.55, (A.h - 1.1) * .55) * sin(clamp(A.t / A.contact, 0, 1) * 1.57) * (A.done ? max(0, 1 - (A.t - A.contact) * 3) : 1) : 0; },
    then: dive ? (m, p) => { p.y = 0; p.down = true; act(m, p, 'getup', 0, .5, { move: (m, p) => { p.wx = p.wz = 0; p.wf = null; } }); } : null });
  return true;
}
/* The moment the hands get there: hold it, push it away, or not quite */
function handsOn(m, p, A) {
  const b = m.ball, lx = cos(p.face), lz = -sin(p.face), hx = p.x + lx * A.dx, hz = p.z + lz * A.dx; if (m.held >= 0 || b.owner >= 0 || m.dead) return; const miss = hypot(b.x - hx, b.z - hz); if (miss > .8) return;
  const v = hypot(b.vx, b.vy, b.vz), ok = clamp(1.24 - .42 * A.ratio * A.ratio - max(0, v - 21) * .011 + (skill(p, 'ref') - .75) * .5 + m.lv[p.team].keep, .02, .97); if (A.ratio > 1.12 || m.rnd() > ok) return;
  if (FA.rules.touched(m, p)) return; const shot = m.shot && m.shot.team !== p.team && m.danger && m.danger.on; if (shot) { m.stats[p.team].saves++; m.stats[m.shot.team].onTarget++; m.players[m.shot.i].rate += .12; p.rate += .28 + .2 * A.ratio; }
  const firm = clamp(1.02 - A.ratio * .5 - max(0, v - 14) * .05 + (skill(p, 'han') - .75) * .8, .04, .97); b.last = p.i; m.fresh = true; m.recv = -1; m.passing = null; m.danger = null;
  if (m.rnd() < firm) { m.shot = null; keep(m, p); m.say('save', { i: p.i, kind: 'catch', easy: !shot }); return; }
  const s = m.dirs[p.team], w = sign(A.side) || 1, high = b.y > 1.65; if (m.shot) m.shot.saved = true;
  if (high && m.rnd() < .7 || A.ratio > .8 && abs(b.z) > 2.2) { b.vx *= .55; b.vz = b.vz * .5 + lz * w * (3 + m.rnd() * 3); b.vy = high ? 3.4 + m.rnd() * 1.5 : 1 + m.rnd(); m.say('save', { i: p.i, kind: 'tip' }); }
  else { const out = 3.5 + m.rnd() * 5, wide = 5 + m.rnd() * 4; b.vx = s * out; b.vz = lz * w * wide; b.vy = .8 + m.rnd() * 2.2; m.say('save', { i: p.i, kind: 'parry' }); }
  b.wx *= .2; b.wy *= .2; b.wz *= .2; p.free = m.n + 22;
}
/* He has it in his hands */
function keep(m, p) { const b = m.ball; m.held = p.i; b.owner = p.i; b.last = p.i; p.got = m.n; p.think = .9 + m.rnd() * .9; m.recv = -1; FA.rules.gained(m, p, -1); }
/* A loose ball right by him: pick it up in his area, unless a team-mate passed it back */
gk.gather = (m, p) => { const b = m.ball, k = m.lastKick, back = k && k.i !== p.i && k.i === b.last && m.players[k.i].team === p.team && k.use !== 'clear'; if (!inBox(m, p, b.x, b.z) || back) { S.take(m, p); return; } if (FA.rules.touched(m, p)) return; act(m, p, 'gk_catch', .05, .5, { h: b.y, dx: 0, go: () => {}, move: (m, p) => { p.wx = p.vx * .8; p.wz = p.vz * .8; } }); m.fresh = true; keep(m, p); };
/* Bodies asks: is this ball one for his hands? */
gk.hands = (m, p, d, rel) => { const b = m.ball, A = p.act; if (p.down || (A && !A.easy) || !inBox(m, p, b.x, b.z) || d > .85 || b.y > 2.4) return false; if (rel < 13 || (b.vx * (b.x - p.x) + b.vz * (b.z - p.z)) < 0 && d < .45 && rel < 24) { p.act = null; gk.gather(m, p); return true; } return false; };
/* Come and take a cross or a loose ball at its best point */
function claim(m, p) {
  const c = p.ic, rem = (c.n - m.n) * DT, dx = c.x - p.x, dz = c.z - p.z, d = hypot(dx, dz) || 1, need = max(0, d - .3) / max(rem, .08), v = min(p.vmax, max(need * 1.08, min(6.5, d * 2.4))); p.settled = false; p.wx = dx / d * v; p.wz = dz / d * v; p.wf = d > 5 ? ang(dx, dz) : S.toBall(m, p);
  const k = m.lastKick, back = k && k.i !== p.i && k.i === m.ball.last && m.players[k.i].team === p.team && k.use !== 'clear'; if (!inBox(m, p, c.x, c.z) || back) { S.meet(m, p); return; }
  if (rem < .26 && rem > .05 && c.y > .5 && !p.act && d < 1.6) { const spot = { x: c.x, y: c.y, z: c.z, n: c.n }; act(m, p, 'gk_catch', rem, rem + .4, { at: spot, h: c.y, jump: clamp(c.y - 2.05, 0, .55), go: (m, p) => { const b = m.ball; if (b.owner >= 0 || m.held >= 0 || hypot(b.x - p.x, b.z - p.z) > 1.05 || FA.rules.touched(m, p)) return; m.fresh = true; if (m.rnd() < .84 + skill(p, 'han') * .15 - S.pressure(m, p) * .16) { m.shot = null; keep(m, p); m.say('save', { i: p.i, kind: 'claim' }); } else { const s = m.dirs[p.team]; b.last = p.i; b.vx = s * (6 + m.rnd() * 5); b.vz = (m.rnd() - .5) * 12; b.vy = 3 + m.rnd() * 2; m.say('save', { i: p.i, kind: 'punch' }); p.free = m.n + 20; } } }); }
}
/* Ball in hand: find somebody free, or send it long */
function give(m, p) {
  const s = m.dirs[p.team]; let best = null, v = .78; for (const q of m.players) { if (q.team !== p.team || q === p || q.off || q.down || FA.ai.isOff(m, q)) continue; const d = dist(p, q); if (d < 7 || d > 34) continue; let c = FA.ai.lane(m, p, q.x, q.z, d) * .55 + (1 - S.pressure(m, q)) * .5 + clamp((q.x - p.x) * s, -5, 30) * .006 - abs(d - 17) * .005 - (abs(q.z) < 8 && d < 18 ? .06 : 0); if (c > v) { v = c; best = q; } }
  if (best) { const q = best; S.startKick(m, p, { kind: 'loft', name: 'gk_throw', tx: q.x, tz: q.z, ty: R, el: .16, lead: (m, p) => { const t = .35 + dist(p, q) * .05; return { x: q.x + q.vx * t, z: q.z + q.vz * t }; }, power: .4, use: 'pass', to: q.i }); return; }
  let far = null, w = -9; for (const q of m.players) { if (q.team !== p.team || q.role === 'DF' || q.off || q.slot === 0 || FA.ai.isOff(m, q)) continue; const c = (q.x - p.x) * s * .01 + rate(q, 'phy') * .3 - S.pressure(m, q) * .3 + m.rnd() * .3 - abs(dist(p, q) - 50) * .012; if (c > w) { w = c; far = q; } }
  const q = far || m.players[p.team * 11 + 9]; S.startKick(m, p, { kind: 'loft', name: 'gk_kick', tx: q.x, tz: q.z, ty: 1.7, el: .72, lead: (m, p) => { const d = min(58, dist(p, q)), a = ang(q.x + q.vx * 1.5 - p.x, q.z + q.vz * 1.5 - p.z); return { x: p.x + sin(a) * d, z: clamp(p.z + cos(a) * d, -30, 30) }; }, power: .8, use: 'lob', to: q.i });
}
gk.give = give;
/* Standing right: on the line between ball and goal, further out the further away the ball is */
function stand(m, p) {
  const b = m.ball, gx = own(m, p), s = m.dirs[p.team], bx = b.x + b.vx * .12, bz = b.z + b.vz * .12, dx = bx - gx, D = hypot(dx, bz) || 1, o = b.owner >= 0 ? m.players[b.owner] : null, foe = o && o.team !== p.team; let out = D < 6 ? 1.1 : D < 22 ? lerp(1.5, 3.9, (D - 6) / 16) : min(3.9 + (D - 22) * .24, 14), sp = 3.4;
  /* clean through: come out, make the goal small, then stand still */
  if (foe && D < 24 && D > 7 && abs(b.z) < 15) { let cover = false; for (const q of m.players) if (q.team === p.team && q !== p && !q.off && !q.down) { const f = ((q.x - o.x) * (gx - o.x) + (q.z - o.z) * -o.z) / D; if (dist(q, o) < 2 || (f > 0 && f < D && abs((q.x - o.x) * -o.z - (q.z - o.z) * (gx - o.x)) / D < 2.4)) { cover = true; break; } } const gap = dist(p, o); if (!cover && gap < 17) { out = max(out, min(D - 5, D * .5)); sp = gap > 7 ? 6.2 : 3; } }
  let x = gx + dx / D * out, z = bz / D * out * (abs(dx) < 9 ? .92 : 1); if ((x - gx) * s < .5) x = gx + s * .5; z = clamp(z, -3.35, 3.35); const d = hypot(x - p.x, z - p.z); if (d > 6) sp = 6; goTo(m, p, x, z, sp, S.toBall(m, p));
}
/* One keeper's turn */
gk.act = (m, p) => {
  const b = m.ball; if (m.held === p.i) { p.wx = p.wz = 0; p.wf = m.dirs[p.team] > 0 ? Math.PI / 2 : -Math.PI / 2; p.think -= DT; if (p.act && !p.act.easy) return; if (!p.act && p.think > .15) act(m, p, 'gk_hold', 0, max(.2, p.think - .1), { easy: true }); if (p.think <= 0) give(m, p); return; }
  if (b.owner === p.i) { FA.ai.act(m, p); return; }
  if (save(m, p)) return;
  if (b.owner < 0) { const c = p.ic, foe = m.best[1 - p.team], f = foe >= 0 ? m.players[foe].ic.n : 1e9, mate = m.best[p.team], g = mate >= 0 && mate !== p.i ? m.players[mate].ic.n : 1e9, box = inBox(m, p, c.x, c.z), far = abs(c.x - own(m, p)); if (!c.never && c.n < 1e8 && (m.recv === p.i || (box ? c.n + 5 + (c.y > 1.5 ? 6 : 0) < f && (c.n < g + 12) && (f < c.n + 110 || far < 7) : far < 27 && c.n + 26 < f && c.n < g - 6 && f < c.n + 120))) { claim(m, p); return; } }
  stand(m, p);
};
/* Penalties: go one way as the ball is struck. dz: how far across the goal, h: how high */
gk.guess = (m, p, dz, h) => {
  const D = m.danger, t = clamp(D ? (D.n - m.n) * DT - .05 : .5, .22, .8), lz = -sin(p.face) || 1, stay = abs(dz) < .5, trip = stay ? 0 : sign(dz) * min(abs(dz) * .4, 1.1);
  act(m, p, stay ? 'gk_block' : 'gk_dive', t, t + .8, { dx: (dz - trip) / lz, h, side: dz / lz, ratio: .8, block: true, end: { x: p.x + m.dirs[p.team] * .55, z: p.z + trip }, move: (m, p, A) => { if (!A.done) { const r = max(.05, A.contact - A.t); p.wx = (A.end.x - p.x) / r; p.wz = (A.end.z - p.z) / r; } else { p.wx = p.wz = 0; p.down = !stay; } p.wf = p.face; },
    go: (m, p, A) => { const b = m.ball, hz = p.z + lz * A.dx, near = abs(b.x - p.x) < 1.6 && abs(b.x) < HX; if (!near || abs(b.z - hz) > (stay ? .6 : .72) || abs(b.y - A.h) > .85 || m.rnd() > .6 + skill(p, 'ref') * .25 + m.lv[p.team].keep * .5) return; const v = hypot(b.vx, b.vz); m.stats[p.team].saves++; if (m.shot) { m.stats[m.shot.team].onTarget++; m.shot.saved = true; } p.rate += .8; b.last = p.i; m.fresh = true; m.danger = null; b.vx = m.dirs[p.team] * (3 + m.rnd() * 4); b.vz = lz * sign(A.dx || 1) * (4 + v * .15); b.vy = 1 + m.rnd() * 2; p.free = m.n + 40; m.say('save', { i: p.i, kind: 'parry', pen: true }); },
    then: stay ? null : (m, p) => { p.down = true; act(m, p, 'getup', 0, .6, { move: (m, p) => { p.wx = p.wz = 0; } }); } });
};
gk.keep = keep; gk.inBox = inBox;
})(typeof window !== 'undefined' ? window : globalThis);
