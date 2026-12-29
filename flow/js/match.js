/* The full-field match: four players and a goalie each side, two minutes, a real rolling and bouncing ball.
   Part 1 is the game itself (ST.matchSim): no drawing and no THREE, so tests can play hundreds of matches in Node.
   Part 2 (further down) draws it, listens to fingers and makes the noise. */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {};
/** half the pitch, in metres. stadium.js paints its lines from this */
ST.FIELD = { hw: 13, hl: 21 };
const GOAL = ST.GOAL || { w: 7.32, h: 2.44, d: 2 }, HW = ST.FIELD.hw, HL = ST.FIELD.hl, BR = .16, GW = GOAL.w / 2, GH = GOAL.h, GD = GOAL.d, POST = .1;   // half pitch, ball, half goal
const GRAV = 6.2, ROLL = 1.5, LOOSE = 2.2, STEP = 1 / 120, RUN = 6.3, KZ = HL - .55, WIND = .13, BOX = 2.7;        // gravity, rolling drag (a pass, and a ball nobody is meant to get), fixed step, top speed, keeper's line, his patch of grass
const ICE = 4.8, KNEE = 3.6, POUNCE = 10;      // how far the Frost, Emperor and Predator powers reach
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;
const wrap = a => { while (a > Math.PI) a -= 6.28318530718; while (a < -Math.PI) a += 6.28318530718; return a; };
const N = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;

/** one match. o: { level 0..7, stats, flowStats (field numbers with and without Flow), rivalFlow, time, rnd, n (outfield players a side, 4) }
    friend: { stats, flowStats, flow } when a second person plays team 1 (link.js). Then S.seats[1] is theirs: stick, press(), release(), pass(), awaken()
    Team 0 is Team Nana, players[0..n-1], and attacks -Z. Team 1 is players[n..2n-1] and attacks +Z. Each captain comes first. */
