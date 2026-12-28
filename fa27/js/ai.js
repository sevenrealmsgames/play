/* FA27 Ultimate Football: how the other players think. Team shape, pressing, marking, support and runs, and what to do with the ball.
   Most sums are done "looking up the pitch": u = metres towards the goal being attacked (-52.5..52.5), w = across, right positive.
   Everything a player weighs up is a chance of scoring, so passes, shots and dribbles can be compared fairly. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, ai = FA.ai = {}, S = FA.sim;
const { hypot, abs, min, max, exp, sign, sin, cos, atan2, PI } = Math;
const { HX, HZ, GW, DT, R, clamp, lerp, ang, turn, dist, soft, rate, runTime, goTo, pressure, rollSpeed, rollTime, rollLeft } = S;

/* ---------------------------------------------------------------- what things are worth */

/* The chance of a goal coming from having the ball here */
const val = ai.val = (u, w) => { const dg = hypot(HX - u, w), a = clamp((u + HX) / 105, 0, 1); return .008 + .15 * a * a + .33 * exp(-max(0, dg - 4) / 9.5) * (.35 + .65 * clamp((HX - u + 2) / (dg + .1), 0, 1)); };
/* The chance of a shot from here going in, before the keeper and defenders are counted */
const xg = ai.xg = (u, w) => { const x = max(.6, HX - u), t = atan2(2 * GW * x, x * x + w * w - GW * GW), a = t < 0 ? t + PI : t; return min(.85, .62 * Math.pow(a, 1.9)); };
/* A shot at this moment: bodies in the way and a crowd make it worse, a keeper out of place makes it better */
function shotWorth(m, p, x, z) {
  const s = m.dirs[p.team], u = s * x, w = s * z, dg = hypot(HX - u, w); let v = xg(u, w) * (.62 + .5 * rate(p, 'sho')); const gx = s * HX - x, gz = -z, l = hypot(gx, gz) || 1;
  for (const o of m.players) { if (o.team === p.team || o.off) continue; const dx = o.x - x, dz = o.z - z, f = (dx * gx + dz * gz) / l, c = abs(dx * gz - dz * gx) / l; if (o.slot === 0) { if (f > 0 && c > 1.6 + .1 * f) v = min(.9, v * 1.5); continue; } if (f > .3 && f < l && c < .7 + .1 * f) v *= c < .55 ? .55 : .78; }
  return v * (1 - .3 * pressure(m, p)) * (dg > 27 ? .7 : 1);
}
/* How open the straight road between two places is: 0 shut, 1 clear. Quick, for helping the person's passes */
ai.lane = (m, p, x, z, d) => { const ux = (x - p.x) / (d || 1), uz = (z - p.z) / (d || 1); let q = 1; for (const o of m.players) { if (o.team === p.team || o.off || o.down) continue; const dx = o.x - p.x, dz = o.z - p.z, f = dx * ux + dz * uz; if (f < .5 || f > d + 1) continue; q = min(q, abs(dx * uz - dz * ux) / (1 + f * .2)); } return clamp(q, 0, 1); };
/* The chance that a pass to (x, z) reaches mate q: compare when the ball gets to each place with when the opponents can */
function chance(m, p, q, x, z, v0, air) {
  const bx = p.x, bz = p.z, dx = x - bx, dz = z - bz, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, te = air ? .55 + d * .056 : rollTime(v0, rollLeft(v0, d)); let w = 1.1; const slow = m.lv[1 - p.team].react + .03; if (!(te > 0) || te > 5) return 0;
  const tq = runTime(m, q, x, z, .5), end = max(te, tq); if (tq > te + .9) return .02;
  for (const o of m.players) {
    if (o.team === p.team || o.off || o.down) continue; const ox = o.x + o.vx * .2 - bx, oz = o.z + o.vz * .2 - bz, f = ox * ux + oz * uz, c = abs(ox * uz - oz * ux); if (f < -2 || f > d + 16 || c > 18) continue;
    let g = runTime(m, o, x, z, air ? 1 : .7) - end + (air ? .1 : .12) + slow; if (o.slot === 0) g -= .1;
    if (air) { /* it can be headed away a few metres before it lands */ g = min(g, runTime(m, o, x - ux * 3.8, z - uz * 3.8, .9) - te + .15 + slow); if (f > 0 && f < 3.5 && c < .7) g = min(g, .05); }
    else { /* somebody already running into the road needs no time to react */
      if (f > .2 && f < 3.2 && c < .5 + f * .12) g = min(g, -.15);
      for (let j = 0; j < 3; j++) { const k = clamp(f + c * (j * .45 - .1), 1, d), px = bx + ux * k, pz = bz + uz * k, l = hypot(px - ox, pz - oz) || 1, on = clamp((o.vx * (px - ox) + o.vz * (pz - oz)) / l / 4, 0, 1), tk = 2 * k / (v0 + rollLeft(v0, k)); g = min(g, runTime(m, o, px, pz, .8) + .05 + slow * (1 - on) - tk); } }
    if (g < w) w = g;
  }
  return soft(w * 5 + .8) * (1 - max(0, tq - te) * .5) * (1 - d * .0065 * (1.35 - rate(p, 'pas')) * m.lv[p.team].err - (air ? .1 : 0));
}
/* Where to play it so that a moving team-mate runs onto the ball */
ai.leadOf = (m, p, q, through, v1, stick) => {
  const s = m.dirs[p.team], b = m.ball; let x = q.x, z = q.z, v = v1;
  if (through) { /* into the space ahead of the runner */ const u = q.x * s, room = clamp(HX - 5 - u, 0, 14), ahead = clamp(5 + dist(p, q) * .28, 5, 12), sx = stick ? stick.x * .35 + s * .8 : s, sz = stick ? stick.z * .5 : 0, l = hypot(sx, sz) || 1; const f = min(ahead, room); x = q.x + q.vx * .45 + sx / l * f; z = clamp(q.z + q.vz * .6 + sz / l * f - (abs(q.z) > 18 ? 0 : 0), -32, 32); return { x: clamp(x, -HX + 2, HX - 3), z, v1: min(v, 4.6) }; }
  for (let k = 0; k < 3; k++) { const d = hypot(x - b.x, z - b.z), v0 = clamp(rollSpeed(d, v), 4, 27), t = min(1.3, rollTime(v0, rollLeft(v0, d)) || .5); x = q.x + q.vx * t * .7; z = q.z + q.vz * t * .7; }
  if (q.slot && s * q.x < 36) x += s * 2.6 * (1 - pressure(m, q, q.x + s * 3, q.z));                     // on the half turn, if there is room to turn
  return { x: clamp(x, -HX + 1, HX - 1), z: clamp(z, -HZ + .8, HZ - .8), v1: v };
};

