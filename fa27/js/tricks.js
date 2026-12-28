/* FA27 Ultimate Football: trick moves, done with the stick alone. This part reads the stick and does the football; js/moves.js moves the legs.
   Everything is measured from the way he was running before the thumb moved, so a trick feels the same whichever way he goes:
     one side, then the other = step-over        a circle = spin        back, then forward = stop and go        back, then a side = drag-back turn
   A new trick asked for while one is going on follows straight after it: a combo. No drawing in here, and the same match for the same seed. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, X = FA.tricks = {}, { clamp, lerp, ang, turn, rate, act, touch, R, DT } = FA.sim, { sin, cos, abs, hypot, min, max, PI, sign } = Math;
X.LIST = [{ id: 'step', name: 'Step-over', how: 'Flick one side, then the other' }, { id: 'spin', name: 'Spin', how: 'Draw a circle, fast' }, { id: 'stop', name: 'Stop and go', how: 'Pull back, then push forward' }, { id: 'drag', name: 'Drag-back', how: 'Pull back, then go sideways' }];
const NAME = Object.fromEntries(X.LIST.map(t => [t.id, t.name]));

/* ---------------------------------------------------------------- reading the stick */
/* STEADY: a direction held this long (steps) is simply where he runs. SIDE, BACK: from how far round it counts as a side, or as back. QUICK: the whole flick must fit in this */
const STEADY = 20, SIDE = .6, BACK = 2.1, QUICK = 36, ROUND = 4.3, LAP = 80;
const heading = p => p.speed > 1 ? ang(p.vx, p.vz) : p.face;
X.read = m => {
  const p = m.players[m.ctl], I = m.input, l = hypot(I.x, I.z), n = m.n; if (!p) return; let T = m.trick; if (!T || T.i !== m.ctl) T = m.trick = { i: m.ctl, base: heading(p), ref: null, since: n, last: null, rest: 0, arc: [], sum: 0, seq: [], wish: null, combo: 0, end: -999, done: {} };
  if (l < .35) { /* the thumb passes through the middle, or is off */ if (++T.rest > 6) { T.arc.length = 0; T.sum = 0; T.last = null; } if (T.rest > STEADY) { T.base = heading(p); T.seq.length = 0; T.ref = null; } return; }
  const a = ang(I.x, I.z), d = T.last == null ? 0 : turn(T.last, a);
  /* round and round: small turns the same way add up, a jump or a change of mind starts again */
  if (abs(d) > 1 || T.rest > 2 || d * T.sum < 0 && abs(d) > .12) { T.arc.length = 0; T.sum = 0; T.round = false; } else if (d) { T.arc.push(n, d); T.sum += d; }
  while (T.arc.length && n - T.arc[0] > LAP) { T.sum -= T.arc[1]; T.arc.splice(0, 2); }
  T.rest = 0; T.last = a; if (T.round) { /* the rest of a circle that has been read already means nothing more, but going on for a whole lap is another spin */
    if (d * T.way > 0) { T.quiet = n; T.lap += abs(d); } if (n - T.quiet < 8) { T.ref = a; T.since = n; if (T.lap > 2 * PI) { T.lap = 0; X.ask(m, 'spin', T.way); } return; } T.round = false; T.arc.length = 0; T.sum = 0; T.seq.length = 0; }
  if (abs(T.sum) > ROUND) { T.way = sign(T.sum); X.ask(m, 'spin', T.way); T.round = true; T.quiet = n; T.lap = 0; T.seq.length = 0; T.ref = a; T.since = n; return; }
  if (T.ref == null || abs(turn(T.ref, a)) > .5) { T.ref = a; T.since = n; } if (n - T.since >= STEADY) { T.base = a; T.seq.length = 0; return; }
  const e = turn(T.base, a), z = l < .5 ? '' : abs(e) < SIDE * .8 ? 'F' : abs(e) > BACK ? 'B' : abs(e) >= SIDE ? e > 0 ? 'L' : 'R' : ''; if (!z) return; const S = T.seq, was = S[S.length - 1]; if (was && was.z === z) return;
  S.push({ z, n }); while (S.length && n - S[0].n > QUICK) S.shift(); if (abs(T.sum) > 3.4) return; let k = null; for (let i = S.length - 2; i >= 0 && !k; i--) if (S[i].z !== 'F') k = S[i]; if (!k) return;
  const kind = z === 'F' ? k.z === 'B' ? 'stop' : '' : z === 'B' ? '' : k.z === 'B' ? 'drag' : 'step'; if (kind) { X.ask(m, kind, z === 'L' ? 1 : z === 'R' ? -1 : 0); S.length = 0; S.push({ z, n }); }
};
X.ask = (m, kind, e) => { m.trick.wish = { kind, e, n: m.n }; };

