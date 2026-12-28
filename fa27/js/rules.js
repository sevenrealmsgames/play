/* FA27 Ultimate Football: the laws. Clock and halves, goals, throw-ins, corners, goal kicks, free kicks with a wall, penalties, offside,
   cards, extra time, shootouts, and the numbers at the end. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, S = FA.sim, rules = FA.rules = {};
const { hypot, abs, min, max, sin, cos, sign, floor, round, PI } = Math, { HX, HZ, GW, GH, R, DT, clamp, lerp, ang, dist, rate, act, goTo, pressure } = S;

const go = (m, s) => { m.state = s; m.st = 0; }, still = b => { b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; };
const LEN = h => h > 2 ? 900 : 2700, BASE = [0, 0, 2700, 5400, 6300];                                  // match seconds in a half, and where each begins
rules.setup = m => { m.kick1 = m.rnd() < .5 ? 0 : 1; m.stop = 0; m.subsUsed = [0, 0]; m.subAt = [0, 0]; m.over = 0; m.danger = null; m.adv = null; line(m, m.kick1); m.state = 'pre'; m.each(u => m.setCtl(u * 11 + 9)); clock(m); };
rules.isOff = (m, q) => FA.ai.isOff(m, q);
const foes = (m, t) => m.players.slice((1 - t) * 11, (1 - t) * 11 + 11), mates = (m, t) => m.players.slice(t * 11, t * 11 + 11);

/* ---------------------------------------------------------------- the clock */

function clock(m) { const c = m.clock, over = c.secs - LEN(c.half), f = v => String(floor(v)).padStart(2, '0'), s = BASE[c.half] + min(c.secs, LEN(c.half)); c.label = over > 0 ? f(s / 60) + '+' + (floor(over / 60) + 1) : f(s / 60) + ':' + f(s % 60); }
const minute = m => floor((BASE[m.clock.half] + min(m.clock.secs, LEN(m.clock.half) - 1)) / 60) + 1;
/* Runs every step before anybody moves */
rules.tick = m => {
  m.st++; const c = m.clock, s = m.state, T = m.st * DT;
  if (s === 'play' || s === 'throw' || s === 'corner' || s === 'goalkick' || s === 'freekick') {
    c.secs += DT * 2700 / m.halfSecs; clock(m); if (!c.added && c.secs > LEN(c.half) - 240) c.added = c.half > 2 ? 1 : clamp(1 + round(m.stop * .5 + m.rnd()), 1, 5);
    /* time is up, unless somebody is about to score */
    const b = m.ball, o = b.owner >= 0 ? m.players[b.owner] : null, hot = s === 'play' ? m.shot || (m.danger && m.danger.on) || (o && o.x * m.dirs[o.team] > 22) || (!o && abs(b.x) > 30) : s === 'corner' || s === 'freekick', late = c.secs - LEN(c.half) - c.added * 60; if (late > 0 && c.added && (!hot || late > 100) && s !== 'corner') { finish(m); return; }
  }
  if (s === 'pre') { if (T > 1.5) kickoff(m, m.kick1); }
  else if (s === 'goal') { if (T > 5) { const c = m.clock; if (c.added && c.secs > LEN(c.half) + c.added * 60) finish(m); else kickoff(m, 1 - m.goalBy); } }
  else if (s === 'half') { if (T > 4) next(m); }
  else if (s === 'shootout') pens(m); else if (m.re) restart(m);
  if (s === 'play' && m.adv) advantage(m);
};
/* The whistle at the end of a half */
function finish(m) { const h = m.clock.half; m.dead = true; m.ball.owner = -1; m.held = -1; m.adv = null; m.shot = null; m.re = null; m.each(() => { m.charge = null; m.buf = null; }); for (const p of m.players) p.act = null, p.y = 0, p.down = false;
  const level = m.score[0] === m.score[1], more = h === 1 || h === 3 || (h === 2 && level && m.knockout); m.say('whistle', { n: more ? 2 : 3 }); if (more) { go(m, 'half'); m.say('half', { half: h }); } else if (h === 4 && level && m.knockout) shootout(m); else end(m); }
function end(m) { go(m, 'end'); m.dead = true; m.over = 0; m.each(() => { m.power = -1; }); m.say('end', { score: m.score.slice() }); const w = m.pens ? (m.pens.score[0] > m.pens.score[1] ? 0 : 1) : m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1; for (const p of m.players) if (!p.off) { act(m, p, w < 0 ? 'appeal' : p.team === w ? 'celebrate' : 'sad', 0, 4 + m.rnd() * 3, { move: stop }); if (p.team === w) p.rate += .25; } }
/* Half-time is over: change ends and start again. The view may call m.resume() to skip the wait */
function next(m) { const c = m.clock; c.half++; c.secs = 0; c.added = 0; m.stop = 0; m.dirs = [-m.dirs[0], -m.dirs[1]]; for (const p of m.players) p.stam = min(1, p.stam + .18); clock(m); kickoff(m, c.half % 2 ? m.kick1 : 1 - m.kick1); }
const stop = (m, p) => { p.wx = p.vx * .8; p.wz = p.vz * .8; p.wf = null; };

/* ---------------------------------------------------------------- restarts */