/* ---------------------------------------------------------------- the shape of the team */

ai.setup = m => { m.shape = [0, 1].map(() => ({ att: .5, back: -20, front: 10, wide: 20, sh: 0, off: 0, press: -1, cover: -1, attacking: false, since: 0, buildup: 0 })); };
const tact = (m, t, k) => { const q = m.teams[t].tactics; return q && q[k] != null ? q[k] : .5; };
/* A player's place in the shape, looking up the pitch */
function home(m, p, out) {
  const Q = m.shape[p.team], b = m.ball, s = m.dirs[p.team], wb = s * b.z, a = Q.att; let q = p.q, w = p.fz * Q.wide + Q.sh;
  if (p.role === 'DF' && abs(p.fz) > .5) { const near = p.fz * wb > 0; q += a * (near ? .34 : .1); w = lerp(p.fz * Q.wide * .92 + Q.sh, p.fz * (Q.wide + 3), a); }
  else if (p.role === 'DF') w = lerp(w * .92, p.fz * 27 + Q.sh * .6, a);
  out.u = lerp(Q.back, Q.front, clamp(q, 0, 1)); out.w = clamp(w, -31.5, 31.5); if (p.role === 'DF' && a < .5 && q < .3) out.u = Q.back; return out;
}
const H = { u: 0, w: 0 }, list = [];
/* The captain's view, ten times a second for each side: the block, the offside line, who presses, who marks whom, who runs */
ai.team = (m, n) => { for (let t = 0; t < 2; t++) if ((n + t * 3) % 6 === 0) shape(m, t); };
function shape(m, t) {
  const Q = m.shape[t], b = m.ball, s = m.dirs[t], P = m.players, own = b.owner >= 0 ? P[b.owner] : null, mine = own ? own.team === t : m.lead > .3 ? m.first === t : Q.attacking, ub = s * (b.x + b.vx * (own ? .3 : .7)), wb = s * clamp(b.z + b.vz * .3, -33, 33), press = tact(m, t, 'press'), width = tact(m, t, 'width'), line = tact(m, t, 'line');
  if (mine !== Q.attacking) { Q.attacking = mine; Q.since = m.n; } Q.att += ((mine ? 1 : 0) - Q.att) * (mine ? .14 : .08);
  /* the offside line: the second last opponent, the ball, or half way */
  let a = -99, c = -99; for (let i = (1 - t) * 11; i < (1 - t) * 11 + 11; i++) { const o = P[i]; if (o.off) continue; const u = s * o.x; if (u > a) { c = a; a = u; } else if (u > c) c = u; } Q.off = max(c, s * b.x, 0);
  const ba = clamp(.6 * ub - 18 + (line - .5) * 6, -38, 8), fa = clamp(max(ub + 15, ba + 33), -8, Q.off - 2.4), bd = clamp(.56 * ub - 28 + (line - .5) * 8, -44.5, 0), fd = bd + 33, k = Q.att, ease = .22;
  Q.back += (lerp(bd, ba, k) - Q.back) * ease; Q.front += (lerp(fd, max(fa, ba + 14), k) - Q.front) * ease; Q.wide += (lerp(23 - 4 * m.lv[t].tight + 3 * width, 27 + 5 * width, k) - Q.wide) * ease; Q.sh += (lerp(wb * .42, wb * .1, k) - Q.sh) * ease;
  if (mine) { attack(m, t, Q, own, ub, wb); Q.press = Q.cover = -1; } else defend(m, t, Q, own, ub, wb, press);
}
/* Defending: one goes to the ball, one covers behind him, the rest pick up runners near them */
function defend(m, t, Q, own, ub, wb, press) {
  const P = m.players, s = m.dirs[t], T0 = t * 11, o = own || (m.best[1 - t] >= 0 ? P[m.best[1 - t]] : null); if (!o) return;
  const gx = -s * HX - o.x, gz = -o.z, l = hypot(gx, gz) || 1, x = o.x + o.vx * .4 + gx / l * 1.2, z = o.z + o.vz * .4 + gz / l * 1.2; let b1 = 1e9, b2 = 1e9, i1 = -1, i2 = -1;
  for (let i = T0 + 1; i < T0 + 11; i++) { const p = P[i]; p.mark = -1; if (p.off || p.down) continue; if (m.isUser(p)) continue; const v = runTime(m, p, x, z, .6) - (Q.press === i ? .35 : Q.cover === i ? .1 : 0) + (p.role === 'DF' && s * p.x < Q.back + 3 && ub > Q.back + 16 ? .7 : 0); if (v < b1) { b2 = b1; i2 = i1; b1 = v; i1 = i; } else if (v < b2) { b2 = v; i2 = i; } }
  Q.press = i1; Q.cover = i2; Q.high = -26 + 54 * press * (.5 + .5 * m.lv[t].press); Q.eager = ub < Q.high || ub < -14;
  /* marking: the most dangerous opponents first, each by the nearest free man */
  list.length = 0; for (let i = (1 - t) * 11 + 1; i < (1 - t) * 11 + 11; i++) { const q = P[i]; if (q.off || q === o) continue; q.threat = val(-s * (q.x + q.vx * .5), -s * q.z); if (s * q.x < Q.back + 26) list.push(q); } list.sort((a, b) => b.threat - a.threat || a.i - b.i);
  for (const q of list) { let best = -1, v = 15; const qu = s * q.x, qw = s * q.z; for (let i = T0 + 1; i < T0 + 11; i++) { const p = P[i]; if (p.off || p.mark >= 0 || i === i1 || p.role === 'FW' || m.isUser(p)) continue; if (i === i2 && ub > -28) continue; home(m, p, H); const c = hypot(H.u - qu, H.w - qw) * .75 + dist(p, q) * .5; if (c < v) { v = c; best = i; } } if (best >= 0) P[best].mark = q.i; }
}
/* Attacking: start the runs that make chances */
function attack(m, t, Q, own, ub, wb) {
  const P = m.players, s = m.dirs[t], T0 = t * 11, tempo = tact(m, t, 'tempo'), side = sign(wb) || 1; let runs = 0; for (let i = T0 + 1; i < T0 + 11; i++) { const p = P[i]; p.box = null; if (p.run) { if (m.n > p.run.end || p.off || p.down) p.run = null; else runs++; } }
  /* a cross is coming: near post, far post, middle, edge of the area */
  if (abs(wb) > 13 && ub > 22) { const spots = [[47.4, side * 2.6], [46.4, -side * 5.4], [41.5, -side * .5], [35.5, side * 3], [38, -side * 11]]; for (const q of spots) { let best = null, v = 1e9; for (let i = T0 + 1; i < T0 + 11; i++) { const p = P[i]; if (p.off || p === own || p.box || p.role === 'DF') continue; const c = hypot(s * p.x - q[0], s * p.z - q[1]) - (p.role === 'FW' ? 8 : 0); if (c < v) { v = c; best = p; } } if (best && v < 30) best.box = { u: min(q[0], Q.off - .4), w: q[1] }; } return; }
  if (!own || own.slot === 0 || runs >= 4 || ub < -32) return; const o = own, calm = pressure(m, o) < .75, up = cos(turn(o.face, s > 0 ? PI / 2 : -PI / 2)) > .1;
  if (!calm || !up || m.rnd() > .32 + .3 * tempo) return; let best = null, v = 0;
  for (let i = T0 + 1; i < T0 + 11; i++) { const p = P[i]; if (p === o || p.run || p.off || m.isUser(p) || p.slot === 0 || m.n < (p.tired || 0)) continue; const u = s * p.x, w = s * p.z, d = dist(p, o); if (d > 42 || p.stam < .15) continue; let c = 0;
    if (p.role === 'FW' && u > Q.off - 7 && Q.off < 44) c = 1.2 + rate(p, 'pac') * .6; else if (p.role === 'MF' && u > ub - 6 && ub > -5 && Q.off < 42) c = .55; else if (p.role === 'DF' && abs(p.fz) > .5 && p.fz * wb > 0 && abs(wb) > 11 && ub > -8 && u > ub - 16) c = 1; c *= .5 + m.rnd(); if (c > v) { v = c; best = p; } }
  if (!best) return; const p = best; if (p.role === 'DF') p.run = { type: 'overlap', end: m.n + 170, go: true, w: sign(wb) * 29 }; else { const w = s * p.z, lane = clamp(w * .72 + (m.rnd() - .5) * 9, -22, 22); p.run = { type: 'behind', end: m.n + 190, load: m.n + 45, go: false, slip: m.rnd() < .55 ? .6 + m.rnd() * 1.4 : -.4, w: lane }; } p.tired = m.n + 180; p.spot.n = -1;
}