/* ---------------------------------------------------------------- doing it */
/* the ball follows the foot: rolled to a spot in front (f) and to his left (s) of the way h he is going */
const roll = (m, p, h, f, s) => { const b = m.ball, k = .075, tx = p.x + p.vx * k + sin(h) * f + cos(h) * s, tz = p.z + p.vz * k + cos(h) * f - sin(h) * s; let ex = (tx - b.x) / k - b.vx, ez = (tz - b.z) / k - b.vz; const q = min(1, 1.15 / (hypot(ex, ez) || 1)); b.vx += ex * q; b.vz += ez * q; b.vy = 0; p.tn = m.n; p.tt = .3; };
/* off he goes, the way the stick points if that is near enough to where the trick leads */
const away = (m, p, A, mid, lo, hi, fast) => { const I = m.input, l = min(1, hypot(I.x, I.z)); let e = mid; if (l > .35) { const q = turn(A.h, ang(I.x, I.z)); e = A.e ? A.e * clamp(q * A.e, lo, hi) : clamp(q, lo, hi); } const a = A.out = A.h + e, sp = A.sp = I.sprint ? p.vmax : max(fast, l * 5.9); A.gone = true; p.burst = m.n + 34; touch(m, p, sin(a), cos(a), min(sp, p.speed + 3.2)); };
/* the men close by who fall for it: they go the wrong way for a moment. Doing the same one again and again stops working */
const fool = (m, p, A, x, z) => { const T = m.trick, again = m.n - (T.done[A.trick] || -999) < 420 ? T.same = (T.same || 0) + 1 : T.same = 0; T.done[A.trick] = m.n; let got = 0;
  for (const o of m.players) { if (o.team === p.team || o.off || o.down || o.slot === 0 || o.act) continue; const dx = o.x - p.x, dz = o.z - p.z, d = hypot(dx, dz); if (d > 3.4 || (dx * sin(A.h) + dz * cos(A.h)) / (d || 1) < -.35) continue;
    if (m.rnd() < clamp(.62 + (rate(p, 'dri') - rate(o, 'def')) * .9 - m.lv[o.team].win * .8 + min(.2, (T.combo - 1) * .1) - again * .16, .08, .92)) { o.fool = m.n + max(0, A.push - A.t) * 60 + 12 + m.rnd() * 14; o.foolX = x * 2.3; o.foolZ = z * 2.3; o.rest = max(o.rest, o.fool + 8); o.free = max(o.free, o.fool); got++; } } A.fooled = got; };
const free = (m, p) => { const b = m.ball, A = p.act; return p.slot && !p.down && m.held < 0 && !m.charge && b.owner === p.i && b.y < .3 && hypot(b.x - p.x, b.z - p.z) < 1.15 && (!A || A.name === 'skill' || A.name === 'trap' && A.easy); };
/* begins the trick that was asked for, if he can do it now. Gives back true when he has begun */
X.go = (m, p) => { const T = m.trick, W = T && T.wish; if (!W) return false; if (m.n - W.n > 24 || T.i !== p.i) { T.wish = null; return false; } if (!free(m, p)) return false; T.wish = null; T.combo = m.n - T.end < 60 ? T.combo + 1 : 1;
  const v = heading(p), h = p.act && p.act.trick ? p.act.h : abs(turn(T.base, v)) < 1 ? T.base : v, slow = clamp((p.speed - 3) / 9, 0, .42), M = MOVES[W.kind], e = W.e, push = M.push + (M.brake ? slow : 0);
  act(m, p, 'skill', push, push + M.after, { trick: W.kind, e, h, v0: p.speed, push, dx: sin(h), dz: cos(h), foot: e ? e > 0 ? 'R' : 'L' : p.card.foot || 'R', out: h, move: tick }); p.rate += .03; m.say('trick', { i: p.i, kind: W.kind, name: NAME[W.kind], combo: T.combo, e }); return true; };