ST.matchSim = o => {
  const rnd = o.rnd || Math.random, level = clamp(o.level || 0, 0, 7), base = o.stats || {}, flowS = o.flowStats || base, n = o.n || 4, all = n * 2; let hard = level / 7;
  const trickOf = id => id && ST.flow && ST.flow[id] ? ST.flow[id].field.trick : null, MINE = trickOf(flowS.flow || o.flow), two = o.friend || null, foeFlow = two ? two.flow : o.rivalFlow, FOE = trickOf(foeFlow), lvl = level / 7;
  const S = { N: n, t: 0, clock: o.time || 120, full: o.time || 120, state: 'kickoff', wait: 1.1, score: [0, 0], events: [], over: false, trick: MINE, foeTrick: FOE, ICE, KNEE, POUNCE,
    foe: { on: 0, next: 26 }, dark: { x: 0, z: 0, t: 0 } };
  /* everything that belongs to a person: who they control, their thumb, their Flow. Seat 0 is team 0's; seat 1 is there only when a friend plays team 1. S.ctl, S.stick, S.flow and so on are seat 0's */
  const seat = (t, base, flowS, trick) => ({ t, off: t * n, base, flowS, trick, ctl: t * n, ctlT: 0, lock: 0, stick: { x: 0, z: 0 }, charge: -1, buffer: 0, bufPower: 0, chain: 0, flow: { meter: N(base.startMeter, 0), on: 0, len: 12 + 4 * N(base.flowTurns, 0), rest: 0 }, stat: { goals: 0, saves: 0, fireGoals: 0, cornerGoals: 0, awakenings: 0, shots: 0, rshots: 0, tackles: 0, passes: 0, skills: 0 } });
  const Z = S.seats = [seat(0, base, flowS, MINE)]; if (two) { Z.push(seat(1, two.stats || {}, two.flowStats || two.stats || {}, FOE)); S.foe = Z[1].flow; }
  for (const k of ['ctl', 'ctlT', 'lock', 'stick', 'charge', 'buffer', 'bufPower', 'chain', 'flow', 'stat']) Object.defineProperty(S, k, { get: () => Z[0][k], set: v => { Z[0][k] = v; }, enumerable: true });
  /** is this the one a person is controlling? */
  const isMe = p => !!Z[p.team] && p.n === Z[p.team].ctl;
  const P = S.players = [], K = S.keepers = [], b = S.ball = { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: BR, pz: 0, curve: 0, owner: null, last: null, held: null, shot: null, to: null, toT: 0, safe: false, lob: false, lx: 0, lz: 0, id: 0, still: 0, path: null, ox: 0, oy: 0 };
  for (let i = 0; i < all; i++) P.push({ n: i, team: i < n ? 0 : 1, x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, face: 0, st: 'run', t: 0, cool: 0, tack: 0, think: rnd() * .3, tx: 0, tz: 0, sprint: 1, step: 0, ghost: -9, tried: 0, blocked: 0, hold: 0, wind: 0, plan: null, decide: 0, won: false,
    role: i % n, mark: null, tired: 0, burst: 0, burstK: 1, dash: 0, skill: 0, skillT: 0, wrong: 0, knee: 0, ice: 0, pounce: false, hx: 0, hz: 0 });
  for (let i = 0; i < 2; i++) K.push({ keeper: true, team: i, x: 0, z: i ? -KZ : KZ, px: 0, busy: 0, seen: 0, save: false, atx: 0, aty: 1, hold: 0, near: 0, grab: false, burnt: 0 });
  /* how long since the last shot, tackle or save. After five dull seconds everybody gets impatient: `dull` goes from 0 to 1 */
  let quiet = 0; const LIVELY = { shot: 1, tackle: 1, pounce: 1, dive: 1, smother: 1, place: 1 }, dull = () => clamp((quiet - 5) / 4, 0, 1);
  const ev = (type, a) => { if (LIVELY[type]) quiet = 0; if (S.events.length < 80) S.events.push(Object.assign({ type }, a)); };
  const dir = team => team ? 1 : -1;                                     // which way a team attacks
  const flowOn = p => { const z = Z[p.team]; return z ? z.flow.on > 0 && (p.n === z.ctl || z.trick === 'court') : S.foe.on > 0 && p.n === n; };
  /* a team's Flow, whether a person or the game is playing it */
  const teamOn = t => Z[t] ? Z[t].flow.on > 0 : S.foe.on > 0, teamTrick = t => t ? FOE : MINE;
  /** the Flow power a player has right now, or null */
  const power = p => flowOn(p) ? p.team ? FOE : MINE : null;
  const st = (p, k) => Z[p.team] ? N((flowOn(p) ? Z[p.team].flowS : Z[p.team].base)[k], 1) : k === 'speed' ? (flowOn(p) ? 1.14 : 1) : k === 'shot' ? (flowOn(p) ? 1.2 : 1) : 1;
  const top = p => RUN * st(p, 'speed') * (!Z[p.team] ? .86 + .25 * hard : isMe(p) ? 1 : .93) * (p.burst > 0 ? p.burstK : 1) * (p.ice > 0 ? (Z[1 - p.team] ? N(Z[1 - p.team].flowS.chill, .75) : .85) : 1) * (p.wrong > 0 ? .35 : 1) * (1 - .1 * p.tired) * (b.owner === p ? .89 : 1);

  /* ---- starting positions ---- */
  const place = first => { const spots = [[0, 1.2], [-5.6, 4.6], [5.6, 4.6], [0, 11.5]];
    P.forEach((p, i) => { const j = i % n, s = spots[j] || [(j % 2 ? -1 : 1) * 4, 9], own = -dir(p.team), mine = p.team === first; p.x = s[0] * (p.team ? -1 : 1); p.z = own * (j === 0 ? (mine ? .75 : 5) : s[1]); p.vx = p.vz = 0; p.face = p.team ? 0 : Math.PI; p.st = 'run'; p.t = p.cool = p.tack = p.wind = p.tired = p.burst = p.skill = p.wrong = p.knee = p.ice = 0; p.plan = null; p.pounce = false; p.role = j; p.px = p.x; p.pz = p.z; p.tx = p.x; p.tz = p.z; });
    K.forEach(k => { k.x = k.px = 0; k.busy = k.hold = 0; k.save = false; });
    Object.assign(b, { x: 0, y: BR, z: 0, px: 0, py: BR, pz: 0, vx: 0, vy: 0, vz: 0, curve: 0, held: null, shot: null, to: null, safe: false, path: null, ox: 0, oy: 0, owner: P[first * n], last: null }); for (const z of Z) { if (first === z.t) z.ctl = z.off; z.charge = -1; z.buffer = 0; z.chain = 0; }
    S.cut = true; ev('place', { first }); };
  let first = 0; place(0);

  /* ---- kicks ---- */
  /* a shot's own fancy shape is laid on top of its real path; this takes it off again when anything touches the ball */
  const plain = () => { b.path = null; b.ox = b.oy = 0; b.curve = 0; };
  const free = (p, vx, vy, vz) => { b.owner = b.held = null; b.vx = vx; b.vy = vy; b.vz = vz; b.last = p; b.id++; plain(); b.shot = null; b.to = null; b.safe = false; if (!p.keeper) p.cool = .32; };
  /** swings a leg: `go` happens when the boot meets the ball, if the player still has it */
  const swing = (p, type, power, go) => { if (p.wind > 0) return; p.wind = WIND; p.plan = go; ev('swing', { p, what: type, power }); };
  /** hits the ball so it arrives at (tx,ty) on the goal line. look = the name of the shape it flies in (rules.js) */
  const shoot = (p, pow, tx, ty, err, look) => { const d = dir(p.team), gz = d * (HL + .1), dz = gz - b.z, flow = flowOn(p), pw = power(p), fire = pow >= .66;
    if (pw === 'goldtouch') err = 0; tx += (rnd() - .5) * err; ty = clamp(ty + (rnd() - .5) * err * .35, BR + .05, GH + 1);
    const D = hyp(tx - b.x, dz), v = (14 + 8.5 * pow) * Math.sqrt(st(p, 'shot') / (Z[p.team] && !flow ? N(Z[p.team].base.flight, 1) : 1)) * (flow ? 1.06 : 1), T = Math.max(.14, D / v), shape = (flow || fire) && look && ST.rules && ST.rules.path ? look : null, up = clamp((ty - b.y) / T + GRAV * T / 2, -9, 9.5), cv = (flow || fire) && !shape ? (rnd() < .5 ? -1 : 1) * 6 * clamp(T, 0, .8) : 0;
    p.face = Math.atan2(tx - p.x, dz); free(p, (tx - b.x) / T - cv * T / 2, up, dz / T); b.curve = cv;
    if (shape) b.path = { name: shape, t: 0, T, side: tx < b.x ? -1 : 1, k: clamp(D / 12, .35, 1.1) * (pw === 'bend' ? 1.35 : 1) };
    b.shot = { team: p.team, power: pow, fire, flow, trick: pw, far: D, tx, ty, by: p, burn: pw === 'burnthrough' }; for (const z of Z) z.stat[p.team === z.t ? 'shots' : 'rshots']++; if (Z[p.team]) { Z[p.team].chain = 0; gain(5, p.team); }
    ev('shot', { p, power: pow, fire, flow, trick: pw }); };
  /** rolls it to a teammate, ahead of where they are running. Long ones and ones with a rival in the way go over the top; from the wing it's a cross to head or volley */
  const pass = (p, m) => { const pw = power(p), safe = !!Z[p.team] && (pw === 'seer' || pw === 'court'), far = hyp(m.x - p.x, m.z - p.z), d = dir(p.team), cross = !p.keeper && far > 5 && Math.abs(p.x) > 5.5 && Math.abs(m.x) < 6 && d * p.z > HL - 13 && d * m.z > HL - 13, lob = cross || far > 13 || !p.keeper && far > 6 && open(m, p) < .9;
    const k = Math.sqrt(st(p, 'pass')) * (safe ? 1.2 : 1); let T = .35; for (let i = 0; i < 3; i++) T = (lob ? .5 : .28) + hyp(m.x + m.vx * T * .8 - b.x, m.z + m.vz * T * .8 - b.z) / (13.5 * k);
    const tx = clamp(m.x + m.vx * T * .8, -HW + 1.3, HW - 1.3), tz = clamp(m.z + m.vz * T * .8, -HL + 1.6, HL - 1.6), D = hyp(tx - b.x, tz - b.z) || .1, v = D / T + (lob ? 0 : ROLL * T / 2); p.face = Math.atan2(tx - p.x, tz - p.z);
    free(p, (tx - b.x) / D * v, lob ? ((cross ? 1.45 : BR) - b.y) / T + GRAV * T / 2 : .4, (tz - b.z) / D * v); b.to = m; b.toT = T + (safe ? 3 : .8); b.safe = safe; b.lob = lob; b.lx = tx; b.lz = tz; ev('pass', { p, to: m, lob, cross, safe }); };
  /** best teammate to pass to; a stick direction counts for a lot */
  const bestMate = (p, sx, sz) => { let best = null, bs = -1e9; const sl = hyp(sx, sz);
    for (const m of P) { if (m.team !== p.team || m === p || m.st !== 'run') continue; const dx = m.x - p.x, dz = m.z - p.z, D = hyp(dx, dz) || .1; let s = -Math.abs(D - 8) * .12 + dz * dir(p.team) * .1 + open(m, p) * .4; if (sl > .2) s += (dx * sx + dz * sz) / D / sl * 3.2; if (s > bs) { bs = s; best = m; } } return best; };
  /** how free a player is, 0 to about 4: opponents nearby or in the passing lane count against */
  const open = (m, from) => laneAt(m.x, m.z, m.team, from);
  const laneAt = (x, z, team, from) => { let near = 4; const dx = x - from.x, dz = z - from.z, D2 = dx * dx + dz * dz || 1; for (const q of P) { if (q.team === team) continue; near = Math.min(near, hyp(q.x - x, q.z - z)); const f = clamp(((q.x - from.x) * dx + (q.z - from.z) * dz) / D2, 0, 1); if (f > .1) near = Math.min(near, hyp(from.x + dx * f - q.x, from.z + dz * f - q.z) * 1.6); } return near; };
  const gain = (v, t = 0) => { const f = Z[t].flow, base = Z[t].base; if (f.on > 0 || f.rest > 0 || f.meter >= 100) return; f.meter = Math.min(100, f.meter + v * N(base.meter, 1) * (S.score[t] < S.score[1 - t] ? N(base.late, 1) : 1)); if (f.meter >= 100) ev('full', { seat: t }); };

  /* ---- what the player's buttons do ---- */
  const press = z => { if (S.state !== 'play') return; const p = P[z.ctl]; if (b.owner === p || b.to === p) { z.charge = 0; return; }
    if (p.st === 'run' && (p.tack <= 0 || canPounce(z))) tackle(p); };
  const release = z => { if (z.charge < 0) return; const pw = z.charge; z.charge = -1; const p = P[z.ctl]; if (S.state !== 'play') return; if (b.owner === p) swing(p, 'shot', pw, () => myShot(p, pw)); else if (b.to === p) { z.buffer = 1; z.bufPower = Math.max(pw, .4); } };
  const cancelPress = z => { z.charge = -1; z.buffer = 0; };
  const passIt = z => { if (S.state !== 'play') return; const p = P[z.ctl]; if (b.owner === p) { const m = bestMate(p, z.stick.x, z.stick.z); if (m) { z.charge = -1; swing(p, 'pass', .3, () => { pass(p, m); z.stat.passes++; z.ctl = m.n; z.ctlT = 0; }); } return; }
    let best = -1, bd = 1e9; for (let i = z.off; i < z.off + n; i++) if (i !== z.ctl) { const d = hyp(P[i].x - b.x, P[i].z - b.z); if (d < bd) { bd = d; best = i; } } if (best >= 0) z.ctl = best; z.lock = 1.1; ev('switch', { seat: z.t }); };
  /** who PASS would find right now, so the game can point them out */
  const mate = z => b.owner === P[z.ctl] ? bestMate(P[z.ctl], z.stick.x, z.stick.z) : null;
  const awaken = z => { const f = z.flow; if (f.meter < 100 || f.on > 0 || S.state !== 'play') return false; f.on = f.len; f.meter = 100; z.stat.awakenings++; S.dark.t = 0; ev('awaken', { seat: z.t }); return true; };
  /** Predator Flow: is the ball close enough to jump on? */
  const canPounce = z => { const p = P[z.ctl]; return z.flow.on > 0 && z.trick === 'hunt' && p.st === 'run' && p.cool <= 0 && b.owner !== p && !b.held && !(b.owner && b.owner.team === z.t) && !(b.to && b.to.team === z.t) && !(b.shot && b.shot.team === z.t) && b.y < 2.2 && hyp(b.x - p.x, b.z - p.z) < POUNCE; };
  /* aim help: the stick picks the side, and the shot always heads for the goal */
  const pathOf = p => flowOn(p) ? (p.team ? foeFlow : flowS.flow) && ST.flow[p.team ? foeFlow : flowS.flow].kick.trick : o.ids ? ST.alien[o.ids[p.n]].shot.path : base.path;
  /* a quick tap from your own end boots it long to somebody up front instead: much more use than a shot from there */
  const myShot = (p, pow) => { const z = Z[p.team], d = dir(p.team); if (pow < .35 && HL - d * p.z > 21 && !flowOn(p)) { const m = upfield(p); if (m) { pass(p, m); z.ctl = m.n; z.ctlT = 0; return; } } const tx = aimX(z), ty = aimY(z, pow), far = Math.abs(d * HL - p.z); shoot(p, clamp(.3 + pow * .7, 0, 1), tx, ty, (.3 + far * .035) / Math.sqrt(st(p, 'control')), pathOf(p)); };
  const upfield = p => { let m = null; const d = dir(p.team); for (const q of P) if (q.team === p.team && q !== p && q.st === 'run' && d * (q.z - p.z) > 4 && (!m || d * q.z > d * m.z)) m = q; return m; };
  const gold = z => z.flow.on > 0 && z.trick === 'goldtouch';
  const aimY = (z, pow) => gold(z) ? (pow < .45 ? .4 : GH - .45) : .35 + pow * (GH - .75);
  /** where across the goal your shot would go right now */
  const aimX = z => { const p = P[z.ctl], d = dir(z.t), k = K[1 - z.t], sx = z.stick.x, sz = z.stick.z, sl = hyp(sx, sz), W = GW - .55; let tx;
    if (sl < .25) tx = k.x > .15 ? -W + .3 : k.x < -.15 ? W - .3 : (p.x > 0 ? -W + .3 : W - .3);
    else { const fwd = sz * d / sl; tx = fwd > .25 ? clamp(p.x + sx / sl / fwd * Math.abs(d * HL - p.z), -W, W) : Math.sign(sx || 1) * (W - .2); if (Math.abs(tx - k.x) < 1.4) tx = clamp(tx + (tx >= k.x ? 1 : -1), -W, W); }
    return gold(z) ? (tx < 0 ? -1 : 1) * (GW - .4) : tx; };
  for (const z of Z) Object.assign(z, { press: () => press(z), release: () => release(z), cancelPress: () => cancelPress(z), pass: () => passIt(z), mate: () => mate(z), awaken: () => awaken(z), canPounce: () => canPounce(z), aimX: () => aimX(z), aimY: pow => aimY(z, pow) });
  for (const k of ['press', 'release', 'cancelPress', 'pass', 'mate', 'awaken', 'canPounce', 'aimX', 'aimY']) S[k] = Z[0][k];
  const tackle = p => { p.pounce = isMe(p) && canPounce(Z[p.team]); p.st = 'tackle'; p.t = 0; p.won = false; const c = b.owner, tx = c ? c.x + c.vx * .12 : b.x, tz = c ? c.z + c.vz * .12 : b.z, D = hyp(tx - p.x, tz - p.z) || 1; p.face = Math.atan2(tx - p.x, tz - p.z); const v = p.pounce ? 21 : clamp(D * 4.2, 5.5, 9.5); p.vx = (tx - p.x) / D * v; p.vz = (tz - p.z) / D * v; ev(p.pounce ? 'pounce' : 'tackle', { p }); };
  /** p lunges at c, who has the ball. 1 = wins it, 0 = misses, -1 = bounces off and falls over */
  const duel = (p, c) => { if (p.pounce) return 1; const w = power(c), mine = !!Z[p.team], me = isMe(p);
    if (w === 'wilddribble' && (!mine || rnd() < .6)) return -1; if (w === 'fade' || w === 'dash' && c.burst > 0) { ev('phase', { p: c, by: p, what: w }); return 0; }
    let win = mine ? (me ? .68 - hard * .27 : .4 - hard * .1) * (c.hold < .6 ? .4 : 1) / (two ? Math.sqrt(st(c, 'control')) : 1) : (.6 + hard * .3) / Math.sqrt(st(c, 'control')); if (w === 'lightsout') win *= .5; if (w === 'dash') win *= mine ? .6 : .2; if (c.skill > 0) win *= .3; if (p.ice > 0) win *= .3; return rnd() < win ? 1 : 0; };

  /* ---- a bit of skill, all by itself: turn the stick sharply with a rival close by ---- */
  const feint = (c, near) => { c.skill = .5; c.skillT = 3.2; c.burst = Math.max(c.burst, .4); c.burstK = Math.max(c.burst > 0 ? c.burstK : 1, 1.22); const sold = rnd() < .7; if (sold) { near.wrong = .5; near.tack = Math.max(near.tack, .6); } if (Z[c.team]) { Z[c.team].stat.skills++; gain(3, c.team); } ev('skill', { p: c, on: near, sold, side: Math.sin(c.face) * (near.z - c.z) - Math.cos(c.face) * (near.x - c.x) > 0 ? 1 : -1 }); };
  const skills = (p, dt) => { const stick = Z[p.team].stick; p.skill -= dt; p.skillT -= dt; const sl = hyp(stick.x, stick.z), k = 1 - Math.exp(-dt * 6); if (sl < .5) { p.hx *= 1 - k; p.hz *= 1 - k; return; } const x = stick.x / sl, z = stick.z / sl, l = hyp(p.hx, p.hz);
    if (b.owner === p && p.skillT <= 0 && p.wind <= 0 && l > .6 && hyp(p.vx, p.vz) > 2.5 && (p.hx * x + p.hz * z) / l < .72) { const q = nearest(1 - p.team, p.x, p.z); if (q && hyp(q.x - p.x, q.z - p.z) < 2.4) { feint(p, q); p.hx = x; p.hz = z; return; } }
    p.hx += (x - p.hx) * k; p.hz += (z - p.hz) * k; };

  /* ---- thinking ---- */
  const goTo = (p, x, z, s) => { p.tx = clamp(x, -HW + .8, HW - .8); p.tz = clamp(z, -HL + 1.6, HL - 1.6); p.sprint = s; };
  const nearest = (team, x, z, not) => { let q = null, bd = 1e9; for (const p of P) if (p.team === team && p !== not && (p.st === 'run' || p.st === 'tackle')) { const d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; q = p; } } return q; };
  /* where a loose ball will be T seconds from now: it slows down, and comes back off the walls */
  const soon = { x: 0, z: 0, T: 0 }, fold = (v, lim) => v > lim ? lim - (v - lim) * .6 : v < -lim ? -lim - (v + lim) * .6 : v;
  const later = T => { const sp = hyp(b.vx, b.vz), t = Math.min(T, sp / LOOSE), d = sp > .01 ? t - LOOSE * t * t / 2 / sp : 0; soon.x = fold(b.x + b.vx * d, HW - .5); soon.z = fold(b.z + b.vz * d, HL - .6); };
  /** the soonest p can get to it, and where (left in `soon`). Running after a ball that's quicker than you gets you nowhere, so go and meet it */
  const meet = p => { const v = top(p); let T = .1; for (; T < 3.2; T += .15) { later(T); if (hyp(soon.x - p.x, soon.z - p.z) < v * T + .3) break; } return T; };
  /** the player of a team who'll be there first */
  const first_ = (team, not) => { let q = null, bt = 1e9; for (const p of P) if (p.team === team && p !== not && (p.st === 'run' || p.st === 'tackle')) { const t = meet(p) + hyp(p.x - b.x, p.z - b.z) * .01; if (t < bt) { bt = t; q = p; } } return q; };
  const chase = p => { if (b.to === p && b.lob && b.toT > .75) { goTo(p, b.lx, b.lz, 1); return; } meet(p); goTo(p, soon.x, soon.z, 1); };
  /* Shape. Whoever isn't on the ball has a job: 0 run ahead of it, 1 stay wide, 2 stay back, 3 link up in the middle (only when the goalie has it).
     Jobs go to whoever is nearest to doing them already, so nobody crosses the pitch for nothing. */
  const jobs = [[0, 0], [0, 0], [0, 0], [0, 0]], free_ = [], used = [];
  const shape = (team, c) => { const d = dir(team), up = clamp(c.z * d, -HL, HL), side = c.x > 1.5 ? -1 : c.x < -1.5 ? 1 : (S.t % 12 < 6 ? 1 : -1);      // up = how far up the pitch the ball is
    const set = (i, x, u) => { jobs[i][0] = clamp(x, -HW + 1.8, HW - 1.8); jobs[i][1] = d * clamp(u, -HL + 4.5, HL - 4.2); };
    if (c.keeper) { set(0, side * -2, up + 21); set(1, HW - 3.5, up + 11); set(2, side * 2.5, up + 7); set(3, -HW + 3.5, up + 12); } else { set(0, clamp(c.x * .45 + side * 2.6, -6, 6), up + 8.5); set(1, side * (up > HL - 13 ? 5.5 : HW - 3.4), up + (up > HL - 13 ? 2.5 : 4)); set(2, c.x * .45 - side * 1.5, Math.min(up - 7.5, 6)); set(3, c.x * .3, up + 1); }
    free_.length = used.length = 0; for (const p of P) if (p.team === team && p !== c) free_.push(p);
    for (let i = 0; i < free_.length; i++) { let bp = null, bj = 0, bd = 1e9; for (const p of free_) { if (used.includes(p)) continue; for (let j = 0; j < free_.length; j++) { if (jobs[j].taken) continue; const D = hyp(p.x - jobs[j][0], p.z - jobs[j][1]) - (p.role === j ? 3 : 0) - (j === 2 ? 4 : 0); if (D < bd) { bd = D; bp = p; bj = j; } } } used.push(bp); bp.role = bj; jobs[bj].taken = true; } for (const j of jobs) j.taken = false; };
  /* a teammate has the ball: get into shape, and find the gap near your spot */
  const support = p => { const c = b.held || b.owner || b.to || b, d = dir(p.team); shape(p.team, c); const j = jobs[p.role]; let bx = j[0], bz = j[1], bs = -1e9; const wide = p.role === 2 ? 2 : 4.4;
    for (let i = 0; i < 5; i++) { const x = clamp(j[0] + (i ? (rnd() - .5) * wide : 0), -HW + 1.2, HW - 1.2), z = clamp(j[1] + (i ? (rnd() - .5) * wide : 0), -HL + 3.8, HL - 3.8); const s = laneAt(x, z, p.team, c) - hyp(x - p.x, z - p.z) * .1 + z * d * .04 - Math.max(0, 4 - hyp(x - c.x, z - c.z)) * 1.4; if (s > bs) { bs = s; bx = x; bz = z; } } goTo(p, bx, bz, p.role === 0 ? 1 : .92); };
  /* the other side has it: one presses, one covers the goal behind them, the rest each mark somebody, on the goal side */
  const defend = (p, c) => { const team = p.team, own = -dir(team) * HL, human = !!Z[team], me = human ? P[Z[team].ctl] : null, press = nearest(team, c.x, c.z, me);
    if (press === p && !human) { const D = hyp(c.x - p.x, c.z - p.z), gap = level < 2 ? .9 - level * .15 : .6; goTo(p, c.x + c.vx * .3 - c.x * .03, c.z + c.vz * .25 + Math.sign(own - c.z) * gap, 1);
      if (p.tack <= 0 && p.wrong <= 0 && D < 1.6 && c.hold > .8 - hard * .4) { p.tack = 1.35 - hard * .5; if (rnd() < .7 + hard * .25) tackle(p); } return; }
    if (press === p) { const f = .4; goTo(p, c.x * (1 - f), c.z + (own - c.z) * f, .98); if (p.tack <= 0 && hyp(c.x - p.x, c.z - p.z) < 1.3) { p.tack = 1.6 - .8 * dull(); if (rnd() < .45 + .45 * dull()) tackle(p); } return; }
    /* the rest: the last one back guards the middle, the others take the most dangerous rivals nobody has */
    let last = null; for (const q of P) if (q.team === team && q !== press && q !== me && (!last || q.z * own > last.z * own)) last = q;
    if (last === p) { const f = clamp(.62 - hyp(c.x, c.z - own) * .006, .45, .62); goTo(p, c.x * (1 - f) * .8, c.z + (own - c.z) * f, .95); p.mark = null; return; }
    let m = null, ms = -1e9; for (const q of P) { if (q.team === team || q === c) continue; let taken = false; for (const r of P) if (r.team === team && r !== p && r.mark === q) taken = true; if (taken) continue; const s = q.z * dir(q.team) - hyp(q.x - p.x, q.z - p.z) * .4; if (s > ms) { ms = s; m = q; } } p.mark = m;
    if (m) goTo(p, m.x * .85, m.z + (own - m.z) * .2, .95); else goTo(p, 0, own * .6, .8); };
  /** a rival with the ball: run at goal, step round defenders, pass under pressure, shoot in range */
  const carry = (p, dt) => { const d = dir(p.team), gz = d * HL, D = hyp(p.x, gz - p.z), q = nearest(1 - p.team, p.x + p.vx * .2, p.z + p.vz * .2), qd = q ? hyp(q.x - p.x, q.z - p.z) : 9; p.decide -= dt; p.skillT -= dt; p.skill -= dt;
    let ax = clamp(p.x, -3, 3) * .8, az = gz, dx = ax - p.x, dz = az - p.z, l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    if (q && qd < 3.4 && (q.z - p.z) * d > -.4) { const s = (q.x - p.x) * dz - (q.z - p.z) * dx > 0 ? 1 : -1, k = (3.4 - qd) / 3.4 * (1 + hard * .5); dx += dz * s * k; dz += dx * s * k * .15; if (qd < 1.9 && p.skillT <= 0 && p.n === n && rnd() < dt * (.3 + hard)) feint(p, q); }
    if (Math.abs(p.x) > HW - 1.6) dx -= Math.sign(p.x) * .8;
    goTo(p, p.x + dx * 4, p.z + dz * 4, 1); p.sprint = .94 + .06 * hard;
    if (p.decide > 0 || p.wind > 0) return; p.decide = .34 - hard * .16;
    const bored = dull(), range = 10 + hard * 6 + bored * 4; if (D < range && p.hold > .5 && rnd() < (D < 7.5 ? .85 : .3 + hard * .2 + bored * .4)) { const pw = .35 + rnd() * (.35 + hard * .35), far = 1.2 + hard * 2.2; swing(p, 'shot', pw, () => shoot(p, pw, (rnd() < .5 ? -1 : 1) * (rnd() * .6 + .4) * far, .35 + rnd() * (.85 + hard * .9), 1.8 - hard * 1.1, pathOf(p))); return; }
    if (p.hold > .45) { const m = bestMate(p, 0, 0), free = m ? open(m, p) : 0, ahead = m ? (m.z - p.z) * d : 0; if (D < 11 && ahead < -1) return;        // never back out from in front of goal
      if (qd < 2.2 && free > 1.1 && rnd() < .32 + hard * .35 || ahead > 3 && free > 2.2 && p.hold > 1.2 && rnd() < .12 + hard * .16) swing(p, 'pass', .3, () => pass(p, m)); } };
  /** lights out: this team can't see the player with the ball, only where he was a while ago */
  const blind = team => teamOn(1 - team) && teamTrick(1 - team) === 'lightsout';
  const think = p => { const c = b.owner, held = b.held; if (c === p) return; if (b.to === p) { chase(p); return; }
    if (held ? held.team === p.team : c && c.team === p.team) { support(p); return; }
    if (held) { const j = p.n % n; goTo(p, (j - (n - 1) / 2) * 5.5, held.z * .28 + (j % 2 ? 2 : -2), .85); return; }                                   // their goalie has it: drop off and spread out
    if (blind(p.team) && (c || b.to) && hyp(b.x - p.x, b.z - p.z) > 1.3) { const a = p.n * 2.4 + S.t * .5; goTo(p, S.dark.x + Math.sin(a) * 3, S.dark.z + Math.cos(a) * 3, .62); return; }
    if (c) { defend(p, c); return; }
    if (b.to && b.to.team === p.team) { support(p); return; }
    if (first_(p.team, Z[p.team] ? P[Z[p.team].ctl] : null) === p) chase(p); else support(p); };

  /* ---- moving ---- */
  const movePlayer = (p, dt) => { p.px = p.x; p.pz = p.z; p.cool -= dt; p.tack -= dt; p.t += dt; p.burst -= dt; p.wrong -= dt; p.knee -= dt; p.ice -= dt; if (b.owner === p) p.hold += dt; else { p.hold = 0; p.wind = 0; }
    if (p.wind > 0 && (p.wind -= dt) <= 0) { const go = p.plan; p.wind = 0; p.plan = null; go(); }
    let wx = 0, wz = 0; const me = isMe(p), stick = me ? Z[p.team].stick : null; if (me) skills(p, dt);
    if (p.st === 'tackle') { const c = b.owner, D = hyp(b.x - p.x, b.z - p.z); if (p.pounce && !p.won && !b.held) { const l = D || 1; p.vx = (b.x - p.x) / l * 21; p.vz = (b.z - p.z) / l * 21; p.face = Math.atan2(p.vx, p.vz); }      // a pounce follows the ball all the way
      if (!p.won && p.t < (p.pounce ? .7 : .34) && D < (p.pounce ? 1.1 : .9 * st(p, 'tackle')) && b.y < (p.pounce ? 2.4 : 1) && !b.held) { p.won = true;
          if (!c) { if (!b.safe || b.to.team === p.team) take(p); } else if (c.team !== p.team) { const r = duel(p, c); if (r > 0) { c.st = 'stumble'; c.t = 0; ev('won', { p, from: c, pounce: p.pounce }); if (Z[p.team]) { Z[p.team].stat.tackles++; gain(8, p.team); } take(p); p.st = 'run'; p.vx *= .4; p.vz *= .4; } else if (r < 0) { p.st = 'stumble'; p.t = 0; const l = D || 1; p.vx = (p.x - c.x) / l * 6; p.vz = (p.z - c.z) / l * 6; ev('boing', { p, from: c }); } else ev('dodge', { p, from: c }); } p.pounce = false; }
      const k = Math.exp(-dt * 3.4); p.vx *= k; p.vz *= k; if (p.st === 'tackle' && p.t > (p.pounce ? .75 : .55)) { p.st = p.won || b.owner === p ? 'run' : 'recover'; p.t = 0; p.pounce = false; } }
    else if (p.st === 'recover') { p.vx *= .97; p.vz *= .97; if (p.t > (me ? .25 : .5)) p.st = 'run'; }
    else if (p.st === 'stumble') { p.vx *= .975; p.vz *= .975; if (p.t > .75) p.st = 'run'; }
    else if (p.st === 'kneel') { p.vx *= .9; p.vz *= .9; if (p.t > (Z[p.team] ? .75 : 1.5)) { p.st = 'run'; p.knee = Z[p.team] ? 4 : 1.1; } }
    else { const sl = me ? hyp(stick.x, stick.z) : 0, auto = !me || sl < .15 || S.state !== 'play'; let v = top(p);
      if (me && b.to === p && !auto) { chase(p); const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.max(.6, hyp(dx, dz)); wx = (dx / l * .75 + stick.x / sl * .3) * v; wz = (dz / l * .75 + stick.z / sl * .3) * v; }        // helps you meet a pass
      else if (!auto) { const m = Math.min(1, sl) * v; wx = stick.x / sl * m; wz = stick.z / sl * m; }
      else if (me && b.owner === p) { /* your player waits for you */ }
      else { p.think -= dt; if (S.state === 'play') { if (b.owner === p) carry(p, dt); else if (p.think <= 0) { p.think = (b.owner || b.held ? .28 : .1) + (Z[p.team] ? 0 : (1 - hard) * .22); think(p); } else if (me && !b.owner && !b.held) chase(p); }
        const dx = p.tx - p.x, dz = p.tz - p.z, D = hyp(dx, dz); if (D > .25) { const s = Math.min(1, D / 1.2) * v * p.sprint; wx = dx / D * s; wz = dz / D * s; } }
      const acc = 27 * Math.sqrt(st(p, 'control')) * (p.ice > 0 ? (Z[p.team] ? .3 : .13) : 1) * dt, ex = wx - p.vx, ez = wz - p.vz, el = hyp(ex, ez); if (el <= acc) { p.vx = wx; p.vz = wz; } else { p.vx += ex / el * acc; p.vz += ez / el * acc; }
      const sp = hyp(p.vx, p.vz); if (sp > .4) p.face += clamp(wrap(Math.atan2(p.vx, p.vz) - p.face), -1, 1) * Math.min(1, 13 * dt);
      /* a long flat-out sprint costs a tenth of your speed at the very most; a breather brings it straight back. Stamina makes it last longer */
      p.tired = clamp(p.tired + (sp > RUN * .8 ? dt / (7 * st(p, 'stamina') ** 2) : -dt * .8), 0, 1); }
    p.x = clamp(p.x + p.vx * dt, -HW + .45, HW - .45); p.z = clamp(p.z + p.vz * dt, -HL + .45, HL - .45); mouth(p, dt); };
  /* the goal mouth belongs to the goalie: nobody walks the ball in, and when a goalie has the ball the other side backs away so it can be thrown out */
  const mouth = (p, dt) => { const sz = p.z < 0 ? -1 : 1, lim = HL - BOX; if (p.z * sz > lim && Math.abs(p.x) < GW + .9) { p.z += (sz * lim - p.z) * Math.min(1, dt * 14); if (p.vz * sz > 0) p.vz *= .8; }
    const k = b.held; if (!k || k.team === p.team) return; const dx = p.x - k.x, dz = p.z - k.z, D = hyp(dx, dz) || 1; if (D < 7) { const v = Math.min(7, (7 - D) * 5) * dt; p.x = clamp(p.x + dx / D * v, -HW + .45, HW - .45); p.z += (k.z > 0 ? -1 : 1) * v; } };
  /* players don't stand inside each other, and teammates give each other room so the ball never gets lost in a crowd. Smoke goes straight through */
  const apart = () => { for (let i = 0; i < all; i++) for (let j = i + 1; j < all; j++) { const p = P[i], q = P[j], dx = q.x - p.x, dz = q.z - p.z, mates = p.team === q.team, near = mates ? 2 : .8; if (dx > near || dx < -near || dz > near || dz < -near) continue; const D = hyp(dx, dz); if (D < near && D > .001) { if (!mates && (power(p) === 'fade' || power(q) === 'fade')) { const f = power(p) === 'fade' ? p : q, g = f === p ? q : p; if (S.t - g.ghost > 1.2) { g.ghost = S.t; ev('phase', { p: f, by: g, what: 'fade' }); } continue; } const k = (near - D) / D * (mates ? .05 : .5); p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; } } };
  const rush = p => { const h = Z[p.team]; p.burst = h ? .65 : .5; p.burstK = h ? 1.4 : 1.25; p.dash = h ? 1.25 : 1.9; ev('dash', { p }); };
  const take = p => { const was = b.owner; b.owner = p; b.held = null; b.shot = null; plain(); p.hold = 0; p.decide = .4; if (was !== p) { const mate = b.to === p && b.last && b.last !== p; for (const z of Z) z.chain = mate && z.t === p.team ? z.chain + 1 : 0; if (mate && Z[p.team]) gain(4, p.team); if (mate) { p.burst = b.safe ? 1.2 : .7; p.burstK = b.safe ? 1.3 : 1.14; } b.to = null; ev('take', { p, mate, chain: Z[p.team] ? Z[p.team].chain : 0 }); b.safe = false; if (power(p) === 'dash') rush(p);      // a good pass gives you a yard
      for (const z of Z) if (p.team === z.t) { z.ctl = p.n; z.ctlT = 0; z.lock = 0; if (z.buffer > 0) { z.buffer = 0; const pw = z.bufPower; swing(p, 'shot', pw, () => myShot(p, pw)); } } else if (z.charge >= 0) z.charge = -1; } };

  /* ---- what the Flows do to everybody round about ---- */
  const powers = dt => { const c = P[S.ctl], f = P[two ? Z[1].ctl : n], M = S.flow.on > 0 ? MINE : null, Fo = S.foe.on > 0 ? FOE : null, near = two ? 1 : .6; if (!M && !Fo) return;
    const range = (from, team, R, fn) => { for (const q of P) if (q.team === team && q.st !== 'kneel') { const D = hyp(q.x - from.x, q.z - from.z); if (D < R) fn(q, D); } };
    const ice = (from, team) => range(from, team, ICE, q => { q.ice = .2; if (q.st === 'run' && q.cool <= 0 && hyp(q.vx, q.vz) > 2.2 && rnd() < dt * .75) { if (b.owner === q) b.owner = null; q.st = 'stumble'; q.t = 0; q.cool = 1.5; ev('slip', { p: q }); } }); if (M === 'icefield') ice(c, 1);
    if (Fo === 'icefield') { if (two) ice(f, 0); else range(f, 0, ICE * .6, q => { q.ice = .2; }); }
    const kneel = (from, team, R) => range(from, team, R, q => { if (q.knee > 0 || q.st === 'stumble') return; if (b.owner === q) { b.owner = null; b.last = q; q.cool = 1; } q.st = 'kneel'; q.t = 0; q.wind = 0; q.pounce = false; ev('kneel', { p: q, from }); });
    if (M === 'kneel') kneel(c, 1, KNEE); if (Fo === 'kneel') kneel(f, 0, KNEE * near);
    for (const p of [c, f]) if (power(p) === 'dash' && b.owner === p && hyp(p.vx, p.vz) > 3 && (p.dash -= dt) <= 0) rush(p);
    if (M === 'lightsout' || Fo === 'lightsout') { const d = S.dark; if ((d.t -= dt) <= 0) { d.t = 2.2; d.x = clamp(b.x + (rnd() - .5) * 7, -HW + 3, HW - 3); d.z = clamp(b.z + (rnd() - .5) * 7, -HL + 4, HL - 4); ev('blind', { team: M === 'lightsout' ? 1 : 0 }); } } };

  /* ---- keepers ---- */
  /** where and when a loose ball reaches a keeper's line. Returns seconds, or -1. Shots just wide count too: he always goes for it */
  const cross = { x: 0, y: 0 }; const reachLine = k => { const s = k.team ? -1 : 1, vz = b.vz * s; if (vz < 1.5) return -1; const T = (KZ - b.z * s) / vz; if (T < 0 || T > 1.3) return -1; cross.x = b.x - b.ox + b.vx * T + b.curve * T * T / 2; let y = b.y - b.oy + b.vy * T - GRAV * T * T / 2; if (y < BR) y = BR + Math.abs(y - BR) * .4; cross.y = y; return Math.abs(cross.x) < GW + .6 && y < GH + .5 ? T : -1; };
  const chance = (k, T) => { const s = b.shot, d = hyp((cross.x - k.x) * .87, (cross.y - 1) * .95); let c = 1 - .2 * clamp(d / 2.9, 0, 1); c *= .84 + .16 * clamp(T / .6, 0, 1); if (!s) return .97;
    const z = Z[s.team], base = z && z.base; if (z) { c = c * .985 + .014 * level; if (s.fire) c *= .97 * Math.pow(N(base.fireSave, 1), .3); if (Math.abs(cross.x) > 2.2) c *= Math.pow(N(base.corner, 1), .3); else if (Math.abs(cross.x) < 1.1) c *= Math.pow(N(base.middle, 1), .3); if (z.stat.shots === 1) c *= Math.pow(N(base.first, 1), .3); if (S.clock < 30 && S.score[z.t] < S.score[1 - z.t]) c *= Math.pow(N(base.last, 1), .3);
      if (s.flow) c *= ({ goldtouch: .5, burnthrough: .5, bend: .58, lightsout: .6 })[s.trick] || .74; c *= Math.pow(N(base.save, 1), .5); if (!s.air) c += clamp((s.far - 11) * .035, 0, .25);      // long shots are easier to save
      if (two) c = clamp(c * Math.pow(N(Z[k.team].base.reach, 1), .8), 0, 1); if (!S.score[z.t]) c *= 1 - (.32 - .15 * lvl) * clamp((S.full * .75 - S.clock) / (S.full * .55), 0, 1); }      // while you're still waiting for your first goal he gets a little worse and a little worse, most of all in the easy games
    else { c += .05 - .1 * hard; if (s.fire) c *= .93; if (s.burn) c *= .85; c = c * Math.pow(N(Z[0].base.reach, 1), .8) + clamp((s.far - 11) * .03, 0, .3); }
    return clamp(c, .03, .96); };
  const moveKeeper = (k, dt) => { k.px = k.x; k.busy -= dt; const s = k.team ? -1 : 1;
    if (b.held === k) { k.hold -= dt; b.x = k.x; b.y = 1.1; b.z = k.z - s * .55; b.vx = b.vy = b.vz = 0; if (k.hold <= 0 && S.state === 'play') { let m = null, ms = -1e9; for (const p of P) if (p.team === k.team && p.st === 'run') { const v = laneAt(p.x, p.z, k.team, k) + (isMe(p) ? .3 : 0) - Math.abs(hyp(p.x - k.x, p.z - k.z) - 10) * .08; if (v > ms) { ms = v; m = p; } } if (!m) return;
        b.y = 1.2; b.z = k.z - s * .8; pass(k, m); k.busy = .4; ev('throw', { k }); if (Z[k.team]) { Z[k.team].ctl = m.n; Z[k.team].ctlT = 0; } } return; }
    if (k.busy <= 0) { const see = blind(k.team) ? S.dark.x : b.x, want = clamp(see * .3 * clamp(1.4 - Math.abs(k.z - b.z) / 48, .5, 1.2), -2.4, 2.4), v = 2.8 + hard; k.x += clamp(want - k.x, -v * dt, v * dt); }
    /* dawdle in front of a goalie and it dives on the ball */
    if (b.owner) { const c = b.owner; k.near = c.team !== k.team && k.busy <= 0 && S.state === 'play' && hyp(b.x - k.x, b.z - k.z) < 2.3 ? k.near + dt : 0; if (k.near > .6 - .2 * hard) { k.near = 0; b.owner = null; b.held = k; k.hold = 1.1; k.busy = 1.05; c.wind = 0; ev('smother', { k, p: c }); } return; }
    k.near = 0; const T = reachLine(k);
    if (T >= 0 && k.seen !== b.id) { k.seen = b.id; k.save = rnd() < chance(k, T); k.grab = k.save && !(b.shot && b.shot.burn) && (hyp(b.vx, b.vz) < 15 || rnd() < .45); k.atx = cross.x; k.aty = cross.y; k.busy = T + .55; ev('dive', { k, x: cross.x, y: cross.y, time: T, save: k.save, grab: k.grab, fire: !!(b.shot && b.shot.fire), flow: !!(b.shot && b.shot.flow) }); }
    const near = hyp(b.x - k.x, b.z - k.z), sp = hyp(b.vx, b.vy, b.vz), there = b.z * s > KZ - .12 && b.vz * s > 0 && k.seen === b.id;
    if (there && b.shot && b.shot.burn && k.burnt !== b.id && Math.abs(b.x) < GW) { k.burnt = b.id; k.busy = 1.2; ev('knock', { k, x: b.x, y: b.y, save: k.save }); }                                       // too hot to hold: it throws him backwards whether he stops it or not
    if (S.state === 'play' && !(b.safe && b.to.team !== k.team) && near < 1.2 && b.y < 2 && sp < 6.5 && !(b.last && b.last.keeper && b.last.team === k.team && k.busy > 0)) { b.held = k; k.hold = .8; b.shot = null; b.to = null; plain(); ev('gather', { k }); return; }       // picks up slow balls
    if (S.state === 'play' && k.save && there && Math.abs(b.x) < GW + .5 && b.y < GH + .5) { k.save = false; const shot = b.shot, catchIt = k.grab, at = { k, x: b.x, y: b.y, z: b.z, fire: !!(shot && shot.fire), flow: !!(shot && shot.flow) };
      if (shot && shot.team !== k.team && Z[k.team]) { Z[k.team].stat.saves++; gain(16 + N(Z[k.team].base.saveMeter, 0), k.team); } if (shot && Z[shot.team]) gain(4, shot.team);
      if (catchIt) { b.held = k; k.hold = 1.35; k.busy = 1.3; k.x += (clamp(b.x, -GW, GW) - k.x) * .35; b.shot = null; plain(); ev('catch', at); }
      else { free(k, clamp(b.vx * .3 + (b.x > k.x ? 1 : -1) * (1.5 + rnd() * 3), -6, 6), 2 + rnd() * 1.6, -s * (3 + rnd() * 3.5)); ev('punch', at); } } };

  /* ---- the ball ---- */
  const bounce = (nx, ny, nz, e) => { const v = b.vx * nx + b.vy * ny + b.vz * nz; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; b.vz -= (1 + e) * v * nz; } return -v; };
  const rod = (dx, dy, dz) => { const D = hyp(dx, dy, dz), r = BR + POST; if (D < r && D > 1e-6) { const nx = dx / D, ny = dy / D, nz = dz / D; b.x += nx * (r - D); b.y += ny * (r - D); b.z += nz * (r - D); const hit = bounce(nx, ny, nz, .62); if (b.vy > 7) b.vy = 7; if (hit > 2) { const v = hyp(b.vx, b.vz); if (v > 9) { b.vx *= 9 / v; b.vz *= 9 / v; b.vy = Math.min(b.vy, 3.5); } plain(); b.id++; ev('post', { x: b.x, y: b.y, z: b.z, v: hit }); } } };
  const way = { x: 0, y: 0 }, spring = v => v < 6 ? .78 : .5;      // the walls take the sting out of a hard one, so it doesn't fly back and forth with everybody running after it
  const moveBall = dt => { b.px = b.x; b.py = b.y; b.pz = b.z; if (b.held) return;
    const o = b.owner;
    if (o) { const wild = power(o) === 'wilddribble'; o.step += hyp(o.vx, o.vz) * dt * 2.1; const sp = hyp(o.vx, o.vz), d = .5 + clamp(sp / 6, 0, 1) * (.2 + .16 * Math.sin(o.step)) + (wild ? .25 : 0), a = o.face + (wild ? 1.25 * Math.sin(S.t * 11) * clamp(sp / 4, .25, 1) : o.skill > 0 ? 1.3 * Math.sin((.5 - o.skill) * 12.6) : 0), tx = clamp(o.x + Math.sin(a) * d, -HW + BR, HW - BR), tz = clamp(o.z + Math.cos(a) * d, -HL + BR, HL - BR);       // nudged ahead with each stride; Monster Flow and a bit of skill swing it from side to side
      const k = 1 - Math.exp(-dt * (wild || o.skill > 0 ? 26 : 16)); const nx = b.x + (tx - b.x) * k + o.vx * dt * (1 - k), nz = b.z + (tz - b.z) * k + o.vz * dt * (1 - k); b.vx = (nx - b.x) / dt; b.vz = (nz - b.z) / dt; b.x = clamp(nx, -HW + BR, HW - BR); b.z = clamp(nz, -HL + BR, HL - BR); b.y += (BR - b.y) * k; b.vy = 0; if (o.st === 'stumble' || o.st === 'kneel') { b.owner = null; b.vx = o.vx; b.vz = o.vz; } return; }
    const w = b.path; if (w) { b.x -= b.ox; b.y -= b.oy; }
    b.vy -= GRAV * dt; b.vx += b.curve * dt; if (b.y <= BR + .005 && Math.abs(b.vy) < .5) { const sp = hyp(b.vx, b.vz), k = sp > 0 ? Math.max(0, sp - (b.to || b.shot ? ROLL : LOOSE) * dt) / sp : 0; b.vx *= k; b.vz *= k; } else { const k = 1 - .04 * dt; b.vx *= k; b.vz *= k; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < BR) { b.y = BR; if (b.vy < -1.2) { if (!w) ev('bounce', { v: -b.vy }); b.vy *= -.58; const k = b.to ? b.lob ? .5 : .93 : .84; b.lob = false; b.vx *= k; b.vz *= k; } else b.vy = 0; if (b.curve) b.curve *= .3; }
    if (w) { w.t += dt; const f = w.t / w.T; if (f >= 1) plain(); else { ST.rules.path(w.name, f, way); const x = clamp(b.x + way.x * w.side * w.k, -HW + BR, HW - BR), y = Math.max(BR, b.y + way.y * w.k); b.ox = x - b.x; b.oy = y - b.y; b.x = x; b.y = y; } }
    const az = Math.abs(b.z), s = b.z < 0 ? -1 : 1;
    if (az > HL - .4) { if (b.y < GH) { rod(b.x - GW - POST, 0, b.z - s * HL); rod(b.x + GW + POST, 0, b.z - s * HL); } if (Math.abs(b.x) < GW) rod(0, b.y - GH - POST, b.z - s * HL); }
    const inX = Math.abs(b.x) < GW, inside = az > HL && inX && b.y < GH;
    if (inside) { if (Math.abs(b.x) > GW - BR) { b.x = Math.sign(b.x) * (GW - BR); b.vx *= -.2; } if (b.y > GH - BR) { b.y = GH - BR; b.vy = -Math.abs(b.vy) * .2; }       // in the net: it catches the ball and drops it
      const back = HL + GD * (1 - .45 * b.y / GH) - BR; if (az > back) { b.z = s * back; if (Math.abs(b.vz) > 2) ev('net', { x: b.x, y: b.y, z: b.z, v: Math.abs(b.vz) }); b.vz *= -.14; b.vx *= .4; b.vy *= .5; } plain(); b.vx *= 1 - 1.6 * dt; b.vz *= 1 - 1.6 * dt; if (az > HL + BR && S.state === 'play') goal(s < 0 ? 0 : 1); }
    else { if (Math.abs(b.x) > HW - BR) { const sx = Math.sign(b.x); b.x = sx * (HW - BR); const v = Math.abs(b.vx); if (b.vx * sx > 0) b.vx *= -spring(v); b.curve = 0; if (v > 1) ev('wall', { x: sx * HW, y: b.y, z: b.z, side: true, v }); }
      if (az > HL - BR && !(inX && b.y < GH)) { b.z = s * (HL - BR); const v = Math.abs(b.vz); if (b.vz * s > 0) b.vz *= -spring(v); plain(); if (v > 1) ev('wall', { x: b.x, y: b.y, z: s * HL, side: false, v }); } }
    const v = hyp(b.vx, b.vy, b.vz); if (v > 34) { const k = 34 / v; b.vx *= k; b.vy *= k; b.vz *= k; } if (b.shot && v < 5) b.shot = null; b.toT -= dt; if (b.to && b.toT < 0) { b.to = null; b.safe = false; } };
  /** a high ball met first time: a header, or a volley if it's lower */
  const air = p => { const d = dir(p.team), z = Z[p.team], what = b.y > 1.2 ? 'header' : 'volley', pow = !z ? .5 + rnd() * .3 * hard : clamp(Math.max(z.charge, z.buffer > 0 ? z.bufPower : 0) + .2, .45, .9); ev('air', { p, what }); if (z) { z.ctl = p.n; const tx = aimX(z), ty = clamp(aimY(z, pow) - .35, .3, GH - .4); z.charge = -1; z.buffer = 0; shoot(p, clamp(.35 + pow * .65, 0, 1), tx, ty, .5, pathOf(p)); } else shoot(p, pow, (rnd() < .5 ? -1 : 1) * (1 + rnd() * (1 + hard)), .35 + rnd() * 1.3, 1.4 - hard * .8, pathOf(p)); b.shot.air = what; };
  /* who gets a loose ball */
  const claim = () => { if (b.owner || b.held || S.state !== 'play') return; const t = b.to;
    if (t && b.y > .75 && b.y < 2.1 && t.st === 'run' && t.cool <= 0 && b.vy < 1.5 && hyp(b.x - t.x, b.z - t.z) < 1.15 && HL - t.z * dir(t.team) < 15 && Math.abs(t.x) < 9 && (Z[t.team] ? Z[t.team].charge >= 0 || Z[t.team].buffer > 0 : t.tried !== b.id && (t.tried = b.id, rnd() < .25 + hard * .3))) { air(t); return; }
    if (b.y > (t ? 1.7 : 1.35)) return; let best = null, bd = .68;
    for (const p of P) { if (p.st !== 'run' || p.cool > 0) continue; const D = hyp(b.x - p.x, b.z - p.z); if (D > (p === t ? .95 : .68) || b.y > 1.35 && p !== t) continue; const rs = hyp(b.vx - p.vx, b.vz - p.vz);
      if (b.shot) { if (p.team === b.shot.team || D > .42 || p.blocked === b.id) continue; p.blocked = b.id; if (b.shot.burn && (Z[p.team] ? rnd() < .5 : true)) { p.st = 'stumble'; p.t = 0; p.vx = b.vx * .25; p.vz = b.vz * .25; ev('burned', { p }); continue; } if (rnd() < (b.shot.flow ? .05 : Z[p.team] ? .42 : .3 + hard * .2)) { b.vx = b.vx * -.25 + (rnd() - .5) * 5; b.vz *= -.3; b.vy = 1.5 + rnd() * 2; b.shot = null; plain(); b.id++; ev('block', { p }); return; } continue; }
      if (b.safe && p.team !== t.team) continue; if (t && t.team !== p.team && rs > 6) { if (p.blocked === b.id) continue; p.blocked = b.id; if (rnd() > (Z[p.team] ? .5 : .12 + hard * .46)) continue; }       // cutting out a pass takes some luck, and nobody cuts out a perfect one
      else if (rs > 13 && t !== p) { if (p.blocked !== b.id) { p.blocked = b.id; b.vx = b.vx * .45 + (rnd() - .5) * 3; b.vz *= .45; ev('touch', { p }); } continue; }
      if (p === t) { best = p; break; } if (D < bd) { bd = D; best = p; } } if (best) take(best); };
  const goal = team => { S.score[team]++; const lead = two ? 0 : S.score[0] - S.score[1]; hard = clamp(lvl + (lead > 2 ? (lead - 2) * .16 : lead < -2 ? (lead + 2) * .12 : 0), 0, 1.1);       // the side that's miles behind digs in, so games stay close
    S.state = 'goal'; S.wait = 2.9; const s = b.shot, fire = !!(s && s.team === team && (s.fire || s.flow)), corner = Math.abs(b.x) > 2.6; let by = s && s.team === team ? s.by : b.last && !b.last.keeper && b.last.team === team ? b.last : P[team * n]; for (const z of Z) if (team === z.t) { z.stat.goals++; if (fire) z.stat.fireGoals++; if (corner) z.stat.cornerGoals++; gain(30 + (fire ? 15 : 0) + (corner ? 10 : 0) + N(z.base.goalMeter, 0), z.t); } else gain(12, z.t); first = 1 - team; b.to = null; for (const p of P) { p.tx = p.x; p.tz = p.z; p.wind = 0; } for (const z of Z) z.charge = -1; ev('goal', { team, by, fire, corner, own: !!(b.last && !b.last.keeper && b.last.team !== team && !(s && s.team === team)), flow: !!(s && s.flow), air: s && s.air }); };
  /** the party is over early: straight to the kick-off */
  S.skip = () => { if (S.state === 'goal') S.wait = Math.min(S.wait, .25); };

  /** which of your players you control: the nearest to the ball, without flickering */
  const control = (z, dt) => { const d = dir(z.t); z.ctlT += dt; z.lock -= dt; if (b.owner && b.owner.team === z.t) { z.ctl = b.owner.n; return; } if (b.to && b.to.team === z.t) { z.ctl = b.to.n; return; } if (z.lock > 0 || z.ctlT < .4 || P[z.ctl].st === 'tackle') return;
    const fx = b.x + b.vx * .25, fz = b.z + b.vz * .25; let bi = z.ctl, bd = hyp(P[bi].x - fx, P[bi].z - fz) - 1.1; for (let i = z.off; i < z.off + n; i++) if (i !== z.ctl) { const D = hyp(P[i].x - fx, P[i].z - fz) + (d * (P[i].z - b.z) > 0 ? 1.2 : 0); if (D < bd) { bd = D; bi = i; } } if (bi !== z.ctl) { z.ctl = bi; z.ctlT = 0; ev('switch', { seat: z.t }); } };

  /* a person's Flow runs down, rests, or fills a little by itself */
  const flowing = (z, dt) => { const f = z.flow; if (f.on > 0) { f.on -= dt; f.meter = clamp(f.on / f.len * 100, 0, 100); if (f.on <= 0) { f.on = 0; f.meter = 0; const r = N(z.flowS.rest, 1); f.rest = r <= 0 ? 0 : 8 * clamp(r, .3, 2); ev('flowend', { seat: z.t }); } } else if (f.rest > 0) f.rest -= dt; else gain(dt * .6, z.t); };
  const tick = dt => { S.t += dt;
    if (S.state === 'kickoff') { S.wait -= dt; for (const p of P) { p.px = p.x; p.pz = p.z; } b.px = b.x; b.py = b.y; b.pz = b.z; for (const k of K) k.px = k.x; if (S.wait <= 0) { S.state = 'play'; ev('go'); } return; }
    if (S.state === 'end') return;
    if (S.state === 'play') { S.clock -= dt; quiet += dt; if (S.clock <= 0 && !(b.shot && S.clock > -1.2)) { S.clock = 0; S.state = 'end'; S.over = true; ev('end'); return; }
      for (const z of Z) flowing(z, dt);
      if (o.rivalFlow && !two) { const r = S.foe; if (r.on > 0) { r.on -= dt; if (r.on <= 0) ev('foeend'); } else { r.next -= dt; if (r.next <= 0 && b.owner && b.owner.team === 1) { r.on = 7 + lvl * 3; r.next = 34; S.dark.t = 0; ev('foeflow'); } } }
      for (const z of Z) { if (z.charge >= 0) { const p = P[z.ctl]; if (b.owner === p || b.to === p) z.charge = Math.min(1, z.charge + dt / .75); else z.charge = -1; } z.buffer -= dt; control(z, dt); } powers(dt); }
    else if (S.state === 'goal') { S.wait -= dt; if (S.wait <= 0) { S.state = 'kickoff'; S.wait = .8; place(first); return; } }
    /* Cosmic Flow bends time: you and your ball at full speed, everybody else at half. If both of you do it at once, nobody is slow */
    const bends = S.state === 'play' ? Z.filter(z => z.flow.on > 0 && z.trick === 'bend') : [], B = bends.length === 1 ? bends[0] : null, slow = B ? .5 : 1, me = B || Z[0], theirs = b.owner ? b.owner !== P[me.ctl] : !b.last || b.last.team !== me.t;
    for (const p of P) movePlayer(p, p.n === me.ctl ? dt : dt * slow); apart(); for (const k of K) moveKeeper(k, theirs ? dt * slow : dt); moveBall(theirs ? dt * slow : dt); claim();
    if (S.state === 'play' && !b.owner && !b.held) { b.still = hyp(b.vx, b.vz) < .3 && b.y < .5 ? b.still + dt : 0; if (b.still > 6) { b.still = 0; take(nearest(two && b.last && b.last.team === 0 ? 1 : 0, b.x, b.z) || P[S.ctl]); } } else b.still = 0; };

  let acc = 0; S.alpha = 1;
  /** runs the match forward dt seconds in fixed little steps */
  S.step = dt => { acc += Math.min(dt, .1); while (acc >= STEP) { acc -= STEP; tick(STEP); } S.alpha = acc / STEP; };
  S.result = (t = 0) => ({ me: S.score[t], them: S.score[1 - t], won: S.score[0] === S.score[1] ? null : S.score[t] > S.score[1 - t], ...Z[t].stat });
  return S; };
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);