/* Everybody in his own half, ready to kick off. The picture is expected to cut here, because they are simply put in place */
function line(m, t) {
  const b = m.ball; still(b); b.x = b.z = 0; b.y = R; b.owner = -1; b.last = -1; m.held = -1; m.recv = -1; m.inNet = false; m.dead = false; m.fresh = true; m.passing = m.shot = m.danger = m.aid = m.flag = null; m.goalOf = null;
  for (const p of m.players) { if (p.off) continue; const s = m.dirs[p.team]; let u = p.slot ? lerp(-34, -5, p.q) - (p.team !== t && p.q > .5 ? 5 : 0) : -47, w = p.fz * 25; if (p.slot && hypot(u, w) < 10.2 && p.team !== t) { const l = hypot(u, w) || 1; u = u / l * 10.3 - .1; w = w / l * 10.3; } p.x = s * u; p.z = s * w; p.vx = p.vz = p.speed = p.y = 0; p.wx = p.wz = 0; p.face = s > 0 ? PI / 2 : -PI / 2; p.fr = 0; p.act = null; p.down = false; p.run = p.plan = p.box = null; p.free = p.rest = 0; p.knock = 0; p.settled = false; p.spot.n = -1; p.mark = -1; p.look.x = p.look.z = 0; }
  for (const Q of m.shape) { Q.att = .5; Q.back = -28; Q.front = -2; Q.press = Q.cover = -1; }
}
function kickoff(m, t) {
  autoSub(m); line(m, t); const s = m.dirs[t], X = mates(m, t).filter(p => p.slot && !p.off).sort((a, b) => b.q - a.q || abs(a.fz) - abs(b.fz)), p = X[0], q = X[1]; p.x = s * .5; p.z = 0; p.face = -p.face; if (q) { q.x = -s * 3; q.z = q.fz >= 0 ? 7 : -7; }
  go(m, 'kickoff'); m.re = { type: 'kickoff', team: t, x: 0, z: 0, t: 0, taker: p.i, placed: true, min: 1, wait: 0, pos: m.players.map(p => ({ x: p.x, z: p.z })), want: null }; m.say('kickoff', { team: t, half: m.clock.half }); m.say('whistle', { n: 1 }); m.each(u => m.setCtl(t === u ? p.i : near(m, u, 0, 0)));
}
const near = (m, t, x, z, not) => { let best = -1, v = 1e9; for (const p of m.players) if (p.team === t && p.slot && !p.off && p.i !== not) { const d = hypot(p.x - x, p.z - z); if (d < v) { v = d; best = p.i; } } return best; };
/* Play has stopped: choose who takes it and send everybody somewhere sensible */
function set(m, type, t, x, z, more) {
  m.dead = true; m.recv = -1; m.passing = null; m.shot = null; m.danger = null; m.flag = null; m.adv = null; m.each(() => { m.charge = null; m.buf = null; }); m.ball.owner = -1; m.held = -1; m.aid = null; if (type !== 'throw') m.stop += type === 'penalty' ? 1 : .15; if (type === 'goalkick' || type === 'throw') autoSub(m);
  const b = m.ball, s = m.dirs[t], us = mates(m, t), them = foes(m, t), pos = m.players.map(p => ({ x: p.x, z: p.z })), put = (p, u, w) => { pos[p.i].x = s * clamp(u, -HX + .4, HX - .3); pos[p.i].z = s * clamp(w, -HZ + .8, HZ - .8); }, u = s * x, w = s * z, side = sign(w) || 1;
  for (const p of m.players) { if (p.act && !p.down && p.act.name !== 'slide') { p.act = null; p.y = 0; } p.settled = false; p.box = p.run = null; }
  /* first everybody takes his place in the shape, as if attack and defence were already set */
  const block = (list, dir, back, front, wide, shift) => { for (const p of list) if (!p.off && p.slot) { const c = lerp(back, front, p.q) , a = p.fz * wide + shift * dir; pos[p.i].x = m.dirs[p.team] * clamp(c, -HX + 1, HX - 1); pos[p.i].z = m.dirs[p.team] * clamp(a, -32, 32); } };
  let taker = -1; const re = m.re = { type, team: t, x, z, t: 0, taker, placed: false, place: .6, min: 1.2, wait: 0, pos, want: null }; const G = us[0], K = them[0];
  pos[G.i].x = -s * (HX - clamp(4 + (u + 52) * .1, 4, 13)); pos[G.i].z = 0; pos[K.i].x = s * (HX - 1.6); pos[K.i].z = clamp(z * .08, -2.4, 2.4);
  if (type === 'throw') {
    taker = near(m, t, x, z); block(us, 1, clamp(u - 22, -38, 5), clamp(u + 14, -5, 44), 25, w * .3); block(them, -1, clamp(-u - 21, -44, 0), clamp(-u + 8, -16, 30), 19, -w * .45);
    const c = us.filter(p => p.slot && !p.off && p.i !== taker).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); [[4, 9], [-7, 11], [13, 6]].forEach((o, k) => { if (c[k]) put(c[k], u + o[0], w - side * o[1]); });
    const d = them.filter(p => p.slot && !p.off).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); [0, 1, 2].forEach(k => { if (c[k] && d[k]) { const q = pos[c[k].i]; pos[d[k].i].x = q.x + s * 2.3; pos[d[k].i].z = q.z - sign(z) * 1.1; } }); re.min = .9; re.place = .45;
  } else if (type === 'corner') {
    taker = us.filter(p => p.slot && !p.off && (p.role !== 'DF' || abs(p.fz) > .5)).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z) - (rate(a, 'pas') - rate(b, 'pas')) * 8)[0]; taker = taker ? taker.i : near(m, t, x, z);
    const c = us.filter(p => p.slot && !p.off && p.i !== taker).sort((a, b) => rate(b, 'phy') + (b.role === 'FW' ? .3 : 0) + (b.card.height || 1.8) - (rate(a, 'phy') + (a.role === 'FW' ? .3 : 0) + (a.card.height || 1.8))), spots = [[43.5, side * 3], [42.5, -side * 1.5], [41, -side * 6], [39.5, side * 5.5], [40, side * .5], [33, -side * 3], [44, side * 19], [4, side * 9], [2, -side * 9]]; c.forEach((p, k) => put(p, spots[k][0] + (m.rnd() - .5) * 1.6, spots[k][1] + (m.rnd() - .5) * 1.6));
    const d = them.filter(p => p.slot && !p.off).sort((a, b) => a.q - b.q), zone = [[48.8, side * 3.6], [47.4, side * .8], [47.2, -side * 2.6]]; d.forEach((p, k) => { if (k < 3) put(p, zone[k][0], zone[k][1]); else if (k < 9) { const q = pos[c[k - 3] ? c[k - 3].i : 0]; pos[p.i].x = q.x + s * 1.1; pos[p.i].z = q.z * .9; } else put(p, 12, side * 6); }); re.min = 2; re.place = .8;
  } else if (type === 'goalkick') {
    taker = G.i; block(us, 1, -30, 8, 27, 0); block(them, -1, -14, 26, 21, 0); const cb = us.filter(p => p.role === 'DF' && abs(p.fz) < .5); cb.forEach(p => put(p, -43, (p.fz < 0 ? -1 : 1) * 13.5)); for (const p of them) if (p.slot && s * pos[p.i].x < -34) pos[p.i].x = -s * 33.5; re.min = 1.2; re.place = .7;
  } else if (type === 'freekick') {
    const dg = hypot(HX - u, w); re.direct = dg < 30 && u > 24; taker = re.direct ? us.filter(p => p.slot && !p.off).sort((a, b) => rate(b, 'sho') - rate(a, 'sho') + (hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)) * .02)[0].i : near(m, t, x, z); block(us, 1, clamp(u - 20, -36, 2), clamp(u + 16, 0, 43), 25, w * .2); block(them, -1, clamp(-u - 19, -45, 0), clamp(-u + 8, -14, 30), 19, -w * .4);
    const line = s * pos[them.filter(p => p.slot && !p.off).sort((a, b) => a.q - b.q)[1].i].x; for (const p of us) if (p.slot && s * pos[p.i].x > max(line - .6, 0)) pos[p.i].x = s * (max(line, 0) - .8);
    if (u > 14 && dg < 38) { /* the wall: two to four men, ten yards away */ const n = dg < 24 && abs(w) < 16 ? 4 : dg < 30 ? 3 : 2, gx = s * HX - x, gz = sign(z || 1) * 1.4 - z, l = hypot(gx, gz), nx = gx / l, nz = gz / l, W = them.filter(p => p.slot && !p.off).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z) + (b.q - a.q) * 10).slice(0, n); re.wall = W.map(p => p.i); W.forEach((p, k) => { pos[p.i].x = x + nx * 9.2 - nz * (k - (n - 1) / 2) * .78; pos[p.i].z = z + nz * 9.2 + nx * (k - (n - 1) / 2) * .78; }); }
    re.min = re.direct ? 2.6 : 1.6;
  } else if (type === 'penalty') { taker = us.filter(p => p.slot && !p.off).sort((a, b) => rate(b, 'sho') - rate(a, 'sho'))[0].i; let k = 0; for (const p of m.players) if (p.slot && !p.off && p.i !== taker) { const a = k++ * .21; put(p, 34.6 - (k % 3) * 1.4, -14 + (k * 7.3) % 28); if (p.team === t && p.role === 'DF') put(p, 6, p.fz * 20); } pos[K.i].x = s * (HX - .15); pos[K.i].z = 0; re.min = 2.3; re.place = .9; }
  re.taker = taker; pos[taker].x = x; pos[taker].z = z; for (const p of them) if (p.slot && type !== 'throw' && !(re.wall && re.wall.includes(p.i))) { const q = pos[p.i], d = hypot(q.x - x, q.z - z), r = type === 'corner' || type === 'freekick' ? 9.3 : 0; if (d < r) { q.x = x + (q.x - x) / (d || 1) * r - (d ? 0 : s * r); q.z = z + (q.z - z) / (d || 1) * r; } }
  for (const p of m.players) if (!p.off && p.i !== taker) { const q = pos[p.i]; q.x = clamp(q.x, -HX + .3, HX - .15); q.z = clamp(q.z, -HZ + .5, HZ - .5); }
  go(m, type); if (more) Object.assign(re, more); m.each(u => m.setCtl(t === u ? taker : type === 'penalty' ? K.i : S.useful(m, u, -1)));
}
/* Where the taker waits before his run */
function stand(m, r) { const s = m.dirs[r.team], x = r.x, z = r.z; if (r.type === 'throw') return { x, z: z + sign(z) * .12, f: z > 0 ? PI : 0 }; let a; if (r.type === 'corner') a = ang(s * (HX - 9) - x, -z); else if (r.type === 'goalkick') a = s > 0 ? PI / 2 : -PI / 2; else if (r.type === 'kickoff') a = s > 0 ? -PI / 2 : PI / 2; else a = ang(s * HX - x, -z); const back = r.type === 'kickoff' ? .5 : r.type === 'penalty' ? 2.1 : r.direct || r.type === 'corner' || r.type === 'goalkick' ? 1.6 : .7; return { x: x - sin(a) * back, z: z - cos(a) * back, f: a }; }
/* Count down to the kick. The person's own restarts wait for a button, but not for ever */
function restart(m) {
  const r = m.re, b = m.ball, p = m.players[r.taker]; r.t += DT; if (p.off) { r.taker = near(m, r.team, r.x, r.z); return; }
  if (!r.placed && r.t > r.place) { r.placed = true; still(b); b.x = r.x; b.z = r.z; b.y = R; m.inNet = false; m.fresh = true; m.say('placed', { x: r.x, z: r.z, kind: r.type }); }
  const h = stand(m, r), d = hypot(p.x - h.x, p.z - h.z); r.at = h; if (r.placed && !p.act && d > 1 && r.t > (r.type === 'penalty' ? 4.2 : 5.2)) { /* he had too far to come: put him there, and tell the view so that it can cut */ p.x = h.x; p.z = h.z; p.vx = p.vz = 0; m.say('placed', { x: r.x, z: r.z, kind: r.type, i: p.i }); }
  if (r.type === 'throw' && r.placed && d < .8 && m.held !== p.i && !p.act) { m.held = p.i; b.owner = p.i; }
  if (!r.placed || d > .55 || r.t < r.min || p.act) return; r.ready = true; r.wait += DT;
  const mine = m.is(r.team); if (mine) { if (r.want) { const w = r.want; r.want = null; take(m, w.what, w.power); } else if (r.wait > 4 && !m.charge) take(m); } else if (r.wait > (r.type === 'penalty' ? .9 : r.type === 'corner' ? .3 : .12) + m.lv[r.team].react * .35) take(m);
}
rules.userTake = (m, what, power) => { const r = m.re; if (!r || r.team !== m.user || (m.players[r.taker].act && m.players[r.taker].act.k)) return; r.want = { what, power }; };
/* Take it. Without a button the taker chooses for himself */
function take(m, what, power) {
  const r = m.re, p = m.players[r.taker], b = m.ball, s = m.dirs[r.team], u = s * r.x, w = s * r.z; let k = null; if (!b || p.act) return;
  if (r.type === 'penalty') { rules.spot(m, power == null ? null : power); return; }
  if (what) k = S.userKick(m, p, r.type === 'corner' && what === 'shoot' ? 'lob' : what, power);
  if (r.type === 'kickoff' && (!k || k.to < 0)) { const q = mates(m, r.team).filter(q => q.slot && q !== p && !q.off && s * q.x < -4).sort((a, b) => dist(a, p) - dist(b, p))[m.rnd() < .5 ? 0 : 1]; k = pass(m, q, 5.5); }
  else if (k) { /* the person has chosen */ }
  else if (r.type === 'throw') { let best = null, v = -9; for (const q of mates(m, r.team)) { if (q === p || q.off || q.slot === 0) continue; const d = dist(p, q); if (d < 3 || d > 22) continue; const c = FA.ai.lane(m, p, q.x, q.z, d) * .5 - pressure(m, q) * .6 + s * (q.x - p.x) * .012 - abs(d - 9) * .02 + m.rnd() * .2; if (c > v) { v = c; best = q; } } if (!best) best = m.players[near(m, r.team, r.x, r.z, p.i)]; const q = best, d = min(22, dist(p, q)); k = { kind: 'loft', name: 'throwin', tx: q.x, tz: q.z, ty: .3, el: .24 + d * .01, lead: (m, p) => ({ x: q.x + q.vx * .6, z: clamp(q.z + q.vz * .6, -33, 33) }), power: .4, use: 'pass', to: q.i }; }
  else if (r.type === 'corner') { const c = mates(m, r.team).filter(q => q.slot && q !== p && !q.off && s * q.x > 36 && abs(q.z) < 12), q = c[floor(m.rnd() * c.length)]; if (!q || m.rnd() < .12) k = pass(m, m.players[near(m, r.team, r.x, r.z, p.i)], 6); else { const tu = clamp(s * q.x + 3.2, 42, 47.5), tw = s * q.z * .8 - sign(w) * .4; k = { kind: 'loft', tx: s * tu, tz: s * tw, ty: 1.95, el: .47 + m.rnd() * .12, curl: sign(r.z) * s * (m.rnd() < .7 ? 26 : -20), power: .7, use: 'cross', to: q.i }; } }
  else if (r.type === 'goalkick') { const c = mates(m, r.team).filter(q => q.role === 'DF' && !q.off).sort((a, b) => pressure(m, a) - pressure(m, b)), q = c[0]; if (q && pressure(m, q) < .2 && m.rnd() < .66) k = pass(m, q, 5.5); else { const f = mates(m, r.team).filter(q => q.role !== 'DF' && q.slot && !q.off), q = f[floor(m.rnd() * f.length)], d = min(56, dist(p, q)), a = ang(q.x - p.x, q.z - p.z); k = { kind: 'loft', tx: p.x + sin(a) * d, tz: p.z + cos(a) * d, ty: 1.7, el: .66, power: .9, use: 'lob', to: q.i }; } }
  else { const dg = hypot(HX - u, w); if (r.direct && dg < 29 && abs(w) < 19) { const side = m.rnd() < .65 ? -sign(w || 1) * s : sign(w || 1) * s; k = { kind: 'shot', tx: s * HX, tz: side * 2.8, ty: 1.35 + m.rnd() * .75, speed: 22 + rate(p, 'sho') * 4, curl: -side * s * 38, top: 16, power: .75, use: 'shoot', to: -1 }; }
    else if (u > 18) { const i = FA.ai.crossTo(m, p, null, null); const q = i >= 0 ? m.players[i] : null; k = q ? { kind: 'loft', tx: s * min(s * q.x + 3, 46), tz: q.z * .9, ty: 1.8, el: .5, curl: sign(r.z) * s * 22, power: .7, use: 'cross', to: i } : pass(m, m.players[near(m, r.team, r.x, r.z, p.i)], 6); }
    else k = pass(m, m.players[near(m, r.team, r.x - s * 2, r.z, p.i)], 5.5); }
  if (!k) return; b.owner = m.held === p.i ? p.i : -1; const A = S.startKick(m, p, k); if (r.type === 'throw') { m.held = p.i; b.owner = p.i; } else runUp(A, clamp(.26 + hypot(b.x - A.dx * .42 - p.x, b.z - A.dz * .42 - p.z) * .36, .34, .9));
}
/* Run at a ball that is lying still so that the foot arrives at the right moment */
function runUp(A, c) { const more = A.dur - A.contact; A.contact = c; A.dur = c + more; A.run = (m, p, A, rem) => { const b = m.ball, x = b.x - A.dx * .42 - p.x, z = b.z - A.dz * .42 - p.z, k = rem > .2 ? 1.45 : 1.05, t = max(rem, .05); p.wx = x / t * k; p.wz = z / t * k; }; }
const pass = (m, q, v1) => ({ kind: 'ground', v1, tx: q.x, tz: q.z, lead: (m, p) => FA.ai.leadOf(m, p, q, false, v1), power: .3, use: 'pass', to: q.i });