/* ---------------------------------------------------------------- without the ball */

/* Where to be, thought about about four times a second, then walked, jogged or sprinted to */
ai.move = (m, p, ease) => {
  const Q = m.shape[p.team], g = p.spot; if (m.n >= g.n) { g.n = m.n + 11 + p.i % 5; if (Q.attacking) { g.n += 6; support(m, p, Q, g); } else guard(m, p, Q, g); }
  /* a change of mind bends his path instead of snapping it */
  const to = p.to; if (m.n - to.n > 3) { to.x = p.x + p.vx * .4; to.z = p.z + p.vz * .4; } to.n = m.n; const bend = p.run && p.run.go ? .3 : .085; to.x += (g.x - to.x) * bend; to.z += (g.z - to.z) * bend;
  const d = hypot(g.x - p.x, g.z - p.z), sp = g.sp || clamp(1.3 + d * .5, 1.5, 7.2);
  /* change pace gradually, the way people do, unless it is urgent */ p.pace += (sp - p.pace) * (sp > 7 && d > 4 ? .12 : .035); goTo(m, p, to.x, to.z, min(p.vmax, p.pace * (ease ? .9 : 1)), S.toBall(m, p));
};
const put = (m, p, g, u, w, sp) => { const s = m.dirs[p.team]; g.x = s * clamp(u, -HX + 1, HX - .8); g.z = s * clamp(w, -HZ + 1, HZ - 1); g.sp = sp || 0; };
/* Support play: stay near your place, but slide to where a pass can reach you and nobody is close */
function support(m, p, Q, g) {
  const s = m.dirs[p.team], b = m.ball, own = b.owner >= 0 ? m.players[b.owner] : null, ub = s * b.x, wb = s * b.z; home(m, p, H); const off = Q.off - .5;
  if (p.box) { put(m, p, g, p.box.u, p.box.w, hypot(s * p.x - p.box.u, s * p.z - p.box.w) > 3 ? 7.4 : 3); return; }
  if (p.run) { const r = p.run, u = s * p.x; if (r.type === 'overlap') { put(m, p, g, min(max(ub + 9, u + 6), off, 47), (sign(wb) || 1) * 30, 7.8); return; }
    /* check back a few steps first, then burst: he should cross the line at full speed as the ball is played */
    if (!r.go && (u < off - 1.9 || m.n > r.load)) { r.go = true; r.end = m.n + 130; } if (!r.go) { put(m, p, g, off - 3.5, lerp(s * p.z, r.w, -.12), 5); g.n = m.n + 5; return; }
    g.n = m.n + 5; if (u > off + (r.slip || -.4)) { r.late = (r.late || 0) + 1; if (r.late > 5) p.run = null; put(m, p, g, off - .6, r.w, 6.5); return; } put(m, p, g, u + 13, lerp(s * p.z, r.w, u > off - 2 ? .75 : .5), 9.6); return; }
  /* the two nearest always come to help: one square or behind, one ahead */
  let u = H.u, w = H.w; const d = hypot(s * p.x - ub, s * p.z - wb); if (own && own !== p && p.role !== 'FW' && d < 24) { const k = d < 16 ? .35 : .18, a = p.i % 2 ? 1 : -1; u = lerp(u, ub + (H.u > ub ? 9 : -7), k); w = lerp(w, wb + (abs(H.w - wb) < 3 ? a * 10 : sign(H.w - wb) * 13), k); }
  u = min(u, off - (p.role === 'FW' ? 1.8 : .5)); let bu = u, bw = w, top = -9; const pu = s * p.x, pw = s * p.z;
  for (let k = 0; k < 8; k++) { let cu, cw; if (k === 0) { cu = s * g.x; cw = s * g.z; if (hypot(cu - u, cw - w) > 7) continue; } else if (k === 1) { cu = u; cw = w; } else { const a = k * 1.047 + p.i, r = k % 2 ? 3.4 : 6.2; cu = u + cos(a) * r; cw = w + sin(a) * r; } if (cu > off || abs(cw) > 32) continue;
    const x = s * cu, z = s * cw, db = hypot(cu - ub, cw - wb); let v = -.055 * hypot(cu - u, cw - w) - .012 * hypot(cu - pu, cw - pw) + (k === 0 ? .28 : 0), nd = 9, md = 9; for (const o of m.players) { if (o === p || o.off) continue; const e = hypot(o.x - x, o.z - z); if (o.team === p.team) { if (o !== own) md = min(md, hypot(o.spot.x - x, o.spot.z - z)); } else nd = min(nd, e); }
    v += min(nd, 8) * .055 + min(md, 9) * .05 + ai.lane(m, m.ball, x, z, db) * (db < 28 ? .4 : .15) + (db < 11 ? (db - 11) * .09 : 0) + cu * .004; if (v > top) { top = v; bu = cu; bw = cw; } }
  put(m, p, g, bu, bw, m.n - Q.since < 200 && p.role !== 'DF' && u - pu > 8 ? 8 : 0);
}
/* Out of possession: hold the line, stay between your man and the goal, shut the easy pass */
function guard(m, p, Q, g) {
  const s = m.dirs[p.team], b = m.ball, ub = s * b.x, wb = s * b.z; home(m, p, H); let u = H.u, w = H.w, sp = 0; const pu = s * p.x;
  if (p.role === 'MF' && ub < 10) u = min(u, ub - 2.5); if (p.role === 'FW') u = max(u, min(ub - 6, 8));
  if (Q.cover === p.i) { /* behind the man who presses, on the inside */ const gu = -HX - ub, l = hypot(gu, wb) || 1; u = ub + gu / l * 6.5; w = wb - wb / l * 6.5; if (p.role === 'DF') u = max(u, Q.back - 3); sp = 6.4; }
  else if (p.mark >= 0) {
    const q = m.players[p.mark], qu = s * (q.x + q.vx * .5), qw = s * (q.z + q.vz * .5), gu = -HX - qu, l = hypot(gu, qw) || 1, bu = ub - qu, bw = wb - qw, bl = hypot(bu, bw) || 1, tight = qu < -26 ? 1.2 : 2.8, mu = qu + gu / l * tight + bu / bl * .9, mw = qw - qw / l * tight + bw / bl * .9, close = clamp((Q.back + 24 - qu) / 18, .2, .95) * (qu < -30 ? 1 : m.lv[p.team].tight);
    u = lerp(u, mu, close); w = lerp(w, mw, close); if (p.role === 'DF') { const runner = s * q.vx < -4 && qu < Q.back + 5 && (b.owner < 0 || qu < Q.back + .4);   /* hold the line until the ball is played */ u = clamp(u, runner ? qu - 1.2 : Q.back - .6, Q.back + 5); if (runner) sp = 9.6; else if (qu > Q.back + 9) w = lerp(w, H.w, .6); }
  }
  /* caught on the wrong side of the ball: get back */
  if (!sp && pu > u + 5) sp = p.role === 'FW' ? 4 : clamp(4.4 + (pu - u) * .28 * m.lv[p.team].tight, 4.6, p.role === 'DF' ? 7.8 : 5.8); put(m, p, g, u, w, sp);
}
/* Stand up the man on the ball: goal side, facing him, moving as he moves */
ai.jockey = (m, p, o, stick, fast, gap) => {
  const s = m.dirs[p.team], b = m.ball, gx = -s * HX - o.x, gz = -o.z, l = hypot(gx, gz) || 1, d = dist(p, o), lead = clamp(d * .09, .1, .7), off = gap || 1.5; let x = o.x + o.vx * lead + gx / l * off, z = o.z + o.vz * lead + gz / l * off; if (stick) { x += stick.x * 1.1; z += stick.z * 1.1; }
  const ex = x - p.x, ez = z - p.z, e = hypot(ex, ez) || .01, v = min(p.vmax, fast || e > 5 ? p.vmax : 7.2); if (e < 2.4) { p.wx = o.vx * .92 + ex * 2.4; p.wz = o.vz * .92 + ez * 2.4; } else { p.wx = ex / e * v; p.wz = ez / e * v; }
  p.settled = false; const go = hypot(p.wx, p.wz), a = ang(b.x - p.x, b.z - p.z); p.wf = go > 5.4 && go > .1 ? ang(p.wx, p.wz) : a;
};
/* The nearest defender: close down, wait for the ball to be shown, then nick it */
function hunt(m, p, o) { const b = m.ball;
  /* nobody is allowed to dawdle: the longer somebody stands on the ball, the closer and bolder the defender gets */
  o.slow = o.speed < 2.6 && b.owner === o.i ? (o.slow || 0) + DT : max(0, (o.slow || 0) - DT * 3); const bold = b.owner === o.i ? max(clamp((o.slow - 1.8) / 2.2, 0, 1), clamp((m.n - o.got) * DT / 8 - 1.6, 0, 1)) : 0;
  const L = m.lv[p.team], Q = m.shape[p.team], shy = max(L.shy, bold * .7), d = dist(p, o), mate = m.is(p.team) && m.ctl >= 0 && dist(m.players[m.ctl], o) < d + 1.5; ai.jockey(m, p, o, null, Q.eager && d > 4 && s_u(m, p.team, b.x) < 20, mate ? 4.2 : Q.eager ? lerp(1, 1.8, clamp((s_u(m, p.team, b.x) + 36) / 24, 0, 1)) * (o.speed > 5 && m.n - o.got > 40 ? .55 : 1) + max(0, .5 - shy) * 4 : lerp(5, .95, bold)); if (mate || m.held >= 0) return;
  /* he is only shielding it: go round him, to the ball's side */
  if (bold > .5) { const bx = b.x - o.x, bz = b.z - o.z, bl = hypot(bx, bz) || 1, tx = b.x + bx / bl * .55, tz = b.z + bz / bl * .55; let ex = tx - p.x, ez = tz - p.z; const e = hypot(ex, ez) || .01, side = (p.x - o.x) * bz - (p.z - o.z) * bx > 0 ? 1 : -1; if (d < 1.7 && e > .9) { const ux = (p.x - o.x) / (d || 1), uz = (p.z - o.z) / (d || 1); ex = ex / e + uz * -side * 1.2; ez = ez / e + ux * side * 1.2; } const l = hypot(ex, ez) || 1, v = min(3.4, e * 4 + .4); p.wx = o.vx + ex / l * v; p.wz = o.vz + ez / l * v; p.wf = ang(b.x - p.x, b.z - p.z); }
  const q = hypot(b.x + b.vx * .15 - p.x - p.vx * .15, b.z + b.vz * .15 - p.z - p.vz * .15), show = dist(o, b), deep = s_u(m, p.team, b.x) < -34 && abs(b.z) < 18; if (m.n < p.rest || p.act || b.owner !== o.i || m.n - o.got < L.react * 24) return;
  if (q < 1.3 && m.rnd() < DT * shy * (deep ? 9 : 14) * (.55 + max(0, show - .55) * 4 + (o.speed < 2 ? .9 : 0) + rate(p, 'def') * .6)) S.tackle(m, p, false);
  else if (q < 3 && q > 1.2 && q < 2.1 && p.speed > 4.5 && show > .7 && m.rnd() < DT * 1.6 * shy && !deep) S.tackle(m, p, true);
}
const s_u = (m, t, x) => m.dirs[t] * x;

