/* UA27: what everybody does when no finger tells him. The ball carrier, his support, the defence, the chase after a kick.
   The person's own man uses this too whenever the stick is let go, so the game plays on by itself. */
(function (root) { 'use strict'; const UA = root.UA = root.UA || {}, { HX, DEAD, HZ, HB, FF, clamp, dist, Match } = UA.sim, { sin, cos, atan2, hypot, abs, min, max, sign, PI } = Math;
const M = Match.prototype;

/** everybody decides where to run. Bodies are moved by Match.move */
M.think = function (dt) { const s = this.state, c = this.carrier, b = this.ball;
  if (s === 'play') { const q = b.pass ? this.players[b.pass.to] : c; if (!this.free) this.freed = this.t; if (c && this.base && !this.free && (hypot(c.x - this.base.x, c.z - this.base.z) > 2.4 || this.t - c.got > 1.7)) { this.free = true; } if (q) this.openPlay(q, c, dt); else this.chase(dt); return; }
  if (s === 'ruck') return this.aroundRuck(dt);
  const star = s === 'dead' && this.hero >= 0 ? this.players[this.hero] : null;
  for (const p of this.players) if (star && p.rush && !p.bind && p.down <= 0) { /* to the man who scored */ const x = star.x + p.rush.x, z = star.z + p.rush.z, l = hypot(x - p.x, z - p.z); this.run(p, x, z, this.top(p) * .92, dt); if (l < 2.2 && !p.act) this.act(p, 'celebrate', 6, .2, { kind: 2 }); } else if (!p.bind && p.down <= 0 && !(this.gk && this.gk.i === p.i && s === 'goal')) { if (p === star && p.act && p.act.name === 'celebrate') this.go(p, 0, 0, 0, dt); else if (star && p.team !== star.team && !p.act && dist(p, star) < 9) /* the others leave him to it */ this.go(p, -this.dirs[star.team], sign(p.z - star.z) * .5, 1.7, dt); else if (p.act && p.act.name === 'celebrate') this.go(p, sin(p.face), cos(p.face), 2.2, dt); else this.go(p, 0, 0, 0, dt); }
  /* waiting for a kick at goal, or for the scrum: the halfback fetches the ball */
};

/* the person's stick, for his own man. Gives false when it is not being used */
M.steer = function (p, dt, slow = 1) { const q = this.inputs[p.team]; if (!this.human[p.team] || this.ctls[p.team] !== p.i) return false; const l = hypot(q.x, q.z); if (l < .15) return false; p.sprinting = q.sprint; this.go(p, q.x, q.z, this.top(p) * slow * (q.sprint ? 1.1 : .9) * min(1, l * 1.15), dt); return true; };

M.openPlay = function (q, c, dt) { const t = q.team, d = this.dirs[t], T = this.players, flying = !c, D = this.side(1 - t);
  for (const p of this.side(t)) { if (p.bind || p.down > 0) continue; const own = this.human[t] && this.ctls[t] === p.i;
    if (p === q) { if (this.tk && this.tk.car === p.i) continue; if (flying) { const a = this.ball.pass; this.run(p, a.tx + d * 2.2, a.tz, this.top(p), dt); if ((p.x - a.x) * d > -.15) p.vx = min(p.vx * d, 0) * d; continue; } if (own) { if (this.steer(p, dt, p.act && p.act.name === 'punt' ? .7 : 1)) { this.moved = p.got; continue; } if (this.moved !== p.got && !this.base && this.t - p.got < 4) { this.go(p, d, 0, this.top(p) * .8, dt); continue; } this.go(p, 0, 0, 0, dt); continue; } this.carry(p, dt); continue; }
    this.support(p, q, dt); }
  /* who goes for him: the two or three who can get there first */
  const cx = q.x, cz = q.z, seen = D.filter(p => !p.bind && p.down <= 0).map(p => { const dx = p.x - cx, behind = dx * d < -1.5; return [p, dist(p, q) / this.top(p) + (behind ? .5 : 0) + (p.deep > 12 && abs(dx) > 9 ? .5 : 0)]; }).sort((a, b) => a[1] - b[1]), open = seen.length && !seen.some(([p]) => (p.x - cx) * d > 0 && dist(p, q) < 14), n = open ? 4 : this.t - (this.freed || 0) < .8 ? 1 : 2, hunters = new Set(seen.slice(0, n).map(x => x[0]));
  const hold = !this.free && this.base ? this.base.x + d * 6 : null; for (const p of D) { if (p.bind || p.down > 0 || p.diving > 0) continue; if (this.human[1 - t] && this.ctls[1 - t] === p.i && this.steer(p, dt, .99)) { if (hold !== null && (p.x - hold) * d < 0) { p.vx = max(0, p.vx * d) * d; } continue; } this.defend(p, q, hunters.has(p), hold, dt); }
  /* the person gets the man who matters, but never while he is steering one who is close */
  for (const s of [0, 1]) if (this.human[s] && s !== t && (this.n % 20) === 0) { const me = T[this.ctls[s]], i = this.inputs[s]; if (!me || !this.up(me) || me.bind || dist(me, q) > (hypot(i.x, i.z) > .2 ? 15 : 9)) this.pickDefender(s); } };

/* support runners keep behind the ball in their own channels */
M.support = function (p, c, dt) { const d = this.dirs[p.team], side = p.lane - c.z; let z = p.lane, slow = p.hangs > this.t ? .45 : 1; if (abs(side) < 3.6) z = c.z + (side >= 0 ? 1 : -1) * 3.6; const wide = abs(z - c.z), back = clamp(p.deep * .3 + wide * .1, 1.2, 6); let x = c.x - d * back; if (abs(c.z) > HZ - 7 && sign(z) === sign(c.z) && abs(z) > abs(c.z)) z = c.z - sign(c.z) * (4 + p.slot % 4 * 2); z = clamp(z, -HZ + 1.5, HZ - 1.5); const far = (x - p.x) * d; this.run(p, x, z, this.top(p) * (far > 1.5 ? 1.02 : .8) * slow, dt); p.sprinting = far > 4; };

M.defend = function (p, c, hunts, hold, dt) { const t = p.team, d = this.dirs[1 - t], v = this.top(p) * (.93 + this.edge(t) * .028) * (p.hangs > this.t ? .4 : this.t - this.freed < 1 ? .72 : 1), L = dist(p, c); p.sprinting = hunts;
  if (hold !== null) { this.run(p, hold + d * (p.deep > 0 ? p.deep + 1 : .5), p.lane, v * .9, dt); return; }
  if (hunts) { const lead = clamp(L / 9, 0, 1.3), x = c.x + c.vx * lead + d * min(.5, L * .1), z = c.z + c.vz * lead; this.go(p, x - p.x, z - p.z, v * (p.fooled > 0 ? .5 : 1), dt); if (L < 2.1 && L > 1.1 && p.cool <= 0 && p.fooled <= 0 && !this.tk && this.carrier === c && this.r() < dt * (1.1 + max(0, this.edge(t)) * .5)) this.dive(p); return; }
  /* the rest stay in front of him and slide across, closing the line up together */
  const deep = p.deep > 0 ? p.deep * .8 : 3 + abs(p.lane - c.z) * .16, x = c.x + d * deep, z = clamp(p.lane + (c.z - (this.base ? this.base.z : 0)) * .45, -HZ + 1.5, HZ - 1.5); const behind = (p.x - c.x) * d < 0; this.run(p, clamp(x, -DEAD + 3, DEAD - 3), behind ? c.z * .8 + z * .2 : z, v * (behind ? 1 : .74), dt); };

/* ---- the computer with the ball ---- */
const FAN = [0, .28, -.28, .6, -.6, .95, -.95, 1.25, -1.25];
M.carry = function (p, dt) { const t = p.team, d = this.dirs[t], foes = this.side(1 - t).filter(o => this.up(o) && !o.bind && dist(o, p) < 15), a0 = p.x * d; p.think -= dt; p.sprinting = true;
  if (this.over(p)) { /* with nobody near he takes his time */ const easy = this.near(p, this.side(1 - t))[1] > 8; this.go(p, d * .6, -sign(p.z) * min(1, abs(p.z) / 8), this.top(p) * (easy ? .5 : 1) * (easy && p.i % 2 ? .6 : 1), dt); return; }
  if (!this.free && this.base && p.slot === HB && p.think > 0) { this.go(p, 0, 0, 0, dt); return; }
  if (p.think <= 0) { p.think = .16 + this.r() * .06 - this.edge(t) * .01; let best = -9, pick = 0; for (const a of FAN) { const ux = cos(a) * d, uz = sin(a) * d; let v = cos(a) * 1.15; for (const o of foes) { const dx = o.x + o.vx * .25 - p.x, dz = o.z + o.vz * .25 - p.z, l = hypot(dx, dz) || 1, k = (dx * ux + dz * uz) / l; if (k > 0) v -= k * k * max(0, 1 - l / 11) * 1.15; } const ez = p.z + uz * 6; if (abs(ez) > HZ - 1.5) v -= 1.2 + (abs(ez) - HZ + 1.5) * .3; if (abs(a - (p.way || 0)) < .1) v += .12; if (v > best) { best = v; pick = a; } } p.way = pick;
    if (!this.tk && this.wish(p, foes, a0)) return; }
  const a = p.way || 0; this.go(p, cos(a) * d, sin(a) * d, this.top(p) * (1.08 + this.edge(t) * .012), dt); };

/* pass, kick, step or hand off? Gives true when the ball has gone */
M.wish = function (p, foes, a0) { const t = p.team, d = this.dirs[t], r = this.r(), e = this.edge(t), ahead = foes.filter(o => (o.x - p.x) * d > -1), n = ahead.reduce((m, o) => min(m, dist(o, p)), 99), first = !this.free && !!this.base, style = this.style[t];
  const room = q => { const o = this.near(q, this.side(1 - t))[1]; return min(o, 9) - abs(q.x - p.x) * .16; }, L = this.mates(p, -1), R = this.mates(p, 1);
  /* out of his own corner with the boot, and now and then a kick to turn them round */
  if (a0 < -20 && /HB|FF|FB|CE/.test(p.card.pos) && n < 9 && r < .3) { this.punt(p, .75 + this.r() * .25, { x: d, z: sign(p.z || 1) * (.28 + this.r() * .25) }); return true; }
  if (p.slot === FF && a0 > -20 && a0 < 28 && this.phase > 2 && r < .025) { this.punt(p, this.r() < .4 ? .1 : .45 + this.r() * .4, { x: d, z: (this.r() - .5) * .9 }); return true; }
  if (this.canDrop(t) && p.card.sho > 74 && n > 3 && this.toPosts(t, p.x, p.z) < 28 && abs(p.z) < 10 && r < (this.clock.half > 2 ? .4 : .02)) { this.punt(p, .6, { x: d, z: 0 }); return true; }
  if (first && p.slot === HB) { const near = a0 > HX - 5; if (near && r < .35 || r < .1) return false; const open = L.length > R.length ? L : R, other = open === L ? R : L, l = r < .8 || !other.length ? open : other; if (!l.length) return false; const deep = style === 'Backs' ? .75 : style === 'Forwards' ? .35 : .55; let q = l[0]; const ff = l.find(x => x.slot === FF); if (ff && this.r() < deep) q = ff; this.throwTo(p, q, (q.z - p.z) * d > 0 ? 1 : -1); return true; }
  if (n < 3.6 + e * .15) { const all = [...L.slice(0, 2), ...R.slice(0, 2)]; let q = null, s = n + .9; for (const m of all) { const v = room(m) + (m.slot > 8 ? .5 : 0); if (v > s) { s = v; q = m; } } const keen = { BACK: .62, HALF: .75, LOOSE: .35, TIGHT: .2 }[UA.data ? UA.data.group(p.card.pos) : 'BACK'] || .5; if (q && this.r() < keen + e * .05) { this.throwTo(p, q, (q.z - p.z) * d > 0 ? 1 : -1); return true; } }
  /* two against one: draw him and give it */
  if (n < 2.4 && p.cool <= 0 && this.r() < .2 + max(0, e) * .1 + (p.card.ovr - 70) * .006) { if (p.card.dri > p.card.phy || this.r() < .3) { const o = ahead.sort((a, b) => dist(a, p) - dist(b, p))[0], s = o && o.z > p.z ? -1 : 1; this.dodge(p, { x: d * .4, z: abs(p.z + s * 4) > HZ - 1 ? -s : s }); } else this.dodge(p, { x: d, z: 0 }); }
  return false; };

/* ---- nobody has it ---- */
M.chase = function (dt) { const b = this.ball, k = b.kick, fly = k && !k.hop && k.lx !== undefined, x = fly ? k.lx : b.x + b.vx * .45, z = clamp(fly ? k.lz : b.z + b.vz * .45, -HZ - 1, HZ + 1);
  for (const t of [0, 1]) { const d = this.dirs[t], kicked = k && k.t0 === t, L = this.side(t).filter(p => !p.bind && p.down <= 0 && !(kicked && !k.hop && k.ahead.includes(p.i))).sort((p, q) => hypot(p.x - x, p.z - z) / this.top(p) - hypot(q.x - x, q.z - z) / this.top(q)), go = new Set(L.slice(0, kicked || !k ? 3 : 2));
    for (const p of this.side(t)) { if (p.bind || p.down > 0) continue; if (this.human[t] && this.ctls[t] === p.i && this.steer(p, dt)) continue; if (go.has(p)) { p.sprinting = true; this.run(p, x, z, this.top(p) * (p === L[0] ? 1.02 : .95), dt); continue; } if (kicked && k.ahead.includes(p.i) && !k.hop) { this.go(p, -d, 0, 2, dt); continue; }
      const deep = kicked ? 2 + p.slot % 5 * 1.6 : 4 + p.deep; this.run(p, clamp(x - d * deep, -DEAD + 3, DEAD - 3), clamp(z + (p.lane - z) * .8, -HZ + 1.5, HZ - 1.5), this.top(p) * .8, dt); } } };

/* ---- while they push: the backs line up, the halfback waits behind, the defence keeps level ---- */
M.aroundRuck = function (dt) { const k = this.con; if (!k) return; const t = k.team, d = this.dirs[t]; for (const p of this.players) { if (p.bind || p.down > 0) continue; const own = p.team === t, v = this.top(p) * .92; if (p.slot === HB) this.run(p, k.x + (own ? -d * 1.7 : d * 4.5), k.z + (own ? 0 : 2), this.top(p), dt); else if (own) this.run(p, k.x - d * (p.deep + 1.4), p.lane, v, dt); else this.run(p, k.x + d * (6 + p.deep), abs(p.lane - k.z) < 1.8 ? k.z + (p.lane >= k.z ? 1.8 : -1.8) : p.lane, v, dt); } };
})(typeof window !== 'undefined' ? window : globalThis);