/* What players do while the ball is dead */
rules.walk = (m, p) => {
  const s = m.state, r = m.re; if (p.act) { if (!p.act.move) { p.wx *= .9; p.wz *= .9; } return; }
  if (s === 'goal') { party(m, p); return; }
  if (r) { if (p.i === r.taker) { const h = r.at || stand(m, r), d = hypot(h.x - p.x, h.z - p.z); if (d > .45) p.settled = false; goTo(m, p, h.x, h.z, d > 6 ? p.vmax : 5, d < 2.5 ? h.f : null); if (d < .55 && p.settled) p.wf = h.f; return; } const q = r.pos[p.i], d = hypot(q.x - p.x, q.z - p.z), k = r.type === 'corner' ? 1.5 : r.type === 'penalty' || r.type === 'freekick' ? 1.35 : 1; goTo(m, p, q.x, q.z, min(p.vmax, (d > 14 ? 6.2 : d > 5 ? 4.6 : 2) * k), S.toBall(m, p)); return; }
  if (s === 'shootout') { const q = m.pens.pos[p.i]; goTo(m, p, q.x, q.z, 3, S.toBall(m, p)); return; }
  if (s === 'half' || s === 'end') { goTo(m, p, p.x * .9, HZ + 2, 1.5, null); return; } goTo(m, p, p.x, p.z, 1, m.dirs[p.team] > 0 ? PI / 2 : -PI / 2);
};