const tick = (m, p, A, dt) => { const M = MOVES[A.trick]; m.trick && (m.trick.end = m.n); if (m.ball.owner !== p.i) { p.act = null; return; }
  if (!A.gone && A.t >= A.push) { /* another one asked for in the meantime? then it starts from here, with the ball still at his feet */ if (m.isUser(p) && X.go(m, p)) return; M.leave(m, p, A); }
  if (A.gone) { A.rate = null; p.wx = sin(A.out) * A.sp; p.wz = cos(A.out) * A.sp; p.wf = A.out; return; } M.move(m, p, A, clamp(A.t / A.push, 0, 1)); };
const MOVES = {
  /* the far leg sweeps over the ball, the body leans the wrong way, and then he takes it past the other side */
  step: { push: .3, after: .1, move(m, p, A, u) { const v = clamp(A.v0 * .85, 1.6, 6.4), s = u < .6 ? -A.e * 1.3 : A.e * .9, h = A.h; p.wx = sin(h) * v + cos(h) * s; p.wz = cos(h) * v - sin(h) * s; p.wf = h - A.e * (u < .65 ? .3 : -.25); roll(m, p, h, .5 + .02 * v, 0); if (u > .45 && !A.fake) { A.fake = true; fool(m, p, A, -A.e * cos(h), A.e * sin(h)); } }, leave(m, p, A) { away(m, p, A, A.e * .75, .45, 1.2, 4.8); } },
  /* once right round with the ball under his soles, his back to the defender on the way */
  spin: { push: .7, after: .1, move(m, p, A, u) { const v = clamp(A.v0 * .95, 2, 5.8), h = A.h, w = 2 * PI / (A.push * .86), s = A.e * .8 * cos(u * PI); A.rate = A.e * w * min(1, u / .14, max(0, 1 - u) / .14); p.wx = sin(h) * v - cos(h) * s; p.wz = cos(h) * v + sin(h) * s; roll(m, p, h, .46 - .24 * sin(u * PI), A.e * .2 * sin(u * PI)); if (u > .12 && !A.fake) { A.fake = true; fool(m, p, A, -A.e * cos(h), A.e * sin(h)); } }, leave(m, p, A) { A.rate = null; away(m, p, A, 0, -1, 1, 6); } },
  /* a sole on the ball, everybody stops, and he is off again */
  stop: { push: .3, after: .1, brake: true, move(m, p, A, u) { const h = A.h; p.wx = p.wz = 0; p.wf = h; roll(m, p, h, lerp(.52, .34, u), 0); if (u > .5 && !A.fake) { A.fake = true; fool(m, p, A, -sin(h) * .3, -cos(h) * .3); } }, leave(m, p, A) { away(m, p, A, 0, -.5, .5, 5.9); } },
  /* pulled back under the sole and taken away to the side */
  drag: { push: .36, after: .1, brake: true, move(m, p, A, u) { const h = A.h; p.wx = p.wz = 0; p.wf = h + A.e * 1.3 * clamp(u * 2 - .7, 0, 1); roll(m, p, h, lerp(.52, .22, min(1, u * 1.4)), A.e * .2 * max(0, u * 2 - 1)); if (u > .5 && !A.fake) { A.fake = true; fool(m, p, A, sin(h) * .6, cos(h) * .6); } }, leave(m, p, A) { away(m, p, A, A.e * 1.57, 1, 2.3, 4.8); } } };
})(typeof window !== 'undefined' ? window : globalThis);