/* ---------------------------------------------------------------- with the ball */

/* The best team-mate for a cross */
ai.crossTo = (m, p, stick, power) => { const s = m.dirs[p.team]; let best = -1, top = -9; for (const q of m.players) { if (q.team !== p.team || q === p || q.off || q.slot === 0 || q.down) continue; const u = s * (q.x + q.vx * .8), w = s * (q.z + q.vz * .8); if (u < 33 || abs(w) > 14 || ai.isOff(m, q)) continue; let v = xg(min(u, 49), w) * 1.6 - pressure(m, q) * .16 + rate(q, 'phy') * .1; if (stick) v -= abs(turn(ang(stick.x, stick.z), ang(q.x - p.x, q.z - p.z))) * .3; if (power != null) v -= abs(hypot(q.x - p.x, q.z - p.z) - 12 - power * 26) * .008; if (v > top) { top = v; best = q.i; } } return best; };
ai.isOff = (m, q) => { const s = m.dirs[q.team]; return s * q.x > m.shape[q.team].off + .05 && s * q.x > 0 && s * q.x > s * m.ball.x; };
/* How good it is to run with the ball in one direction for the next moment */
function runWorth(m, p, a, far, near) {
  const s = m.dirs[p.team], x = p.x + sin(a) * far, z = p.z + cos(a) * far; if (abs(x) > HX - .8 || abs(z) > HZ - .6) return -1; const mt = .12 + abs(turn(p.face, a)) * .16 + far / (p.vmax * .84); let g = 1.4;
  for (const o of m.players) { if (o.team === p.team || o.off || o.down) continue; const dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > 240) continue; g = min(g, runTime(m, o, x, z, .9) - mt, runTime(m, o, p.x + sin(a) * far * .5, p.z + cos(a) * far * .5, .8) - mt * .55); }
  const k = soft(g * 5 + 1.5 + (rate(p, 'dri') - .72) * 2.5), u = s * x, w = s * z; return k * (1 - .1 * near) * val(u, w) * 1.02 - (1 - k) * val(-s * p.x, -s * p.z) * .8;
}
const FAN = [0, .5, -.5, 1.05, -1.05, 1.7, -1.7, 2.6, -2.6];
function bestRun(m, p, urge) { const s = m.dirs[p.team], g = ang(s * HX - p.x, -p.z * .8), u = s * p.x, near = pressure(m, p), fwd = u > 25 ? g : s > 0 ? PI / 2 : -PI / 2, far = 5.5; let best = -9, dir = fwd; for (const f of FAN) { const a = fwd + f, v = runWorth(m, p, a, far, near) + (urge || 0) * 6 * s * sin(a) + (p.plan && abs(turn(p.plan.a, a)) < .3 ? .004 : 0); if (v > best) { best = v; dir = a; } } return { v: best, a: dir }; }
/* The first touch goes where he means to go next */
ai.touchTo = (m, p) => { const r = bestRun(m, p), pr = pressure(m, p); p.plan = { a: r.a, sp: 5 }; return { x: sin(r.a), z: cos(r.a), sp: p.plan.sp }; };
/* Aim a shot: mostly low or high into the side the keeper has left */
function aim(m, p, b) {
  const s = m.dirs[p.team], K = m.players[(1 - p.team) * 11], gx = s * HX, far = hypot(gx - b.x, b.z), sho = rate(p, 'sho'), L = m.lv[p.team], open = K.z > b.z * .1 ? -1 : 1, side = m.rnd() < .7 + .05 * L.d ? open : -open, close = far < 11, tz = side * (close ? 2.7 : 2.95) + m.gauss() * .15; let tuck = far < 18 && abs(b.z) < 13 && m.rnd() < .4;
  return { kind: 'shot', tx: gx, tz, ty: tuck ? .2 : m.rnd() < .5 ? .3 + m.rnd() * .4 : 1 + m.rnd() * .95, speed: tuck ? 17 + far * .35 : 21 + sho * 7 + m.rnd() * 3.5, calm: tuck, curl: -side * s * (tuck ? 34 : m.rnd() * 26), top: 6, power: tuck ? .4 : .8, use: 'shoot', to: -1 };
}
const LEAD = [[7, 0], [12, 0], [17, 0], [10, 5], [10, -5]];
const swing = (m, p, i) => { const q = m.players[i], s = m.dirs[p.team], b = m.ball; return { kind: 'loft', tx: q.x + q.vx * .9, tz: q.z + q.vz * .9, ty: 1.75, el: .4 + m.rnd() * .14, curl: sign(b.z) * s * 24, lead: (m, p) => { const d = dist(p, q), t = .4 + d * .045; return { x: s * min(s * (q.x + q.vx * t), HX - 3.5), z: q.z + q.vz * t }; }, power: .7, use: 'cross', to: i }; };
/* Weigh everything up and do the best thing. first: the ball is still on its way, so only kicks count */
function think(m, p, first, spot) {
  const s = m.dirs[p.team], L = m.lv[p.team], b = spot || m.ball, u = s * b.x, w = s * b.z, pr = pressure(m, p), dg = hypot(HX - u, w), Q = m.shape[p.team], tempo = tact(m, p.team, 'tempo'), lose = (x, z) => val(-s * x, -s * z) * (.8 - .3 * tempo), noise = () => m.gauss() * L.noise; let top = -9, k = null, go = null;
  if (dg < 33 && u > 18) { const g = shotWorth(m, p, b.x, b.z) * (first ? .8 : 1), v = g * 1.5 + (.44 + .08 * tempo) * clamp((34 - dg) / 12, 0, 1) * min(1, g / xg(u, w)) * clamp((HX - u) / (abs(w) + .1) * 1.4, 0, 1) + noise() * .7; if (v > top) { top = v; k = aim(m, p, b); } }
  const urge = (.002 + .0026 * clamp((m.n - Q.since) / 400, 0, 1.5)) * (.5 + tempo), cost = .022 * (1 - pr) * (1.2 - tempo * .5), back = first ? .75 : 1, held = m.n - p.got > 150 ? .01 : 0;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.off || q.down) continue; if (q.slot === 0 && (pr < .6 || u > -12)) continue; const d = dist(p, q); if (d < 4.5 || d > 46) continue; if (ai.isOff(m, q) && !(q.run && s * q.x < Q.off + 1.6 && m.rnd() < .9 - L.d * .06)) continue;   /* a close one can fool him */ const free = 1 - pressure(m, q);
    for (const v1 of d > 11 ? [9.5 + d * .08, 13.5] : [8.5]) { const at = ai.leadOf(m, p, q, false, v1), dd = hypot(at.x - p.x, at.z - p.z), v0 = clamp(rollSpeed(dd, v1), 5, 27), worth = val(s * at.x, s * at.z) * (.5 + .6 * free) + held + (m.lastKick && m.lastKick.i === q.i ? -.006 : 0); let c = v0 > 26 ? 0 : chance(m, p, q, at.x, at.z, v0, false) * back, v = c * worth - (1 - c) * lose((p.x + at.x) / 2, (p.z + at.z) / 2) - cost + c * urge * (s * at.x - u) - (v1 > 12 ? .003 : 0) + noise() * .5;
    if (v > top) { top = v; const to = q; k = { c, kind: 'ground', tx: at.x, tz: at.z, v1, lead: (m, p) => ai.leadOf(m, p, to, false, v1), power: .4, use: 'pass', to: q.i }; }
    if (v1 < 12 && c < .62 && d > 15) { c = chance(m, p, q, q.x + q.vx * .9, q.z + q.vz * .9, 0, true) * back * .88; v = c * worth - (1 - c) * lose(at.x, at.z) - .009 - cost + c * urge * (s * at.x - u) + noise() * .5; if (v > top) { top = v; const to = q; k = { c, kind: 'loft', tx: q.x + q.vx, tz: q.z + q.vz, ty: R, el: .5 + m.rnd() * .16, lead: (m, p) => { const t = .5 + dist(p, to) * .055; return { x: clamp(to.x + to.vx * t, -51, 51), z: clamp(to.z + to.vz * t, -33, 33) }; }, power: .6, use: 'lob', to: q.i }; } } }
    /* a ball into the space in front of a runner: try a few places to put it */
    if (((q.run && q.run.go) || s * q.vx > 4.5) && s * q.x > u - 4 && s * q.x < 44) { const qu = s * q.x, qw = s * q.z, rw = q.run && q.run.w != null ? q.run.w : qw; for (const [f, g] of LEAD) { const tu = min(HX - 6, qu + f), tw = clamp(lerp(qw, rw, .4) + g, -31, 31), x = s * tu, z = s * tw, e = hypot(x - p.x, z - p.z); if (e > 42 || e < 8) continue; const v2 = 5.4, v3 = clamp(rollSpeed(e, v2), 5, 27);
      for (let air = 0; air < (e > 19 ? 2 : 1); air++) { const c2 = chance(m, p, q, x, z, v3, !!air) * back * (air ? .6 : 1), v4 = c2 * val(tu, tw) * 1.15 - (1 - c2) * lose(x, z) - cost * .3 + c2 * urge * (tu - u) + noise() * .4; if (v4 > top) { top = v4; k = air ? { c: c2, kind: 'loft', tx: x, tz: z, ty: R, el: .5, power: .7, use: 'through', to: q.i } : { c: c2, kind: 'ground', tx: x, tz: z, v1: v2, power: .6, use: 'through', to: q.i }; } } } }
  }
  if (abs(w) > 13 && u > 27) { const i = ai.crossTo(m, p, null, null); if (i >= 0) { const q = m.players[i], v = (.3 + .16 * rate(p, 'pas') - pressure(m, q) * .14) * xg(min(s * q.x, 48), s * q.z) * .9 + .085 + clamp((u - 28) / 14, 0, 1) * .07 + noise() * .5; if (v > top) { top = v; k = swing(m, p, i); } } }
  if (u < -26 && pr > .35) { const v = -.004 + (u < -36 ? .012 : 0) + noise() * .3 - (1 - pr) * .02; if (v > top) { top = v; k = clearIt(m, p); } }
  if (first) return top > .0 ? k : null;
  /* grass in front of him? then run at them, and make them come to him */
  let room = 12; for (const o of m.players) if (o.team !== p.team && !o.off && o.slot) { const f = s * (o.x - p.x), c = abs(o.z - p.z); if (f > -1 && f < 12 && c < 2.5 + f * .55) room = min(room, hypot(f, c)); }
  const r = bestRun(m, p, urge); r.v += noise() * .4 - held + (s * sin(r.a) > .5 ? .045 * clamp((room - 3.5) / 7, 0, 1) * (u > 24 ? .5 : 1) : 0);
  if (ai.log) ai.log(m, p, { u, w, pr, room, kick: k, value: top, run: r });
  if (r.v > top) { top = r.v; go = r; k = null; }
  if (k) { p.plan = null; S.startKick(m, p, k); p.think = .3; return; }
  const ahead = pressure(m, p, p.x + sin(go.a) * 6, p.z + cos(go.a) * 6); p.plan = { a: go.a, sp: ahead < .3 && (u > -20 || pr > .3) ? p.vmax : 6.6 };
}
const clearIt = (m, p) => { const s = m.dirs[p.team], w = p.z || m.rnd() - .5; return { kind: 'loft', tx: clamp(p.x + s * (30 + m.rnd() * 12), -45, 45), tz: clamp(w * 1.3 + sign(w) * 8, -29, 29), ty: R, el: .62, power: .9, use: 'clear', to: -1 }; };
/* Should he hit it first time? */
ai.first = (m, p, spot) => { const s = m.dirs[p.team], u = s * spot.x, w = s * spot.z, dg = hypot(HX - u, w), pr = pressure(m, p); if (spot.y > 1.35 || p.asked === m.kickN) return null; p.asked = m.kickN; /* he makes up his mind once */ if (dg < 17 && shotWorth(m, p, spot.x, spot.z) > .06 && m.rnd() < .75) return aim(m, p, spot); if (spot.y > .4 && !(pr > .5 && u < -28)) return null; return m.rnd() < .05 + pr * .3 + tact(m, p.team, 'tempo') * .1 ? think(m, p, true, spot) : null; };
/* A header: at goal, to a team-mate, or away from danger */
ai.nod = (m, p, spot) => {
  const s = m.dirs[p.team], u = s * spot.x, w = s * spot.z, dg = hypot(HX - u, w); if (dg < 15 && u > 36) { const K = m.players[(1 - p.team) * 11]; return { kind: 'shot', name: 'header', tx: s * HX, tz: (K.z > 0 ? -1 : 1) * (1.6 + m.rnd() * 1.4), ty: .3 + m.rnd() * 1.4, speed: 12 + rate(p, 'phy') * 6, use: 'shoot', power: .5, to: -1 }; }
  if (u > -18 || pressure(m, p) < .2) { let best = null, v = 0; for (const q of m.players) { if (q.team !== p.team || q === p || q.off || q.slot === 0) continue; const d = dist(p, q); if (d < 4 || d > 17 || ai.isOff(m, q)) continue; const c = ai.lane(m, p, q.x, q.z, d) * .6 - pressure(m, q) * .5 + (s * (q.x - p.x)) * .02 + .3; if (c > v) { v = c; best = q; } } if (best) return { kind: 'loft', name: 'header', tx: best.x + best.vx * .5, tz: best.z + best.vz * .5, ty: R, el: .3, power: .3, use: 'pass', to: best.i }; }
  return { kind: 'loft', name: 'header', tx: spot.x + s * 15, tz: clamp(spot.z * 1.3 + sign(spot.z || 1) * 5, -33, 33), ty: R, el: .6, power: .5, use: 'clear', to: -1 };
};
/* One player's turn, every step */
ai.act = (m, p) => {
  const b = m.ball, own = b.owner >= 0 ? m.players[b.owner] : null;
  if (own === p) { p.think -= DT; const busy = p.act && !p.act.easy; if (p.think <= 0 && !busy && b.y < .6 && dist(p, b) < 1.3) { think(m, p); if (p.act && !p.act.easy) return; p.think = (.12 + m.lv[p.team].react * .2) * (.75 + m.rnd() * .5) * (pressure(m, p) > .5 ? .7 : 1); } const q = p.plan; S.carry(m, p, q ? sin(q.a) : 0, q ? cos(q.a) : 0, q ? q.sp : 0); return; }
  if (!own) { if (m.best[p.team] === p.i) { const w = m.players[m.best[1 - p.team]]; if (m.first === p.team || m.lead < .55 || !w || p.ic.n - m.n < 40) S.meet(m, p); else ai.jockey(m, p, w, null, true, 1.4); return; } if (m.recv === p.i && !p.ic.never) { S.meet(m, p); return; } }
  const Q = m.shape[p.team]; if (Q.press === p.i && !Q.attacking && m.held < 0) { const o = own || m.players[m.best[1 - p.team]]; if (o) { hunt(m, p, o); return; } }
  ai.move(m, p);
};
Object.assign(ai, { think, home, chance, shotWorth, clearIt, aim, swing, tact });
})(typeof window !== 'undefined' ? window : globalThis);