/* ---------------------------------------------------------------- goals */

/* The ball between one tiny move and the next: has all of it crossed the line, under the bar and between the posts? */
rules.line = (m, x, y, z) => { const b = m.ball; if (m.inNet || abs(b.x) <= HX + R || abs(x) > HX + R + .02 || abs(b.z) > GW || b.y > GH) return; if (m.state === 'shootout') { m.inNet = true; m.pens.hit = true; return; } if (m.state !== 'play' || m.dead) return; m.inNet = true; goal(m, b.x > 0 ? 1 : -1); };
function goal(m, side) {
  const t = m.dirs[0] === side ? 0 : 1, b = m.ball, last = m.players[b.last], sh = m.shot && m.shot.team === t ? m.players[m.shot.i] : null, own = !sh && last.team !== t, p = sh || last, aid = !own && m.aid && m.aid.to === p.i && m.aid.from !== p.i ? m.aid.from : -1, pen = !!(m.shot && m.shot.pen);
  m.score[t]++; m.dead = true; m.goalBy = t; m.goalOf = { i: p.i, own, x: sign(b.x) * (HX - 5 - m.rnd() * 4), z: (p.z < 0 ? -1 : 1) * (HZ - 5) }; if (!own) { m.stats[t].onTarget += m.shot && m.shot.saved ? 0 : 1; if (!sh) m.stats[t].shots++; }
  m.scorers.push({ team: t, i: p.i, min: minute(m), own, pen, assist: aid, name: p.card.short || p.card.name }); m.say('goal', { team: t, i: p.i, assist: aid, own, pen, min: minute(m) }); m.say('whistle', { n: 1 }); if (own) p.rate -= .8; else { p.rate += pen ? .8 : 1.15; if (aid >= 0) m.players[aid].rate += .75; } for (const q of m.players) if (q.team !== t && (q.role === 'DF' || q.slot === 0)) q.rate -= .22;
  m.stop++; b.owner = -1; m.held = -1; m.recv = -1; m.shot = null; m.passing = null; m.danger = null; m.aid = null; m.each(() => { m.charge = null; m.buf = null; }); m.adv = null; go(m, 'goal'); if (m.is(t) && !own) m.setCtl(p.i);
}
/* The scorer runs to the corner, his friends run to him, and the others trudge back */
function party(m, p) {
  const g = m.goalOf, T = m.st * DT, t = m.goalBy; if (!g) return; const star = m.players[g.own ? S.useful(m, t, -1) : g.i];
  if (p.team !== t) { if (T < 1.6) { act(m, p, 'sad', 0, 1 + m.rnd() * 1.1, { move: stop }); return; } goTo(m, p, -m.dirs[p.team] * lerp(28, 8, p.q), m.dirs[p.team] * p.fz * 22, 1.7, null); return; }
  if (p === star) { const d = hypot(g.x - p.x, g.z - p.z); if (d < 1.5 || T > 2.6) act(m, p, 'celebrate', 0, max(.8, 5.2 - T), { move: stop }); else goTo(m, p, g.x, g.z, 6.6, null); return; }
  if (p.slot === 0) { if (T < 2.4) act(m, p, 'celebrate', 0, 1.8, { move: stop }); return; } const k = p.slot, a = k * .7, r = 1.3 + (k % 3) * .55, x = star.x + sin(a) * r, z = star.z + cos(a) * r, d = hypot(x - p.x, z - p.z); if (d < .7 && star.act) { act(m, p, 'celebrate', 0, max(.6, 5 - T), { move: stop }); return; } goTo(m, p, x, z, d > 25 ? 5 : 6.8, ang(star.x - p.x, star.z - p.z));
}