/* ======================================================= Part 2: what you see, hear and touch */
if (typeof window !== 'undefined' && window.THREE) (function () {
'use strict';
const T = THREE, ST = window.ST, K = ST.kit, E = () => ST.engine, L = ST.look, { el, clamp, lerp, smooth, V } = K, HW = ST.FIELD.hw, HL = ST.FIELD.hl, hyp = Math.hypot, TAU = Math.PI * 2;
const M = ST.scenes.match = { scene: null, camera: null }, tmp = V(), tmp2 = V(), BIG = 1.35; let G = null;      // BIG = the ball is drawn bigger than it plays, so it's easy to see from up there

/* the energy walls round the pitch: one mesh of glowing hexagons that lights up where the ball hits */
const buildWalls = color => { const pos = [], uv = [], idx = [], H = 3, X = ST.GOAL.w / 2 + .2; const side = (x0, z0, x1, z1, y0) => { const n = pos.length / 3, l = hyp(x1 - x0, z1 - z0), o = uv.length ? 3 : 0; pos.push(x0, y0, z0, x1, y0, z1, x0, H, z0, x1, H, z1); uv.push(o, y0, o + l, y0, o, H, o + l, H); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
  side(-HW, -HL, -HW, HL, 0); side(HW, -HL, HW, HL, 0); for (const z of [-HL, HL]) { side(-HW, z, -X, z, 0); side(X, z, HW, z, 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new T.Color(color) }, h: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 9)) } },
    vertexShader: 'varying vec2 q; varying vec3 w; void main(){ q = uv; w = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; varying vec3 w; uniform float t; uniform vec3 c; uniform vec4 h[4];
      float hex(vec2 p){ p = abs(p); return max(dot(p, vec2(.5,.8660254)), p.x); }
      void main(){ vec2 p = q*1.7, r = vec2(1.,1.7320508), a = mod(p,r)-r*.5, b = mod(p-r*.5,r)-r*.5; vec2 g = dot(a,a)<dot(b,b) ? a : b; float line = smoothstep(.41,.49,hex(g));
        float low = exp(-w.y*1.9), v = low*(.16+.3*line) + smoothstep(.07,.0,w.y)*.75; for (int i=0;i<4;i++){ float d = distance(w,h[i].xyz), k = h[i].w; float wave = exp(-pow((d-k*7.)*1.4,2.)); v += (wave*(.35+line)+exp(-d*1.5)*.9)*max(0.,1.-k*1.35); }
        v *= .85+.15*sin(t*2.+q.x*.6); if (v < .012) discard; gl_FragColor = vec4(c, min(v,1.)*(1.-smoothstep(2.4,3.,w.y))); }` });
  const w = new T.Mesh(g, m); w.renderOrder = 6; w.frustumCulled = false; w.u = m.uniforms; w.n = 0; return w; };

/* ---- what each Flow's field power looks like. Two flat shapes do nearly all of it: a mark on the grass round a player, and a band from one place to another ---- */
/* the marks. size = how far they reach, in metres */
const ZONES = { dash: 1.5, seer: 1.5, icefield: 4.8, wilddribble: 1.7, fade: 1.8, goldtouch: 1.6, hunt: 1.7, burnthrough: 1.7, court: 1.35, lightsout: 1.9, kneel: 3.6, bend: 4.4 }, KIND = Object.keys(ZONES);
const zoneMat = (trick, id) => { const c = ST.flow[id].c; return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, defines: { KIND: KIND.indexOf(trick) }, uniforms: { t: { value: 0 }, a: { value: 0 }, uN: { value: ST.fx.noise() }, c: { value: new T.Color(c[0]) }, c2: { value: new T.Color(c[1]) }, c3: { value: new T.Color(c[2]) } },
  vertexShader: 'varying vec2 q; void main(){ q = uv*2.-1.; vec4 p = vec4(position,1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix*p;\n#endif\n gl_Position = projectionMatrix*modelViewMatrix*p; }',
  fragmentShader: `varying vec2 q; uniform float t, a; uniform vec3 c, c2, c3; uniform sampler2D uN; const vec3 INK = vec3(.05,.03,.09); const float TAU = 6.2831853;
   float hit(float d, float w){ float e = fwidth(d)*1.2; return 1.-smoothstep(w,w+e,abs(d)); } float in_(float d){ float e = fwidth(d)*1.2; return smoothstep(-e,e,d); }
   float tri(float x){ return abs(fract(x)-.5)*2.; }
   void main(){ float r = length(q), g = atan(q.y,q.x), k = g/TAU+.5, o = 0.; vec3 col = c; if (r > 1.) discard;
   #if KIND == 0
     /* speed: three arcs chasing each other round your feet */
     float s = fract(k*3.+t*1.6), w = .13*s; float arc = in_(w-abs(r-.72)); o = arc*step(.12,s); col = mix(c, c3, in_(w*.45-abs(r-.72))); o = max(o, hit(r-.93,.018)*.8);
   #elif KIND == 1
     /* vision: a wide open eye that never blinks */
     vec2 z = q*1.12; float lid = .5*(1.-z.x*z.x)-abs(z.y); float line = hit(lid,.05)*step(abs(z.x),1.), iris = in_(.34-r), pup = in_(.15-r); o = max(line, iris*.9); col = mix(c, INK, pup); col = mix(col, vec3(1.), max(line, hit(r-.34,.03))); float d = hit(r-.93,.025)*step(.45,fract(k*24.+t*.4)); o = max(o,d); if (d > .5) col = vec3(1.);
   #elif KIND == 2
     /* frost: a frozen pond with cracks and a jagged rim */
     float rim = .90+.055*tri(k*17.)+.035*tri(k*41.+.3); float n = texture2D(uN,q*.55).b, m = texture2D(uN,q*.21+.3).r; float ice = in_(rim-r); float crack = 1.-smoothstep(.0,.10,abs(n-.42)); col = mix(vec3(.20,.52,.80), vec3(.42,.76,.95), step(.5,m)); col = mix(col, vec3(1.), crack*.85); col = mix(col, vec3(.28,.62,.86), hit(r-rim+.045,.022)); float gl = step(.965,fract((q.x+q.y)*.8-t*.16)); col = mix(col, vec3(1.), gl*.8); o = ice*(.88-.14*(1.-r)); if (r > rim-.02) { col = vec3(1.); o = in_(rim-r); }
   #elif KIND == 3
     /* monster: a puddle of slime that won't keep still */
     float n = texture2D(uN,vec2(k*2.,t*.07)).r; float R = .70+.16*sin(g*5.+t*3.)*.6+.12*n; float e = R-r; o = in_(e)*.86; col = mix(c, c2, in_(.07-e)); vec2 b1 = q-vec2(cos(t*1.3),sin(t*1.7))*.38; col = mix(col, c3, in_(.13-length(b1))); vec2 b2 = q-vec2(cos(t*.9+2.),sin(t*1.1+4.))*.5; col = mix(col, c3, in_(.08-length(b2)));
   #elif KIND == 4
     /* phantom: drifting mist */
     float n = texture2D(uN,q*.32+vec2(t*.06,-t*.04)).r, m = texture2D(uN,q*.6-vec2(t*.05,0.)).g; float v = smoothstep(1.,.35,r)*(n*.8+m*.5); o = step(.36,v)*.55+step(.52,v)*.25; col = mix(c2*1.6, c, step(.45,v)); col = mix(col, c3, step(.66,v));
   #elif KIND == 5
     /* golden: a sunburst medal */
     float ray = in_(.80+.16*tri(k*16.+t*.05)-r)*in_(r-.62); o = ray; col = mix(c, c2, step(.5,fract(k*16.+t*.05))); float rg = hit(r-.58,.035); o = max(o,rg); if (rg > .5) col = c2; o = max(o, in_(.56-r)*.18);
   #elif KIND == 6
     /* predator: a hunter's sight with claw points */
     float sp = fract(k*4.+t*.18), cl = in_(.26*(1.-abs(sp-.5)*5.)-(r-.55))*in_(r-.52)*step(abs(sp-.5),.2); float rg = hit(r-.92,.035)*step(.16,abs(sp-.5)); o = max(cl,rg); col = mix(c, c3, cl*step(r,.68));
   #elif KIND == 7
     /* inferno: a ring of flames */
     float n = texture2D(uN,vec2(k*4.,r*.7-t*.55)).r, h = .52+.44*n; float f = in_(h-r)*in_(r-.46); o = f; col = mix(c2, c, step(r,h-.07)); col = mix(col, c3, step(r,h-.19)); o = max(o, in_(.46-r)*.22);
   #elif KIND == 8
     /* royal: a crown's points all round, in gold on blue */
     float cr = in_(.72+.22*tri(k*8.+t*.03)-r)*in_(r-.60); o = cr; col = mix(c2, c, in_(.70+.16*tri(k*8.+t*.03)-r)*in_(r-.66)); float dt_ = in_(.045-length(vec2((fract(k*8.+t*.03)-.5)*r*.785,r-.90))); o = max(o,dt_); if (dt_ > .5) col = c2;
   #elif KIND == 9
     /* eclipse: a black sun lying on the grass */
     float n = texture2D(uN,vec2(k*3.,t*.05)).r; float R = .56, co = in_(R+.10+.30*n-r); float disc = in_(R-r); o = max(co*.92,disc); col = mix(c, c3, in_(R+.07-r)); col = mix(col, INK, disc);
   #elif KIND == 10
     /* emperor: blades pointing outwards, and a wave of command rolling out over the grass */
     float sp = abs(fract(k*12.)-.5); float bl = in_((.98-r)*.42-sp*.62)*in_(r-.72); float wv = fract(t*.75), w2 = fract(t*.75+.5); o = bl; col = mix(c, c2, in_((.93-r)*.42-sp*.95)); float rg = hit(r-.70,.012); o = max(o,rg); if (rg > .5) col = c3; float W = hit(r-wv*.7,.022)*(1.-wv)+hit(r-w2*.7,.022)*(1.-w2); o = max(o,W*.8); if (W > .3) col = c2; o = max(o, .10*in_(.7-r));
   #else
     /* cosmic: a slow whirlpool of stars with a clock's ticks round it */
     float sw = .5+.5*sin(g*2.+log(r+.05)*5.+t*.9); float n = texture2D(uN,q*.4+t*.01).r; o = smoothstep(1.,.45,r)*(.30+.5*smoothstep(.30,.62,sw*(.6+.6*n))); col = mix(c, c2, smoothstep(.3,.7,texture2D(uN,vec2(k,r*.5-t*.03)).g)); float tk = in_(.028-abs((fract(k*12.)-.5)*r*.52))*in_(r-.86)*in_(.96-r); float hd = in_(.022-abs(q.x*sin(-t*.5)-q.y*cos(-t*.5)))*step(0.,q.x*cos(-t*.5)+q.y*sin(-t*.5))*in_(.80-r); o = max(o,max(tk,hd)*.9); if (max(tk,hd) > .5) col = vec3(1.); vec2 st = fract(q*7.)-.5; float z = in_(.06-length(st))*step(.62,texture2D(uN,floor(q*7.)*.137).b); o = max(o,z*(1.-r)); if (z > .5) col = vec3(1.);
   #endif
     o *= a; if (o < .01) discard; gl_FragColor = vec4(col, o);
   #include <colorspace_fragment>
   }` }); };
const flat = () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const zone = (trick, id, small = 1) => { const n = trick === 'court' ? G.S.N : 0, m = zoneMat(trick, id), z = n ? new T.InstancedMesh(flat(), m, n) : new T.Mesh(flat(), m); z.u = m.uniforms; z.trick = trick; z.R = ZONES[trick] * small; z.position.y = n ? 0 : trick === 'icefield' ? .018 : .022; z.renderOrder = 1; z.frustumCulled = false; if (!n) z.scale.setScalar(z.R); G.scene.add(z); return z; };
/* the bands: 0 = the perfect pass, 1 = a golden arc into the corner, 2 = a burst of speed, 3 = burnt grass, 4 = claws, 5 = a pass that's on its way */
const bandGeo = () => { const g = new T.PlaneGeometry(1, 2, 28, 1); g.translate(.5, 0, 0); return g; };
const band = (kind, w, colors) => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, defines: { KIND: kind }, uniforms: { t: { value: 0 }, a: { value: 0 }, p: { value: 0 }, w: { value: w }, h: { value: 0 }, A: { value: V() }, B: { value: V() }, uN: { value: ST.fx.noise() }, c: { value: new T.Color(colors[0]) }, c2: { value: new T.Color(colors[1]) }, c3: { value: new T.Color(colors[2]) } },
  vertexShader: 'varying vec2 q; varying float L; uniform float w, h; uniform vec3 A, B; void main(){ vec3 d = B-A; L = length(d.xz)+.001; vec3 s = vec3(d.z,0.,-d.x)/L; float u = position.x; q = vec2(u,position.y); vec3 p = mix(A,B,u)+s*position.y*w; p.y += h*4.*u*(1.-u); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }',
  fragmentShader: `varying vec2 q; varying float L; uniform float t, a, p, w; uniform vec3 c, c2, c3; uniform sampler2D uN;
   float in_(float d){ float e = fwidth(d)*1.2; return smoothstep(-e,e,d); }
   void main(){ float u = q.x, v = q.y, o = 0.; vec3 col = c;
   #if KIND == 0 || KIND == 5
     float m = u*L/(w*2.6)-t*2.4, f = fract(m-abs(v)*.42); float ch = step(f,.42)*in_(.78-abs(v)); float ed = in_(abs(v)-.82); o = max(max(ch, ed), .62); col = ch > .5 ? vec3(1.) : c; if (ed > .5) col = c2; o *= smoothstep(0.,.06,u)*smoothstep(1.,.94,u);
   #elif KIND == 1
     float d = in_(.5-abs(v)); float sp = smoothstep(.12,0.,abs(fract(u*1.2-t*.9)-.5)); o = max(d*.95, smoothstep(1.,.3,abs(v))*.35); col = mix(c, c2, max(d*.4, sp)); o *= smoothstep(0.,.08,u);
   #elif KIND == 2
     float n = texture2D(uN,vec2(u*.35+p*.8,v*1.9)).r; float body = in_((1.-abs(v))*(.25+u)-.12); float ln = step(.44,n); o = body*ln*(1.-p)*smoothstep(0.,.3,u); col = mix(c, c3, step(.62,n)); 
   #elif KIND == 3
     float n = texture2D(uN,vec2(u*L*.16,v*.35-t*.5)).r, m = texture2D(uN,vec2(u*L*.09,v*.5)).g; float e = 1.-abs(v)-.35*m; float on = step(0.,p*3.2-u); float fire = in_(e-.25-.5*p)*step(.42+p*.35,n); o = on*max(in_(e-.12)*.62*(1.-p*p), fire); col = mix(vec3(.10,.05,.04), mix(c2,c3,step(.6+p*.2,n)), fire);
   #else
     float s = v*1.5, z = abs(fract(s+.5)-.5); float k = min(1.,p*3.); float len = step(u,k); o = in_(.24*sin(min(u/max(k,.01),1.)*3.1416)-z)*len*(1.-smoothstep(.45,1.,p)); col = mix(c, vec3(1.), in_(.10*sin(u*3.1416)-z)*.8);
   #endif
     o *= a; if (o < .01) discard; gl_FragColor = vec4(col, o);
   #include <colorspace_fragment>
   }` }); const b = new T.Mesh(bandGeo(), m); b.u = m.uniforms; b.renderOrder = kind === 1 || kind === 4 ? 9 : 2; b.frustumCulled = false; b.visible = false; b.left = 0; b.len = 1; G.scene.add(b); return b; };
/* plays a band once: from, to, seconds */
const flash = (b, ax, az, bx, bz, secs, y = .035) => { b.u.A.value.set(ax, y, az); b.u.B.value.set(bx, y, bz); b.left = b.len = secs; b.u.p.value = 0; b.u.a.value = 1; b.visible = true; };
/* whoever has lost sight of the ball: a big wobbling question mark each */
const huhs = n => { const tx = L.canvasTexture(96, 96, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 82px "Dela Gothic One","Arial Black",sans-serif'; x.lineJoin = 'round'; x.lineWidth = 15; x.strokeStyle = '#120a1c'; x.strokeText('?', 48, 52); x.fillStyle = '#ff5a3a'; x.fillText('?', 48, 52); }); const m = new T.InstancedMesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: false }), n); m.frustumCulled = false; m.renderOrder = 19; m.visible = false; G.scene.add(m); return m; };

/* everything a trick needs is made once, the first time it's needed. side 0 = yours, 1 = the rival star's (smaller, so you can keep clear of it) */
const showPower = (side, trick, id) => { const w = G.pow[side]; if (!w.zone) { w.zone = zone(trick, id, side && !G.link && (trick === 'icefield' || trick === 'kneel') ? .6 : 1); const c = ST.flow[id].c; if (trick === 'seer') w.lane = band(0, .46, [c[2], '#ffffff', c[1]]); if (trick === 'seer' || trick === 'court') w.way = band(5, .3, trick === 'seer' ? [c[2], '#ffffff', c[1]] : [c[0], c[1], c[2]]); if (trick === 'goldtouch') { w.arc = band(1, .09, c); w.spot = K.sight(0, 1.5, c[0]); G.scene.add(w.spot); } if (trick === 'dash') w.streaks = [0, 1, 2].map(() => band(2, .85, c)); if (trick === 'burnthrough') w.scorch = [0, 1].map(() => band(3, .55, c)); if (trick === 'hunt') { w.claw = band(4, .75, c); w.lock = K.sight(3, 2.2, c[0]); G.scene.add(w.lock); } if (trick === 'lightsout') w.huh = huhs(G.S.N); } w.on = true; w.trick = trick; w.id = id; if (trick === 'wilddribble' || trick === 'bend') w.ball = true; };
const hidePower = side => { const w = G.pow[side]; w.on = false; for (const k of ['lane', 'way', 'arc', 'spot', 'lock', 'huh']) if (w[k]) w[k].visible = false; };
const allPower = w => [w.zone, w.lane, w.way, w.arc, w.spot, w.claw, w.lock, w.huh, ...(w.streaks || []), ...(w.scorch || [])].filter(Boolean);
/* Phantom Flow: this player is made of smoke. The see-through switch is thrown when the match loads, so nothing stutters later */
const smokeReady = a => { const l = []; a.root.traverse(x => { if (x.isMesh && x.name !== 'shadow' && x.name !== 'ink' && x.material && !Array.isArray(x.material)) { x.material.transparent = true; l.push(x.material); } }); a.smoky = l; a.inky = []; a.root.traverse(x => { if (x.name === 'ink') a.inky.push(x); }); };
const smoke = (a, on) => { if (!a.smoky || a.gone === on) return; a.gone = on; for (const m of a.smoky) { m.opacity = on ? .38 : 1; if (m.color) { if (!m.was) m.was = m.color.clone(); on ? m.color.set('#9a78ff') : m.color.copy(m.was); } } for (const x of a.inky) x.visible = !on; };

/* every frame, while a Flow is on */
const mz = new T.Matrix4();
const powers = dt => { const S = G.S, live = S.state !== 'goal' && G.phase === 'play', me = G.players[S.ctl].a.root.position, foe = G.players[foeStar()].a.root.position, B = G.ball.position;
  for (let side = 0; side < 2; side++) { const w = G.pow[side]; if (!w.zone) continue; const z = w.zone, u = z.u, c = side ? foe : me, want = w.on && live ? 1 : 0; u.t.value += E().reduced ? dt * .5 : dt; u.a.value += (want - u.a.value) * Math.min(1, dt * 9); z.visible = u.a.value > .02;
    if (z.visible) { if (z.isInstancedMesh) { for (let i = 0; i < S.N; i++) { const p = G.players[side * S.N + i].a.root.position, k = z.R * (!side && i === S.ctl ? 1.25 : 1); z.setMatrixAt(i, mz.makeScale(k, 1, k).setPosition(p.x, .022, p.z)); } z.instanceMatrix.needsUpdate = true; } else { z.position.x = c.x; z.position.z = c.z; const k = z.R * (.6 + .4 * u.a.value); z.scale.setScalar(k); } }
    for (const l of [w.streaks, w.scorch]) if (l) for (const b of l) fade(b, dt); if (w.claw) fade(w.claw, dt); if (!w.on || !live) { for (const k of ['lane', 'way', 'arc', 'spot', 'lock', 'huh']) if (w[k]) w[k].visible = false; continue; }
    const mine = !side && S.ball.owner === S.players[S.ctl];
    if (w.lane) { const m = mine && G.mate >= 0 ? G.players[G.mate].a.root.position : null; w.lane.visible = !!m; if (m) { line(w.lane, B.x, B.z, m.x, m.z); w.lane.u.t.value += dt; w.lane.u.a.value = .9; } }
    if (w.way) { const b = S.ball, on = b.to && b.safe && !b.owner; w.way.visible = !!on; if (on) { const m = G.players[b.to.n].a.root.position; line(w.way, B.x, B.z, m.x, m.z); w.way.u.t.value += dt * 2; w.way.u.a.value = .8; } }
    if (w.arc) { const on = mine && me.z < 2; w.arc.visible = w.spot.visible = on; if (on) { const x = S.aimX(), y = S.aimY(S.charge >= 0 ? S.charge : .5), z1 = -HL + .1; w.arc.u.A.value.copy(B); w.arc.u.B.value.set(x, y, z1); w.arc.u.h.value = .5 + hyp(x - B.x, z1 - B.z) * .06; w.arc.u.t.value += dt; w.arc.u.a.value = .95; w.arc.u.w.value = .05 + hyp(B.z - z1, 0) * .004; w.spot.position.set(x, y, z1); w.spot.u.t.value += dt; w.spot.u.p.value = Math.max(0, S.charge); } }
    if (w.lock) { const on = !side && S.canPounce(); w.lock.visible = on; if (on) { const o = S.ball.owner ? G.players[S.ball.owner.n].a.root.position : B; w.lock.position.set(o.x, S.ball.owner ? 1 : B.y + .1, o.z); w.lock.quaternion.copy(M.camera.quaternion); w.lock.u.t.value += dt; } }
    if (w.huh) { const h = w.huh; h.visible = true; for (let i = 0; i < S.N; i++) { const j = side ? i : S.N + i, p = G.players[j].a, q = p.root.position, near = S.ball.owner === S.players[j] || side && i === S.ctl; mz.makeRotationFromQuaternion(M.camera.quaternion); const k = near ? .001 : 1 + .12 * Math.sin(u.t.value * 4 + i * 1.7); tmp.set(k, k, k); mz.scale(tmp).setPosition(q.x, p.height + .62 + .1 * Math.sin(u.t.value * 3 + i), q.z); h.setMatrixAt(i, mz); } h.instanceMatrix.needsUpdate = true; } } };
const swish = dt => { const w = G.swish; if (w.left <= 0) return; w.left -= dt; const f = clamp(1 - w.left / .55, 0, 1); w.visible = w.left > 0; w.position.x = w.who.position.x; w.position.z = w.who.position.z; w.scale.setScalar(.9 + 1.1 * smooth(f * 1.4)); w.u.t.value += dt * 2.4; w.u.a.value = Math.min(1, (1 - f) * 2.4); };      // the whirl round somebody doing a bit of skill
const line = (b, ax, az, bx, bz) => { b.u.A.value.set(ax, .035, az); b.u.B.value.set(bx, .035, bz); };
const fade = (b, dt) => { if (b.left <= 0) return; b.left -= dt; b.u.t.value += dt; b.u.p.value = clamp(1 - b.left / b.len, 0, 1); if (b.left <= 0) b.visible = false; };

/* ---- who plays. Aliens or humans on your side, whichever you play for: your captain, then the best others you own, then friends who haven't joined you yet. The rivals bring the line-up you chose to play against (ST.lineup), and nobody is in two teams ---- */
const FRIENDS = ['zoom', 'rookie', 'boomer', 'taj', 'fizz', 'hana', 'pebble', 'griff', 'moss', 'suki'];
const teams = rival => { const me = K.me(), us = ST.save && ST.save.sides ? ST.save.sides().us : ST.alien[me.alien].kind || 'alien', n = 4, all = ST.PLAYERS.map(a => a.id), kind = k => id => ST.alien[id] && (ST.alien[id].own || ST.alien[id].kind === k) && !ST.alien[id].robot;       // the one you made plays for either side
  const own = (ST.save && ST.save.get ? Object.keys(ST.save.get().aliens || {}) : []).filter(kind(us)).sort((a, b) => ST.rarity[ST.alien[b].rarity].i - ST.rarity[ST.alien[a].rarity].i), theirs = rival.squad;
  const fill = (out, pools, k, not) => { for (const pool of pools) for (const id of pool) if (out.length < n && kind(k)(id) && !out.includes(id) && !not.includes(id)) out.push(id); return out; };
  const mine = fill([me.alien], [own, FRIENDS, all], us, rival.friend ? [] : theirs); if (rival.friend) return [mine, theirs];
  /* if you ARE their star, somebody else has to stand in for them */ return [mine, fill(theirs.filter(id => !mine.includes(id)), [FRIENDS, all], rival.kind, mine)]; };

M.resize = (w, h) => { if (!M.camera) return; const a = w / h; M.camera.fov = a < 1 ? 50 : 42; M.camera.updateProjectionMatrix(); if (G) { G.half = Math.tan(M.camera.fov * Math.PI / 360) * a; G.dist = a < 1 ? clamp(4.55 / G.half, 16, 23) : 15; G.low = a > 1 ? -1.6 : h < 700 ? 2.2 : 0; } };

/** your side, for a friend's phone: who plays, the numbers they play with, and your Flow. The player you made yourself never leaves this phone: somebody else stands in */
const numbers = (me, f) => ST.rules.stats({ alien: me.alien, stars: me.stars, flowStars: me.flowStars, flow: f, phase: 'field' });
M.mySide = () => { const me = K.me(), ids = teams({ squad: [], friend: true })[0], sub = FRIENDS.concat(ST.PLAYERS.map(a => a.id)).find(id => !ids.includes(id) && !ST.alien[id].robot); return { ids: ids.map(id => ST.alien[id].own ? sub : id), flow: me.flow, goalie: K.goalie(), stats: numbers(me, null), flowStats: numbers(me, me.flow) }; };
M.enter = (o = {}) => { const rival = K.rival(o.rival), me = K.me(), scene = M.scene = new T.Scene(), camera = M.camera = new T.PerspectiveCamera(50, E().w / E().h, .3, 260), num = f => numbers(me, f), ids = teams(rival);
  const S = (o.link ? o.link.match : ST.matchSim)({ friend: o.friend, level: rival.level, stats: num(null), flowStats: num(me.flow), flow: me.flow, rivalFlow: rival.flow, ids: ids[0].concat(ids[1]), time: o.time || 120, rnd: o.rnd || Math.random }), n = S.N;
  G = { S, link: o.link || null, go: !o.link, mine: false, theirs: false, rival, info: me, ids, scene, phase: 'intro', t: 0, paused: false, players: [], bots: [], wipes: [], late: [], trail: null, aura: null, foeAura: null, auraOf: -1, foeOf: -1, stick: null, cam: [0, 9, -2, 0, 1, -17], dist: 24, half: .22, low: 0, lead: 0, jolt: 0, mate: -1, mateT: 0, side: 0, shown: '', label: '', small: '', hintT: 0, moved: 0, left: false, pow: [{ on: false }, { on: false }], radarT: 0, near: 1, flip: 0 };
  L.light(scene); G.stadium = ST.makeStadium('match', { rival }); scene.add(G.stadium.group); G.ball = L.ball(); scene.add(G.ball);
  ids.forEach((l, t) => l.forEach((id, i) => { const a = ST.makePlayer(id, { kit: t ? rival.kit : K.kit(), num: [7, 10, 4, 2][i] + t, low: true }); scene.add(a.root); G.players.push({ a, id, st: 'run', x: 0, z: 0, hop: 0, spin: 0, spinT: 0, tilt: 0 }); }));
  if (S.trick === 'fade') for (let i = 0; i < n; i++) smokeReady(G.players[i].a); if (o.link && S.foeTrick === 'fade') for (let i = n; i < n * 2; i++) smokeReady(G.players[i].a);
  for (const t of [0, 1]) { const kind = t ? rival.goalie : K.goalie(), r = ST.makeKeeper(kind, t ? rival.robot : ST.NANA.robot, { low: true }); r.zaps = kind === 'alien'; r.zapColor = (t ? rival.robot : ST.NANA.robot).glow; r.home = (t ? -1 : 1) * (HL - .55); r.kb = 0; r.root.position.z = r.home; r.root.rotation.y = t ? 0 : Math.PI; r.idle(); scene.add(r.root); G.bots.push(r); }
  G.ring = K.sight(6, 1.9, '#ffe14a'); G.ring.rotation.x = -Math.PI / 2; G.ring.position.y = .03; G.ring.visible = true; G.mark = K.sight(0, 1.9, '#ffe14a'); G.chev = K.sight(7, .85, '#ffe14a'); G.way = K.sight(8, 1.15, '#ffe14a'); G.way.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); G.way.position.y = .035; G.loose = K.sight(6, 1.25, '#ffffff'); G.loose.rotation.x = -Math.PI / 2; G.loose.position.y = .026; G.ball.scale.setScalar(BIG); scene.add(G.ring, G.mark, G.way, G.loose, G.chev, G.walls = buildWalls(rival.robot.glow === '#ffffff' ? '#9ad8ff' : '#58b8ff'));
  /* a flat disc under each teammate and rival, so sides are clear even when kits look alike */ G.foeDot = foeColor(rival.kit); { const h = {}; new T.Color(G.foeDot).getHSL(h, T.SRGBColorSpace); G.mateDot = h.h > .45 && h.h < .64 ? '#ff8ae0' : '#5af0ff'; }      // who PASS would find: blue, or pink against a team in blue
  G.discs = new T.InstancedMesh(new T.RingGeometry(.42, .54, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false }), n * 2); G.discs.frustumCulled = false; G.discs.renderOrder = 2; const c = new T.Color(); for (let i = 0; i < n * 2; i++) G.discs.setColorAt(i, c.set(i < n ? '#ffffff' : G.foeDot)); scene.add(G.discs);
  ST.fx && ST.fx.use && ST.fx.use(scene, camera); G.swish = zone('dash', 'golden'); G.swish.left = 0; G.swish.u.c3.value.set('#ffffff'); G.swish.visible = false; if (S.trick) showPower(0, S.trick, me.flow); if (S.foeTrick) showPower(1, S.foeTrick, rival.flow); hudUp(); M.resize(E().w, E().h); place(); G.bots.forEach(b => b.mood('alert')); K.music('game'); K.crowd(.5); G.stadium.excite && G.stadium.excite(.5);
  say('KICK OFF!', { size: 'mid', secs: 1.7, sub: rival.friend ? `v ${rival.name}` : K.fixture() || `v ${rival.name}` }); K.warm(scene, camera, [me.flow, rival.flow]); hidePower(0); hidePower(1); if (o.link) { const g = G; o.link.both('loaded').then(() => { if (G === g) G.go = true; }); } };

const hudUp = () => { document.body.classList.add('match'); document.body.classList.toggle('lefty', !!K.prefs().left); const hud = G.hud = {}, s = el('div', 'score live'), side = (name, color) => { const d = el('div', '', s), chip = el('span', 'chip', d); chip.style.setProperty('--c', color); el('span', '', d, name); return el('em', '', d, '0'); };
  hud.me = side(ST.NANA.short, '#fff'); hud.clock = el('div', 'clock', s); hud.time = el('span', '', hud.clock, '2:00'); hud.them = side(G.rival.short, G.rival.kit.shirt);
  /* the little map: you are the yellow dot, your team white, theirs in their own colour */
  const map = hud.map = el('canvas', 'radar'); map.width = 144; map.height = 220; map.setAttribute('aria-hidden', 'true'); G.map = map.getContext('2d'); 
  hud.shout = el('div', 'shouts'); hud.hint = el('div', 'hint tip'); hud.arrow = el('div', 'arrow'); hud.stick = el('div', 'stick'); hud.nub = el('i', '', hud.stick);
  const pads = hud.pads = el('div', 'pads'); hud.pass = el('button', 'pad small', pads); hud.passT = el('span', '', hud.pass, 'PASS'); hud.main = el('button', 'pad main', pads); hud.mainT = el('span', '', hud.main, 'SHOOT');
  hold(hud.main, () => { if (live()) G.S.press(); }, () => live() && G.S.release(), () => G && G.S.cancelPress()); hold(hud.pass, () => { if (live()) G.S.pass(); });
  hud.foot = el('div', 'foot'); hud.flow = K.flowStrip(hud.foot, G.info.flow, awaken); hud.pause = K.pause({ onPause() { G.mine = G.paused = true; dropFingers(); if (G.link) G.link.send({ k: 'pause', on: true }); }, onResume() { G.mine = false; G.paused = G.theirs; if (G.link) G.link.send({ k: 'pause', on: false }); }, onLeave() { if (G.link) G.link.close(); if (G.phase === 'end' && G.S.score[0] !== G.S.score[1]) { leave(); return; } ST.ui && ST.ui.home ? ST.ui.home() : ST.start && ST.start(); }, hand() { document.body.classList.toggle('lefty', !!K.prefs().left); } }); };
/* a rival colour that shows up on the dark map and on the grass */
const readable = c => { const x = new T.Color(c), h = {}; x.getHSL(h, T.SRGBColorSpace); return '#' + x.setHSL(h.h, h.s, Math.max(.62, h.l), T.SRGBColorSpace).getHexString(); }, green = c => { const h = {}; new T.Color(c).getHSL(h, T.SRGBColorSpace); return h.s > .2 && h.h > .22 && h.h < .45; }, foeColor = k => readable(green(k.shirt) ? k.stripe : k.shirt);
/* a button that knows which finger is on it, so the other thumb can do something else at the same time */
const hold = (b, down, up, cancel) => { let id = null; const end = (e, f) => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); f && f(); }; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch (x) {} b.classList.add('down'); down(); }); b.addEventListener('pointerup', e => end(e, up)); b.addEventListener('pointercancel', e => end(e, cancel)); b.addEventListener('lostpointercapture', e => end(e, cancel)); b.addEventListener('contextmenu', e => e.preventDefault()); b.letGo = () => { id = null; b.classList.remove('down'); }; };

M.exit = () => { if (!G) return; if (G.film) ST.film.bars(false); stopAura(); foeDim(); G.trail && G.trail.stop(); if (G.cine && G.cine.skip) G.cine.skip(); K.stopLoop(); ST.fx && ST.fx.weather && ST.fx.weather(null); for (const p of G.players) { p.a.root.removeFromParent(); p.a.dispose(); } for (const r of G.bots) { r.root.removeFromParent(); r.dispose(); } G.stadium.group.removeFromParent(); G.stadium.dispose(); for (const x of [G.ball, G.ring, G.chev, G.way, G.loose, G.mark, G.walls, G.discs, G.swish, ...allPower(G.pow[0]), ...allPower(G.pow[1])]) K.dispose(x); G.hud.map.width = G.hud.map.height = 0; document.body.classList.remove('match', 'lefty'); E().scale = 1; G = null; M.scene = M.camera = null; };

/** the friend has stopped the match for a moment, or goes on */
M.linkPause = on => { if (!G || !G.link) return; G.theirs = !!on; G.paused = G.mine || G.theirs; if (on) { dropFingers(); say('ONE MOMENT', { size: 'mid', secs: 9e9, sub: 'Your friend has stopped the match' }); } else if (G.hud.shout.now) { G.hud.shout.now.remove(); G.hud.shout.now = null; } };
const live = () => G && !G.paused && G.phase === 'play', say = (t, o) => K.banner(G.hud.shout, t, o), tip = t => K.hint(G.hud.hint, t), burst = (v, k, o) => ST.fx && ST.fx.burst && ST.fx.burst(v, k, o);
const dropFingers = () => { if (!G) return; G.stick = null; G.S.stick.x = G.S.stick.z = 0; G.S.cancelPress(); G.hud.stick.classList.remove('on'); G.hud.main.letGo(); G.hud.pass.letGo(); };
/* puts everybody where the match says they are, for a kick-off */
const place = () => { const S = G.S; S.players.forEach((p, i) => { const v = G.players[i]; v.st = 'run'; v.a.root.visible = true; v.hop = v.spin = v.spinT = v.tilt = 0; v.a.root.position.set(p.x, 0, p.z); v.a.root.rotation.set(0, p.face, 0); v.a.play('ready'); v.a.face('focus'); }); G.star = null; for (const r of G.bots) { r.reset(); r.idle(); r.mood('alert'); r.kb = 0; r.root.position.x = 0; r.root.position.z = r.home; } };
const stopAura = () => { if (G.aura) { G.aura.stop(); G.aura = null; } if (G.run) { G.run.stop(); G.run = null; } if (G.auraOf >= 0) { G.players[G.auraOf].a.flow(null); smoke(G.players[G.auraOf].a, false); } G.auraOf = -1; };
/* the Flow glow goes with whoever you are controlling */
const auraTo = i => { if (G.auraOf === i) return; stopAura(); const a = G.players[i].a, id = G.info.flow; a.flow(id); if (G.S.trick === 'fade') smoke(a, true); if (ST.fx) { G.aura = ST.fx.aura(a, id, { power: .9 }); G.run = ST.fx.trail(a.root, id, { kind: 'run' }); } G.auraOf = i; };
const wipe = fn => { const w = K.wipe(() => G && fn()); if (w) G.wipes.push(w); };
/* the first two times, say what the power does, in a few words */
const POWER = { dash: 'Every touch is\na burst of speed!', seer: 'Follow the light\nand press PASS!', icefield: 'Rivals slip\non your ice!', wilddribble: 'Tackles bounce\nright off you!', fade: 'Run straight\nthrough them!', goldtouch: 'Every shot\nhits the corner!', hunt: 'POUNCE on the ball\nfrom far away!', burnthrough: 'Shoot! Nothing\ncan stop it!', court: 'Your whole team\nis awake!', lightsout: 'They can’t\nsee you!', kneel: 'Get close and\nthey kneel!', bend: 'Everyone else is\nin slow motion!' };
const BEWARE = { dash: 'Too fast to chase. Block the way!', icefield: 'Keep off the ice!', wilddribble: 'Tackles might bounce off!', burnthrough: 'Red hot shots! Stay close!', lightsout: 'Watch for the black sun!', kneel: 'Don’t get too close!' };

/* two phones: nobody's clock stops, so there is no film, only the name of the Flow and its power */
const wake = () => { const id = G.info.flow, t = G.S.trick, f = ST.flow[id]; K.learn('awaken'); auraTo(G.S.ctl); ST.fx && ST.fx.weather && ST.fx.weather(id); K.flowSound(id, 'awaken'); K.flowSound(id, 'loop'); if (t) { showPower(0, t, id); if (t === 'court') for (let i = 0; i < G.S.N; i++) G.players[i].a.flow(id); } burst(tmp.copy(G.players[G.S.ctl].a.root.position).setY(1), 'shot', { flow: id, scale: 1.3 }); E().shake(.2); say(f.name.toUpperCase(), { size: 'mid', secs: 1.7, color: K.ink2(id)[0], color2: K.ink2(id)[1], sub: t ? POWER[t].replace('\n', ' ') : '' }); };
/* the rival's Flow glows on whoever has it: their star, or the player your friend is controlling */
const foeStar = () => G.S.seats[1] ? G.S.seats[1].ctl : G.S.N;
const foeGlow = () => { const i = foeStar(); if (G.foeOf === i) return; foeDim(); const a = G.players[i].a, id = G.rival.flow; a.flow(id); if (G.S.foeTrick === 'fade') smoke(a, true); G.foeAura = ST.fx ? ST.fx.aura(a, id, { power: .7 }) : null; G.foeOf = i; };
const foeDim = () => { if (G.foeAura) { G.foeAura.stop(); G.foeAura = null; } if (G.foeOf >= 0) { G.players[G.foeOf].a.flow(null); smoke(G.players[G.foeOf].a, false); } G.foeOf = -1; };
function awaken() { if (!live() || !G.S.awaken() || G.link) return; const id = G.info.flow, f = ST.flow[id], g = G, who = G.players[G.S.ctl].a; K.learn('awaken'); dropFingers(); G.phase = 'awaken'; G.woke = G.t; G.hud.foot.classList.add('away'); G.hud.pads.style.opacity = 0; G.hud.map.style.opacity = 0; G.hud.arrow.on = false; G.hud.arrow.classList.remove('on'); tip(null); if (G.hud.shout.now) { G.hud.shout.now.remove(); G.hud.shout.now = null; }
  G.ring.visible = G.chev.visible = G.way.visible = G.mark.visible = false; for (const w of G.pow) for (const x of allPower(w)) x.visible = false; G.swish.visible = false; G.swish.left = 0; G.stadium.goals[1].see(1);
  const done = () => { if (G !== g || G.phase !== 'awaken') return; G.cine = null; G.phase = 'play'; G.hud.foot.classList.remove('away'); G.hud.pads.style.opacity = G.hud.map.style.opacity = ''; auraTo(G.S.ctl); G.players[G.S.ctl].a.play('ready'); ST.fx && ST.fx.weather && ST.fx.weather(id); K.flowSound(id, 'loop'); const t = G.S.trick; if (t) { showPower(0, t, id); if (t === 'court') for (let i = 0; i < G.S.N; i++) G.players[i].a.flow(id); say(POWER[t], { size: 'mid', secs: 1.7, color: K.ink2(id)[0], color2: K.ink2(id)[1] }).classList.add('words2'); } };
  if (ST.awaken) G.cine = ST.awaken({ who, flowId: id, scene: M.scene, camera: M.camera, short: true, onDone: done }); else { say(f.word, { color: f.c[0], color2: f.c[1] }); G.late.push({ t: .8, fn: done }); } }

/* ---- things that just happened in the match ---- */
const hitWall = e => { const w = G.walls, h = w.u.h.value[w.n = (w.n + 1) % 4]; h.set(e.x, e.y, e.z, 0); K.snd('zap', { v: clamp(e.v / 20, .15, .7), pitch: 1.3 }); };
const near = v => clamp(1.15 - hyp(v.x - G.S.ball.x, v.z - G.S.ball.z) / 14, .1, 1);
/* the power a side has running, and one of its pictures that isn't being used */
const pow = team => G.pow[team].on ? G.pow[team] : null, spare = l => l.find(b => b.left <= 0) || l[0];
const hue = (team, i = 0) => ST.flow[team ? G.rival.flow : G.info.flow].c[i];
/* with a friend, an awakening belongs to one of the two */
const whose = { awaken: ['wake', 'foeflow'], flowend: ['flowend', 'foeend'], full: ['full', ''], switch: ['switch', ''] };
const happen = e => { if (G.link && whose[e.type]) e = { ...e, type: whose[e.type][e.seat] }; const S = G.S, vis = e.p ? G.players[e.p.n] : null, n = S.N; switch (e.type) {
  case 'swing': vis.a.kick({ power: e.what === 'pass' ? .4 : Math.max(.5, e.power) }); break;
  case 'shot': { { const b = S.ball, far = HL - Math.abs(b.z), T = Math.abs(b.vz) > 1 ? far / Math.abs(b.vz) : 1; if (T < 1.6) K.whoa(Math.max(.3, T), .8); } const mine = e.p.team === 0, al = vis.a.data, id = mine ? G.info.flow : G.rival.flow, f = e.flow && id ? ST.flow[id] : null; K.snd(e.fire || f ? 'firekick' : 'kick'); setTrail(f ? id : e.fire ? al.shot.c : null, f || e.fire ? .3 : .15); burst(tmp.copy(G.ball.position), f ? 'shot' : e.fire ? 'fire' : 'kick', { flow: f && id, color: al.shot.c, scale: .9 }); if (mine) K.learn('shoot'); jolt(e.fire || f ? .9 : .4); if (mine && !f && !E().reduced && !G.link) E().slowmo(.05, e.fire ? .08 : .05);
    if (f) { K.flowSound(id, 'shot'); say(f.shot.toUpperCase(), { size: 'mid', color: K.ink2(f.id)[0], color2: K.ink2(f.id)[1], secs: 1, sub: al.name }).classList.add('low'); E().shake(.2); if (!E().reduced && !G.link) E().slowmo(.4, .3); const w = pow(e.p.team); if (w && w.scorch) { const s = S.ball.shot; if (s) flash(spare(w.scorch), S.ball.x, S.ball.z, s.tx, (mine ? -1 : 1) * HL, 2.6); } } else if (S.ball.shot && S.ball.shot.air) say(S.ball.shot.air === 'header' ? 'HEADER!' : 'VOLLEY!', { size: 'mid', secs: .9, color: '#ffe14a', color2: '#fff', sub: e.fire ? al.shot.name : al.name }).classList.add('low'); else if (e.fire) say(al.shot.name.toUpperCase(), { size: 'mid', color: al.shot.c, secs: .9, sub: mine ? null : al.name }).classList.add('low'); vis.a.face('shout'); break; }
  case 'pass': K.snd('kick', { v: .5 }); setTrail(e.safe ? e.p.team ? G.rival.flow : G.info.flow : null, .16); if (e.p.team === 0) { K.learn('pass'); if (e.cross) say('CROSS!', { size: 'mid', secs: .6, color: '#fff' }).classList.add('words2'); } break;
  case 'throw': K.snd('kick', { v: .35 }); setTrail(null); G.bots[e.k.team].idle(); break;
  case 'take': setTrail(null); ballGlow(); if (e.p.team === 0) { vis.a.face('focus'); if (e.mate) { K.snd('tick', { v: .5, pitch: 1 + Math.min(6, e.chain) * .12 }); burst(tmp.set(e.p.x, .06, e.p.z), 'dust', { scale: .5 }); } } break;
  case 'tackle': K.snd('step', { v: .8 * near(e.p) }); break;
  case 'pounce': { const w = pow(e.p.team); K.snd('stretch', { pitch: 1.3 }); K.flowSound(e.p.team ? G.rival.flow : G.info.flow, 'shot'); if (w && w.claw) flash(w.claw, e.p.x, e.p.z, S.ball.x, S.ball.z, .5, .5); jolt(.6); break; }
  case 'won': K.snd('tackle', { v: near(e.p) }); burst(tmp.set(e.p.x, .15, e.p.z), e.pounce ? 'shot' : 'dust', { scale: e.pounce ? .6 : .8, flow: e.pounce && (e.p.team ? G.rival.flow : G.info.flow) }); if (e.p.team === 0) { K.learn('tackle'); G.players[e.p.n].a.face('grin'); if (e.pounce) say('GOT IT!', { size: 'mid', secs: .6, color: hue(0), color2: '#fff' }); } break;
  case 'dodge': K.snd('miss', { v: .5 * near(e.p) }); burst(tmp.set(e.p.x, .1, e.p.z), 'dust', { scale: .5 }); break;
  case 'boing': K.snd('boing'); burst(tmp.set(e.p.x, .7, e.p.z), 'punch', { scale: .9, color: hue(e.from.team) }); burst(tmp.set(e.p.x, .1, e.p.z), 'dust', { scale: .8 }); if (e.from.team === 0) jolt(.3); break;
  case 'phase': if (e.what === 'fade') { K.snd('miss', { v: .7, pitch: .7 }); burst(tmp.set(e.by.x, .9, e.by.z), 'dust', { scale: 1.5, color: hue(e.p.team) }); } break;
  case 'dash': { const w = pow(e.p.team), l = hyp(e.p.vx, e.p.vz) || 1; K.snd('miss', { v: .45 * near(e.p), pitch: 1.5 }); if (w && w.streaks) { const b = spare(w.streaks); b.who = vis.a.root; flash(b, e.p.x - e.p.vx / l * 3.4, e.p.z - e.p.vz / l * 3.4, e.p.x, e.p.z, .55, .04); } burst(tmp.set(e.p.x, .1, e.p.z), 'dust', { scale: .7 }); break; }
  case 'slip': K.snd('miss', { v: .5, pitch: 1.4 }); burst(tmp.set(e.p.x, .15, e.p.z), 'stars', { scale: .45, color: '#dff6ff' }); break;
  case 'kneel': K.snd('catch', { v: .6, pitch: .6 }); burst(tmp.set(e.p.x, .05, e.p.z), 'stomp', { scale: .5, color: hue(e.from.team) }); break;
  case 'burned': K.snd('punch', { v: .7, pitch: .8 }); burst(tmp.set(e.p.x, .7, e.p.z), 'fire', { scale: .6, color: hue(1 - e.p.team) }); break;
  case 'knock': { const r = G.bots[e.k.team]; r.kb = 1; r.mood('dizzy'); K.snd('firekick', { v: .7, pitch: .8 }); burst(tmp.set(e.x, e.y, r.home), 'fire', { scale: 1.1, color: hue(1 - e.k.team) }); E().shake(.2); break; }
  case 'blind': K.snd('heartbeat', { v: .5 }); break;
  case 'skill': { const q = G.players[e.p.n]; q.spinT = q.spinL = .44; q.spinS = e.side; q.trick = G.flip ^= 1; K.snd('miss', { v: .5 * near(e.p), pitch: 1.7 }); burst(tmp.set(e.p.x, .5, e.p.z), 'stars', { scale: .8, color: e.p.team ? G.foeDot : '#ffe14a' }); G.swish.who = q.a.root; G.swish.left = .55; G.swish.u.c.value.set(e.p.team ? G.foeDot : '#ffe14a'); if (e.sold) { const o = G.players[e.on.n]; o.tilt = 1; o.a.face('shout'); burst(tmp.set(e.on.x, o.a.height + .2, e.on.z), 'stars', { scale: .35, color: '#ffffff' }); } if (e.p.team === 0) q.a.face('grin'); break; }
  case 'air': { const q = G.players[e.p.n]; if (e.what === 'header') { q.hop = 1; q.a.busy = true; q.a.play('header', { fade: .05 }); } else q.a.kick({ power: 1 }); burst(tmp.copy(G.ball.position), 'punch', { scale: .8 }); if (e.p.team === 0) { if (!E().reduced && !G.link) E().slowmo(.3, .22); } break; }
  case 'block': K.snd('punch', { v: .6 }); burst(tmp.copy(G.ball.position), 'punch', { scale: .7 }); setTrail(null); break;
  case 'bounce': if (e.v > 1.6) K.snd('kick', { v: clamp(e.v / 16, .05, .3), pitch: .7 }); break;
  case 'post': K.snd('post'); E().shake(.12); burst(tmp.copy(G.ball.position), 'kick', { scale: 1 }); K.crowd(.9); ST.sound && ST.sound.ooow && ST.sound.ooow(); say('OFF THE POST!', { size: 'mid', secs: .8, color: '#fff' }); break;
  case 'wall': hitWall(e); break;
  case 'net': G.stadium.goals[e.z < 0 ? 0 : 1].ripple(tmp.set(e.x, e.y, e.z), clamp(e.v / 14, .4, 1.5)); K.snd('net'); break;
  case 'dive': { if (e.k.team === 1 && !e.save) filmStart(e); const r = G.bots[e.k.team], z = r.home, off = e.x > e.k.x ? -.45 : .45; r.dive({ at: V(clamp(e.save ? e.x : e.x + off, -ST.GOAL.w / 2 - .3, ST.GOAL.w / 2 + .3), clamp(e.save ? e.y : e.y * .86, .3, ST.GOAL.h + .3), z + (e.k.team ? .15 : -.15)), time: Math.max(.12, e.time), result: e.save ? e.grab ? 'catch' : 'punch' : 'miss', side: e.x < e.k.x ? -1 : 1 }); K.snd('stretch', { v: .7 }); if (e.save && !e.grab && r.zaps && r.zap) { const id = S.ball.id, x = e.x, y = e.y; G.late.push({ t: Math.max(0, e.time - .1), fn: () => { if (G.S.ball.id === id) { r.zap(tmp.set(x, y, z), .5); K.snd('zap'); } } }); } break; }
  case 'catch': case 'gather': K.snd('catch'); if (e.type === 'catch') { saved(e); jolt(.8); burst(tmp.set(e.x, e.y, e.z), 'catch', { scale: 1.2 }); G.holdFrom = G.ball.position.clone(); } else { G.bots[e.k.team].dive({ at: V(S.ball.x, .4, e.k.z + (e.k.team ? .6 : -.6)), time: .15, result: 'catch', side: 1 }); G.holdFrom = G.ball.position.clone(); } G.holdT = 0; setTrail(null); break;
  case 'smother': K.snd('catch'); burst(tmp.set(S.ball.x, .2, S.ball.z), 'dust', { scale: 1 }); G.bots[e.k.team].dive({ at: V(S.ball.x, .35, S.ball.z), time: .16, result: 'catch', side: S.ball.x < e.k.x ? -1 : 1 }); G.holdFrom = G.ball.position.clone(); G.holdT = 0; setTrail(null); if (e.p.team === 0) say('CAUGHT!', { size: 'mid', secs: .8, color: '#dfe4ea' }); break;
  case 'punch': { const r = G.bots[e.k.team]; K.snd('punch'); burst(tmp.set(e.x, e.y, e.z), 'punch', { scale: 1.2 }); if (r.zaps) burst(tmp, 'zap', { color: r.zapColor, scale: 1.2 }); saved(e); setTrail(r.zaps ? r.zapColor : null, .12); E().shake(.14); jolt(.8); break; }
  case 'goal': goal(e); break;
  case 'full': K.snd('quest', { v: .7 }); break; case 'wake': wake(); break;
  case 'flowend': if (S.trick === 'court') for (let i = 0; i < n; i++) G.players[i].a.flow(null); stopAura(); hidePower(0); ballGlow(); ST.fx && ST.fx.weather && ST.fx.weather(S.foe.on > 0 && S.foeTrick === 'lightsout' ? G.rival.flow : null); K.stopLoop(); break;
  case 'foeflow': { const id = G.rival.flow, f = ST.flow[id], a = G.players[foeStar()].a; foeGlow(); showPower(1, S.foeTrick, id); if (S.foeTrick === 'lightsout' && S.flow.on <= 0) ST.fx && ST.fx.weather && ST.fx.weather(id); K.flowSound(id, 'awaken'); ballGlow(); say(f.name.toUpperCase(), { size: 'mid', color: K.ink2(f.id)[0], color2: K.ink2(f.id)[1], secs: 1.7, sub: BEWARE[S.foeTrick] || a.data.name + ' has awakened!' }); break; }
  case 'foeend': foeDim(); hidePower(1); ballGlow(); if (S.flow.on <= 0) ST.fx && ST.fx.weather && ST.fx.weather(null); break;
  case 'go': K.snd('whistle'); break;
  case 'end': over(); break; } };
const setTrail = (id, size) => { if (G.trail) { G.trail.stop(); G.trail = null; } G.glow = 0; if (id && ST.fx) G.trail = ST.fx.trail(G.ball, id, { size, kind: 'ball' }); };
/* Monster and Cosmic Flows light up the ball itself while their owner dribbles it */
const ballGlow = () => { const o = G.S.ball.owner; for (const team of [0, 1]) { const w = pow(team); if (o && w && w.ball && o.team === team && (team ? o.n === foeStar() : true)) { if (G.glow !== team + 1) { setTrail(w.id, .2); G.glow = team + 1; } return; } } if (G.glow) setTrail(null); };
const saved = e => { const r = G.bots[e.k.team], ours = e.k.team === 0, grab = e.type === 'catch', zap = !grab && r.zaps; if (!r.kb) r.mood('happy'); if (ours) { ST.sound && ST.sound.cheer && ST.sound.cheer(); if (!E().reduced && !G.link) E().slowmo(.35, .3); } else { K.crowd(.85); ST.sound && ST.sound.ooow && ST.sound.ooow(); }
  say(zap ? 'ZAPPED!' : grab ? 'CAUGHT!' : 'SAVED!', { size: 'mid', secs: ours ? .9 : .7, color: zap ? '#fff27a' : ours ? '#5af0ff' : '#dfe4ea', color2: zap ? '#5af0ff' : ours ? '#fff' : '#dfe4ea' }); };
const goal = e => { const mine = e.team === 0, f = e.flow ? ST.flow[mine ? G.info.flow : G.rival.flow] : null, v = G.players[e.by.n], S = G.S; G.hud.me.textContent = S.score[0]; G.hud.them.textContent = S.score[1]; const n = mine ? G.hud.me : G.hud.them; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); dropFingers(); G.hud.pads.style.opacity = 0; G.hud.map.style.opacity = 0; tip(null); setTrail(null); G.goalT = 0; G.star = e.own ? null : e.by.n; G.goalZ = mine ? -HL : HL; G.wiped = false; for (const p of G.players) { p.hop = p.spinT = p.tilt = 0; p.a.root.position.y = 0; p.a.root.rotation.x = p.a.root.rotation.z = 0; }
  burst(tmp.copy(G.ball.position), 'goal', { flow: f && f.id, color: mine ? '#ffffff' : G.rival.kit.shirt, scale: 1.7 }); if (mine) burst(tmp.set(clamp(G.ball.position.x, -3, 3), 2.4, -HL + 1), 'confetti', { scale: 1.5 }); G.stadium.excite && G.stadium.excite(1); E().shake(.28); jolt(1.8); K.lines(E().toScreen(G.ball.position), f ? f.c[0] : e.fire ? '#ffb02a' : mine ? '#fff' : G.rival.kit.shirt); if (!E().reduced && !G.link) E().slowmo(.25, .5); K.crowd(1); G.bots[mine ? 1 : 0].react('goal'); G.bots[mine ? 1 : 0].mood('sad'); G.bots[mine ? 0 : 1].mood('happy');
  if (mine) { ST.sound && ST.sound.cheer && ST.sound.cheer(); say(G.film ? 'WONDER GOAL!' : e.own ? 'OWN GOAL!' : f ? 'FLOW GOAL!' : e.air === 'header' ? 'WHAT A HEADER!' : e.air ? 'WHAT A VOLLEY!' : e.fire ? 'FIRE GOAL!' : 'GOAL!', { color: f ? K.ink2(f.id)[0] : e.fire ? '#ff7a1a' : '#fff', color2: f ? K.ink2(f.id)[1] : e.fire ? '#ffe14a' : '#fff', secs: 2, sub: v.a.data.name }); } else { ST.sound && ST.sound.groan && ST.sound.groan(); say('THEY SCORE', { size: 'mid', color: '#ff8a8a', secs: 1.4, sub: v.a.data.name }); }
  G.players.forEach((q, i) => { const good = i < S.N === mine; q.st = 'party'; if (i === G.star) { const c = K.prefs().celeb; q.a.play(mine && i === 0 && c && (ST.celeb[c] || q.a.data.celeb.id === c) ? c : q.a.data.celeb.id); q.a.face('grin'); } else { q.a.play(good ? 'cheer' : 'sad'); q.a.face(good ? 'grin' : 'sad'); } }); };
const over = () => { const s = G.S.score; G.phase = 'end'; G.t = 0; dropFingers(); stopAura(); hidePower(0); hidePower(1); for (const w of G.pow) for (const x of allPower(w)) x.visible = false; tip(null); ST.fx && ST.fx.weather && ST.fx.weather(null); K.stopLoop(); K.snd('whistle3'); G.hud.foot.classList.add('away'); G.hud.pads.style.opacity = 0; G.hud.map.style.opacity = 0; G.hud.arrow.classList.remove('on'); G.ring.visible = G.chev.visible = G.way.visible = G.loose.visible = G.mark.visible = false; const w = s[0] - s[1]; if (w > 0) K.music('win');
  say(w > 0 ? 'YOU WIN!' : w < 0 ? 'FULL TIME' : 'ALL LEVEL!', { secs: 9, color: w > 0 ? '#ffe14a' : '#fff', color2: '#fff', size: w > 0 ? 'big' : 'mid', sub: w ? `${s[0]} – ${s[1]}` : G.link ? `${s[0]} – ${s[1]}` : 'It goes to penalties!' }); G.players.forEach((q, i) => { const good = w === 0 ? null : i < G.S.N === w > 0; q.st = 'party'; q.hop = q.spinT = q.tilt = 0; q.a.root.position.y = 0; q.a.root.rotation.x = q.a.root.rotation.z = 0; q.a.play(good === null ? 'ready' : good ? (i === 0 ? q.a.data.celeb.id : 'cheer') : 'sad'); q.a.face(good === null ? 'focus' : good ? 'grin' : 'sad'); }); G.star = 0; G.goalT = 0; if (w > 0) { ST.sound && ST.sound.cheer && ST.sound.cheer(); burst(tmp.copy(G.players[0].a.root.position).add(tmp2.set(0, 2.5, 0)), 'confetti', { scale: 1.6 }); } };
M.result = () => { const r = G.S.result(); return { game: 'match', mode: 'match', rival: G.rival, won: r.won, me: r.me, them: r.them, goals: r.goals, saves: r.saves, fireGoals: r.fireGoals, cornerGoals: r.cornerGoals, awakenings: r.awakenings }; };
const leave = () => { if (G.left) return; G.left = true; const r = M.result(); if (r.won === null && !G.link) ST.go('penalties', { mode: 'full', rival: G.rival, fromMatch: true, carry: r }); else ST.ui && ST.ui.results ? ST.ui.results(r) : ST.start && ST.start(); };

/* ---- every frame ---- */
const lookers = dt => { const S = G.S, a = S.alpha, bend = S.flow.on > 0 && S.trick === 'bend' && S.state === 'play'; for (let i = 0; i < S.players.length; i++) { const p = S.players[i], v = G.players[i], r = v.a.root; if (v.st === 'party') { v.a.update(dt); if (G.star != null && i !== G.star) { const s = G.players[G.star].a.root.position; r.visible = !(r.position.z > s.z + .3 && r.position.z < s.z + 9 && Math.abs(r.position.x - s.x) < 1.5 && G.goalT > .75); } continue; }       // nobody stands in front of the star
    const x = lerp(p.px, p.x, a), z = lerp(p.pz, p.z, a), d = bend && i !== S.ctl ? dt * .5 : dt; if (p.st !== v.st) { if (p.st === 'tackle') v.a.tackle({}); else if (p.st === 'stumble') { v.a.busy = false; v.a.stumble({}); v.a.face('sad'); } else if (p.st === 'kneel') { v.a.busy = false; v.a.play('kneel', { fade: .08 }); } else if (v.st === 'kneel') { v.a.play('ready', { fade: .2 }); v.a.face('focus'); } if (p.st === 'run') v.a.busy = false; v.st = p.st; }      // back on your feet the moment the game says so, not when the move has finished
    if (dt > 0) { r.rotation.y -= v.spin; if (p.st === 'run' || p.st === 'recover') v.a.locomote((x - r.position.x) / dt, (z - r.position.z) / dt, dt); r.position.x = x; r.position.z = z; if (p.st === 'tackle' || p.st === 'kneel') r.rotation.y = p.face; extras(v, dt); r.rotation.y += v.spin; } v.a.update(d); if (p.st === 'kneel') { r.position.x = x; r.position.z = z; } } };
/* small touches laid over the running: a spin or a dummy past somebody, a jump for a header, a wobble when you've been sold one */
const extras = (v, dt) => { const r = v.a.root; if (v.spinT > 0) { v.spinT -= dt; const f = smooth(1 - v.spinT / v.spinL); if (v.trick) v.spin = f < 1 ? f * TAU * v.spinS : 0; else r.rotation.z = Math.sin(f * TAU) * .34 * v.spinS; if (v.spinT <= 0) { v.spin = 0; r.rotation.z = 0; } } else if (v.tilt > 0) { v.tilt = Math.max(0, v.tilt - dt * 1.7); r.rotation.z = Math.sin(v.tilt * 9) * .3 * v.tilt; }
  if (v.hop > 0) { v.hop = Math.max(0, v.hop - dt * 1.9); const f = 1 - v.hop; r.position.y = 4 * f * (1 - f) * .75; if (v.hop <= 0) r.position.y = 0; } };
const keepers = dt => { const S = G.S; for (let t = 0; t < 2; t++) { const k = S.keepers[t], r = G.bots[t]; if (dt > 0) { r.slide(k.x, dt); if (Math.abs(r.root.position.x - k.x) > .6) r.root.position.x = lerp(r.root.position.x, k.x, .2); if (r.kb > 0) { r.kb = Math.max(0, r.kb - dt * .9); const f = 1 - r.kb; r.root.position.z = r.home + Math.sign(r.home) * 1.5 * (f < .18 ? smooth(f / .18) : 1 - smooth((f - .45) / .55)); if (!r.kb) { r.root.position.z = r.home; r.mood('alert'); } } } r.update(dt); } };
const showBall = dt => { const S = G.S, b = S.ball, p = G.ball.position; if (b.held) { G.holdT = (G.holdT || 0) + dt; G.bots[b.held.team].hold(tmp); if (Number.isFinite(tmp.x) && G.holdFrom) p.lerpVectors(G.holdFrom, tmp, smooth(G.holdT / .12)); G.ball.update && G.ball.update(); return; } { const o = b.owner, up = o ? Math.max(0, -Math.cos(o.face)) : 0; G.side += ((up > .3 ? (Math.sin(o.face) < -.25 ? -1 : 1) * (G.players[o.n].id === 'stretch' ? .72 : .42) * up : 0) - G.side) * (1 - Math.exp(-dt * (o ? 10 : 30))); }       // running away from us, the ball is drawn a little to one side so your own player doesn't cover it
    p.set(lerp(b.px, b.x, S.alpha) + G.side, lerp(b.py, b.y, S.alpha) + .16 * (BIG - 1), lerp(b.pz, b.z, S.alpha)); if (dt > 0) { const sp = hyp(b.vx, b.vz); if (sp > .05) { tmp.set(b.vz / sp, 0, -b.vx / sp); G.ball.spin.rotateOnWorldAxis(tmp, Math.min(sp / .16, 26) * dt); } } G.ball.update && G.ball.update(); };
/* the camera sits high behind your end and glides after the ball. It leans the way you're going, and steps back when you and the ball are far apart or the goal should be in the picture */
const follow = real => { const c = G.cam, S = G.S, b = G.ball.position, P = M.camera; let fx, fz, fy = 0, d = G.dist, up = .69, k = 3.8;
  if (G.phase === 'intro') { const f = smooth(G.t / 1.7); fx = 0; fz = lerp(-HL + 4, G.low, f); d = lerp(12, G.dist, f); up = lerp(.3, .69, f); k = 9; } else if ((S.state === 'goal' || G.phase === 'end') && G.star != null && G.goalT > .75) { const a = G.players[G.star].a.root.position; fx = a.x; fz = a.z; fy = .9; d = 9.8; up = .53; k = 3.2; }
  else { const m = G.players[S.ctl].a.root.position, mine = S.ball.owner === S.players[S.ctl], att = clamp((-b.z - 6) / 7, 0, 1), GX = ST.GOAL.w / 2 + .3; G.lead += ((mine ? clamp(S.players[S.ctl].vz * .32, -2.6, 1.6) : 0) - G.lead) * Math.min(1, real * 2.5);
    fz = clamp(b.z + (m.z - b.z) * .3 - .8 + G.lead + Math.max(0, b.z - 5) * .5, -HL + 3.4, HL - 1.8) + G.low; let lo = Math.min(b.x, m.x), hi = Math.max(b.x, m.x); lo = lerp(lo, Math.min(lo, -GX), att); hi = lerp(hi, Math.max(hi, GX), att); if (S.flow.on > 0) d *= .96;
    const reach = Math.max(0, HW + 1.6 - d * G.half); fx = clamp((lo + hi) / 2, -reach, reach); const need = (x, z) => (Math.abs(x - fx) + 1.1) / G.half - (fz - z) * .724;      // how far back the camera must be to see a place. Nearer places need more
    let all = Math.max(need(b.x, b.z), need(m.x, m.z)); if (att > 0) all = Math.max(all, lerp(0, Math.max(need(-GX, -HL), need(GX, -HL)), att)); d = clamp(all, d, d * 1.4);
    if (S.state === 'goal') { d *= .74; fx = b.x * .5; k = 5; } }
  if (E().reduced) k = Math.min(k, 4); const q = 1 - Math.exp(-real * k), dx = fx, dy = fy + d * up, dz = fz + d * Math.sqrt(1 - up * up); c[0] += (dx - c[0]) * q; c[1] += (dy - c[1]) * q; c[2] += (dz - c[2]) * q; c[3] += (fx - c[3]) * q; c[4] += (fy - c[4]) * q; c[5] += (fz - c[5]) * q; if (G.jolt > .002) G.jolt *= Math.exp(-real * 8); else G.jolt = 0; const j = G.jolt / d; P.position.set(c[0] + (c[3] - c[0]) * j, c[1] + (c[4] - c[1]) * j, c[2] + (c[5] - c[2]) * j); P.lookAt(c[3], c[4], c[5]);
  /* we look over the top of your own goal from behind, so it fades to an outline the moment it could be in the way, and comes back for a ball in the net */
  const goal = S.state === 'goal' && G.goalZ > 0 && G.goalT < .75, want = goal ? .75 : G.phase === 'intro' ? 1 : 1 - clamp((c[2] - HL + 2.5) / 2.5, 0, 1); G.near += (want - G.near) * Math.min(1, real * (goal ? 14 : 7)); if (Math.abs(want - G.near) < .02) G.near = want; G.stadium.goals[1].see(G.near); };
const jolt = a => { if (!E().reduced) G.jolt = Math.max(G.jolt, a); };
let mtx = null; const discC = new T.Color();
const marks = dt => { const S = G.S, n = S.N, ctl = G.players[S.ctl].a.root, r = G.ring; mtx = mtx || new T.Matrix4(); r.u.t.value += dt; const show = S.state !== 'goal' && G.phase !== 'end' && G.phase !== 'awaken'; r.visible = show; r.position.x = ctl.position.x; r.position.z = ctl.position.z; const v = G.chev; v.visible = show && S.state === 'play'; v.position.set(ctl.position.x, ctl.position.y + G.players[S.ctl].a.height + .75 + Math.sin(r.u.t.value * 5) * .08, ctl.position.z); v.quaternion.copy(M.camera.quaternion); const pulse = S.lock > .9 ? 1.25 : 1; r.scale.setScalar(pulse); const f = S.flow.on > 0 ? K.ink2(G.info.flow)[0] : '#ffe14a'; if (r.was !== f) { r.was = f; r.u.c.value.set(f); v.u.c.value.set(f); }
  /* the arrow at your feet points at the goal when you have the ball, and at the ball when you don't */
  const y = G.way, B = G.ball.position, mine = S.ball.owner === S.players[S.ctl]; y.visible = show && S.state === 'play'; if (y.visible) { const tx = mine ? clamp(ctl.position.x, -3, 3) : B.x, tz = mine ? -HL : B.z, dx = tx - ctl.position.x, dz = tz - ctl.position.z, D = hyp(dx, dz); if (D < 1.6) y.visible = false; else { const to = Math.atan2(dx, dz); let q = to - y.rotation.y; q -= Math.round(q / TAU) * TAU; y.rotation.y += q * (1 - Math.exp(-dt * 14)); const c = Math.cos(y.rotation.y), k = c < 0 ? 1.35 - c * 3.1 : 1.35;      // further off when it points up the pitch, or the player's own head would cover it
    y.position.x = ctl.position.x + Math.sin(y.rotation.y) * k; y.position.z = ctl.position.z + c * k; } if (y.was !== f) { y.was = f; y.u.c.value.set(f); } }
  const o = G.loose; o.visible = show && !S.ball.owner && !S.ball.held; if (o.visible) { const land = S.ball.to && S.ball.lob && S.ball.to.team === 0; o.position.x = land ? S.ball.lx : B.x; o.position.z = land ? S.ball.lz : B.z; o.scale.setScalar((land ? 1.3 : 1) + .12 * Math.sin(r.u.t.value * 9)); }       // a high pass shows where it will come down
  if ((G.mateT -= dt) <= 0) { G.mateT = .15; const m = S.state === 'play' ? S.mate() : null, was = G.mate; G.mate = m ? m.n : -1; if (was !== G.mate) { for (let i = 0; i < n; i++) G.discs.setColorAt(i, discC.set(i === G.mate ? G.mateDot : '#ffffff')); G.discs.instanceColor.needsUpdate = true; } }
  for (let i = 0; i < n * 2; i++) { const p = G.players[i].a.root.position; mtx.makeScale(1, 1, 1); if (i === G.mate) { const k = 1.35 + .12 * Math.sin(r.u.t.value * 7); mtx.makeScale(k, 1, k); } mtx.setPosition(p.x, show && i !== S.ctl && G.players[i].a.root.visible ? .028 : -5, p.z); G.discs.setMatrixAt(i, mtx); } G.discs.instanceMatrix.needsUpdate = true;
  /* while you hold SHOOT, the target shows where the ball will go */
  const m = G.mark, on = show && S.charge >= 0 && mine && !(G.pow[0].on && G.pow[0].spot); m.visible = on; if (on) { m.position.set(S.aimX(), S.aimY(S.charge), -HL + .1); m.scale.setScalar(1.35); m.u.p.value = S.charge; const fire = .3 + S.charge * .7 >= .66; if (m.fire !== fire) { m.fire = fire; m.u.c.value.set(fire ? '#ff8a1a' : '#46d160'); if (fire) K.snd('tick', { v: .5 }); } }
  const w = G.walls; w.u.t.value += dt; for (const h of w.u.h.value) h.w += dt; };
/* one arrow at the edge of the screen, only when the player PASS would find is out of the picture. The map shows the rest */
const arrows = () => { const S = G.S, w = E().w, h = E().h, a = G.hud.arrow; let off = false; if (S.state === 'play' && G.phase === 'play' && G.mate >= 0) { const p = G.players[G.mate].a.root.position; tmp.set(p.x, 1, p.z).project(M.camera); off = Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1; } if (a.on !== off) { a.on = off; a.classList.toggle('on', off); } if (!off) return; const an = Math.atan2(tmp.x * w, tmp.y * h), k = Math.min((w / 2 - 30) / Math.max(1, Math.abs(tmp.x) * w / 2), (h / 2 - 130) / Math.max(1, Math.abs(tmp.y) * h / 2)); a.style.transform = `translate(${(w / 2 + tmp.x * w / 2 * k).toFixed(1)}px,${(h / 2 - tmp.y * h / 2 * k).toFixed(1)}px) rotate(${an.toFixed(2)}rad)`; };
/* the little map, drawn twelve times a second */
const dot = (x, px, py, r, fill, ink) => { x.beginPath(); x.arc(px, py, r, 0, TAU); x.fillStyle = fill; x.fill(); if (ink) { x.lineWidth = ink; x.strokeStyle = '#120a1c'; x.stroke(); } };
const radar = dt => { if ((G.radarT -= dt) > 0) return; G.radarT = .08; const x = G.map, S = G.S, off = S.ball.z < (G.mapOff ? -8 : -10.5); if (off !== G.mapOff) { G.mapOff = off; G.hud.map.classList.toggle('off', off); } if (off) return;       /* close to their goal you can see everything you need, and the map would only be in front of it */ const W = 144, H = 220, k = Math.min((W - 14) / (HW * 2), (H - 18) / (HL * 2)), X = v => W / 2 + v * k, Y = v => H / 2 + v * k, gw = ST.GOAL.w / 2 * k; x.clearRect(0, 0, W, H); x.fillStyle = '#120a1ccc'; x.fillRect(0, 0, W, H); x.strokeStyle = '#ffffff70'; x.lineWidth = 2; x.strokeRect(X(-HW), Y(-HL), HW * 2 * k, HL * 2 * k); x.beginPath(); x.moveTo(X(-HW), Y(0)); x.lineTo(X(HW), Y(0)); x.moveTo(X(0) + 3.8 * k, Y(0)); x.arc(X(0), Y(0), 3.8 * k, 0, TAU); x.stroke(); x.fillStyle = G.foeDot; x.fillRect(X(0) - gw, Y(-HL) - 6, gw * 2, 7); x.fillStyle = '#fff'; x.fillRect(X(0) - gw, Y(HL) - 1, gw * 2, 7);
  const dark = S.foe.on > 0 && S.foeTrick === 'lightsout'; for (let i = S.players.length; i--;) { if (i === S.ctl || dark && i === foeStar() && S.t % .5 < .25) continue; const p = S.players[i], v = i < S.N; if (i === G.mate) dot(x, X(p.x), Y(p.z), 11, G.mateDot, 0); dot(x, X(p.x), Y(p.z), 7.5, v ? '#fff' : G.foeDot, 2); } const c = S.players[S.ctl]; dot(x, X(c.x), Y(c.z), 10.5, '#ffe14a', 3); const b = S.ball; dot(x, X(b.x), Y(clamp(b.z, -HL, HL)), 5.5, '#fff', 3.5); };
const labels = dt => { const S = G.S, h = G.hud, b = S.ball, have = b.owner === S.players[S.ctl] || b.to === S.players[S.ctl], what = have ? 'SHOOT' : S.canPounce() ? 'POUNCE' : 'TACKLE'; const s = Math.ceil(Math.max(0, S.clock)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (t !== G.shown) { G.shown = t; h.time.textContent = t; h.clock.classList.toggle('low', s <= 15); if (s <= 5 && s > 0) K.snd('tick'); }
  if (G.label !== what) { G.label = what; h.mainT.textContent = what; h.main.classList.toggle('tackle', !have); h.main.classList.toggle('pounce', what === 'POUNCE'); h.passT.textContent = have ? 'PASS' : 'SWITCH'; } const c = S.charge >= 0 ? Math.round(S.charge * 20) / 20 : 0; if (c !== G.chargeWas) { G.chargeWas = c; h.main.style.setProperty('--p', c); }
  const f = S.flow; if (f.on > 0) h.flow.set('on', f.meter, Math.ceil(f.on) + 's'); else if (f.rest > 0) h.flow.set('rest', 0, 'resting'); else if (f.meter >= 100) h.flow.set('full', 100, ''); else h.flow.set('fill', f.meter, Math.floor(f.meter) + '%');
  if (S.state !== 'play') return; if (hyp(S.stick.x, S.stick.z) > .3 && (G.moved += dt) > 1.2) K.learn('run'); const p = S.players[S.ctl]; tip(!K.knows('run') ? 'Drag anywhere to run' : !K.knows('shoot') && have && p.z < -4 ? 'Hold SHOOT, then let go' : !K.knows('pass') && have && G.mate >= 0 && S.t > 12 ? 'Tap PASS to find the big ring' : !K.knows('tackle') && b.owner && b.owner.team === 1 && hyp(b.x - p.x, b.z - p.z) < 3.5 ? 'Get close and press TACKLE' : null); };

/* FILM MOMENTS: one of the rarest players hits a Flow shot, a fire shot or one from far out, and the goalie isn't going to get there. Everything slows down and film.js has the cameras until it's in */
const filmStart = e => { const s = G.S.ball.shot, by = s && s.team === 0 && s.by; if (!by || G.link || G.film || G.phase !== 'play' || !(s.flow || s.fire || s.far >= 13) || !ST.film || !ST.film.ok(G.players[by.n].id, G.filmed || 0)) return; G.filmed = (G.filmed || 0) + 1; const T = Math.max(.12, e.time); G.film = { id: G.S.ball.id, t: 0, secs: 2.3, rate: clamp(T / 2.3, .06, .6), end: { x: clamp(e.x, -ST.GOAL.w / 2, ST.GOAL.w / 2), y: clamp(e.y, .3, ST.GOAL.h) }, in: 0 }; dropFingers(); ST.film.bars(true); K.whoa(2.3); };
const filmOver = () => { G.film = null; ST.film.bars(false); M.camera.up.set(0, 1, 0); M.resize(E().w, E().h); G.discs.visible = G.ring.visible = true; for (const v of G.players) if (v.st !== 'party') v.a.root.visible = true; };
const filmNow = real => { const f = G.film, S = G.S; f.t += real; if (S.state === 'goal') { f.in += real; f.rate = f.in < .35 ? .3 : 1; if (f.in > 1) { filmOver(); return; } } else if (S.state !== 'play' || S.ball.held || S.ball.id !== f.id || f.t > 4) { filmOver(); return; }
  ST.film.shotCam(M.camera, f.in ? 1 + f.in * .5 : Math.min(.99, f.t / f.secs), G.ball.position, f.end, -HL); for (const x of [G.ring, G.mark, G.chev, G.way, G.loose, G.discs]) x.visible = false; const c = M.camera.position; for (const v of G.players) { const q = v.a.root.position; v.a.root.visible = hyp(q.x - c.x, q.z - c.z) > 1.9; } };
M.update = (dt, real) => { if (!G) return; if (G.paused) { G.stadium.update(0); return; } if (G.film) dt *= G.film.rate; const S = G.S; G.t += dt; K.bannerTick(G.hud.shout, real); for (let i = G.wipes.length; i--;) { if (G.wipes[i].step(real)) G.wipes.splice(i, 1); } for (let i = G.late.length; i--;) if ((G.late[i].t -= dt) <= 0) { const f = G.late[i].fn; G.late.splice(i, 1); f(); if (!G) return; }
  if (!G.go) G.t = 0; if (G.phase === 'intro' && G.t > 1.8) G.phase = 'play';
  if (G.phase === 'play') { S.step(dt); for (let i = 0; i < S.events.length; i++) happen(S.events[i]); S.events.length = 0; if (S.state === 'goal') { G.goalT += dt; if (S.wait < .2 && !G.wiped) { G.wiped = true; const w = K.wipe(() => {}); if (w) G.wipes.push(w); } } else if (G.wiped && S.state === 'kickoff') { G.wiped = false; G.hud.pads.style.opacity = G.hud.map.style.opacity = ''; place(); K.crowd(.5); G.cam[0] = 0; G.cam[2] += -1.6 - G.cam[5]; G.cam[3] = 0; G.cam[5] = -1.6; G.goalT = 0; } if (S.flow.on > 0 && S.state === 'play') auraTo(S.ctl); if (G.foeAura && G.link) foeGlow(); }
  else if (G.phase === 'end') { G.goalT += dt; if (G.t > (S.score[0] === S.score[1] ? 2.2 : 4)) { leave(); return; } }
  if (G.phase === 'awaken') { for (const v of G.players) if (v.a === G.players[S.ctl].a) v.a.update(dt); G.stadium.update(dt); return; }
  lookers(dt); keepers(dt); showBall(dt); marks(dt); G.stadium.update(dt); follow(real); if (G.film) filmNow(real); M.camera.updateMatrixWorld(); powers(dt); swish(dt); arrows(); labels(dt); radar(dt); };

/* ---- the thumb stick: appears wherever a finger lands ---- */
const R_ = 52;
M.down = p => { if (!G || G.paused) return; if (G.phase === 'intro' && G.t > .2) { if (!G.link) G.phase = 'play'; } else if (G.phase === 'awaken') { if (G.t - G.woke > .6) G.cine && G.cine.skip && G.cine.skip(); return; } else if (G.phase === 'end') { if (G.t > 1) leave(); return; } if (G.S.state === 'goal' && G.goalT > 1.1 && !G.link) G.S.skip(); if (G.stick || p.y < 90) return; G.stick = { id: p.id, x: p.x, y: p.y }; const s = G.hud.stick; s.style.transform = `translate(${p.x}px,${p.y}px)`; G.hud.nub.style.transform = ''; s.classList.add('on'); };
M.move = p => { if (live() && !G.stick && G.S.state !== 'goal') M.down(p); const s = G && G.stick; if (!s || s.id !== p.id) return; let dx = p.x - s.x, dy = p.y - s.y, l = hyp(dx, dy); if (l > R_ * 1.25) { const k = (l - R_ * 1.25) / l; s.x += dx * k; s.y += dy * k; dx = p.x - s.x; dy = p.y - s.y; l = hyp(dx, dy); G.hud.stick.style.transform = `translate(${s.x}px,${s.y}px)`; }       // the stick follows a thumb that wanders
  const k = l > R_ ? R_ / l : 1; G.hud.nub.style.transform = `translate(${dx * k}px,${dy * k}px)`; const st = G.S.stick; if (l < 7) { st.x = st.z = 0; } else { const m = Math.min(1, l / 34) / l; st.x = dx * m; st.z = dy * m; } };
M.up = M.cancel = p => { if (!G || !G.stick || G.stick.id !== p.id) return; G.stick = null; G.S.stick.x = G.S.stick.z = 0; G.hud.stick.classList.remove('on'); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.left && G.phase !== 'end') { dropFingers(); G.hud.pause.open(); } });

ST.debug = ST.debug || {};
ST.debug.match = { get state() { if (!G) return null; const S = G.S, b = S.ball; return { phase: G.phase, sim: S.state, clock: S.clock, score: S.score.slice(), ctl: S.ctl, ball: [b.x, b.y, b.z], owner: b.owner ? b.owner.n : -1, held: b.held ? b.held.team : -1, charge: S.charge, meter: S.flow.meter, on: S.flow.on, stick: { ...S.stick }, stat: { ...S.stat }, paused: G.paused, me: [S.players[S.ctl].x, S.players[S.ctl].z] }; }, get raw() { return G; }, awaken: () => awaken(), squads: Object.fromEntries(ST.RIVALS.map(r => [r.id, r.lines])), fill() { if (G && !G.S.flow.on) { G.S.flow.rest = 0; G.S.flow.meter = 100; } }, foe() { if (G) { G.S.foe.on = 0; G.S.foe.next = 0; } } };
})();