/* ---------------------------------------------------------------- watching the play */

/* A kick has been made */
rules.kicked = (m, p, k, A) => {
  const t = p.team, st = m.stats[t], free = m.re ? m.re.type : null, pen = free === 'penalty'; m.flag = null;
  /* a first-time ball also finishes the pass that came before it */
  if (m.passing && m.state === 'play' && p.i !== m.passing.from) rules.gained(m, p);
  if (m.state !== 'play' && m.state !== 'shootout') { go(m, 'play'); m.dead = false; m.re = null; m.setpiece = free === 'corner' || free === 'freekick' ? m.n + 300 : 0; for (const q of m.players) q.spot.n = -1; }
  if (m.state === 'shootout') { m.shot = { i: p.i, team: t, n: m.n, on: null, pen: true }; return; }
  if (k.use === 'shoot') { st.shots++; m.shot = { i: p.i, team: t, n: m.n, on: null, pen }; p.rate += .03; m.passing = null; if (m.aid && m.aid.to !== p.i) m.aid = null; return; }
  m.shot = null; if (k.to >= 0 && k.use !== 'clear') { st.passes++; m.passing = { from: p.i, team: t, n: m.n, to: k.to }; } else m.passing = null;
  /* who is past the second last defender right now? */
  if (free === 'throw' || free === 'corner' || free === 'goalkick') return; const s = m.dirs[t]; let a = -99, c = -99; for (const o of foes(m, t)) if (!o.off) { const u = s * o.x; if (u > a) { c = a; a = u; } else if (u > c) c = u; } const l = max(c, s * m.ball.x, 0) + .15; for (const q of mates(m, t)) if (!q.off && q !== p && s * q.x > l) (m.flag || (m.flag = [])).push(q.i);
};
/* Somebody is about to play the ball. True means the flag is up and play has stopped */
rules.touched = (m, p) => { const f = m.flag; if (!f) return false; if (p.team === m.players[f[0]].team && f.includes(p.i)) { m.stats[p.team].offsides++; m.say('offside', { i: p.i, x: p.x, z: p.z }); m.say('whistle', { n: 1 }); act(m, p, 'appeal', 0, 1, { move: stop }); set(m, 'freekick', 1 - p.team, clamp(p.x, -HX + 5.5, HX - 5.5), clamp(p.z, -HZ + 1, HZ - 1), { indirect: true }); m.re.direct = false; return true; } if (p.i !== (m.lastKick && m.lastKick.i)) m.flag = null; return false; };
/* The ball is under somebody's control */
rules.gained = (m, p) => {
  const k = m.passing; if (k) { const f = m.players[k.from]; if (k.team === p.team) { if (p !== f) { m.stats[k.team].passesOk++; f.rate += .013; m.aid = { from: f.i, to: p.i }; } } else { f.rate -= .035; p.rate += .05; m.aid = null; } m.passing = null; } else if (m.aid && m.players[m.aid.to].team !== p.team) m.aid = null; else if (m.aid && m.aid.to !== p.i) m.aid = null;
  if (m.shot && m.n - m.shot.n > 12) m.shot = null; m.each(u => { if (p.team === u) { m.setCtl(p.i); m.charge = m.charge && m.n - m.charge.n < 90 ? m.charge : null; return; }
  m.charge = null; m.buf = null; const c = m.players[m.ctl], i = S.useful(m, u, -1); if (i >= 0 && (m.lost !== m.kickN && (!c || c.slot === 0 || dist(c, p) > 7) || dist(c, p) > 15) && m.n > m.hand) m.setCtl(i); m.lost = m.kickN; });
};
/* A foul: he goes down, and the referee waits a moment to see whether his side keeps the ball */
rules.foul = (m, p, o, slide, behind) => {
  const s = m.dirs[o.team], u = s * o.x; m.stats[p.team].fouls++; p.rate -= .15; S.fall(m, o, .8 + m.rnd() * .5); let card = null; const through = u > 25 && !foes(m, o.team).some(q => q !== p && q.slot && !q.off && s * q.x > u), r = m.rnd(); if (through && slide && u < 47 && r < .35) card = 'red'; else if (r < (slide ? (behind ? .5 : .24) : .07) + (through ? .25 : 0)) card = 'yellow'; if (p.slot === 0 && card) card = 'yellow';
  const inBox = FA.keeper.inBox(m, m.players[p.team * 11], o.x, o.z); m.adv = { n: m.n, team: o.team, by: p.i, on: o.i, x: o.x, z: o.z, card, box: inBox };
};
function advantage(m) {
  const a = m.adv, b = m.ball, o = b.owner >= 0 ? m.players[b.owner] : null, T = (m.n - a.n) * DT, good = o && o.team === a.team && m.dirs[o.team] * o.x > -5 && pressure(m, o) < .4; if (!a.box && a.card !== 'red' && T < .75 && !(o && o.team !== a.team)) return; m.adv = null; const p = m.players[a.by]; let card = a.card;
  if (card === 'yellow') { m.stats[p.team].yellow++; p.rate -= .3; if (++p.yellow > 1) card = 'red'; } if (card === 'red') { m.stats[p.team].red++; p.rate -= 1.5; }
  m.say('foul', { i: a.by, on: a.on, x: a.x, z: a.z, card, second: card === 'red' && p.yellow > 1, adv: !!(good && !a.box && card !== 'red') }); if (good && !a.box && card !== 'red') return; m.say('whistle', { n: 1 }); m.setpiece = 0;
  if (card === 'red') { p.off = true; p.act = null; p.x = 0; p.z = -HZ - 3.4; p.vx = p.vz = p.speed = 0; p.y = 0; m.each(() => { if (m.ctl === p.i) m.ctl = -1; }); }
  if (a.box) { const s = m.dirs[a.team]; m.say('penalty', { team: a.team }); set(m, 'penalty', a.team, s * (HX - 11), 0); } else set(m, 'freekick', a.team, clamp(a.x, -HX + 5.5, HX - 5.5), clamp(a.z, -HZ + .8, HZ - .8));
}
/* Runs every step after the ball has moved */
rules.after = m => {
  const b = m.ball; if (b.owner >= 0 && m.state === 'play') { m.poss[m.players[b.owner].team]++; const q = m.poss[0] + m.poss[1]; m.stats[0].possession = m.poss[0] / q; m.stats[1].possession = m.poss[1] / q; } if (m.state !== 'play' || m.dead) return;
  if (m.shot && m.n - m.shot.n > 240) m.shot = null; if (m.held >= 0) return;
  if (abs(b.x) > HX + R) { const side = sign(b.x), d = m.dirs[0] === -side ? 0 : 1, last = b.last >= 0 ? m.players[b.last].team : 1 - d; if (m.shot && m.shot.team !== d && !m.shot.saved) m.say('miss', { i: m.shot.i, near: abs(b.z) < GW + 1.6 && b.y < GH + 1.4 }); m.stop += .1;
    if (last === d) { m.stats[1 - d].corners++; m.say('out', { kind: 'corner', team: 1 - d }); set(m, 'corner', 1 - d, side * (HX - .3), (b.z < 0 ? -1 : 1) * (HZ - .3)); } else { m.say('out', { kind: 'goalkick', team: d }); set(m, 'goalkick', d, side * (HX - 5.5), (b.z < 0 ? -1 : 1) * 5); } }
  else if (abs(b.z) > HZ + R) { const t = b.last >= 0 ? 1 - m.players[b.last].team : 0; m.say('out', { kind: 'throw', team: t }); set(m, 'throw', t, clamp(b.x, -HX + 1, HX - 1), sign(b.z) * HZ); }
};
/* Tired legs: each side may change three players late on, when the ball is dead */
function autoSub(m) { if (!m.autoSubs) return; for (let t = 0; t < 2; t++) { const at = [58, 68, 78][m.subsUsed[t]]; if (!at || minute(m) < at || m.clock.half < 2) continue; m.subsUsed[t]++; let w = null; for (const p of mates(m, t)) if (p.slot && !p.off && (!w || p.stam < w.stam)) w = p; const B = m.bench[t], fit = c => ({ GK: 'GK', LB: 'DF', CB: 'DF', RB: 'DF', LWB: 'DF', RWB: 'DF', ST: 'FW', CF: 'FW', LW: 'FW', RW: 'FW' })[c.pos] || 'MF', n = B.findIndex(c => fit(c) === w.role); if (n >= 0) m.sub(w.i, n); } }

/* ---------------------------------------------------------------- penalties and shootouts */

/* Strike a penalty. A person's aim is the stick (across the goal) and how long the button was held (height and power) */
rules.spot = (m, power) => {
  const so = m.state === 'shootout', t = so ? m.pens.turn : m.re ? m.re.team : -1; if (t < 0) return; const p = m.players[so ? m.pens.taker : m.re.taker], me = m.user === t; if (p.act || (so ? !m.pens.ready : !m.re.ready)) { if (me && power != null) (so ? m.pens : m.re).want = { what: 'shoot', power }; return; } if (!me && power != null && m.user != null) return;
  const s = m.dirs[t], sho = rate(p, 'sho'); let tz, ty, speed, over = 0; if (power != null) { const z = clamp(m.input.z, -1, 1); tz = z * 3.2; ty = .25 + min(power, .9) * 1.95; speed = 19 + power * 9; over = max(0, power - .9) / .1 * (.15 + .1 * m.difficulty); } else { tz = (m.rnd() < .46 ? -1 : m.rnd() < .85 ? 1 : 0) * (2.3 + m.rnd() * .8); ty = m.rnd() < .65 ? .25 + m.rnd() * .5 : 1 + m.rnd() * .9; speed = 21 + sho * 5; }
  m.ball.owner = -1; const A = S.startKick(m, p, { kind: 'shot', name: 'shoot', tx: s * HX, tz, ty, speed, over, calm: true, curl: 0, top: 6, power: power == null ? .7 : power, use: 'shoot', to: -1 }); runUp(A, .82);
  /* the keeper makes up his mind as the foot comes down */
  const K = m.players[(1 - t) * 11], go = A.go; A.go = (m, p, A) => { go(m, p, A); S.foresee(m); m.fresh = false; FA.keeper.read(m); let z, h = .5 + m.rnd() * .9; if (m.is(K.team)) { const q = m.input.z, l = abs(q); z = l < .3 ? 0 : sign(q) * 2.6; if (l >= .3 && m.danger && sign(m.danger.z) === sign(q)) { z = lerp(z, m.danger.z, .7); h = lerp(h, m.danger.y, .75); } } else { const read = m.rnd() < .03 + m.lv[K.team].d * .025, r = m.rnd(); z = read && m.danger ? m.danger.z : (r < .4 ? -1 : r < .8 ? 1 : 0) * (1.5 + m.rnd() * 1.5); if (read && m.danger) h = m.danger.y; } FA.keeper.guess(m, K, z, h); };
};
function shootout(m) { m.pens = { score: [0, 0], kicks: [[], []], turn: m.rnd() < .5 ? 0 : 1, first: 0, taker: -1, ready: false, hit: false, struck: 0, pos: m.players.map(p => ({ x: 0, z: 0 })), used: [0, 0], want: null }; m.pens.first = m.pens.turn; go(m, 'shootout'); m.say('shootout', {}); nextPen(m); }
/* Put ball, taker and keeper in place. Everybody else waits by half way. The picture is expected to cut here */
function nextPen(m) {
  const q = m.pens, t = q.turn, b = m.ball; m.dirs[t] = 1; m.dirs[1 - t] = -1; m.dead = true; m.inNet = false; m.held = -1; m.shot = m.danger = null; still(b); b.x = HX - 11; b.y = R; b.z = 0; b.owner = -1; m.fresh = true; q.ready = q.hit = false; q.struck = 0; q.want = null; m.st = 0; const list = mates(m, t).filter(p => !p.off).sort((a, b) => (b.slot ? rate(b, 'sho') : 0) - (a.slot ? rate(a, 'sho') : 0)); q.taker = list[q.used[t]++ % list.length].i;
  m.players.forEach(p => { p.act = null; p.y = 0; p.down = false; p.vx = p.vz = p.speed = 0; p.settled = false; let x = (p.team ? 5 : -5) + (p.slot % 5) * .2, z = (p.slot - 5.5) * 1.05, f = PI / 2; if (p.i === q.taker) { x = b.x - 2.1; z = p.card.foot === 'L' ? -.5 : .5; } else if (p.slot === 0 && p.team !== t) { x = HX - .15; z = 0; f = -PI / 2; } else if (p.slot === 0) { x = HX - 9; z = 22; } if (p.off) { x = 0; z = -HZ - 3.4; } p.x = x; p.z = z; p.face = f; p.fr = 0; q.pos[p.i].x = x; q.pos[p.i].z = z; }); m.say('penready', { team: t, i: q.taker }); m.each(u => m.setCtl(t === u ? q.taker : (1 - t) * 11));
}
function pens(m) {
  const q = m.pens, T = m.st * DT, t = q.turn, mine = m.is(t); if (q.over) { if (T > q.over) end(m); return; }
  if (!q.struck) { q.ready = T > 1.1; if (m.shot) { q.struck = m.st; return; } if (q.ready && !m.players[q.taker].act) { if (mine) { if (q.want) { const w = q.want; q.want = null; rules.spot(m, w.power); } else if (T > 5.2 && !m.charge) rules.spot(m, null); } else if (T > 1.9) rules.spot(m, null); } return; }
  const gone = (m.st - q.struck) * DT, b = m.ball, out = abs(b.x) > HX + .3 && !m.inNet; if (!q.done) { if (q.hit || gone > 1.6 || out || (m.shot && m.shot.saved && gone > .8)) { q.done = m.st; q.kicks[t].push(q.hit); if (q.hit) { q.score[t]++; m.say('goal', { team: t, i: q.taker, assist: -1, own: false, pen: true, shootout: true }); act(m, m.players[q.taker], 'celebrate', 0, 1.4, { move: stop }); } else { if (!(m.shot && m.shot.saved)) m.say('miss', { i: q.taker, near: true }); act(m, m.players[q.taker], 'sad', 0, 1.6, { move: stop }); } } return; }
  if ((m.st - q.done) * DT < 1.6) return; q.done = 0; const [a, c] = q.score, na = q.kicks[0].length, nc = q.kicks[1].length, la = max(0, 5 - na), lc = max(0, 5 - nc), won = na >= 5 && nc >= 5 ? na === nc && a !== c : a > c + lc || c > a + la; if (won) { q.over = .4; m.st = 0; return; } q.turn = 1 - t; nextPen(m);
}

/* ---------------------------------------------------------------- the final whistle */

rules.result = m => { const ratings = m.players.map(p => round(clamp(p.rate + (m.score[p.team] - m.score[1 - p.team]) * .06, 3, 10) * 10) / 10); let best = 0; m.players.forEach((p, i) => { if (p.rate > m.players[best].rate) best = i; }); return { score: m.score.slice(), pens: m.pens ? m.pens.score.slice() : null, scorers: m.scorers.slice(), stats: m.stats.map(s => Object.assign({}, s)), best, ratings }; };
Object.assign(rules, { set, kickoff, next, finish, minute });
})(typeof window !== 'undefined' ? window : globalThis);
