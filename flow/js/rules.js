/* The rules of Ultimate Football Flow Awakening. No drawing, no page, no hidden randomness: chance comes in as `rnd` so tests can fix it.

   WHAT kick() GIVES BACK (penalties.js shows it)
     zone 'normal'|'fire'|'over', outcome 'goal'|'save'|'over', how 'catch'|'punch', end {x,y} where the ball crosses the line,
     dive {x,y} where the robot goes, late (he goes the right way and his fingertips only just miss: dive is that spot, a little short of the ball), corner, flight (seconds), path (name for ST.rules.path),
     side (1|-1: multiply path().x by it so bends go outwards first; ST.rules.at() does this for you), trick (the Flow's trick, or null), retake (always there, true or false)
     and, only when that Flow is on:
       foresee  kick({ lean:-1|1 }) = the way you showed the player. He always goes that way, so the other side is a sure goal
       freeze   frozen: true   he is stuck in the middle of the line on a goal (dive = middle, late)
       wild     clueless: true the path zigzags and he goes the wrong way
       ghosts   ghosts: [{x,y},{x,y}]  where the two fake balls end. On a goal he dives at one of them
       nored    the red zone is gone and the orange one goes all the way to the top
       lockon   lock: {x,y}    the shot snaps to the corner on the side you aimed; gravity can't move it
       burn     burn: true     on a goal his hands ARE there (dive = end) and the ball burns through them
       retake   retake: true   it wasn't a goal, so kick again. Pass retaken: true the second time, so it only happens once
       blackout blind: true    the lights are out, he dives the wrong way
       command  kneel: true    he sinks to his knees in the middle (late)
       comet    the big swerve
   WHAT keep() GIVES BACK
     saved, outcome 'goal'|'save'|'over', how, hand {x,y} (where the best hand got to: on a save made by stretching past your tap, the ball itself), end {x,y} (where the ball really ended), flight (seconds, as plan()),
     With no taps he stays where he is: saving is all yours. Chance comes in as shot.luck (rivalKick puts it there), so asking twice gives the same answer
     and by Flow: hands [{x,y},...] every place he reached for (twotaps, secondtap); ghost {x,y} + by 'robot'|'ghost' (mirror); blast; gold; pulled (gravitywell: use `end`, it moved)
   Tap times: seconds from the boot touching the ball, minus = before. Measure them on the same clock the ball flies on.
   plan(shot, stats) says, before any tap, how that flight will go:
     { flight, freeze: null|{ at, secs }, mark: null|{x,y}, tremble, slow }  flight already includes slower time and the freeze, so don't slow the clock as well */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {}, R = ST.rules = {};
const { abs, sin, cos, min, max, hypot, floor, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
ST.GOAL = { w: 7.32, h: 2.44, d: 2 };       // a real football goal
const SPOT_Z = 9, BALL = .16, EDGE = ST.GOAL.w / 2 - .3, TOP = ST.GOAL.h - .3, LOW = .24, CORNER = 2.2, LOCK = { x: ST.GOAL.w / 2 - .42, low: .42, high: ST.GOAL.h - .44 };
R.FLOW_TURNS = 2; R.REST = 1; R.KICKS = 5; R.CORNER = CORNER; R.LOCK = LOCK; R.LIMIT = { x: EDGE, top: TOP, low: LOW };   // LIMIT = where a good shot can end, LOCK = Predator's corners

/* ---- numbers: normal, then the alien's perk, then the Flow ---- */
R.BASE = Object.freeze({ fireFrom: .68, fireTo: .84, over: .92, bar: 1, fireBar: 1, flight: 1, save: 1, fireSave: 1, corner: 1, reach: 1, stretch: 1, time: 1, gravity: 1, meter: 1, hint: 1, run: 1, pull: 0,
  startMeter: 0, flowTurns: 0, rest: 1, speed: 1, shot: 1, control: 1, pass: 1, chill: 1, tackle: 1, stamina: 1,
  first: 1, middle: 1, last: 1, tap: 0, goalMeter: 0, saveMeter: 0 });
const ADD = { fireFrom: 1, fireTo: 1, startMeter: 1, flowTurns: 1, pull: 1, tap: 1, goalMeter: 1, saveMeter: 1 };   // these add on; everything else multiplies
/** o: { alien, stars 1-5, flow, flowStars 1-5, phase 'kick'|'keep'|'field', streak (goals in a row), behind (true when losing), first (true for your first kick), last (true when a miss could lose it: R.mustScore says) }. Every extra star makes a perk 10% stronger */
R.stats = (o = {}) => {
  const s = Object.assign({}, R.BASE), a = o.alien && ST.alien[o.alien], f = o.flow && ST.flow[o.flow], phase = o.phase || 'kick', up = n => 1 + (clamp(n || 1, 1, 5) - 1) * .1;
  s.phase = phase; s.alien = a ? a.id : null; s.flow = f ? f.id : null; s.path = a ? a.shot.path : 'straight'; s.trick = null; s.fav = !!(a && f && (a.favAll || a.fav === f.id));
  const put = (from, k, only) => { for (const n in from) { const v = from[n]; if (typeof v !== 'number') continue;
    if (n === 'behind') { if (phase === 'field') s.late = 1 + (v - 1) * k; else if (o.behind) s.meter *= 1 + (v - 1) * k; } else if (n === 'streakBar') s.bar *= max(.55, (1 + (v - 1) * k) ** (o.streak || 0));
    else if (n === 'rest') s.rest = phase === 'field' && v >= 0 ? s.rest * v : max(0, s.rest + v);
    else if (n in s) s[n] = ADD[n] ? s[n] + (n === 'flowTurns' ? v : v * k) : max(only ? .02 : 0, s[n] * (1 + (v - 1) * k)); } };
  if (a) put(a.ability.perk, up(o.stars)); s.fireTo = min(s.fireTo, s.over - .02);
  if (phase === 'kick') s.save *= (o.first ? s.first : 1) * (o.last ? s.last : 1);
  if (f) { const from = f[phase]; put(from, 1, true); if (phase !== 'field') { s.trick = from.trick; if (phase === 'keep' && f.kick.rest) s.rest = max(0, s.rest + f.kick.rest); }
    if (phase === 'kick') s.save *= 1 - (clamp(o.flowStars || 1, 1, 5) - 1) * .08; else if (phase === 'keep') s.reach *= 1 + (clamp(o.flowStars || 1, 1, 5) - 1) * .02;
    if (s.fav) { s.save *= .8; if (phase === 'keep') s.reach *= 1.06; if (phase === 'field') { s.speed *= 1.05; s.shot *= 1.08; } }   // each alien is best with its favourite
    if (s.trick === 'comet') { s.fireBar = from.bar; s.bar /= from.bar; } if (s.trick === 'nored') { s.over = 2; s.fireTo = 1.01; } }
  s.fireFrom = clamp(s.fireFrom, .4, .8); s.bar = max(.25, s.bar); return s; };

/* ---- the power bar ---- */
const LOWEST = .35, RATE = (1 - LOWEST) / 1.2;
/** t = seconds held. Starts part-way up, climbs to the top and back in 2.4 s. Cosmic only slows it inside the orange */
R.bar = (t, s = R.BASE) => { const v = RATE * s.bar, a = (s.fireFrom - LOWEST) / v, b = (min(s.fireTo, 1) - s.fireFrom) / (v * s.fireBar), c = (1 - min(s.fireTo, 1)) / v, all = a + b + c;
  let q = max(0, t) % (all * 2); if (q > all) q = all * 2 - q; return q < a ? LOWEST + v * q : q < a + b ? s.fireFrom + v * s.fireBar * (q - a) : min(1, min(s.fireTo, 1) + v * (q - a - b)); };
R.zone = (p, s = R.BASE) => p >= s.over ? 'over' : p >= s.fireFrom && p <= s.fireTo ? 'fire' : 'normal';
R.gravity = rnd => { const r = rnd(); return r < .45 ? 'moon' : r < .73 ? 'anti' : 'heavy'; };

/* ---- the shape of a shot: metres sideways and up, added to the straight line to the goal. Always 0 at both ends and never downwards ---- */
const tri = f => 1 - abs(2 * f - 1), ease = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
/* joins dots: list = [f, x, y, ...] from [0,0,0] to [1,0,0]. soft = eases into each one */
const legs = (L, f, o, soft) => { let i = 0; while (i < L.length - 6 && f > L[i + 3]) i += 3; let q = (f - L[i]) / (L[i + 3] - L[i]); if (soft) q = ease(q); o.x = L[i + 1] + (L[i + 4] - L[i + 1]) * q; o.y = L[i + 2] + (L[i + 5] - L[i + 2]) * q; };
const GRID = [0, 0, 0, .16, .62, 0, .34, .62, .78, .62, -.62, .78, .8, -.62, 0, 1, 0, 0], BLINK = [0, 0, 0, .17, 0, .1, .27, .58, .4, .43, .58, .4, .53, -.58, .55, .7, -.58, .55, .81, 0, .25, 1, 0, 0];
const STARS = [0, 0, 0, .14, -.72, .25, .29, -.72, .25, .41, 0, .7, .55, 0, .7, .67, .72, 1.15, .8, .72, 1.15, 1, 0, 0], GLYPH = [0, 0, 0, .13, .1, .55, .3, -.75, .12, .5, 0, 1.35, .7, .75, .12, .87, -.1, .55, 1, 0, 0];
const P = {
  // everyday shot
  curl: (f, e, o) => { o.x = .3 * e; o.y = .12 * e; },
  // one for each alien's own fire shot
  straight: (f, e, o) => { o.x = 0; o.y = 0; },
  pulse: (f, e, o) => { o.x = 0; o.y = .42 * e * sin(3 * PI * f) ** 2; },
  skip: (f, e, o) => { o.x = .15 * e; o.y = .62 * (1 - .6 * f) * abs(sin(4 * PI * f)); },
  corkscrew: (f, e, o) => { o.x = .5 * e * sin(6 * PI * f); o.y = .36 * e * (1 - cos(6 * PI * f)); },
  banana: (f, e, o) => { o.x = 1.28 * e; o.y = .15 * e; },
  wave: (f, e, o) => { o.x = .62 * e * sin(4 * PI * f); o.y = .1 * e; },
  doublebend: (f, e, o) => { o.x = 1.05 * sin(2 * PI * f); o.y = .1 * e; },
  drop: (f, e, o) => { o.x = 0; o.y = 2.1 * f * (1 - f ** 5); },
  swoop: (f, e, o) => { o.x = -.65 * sin(2 * PI * f); o.y = 1.15 * e * e; },
  orbit: (f, e, o) => { o.x = -1.2 * e; o.y = .65 * sin(2 * PI * f) ** 2; },
  sidewind: (f, e, o) => { o.x = .85 * e * sin(5 * PI * f); o.y = 0; },
  stairs: (f, e, o) => { const q = min(f / .8, 1) * 4, i = min(3, floor(q)); o.x = 0; o.y = .32 * (i + ease((q - i - .5) / .5)) * (f > .8 ? 1 - ease((f - .8) / .2) : 1); },
  slice: (f, e, o) => { o.x = 2.2 * f * (1 - f ** 4); o.y = 0; },
  loop: (f, e, o) => { const q = clamp((f - .25) / .5, 0, 1); o.x = .62 * sin(2 * PI * q); o.y = .62 * (1 - cos(2 * PI * q)); },
  helix: (f, e, o) => { o.x = .42 * e * cos(9 * PI * f); o.y = .42 * e * (1 + sin(9 * PI * f)); },
  climb: (f, e, o) => { const g = 1 - f; o.x = 0; o.y = 2.3 * g * (1 - g ** 5); },
  // the robot kicker's: it boings along the ground like a spring let go, coils wobbling
  spring: (f, e, o) => { const k = min(1, f * 9, (1 - f) * 9); o.x = .36 * k * (1.25 - .7 * f) * sin(10 * PI * f); o.y = (1.12 - .5 * f) * abs(sin(3 * PI * f)) ** .8 + .1 * k * (1 + sin(20 * PI * f)); },
  // one for each human's own fire shot
  float: (f, e, o) => { o.x = .46 * sin(2 * PI * f); o.y = 1.08 * sin(PI * f ** .7); },                                          // hangs like a balloon
  lateral: (f, e, o) => { o.x = 1.2 * ease(f / .55) * (1 - ease((f - .62) / .22)); o.y = 0; },                                   // slides out wide along the grass, then cuts back
  glide: (f, e, o) => { o.x = -.8 * e * f; o.y = e * (.62 + .34 * cos(4.4 * PI * f)); },                                          // swoops and dips like a paper plane
  heavy: (f, e, o) => { o.x = .34 * sin(2 * PI * f); o.y = .85 * abs(sin(2 * PI * f)) ** .8; },                                  // two great big thuds
  flutter: (f, e, o) => { o.x = .24 * e * sin(14 * PI * f); o.y = e * (.42 + .2 * sin(11 * PI * f)); },                          // wings too quick to see
  breaker: (f, e, o) => { const q = f * f; o.x = .9 * sin(2 * PI * q); o.y = 1.2 * sin(PI * q) ** 2; },                          // swells, then curls over at the end
  grid: (f, e, o) => legs(GRID, f, o, true),                                                                                     // square corners only
  blink: (f, e, o) => legs(BLINK, f, o, true),                                                                                   // here, there, gone (penalties.js hides it between hops)
  arcing: (f, e, o) => { o.x = .8 * sin(2 * PI * f); o.y = 1.52 * e; },                                                          // climbs over the sky and sets
  hammer: (f, e, o) => { const u = ease(f / .4) * (1 - ease((f - .74) / .26)); o.x = .34 * u * (1 - 4 * abs((f * 4) % 1 - .5)); o.y = 1.4 * u; },   // up, crackles, and slams down
  brush: (f, e, o) => { o.x = 1.15 * e * sin(2.7 * PI * f * f + .5); o.y = .55 * sin(2 * PI * f) ** 2; },                        // one stroke, thick to thin, with a flick
  halfpipe: (f, e, o) => { const w = sin(3 * PI * f); o.x = w; o.y = .95 * w * w; },                                             // up one wall, down, up the other
  glyph: (f, e, o) => legs(GLYPH, f, o, false),                                                                                  // draws a sign in the air
  surge: (f, e, o) => { const u = sin(PI * f ** 3.2); o.x = .3 * e * sin(9 * PI * f); o.y = .06 * e + 1.15 * u; },               // smoulders low, then roars up late
  threestar: (f, e, o) => legs(STARS, f, o, true),                                                                               // stops at three stars in a slanting line
  supernova: (f, e, o) => { const w = .95 * e * f, g = 5 * PI * f * f; o.x = w * sin(g); o.y = .9 * w * (1 - cos(g)); },   // rings that grow and spin faster and faster
  coil: (f, e, o) => { const w = .8 * sin(PI * f ** 1.5), g = 6 * PI * f ** .75; o.x = w * sin(g); o.y = .8 * w * (1 - cos(g)); },   // a spiral that opens as it comes
  // one for each Flow's shot
  blitz: (f, e, o) => { o.x = -.32 * sin(3 * PI * f); o.y = 0; },
  foresee: (f, e, o) => { o.x = -1.05 * e; o.y = .3 * e; },
  freeze: (f, e, o) => { o.x = .7 * tri(f); o.y = .5 * tri(f); },
  wild: (f, e, o) => { o.x = e * (.75 * sin(5 * PI * f) + .38 * sin(9 * PI * f)); o.y = .3 * e * sin(4 * PI * f) ** 2; },
  ghosts: (f, e, o) => { o.x = -.8 * sin(3 * PI * f); o.y = .4 * e; },
  nored: (f, e, o) => { o.x = 0; o.y = 1.3 * e; },
  lockon: (f, e, o) => { o.x = 1.05 * (1 - f) * sin(6 * PI * f); o.y = .12 * e; },
  burn: (f, e, o) => { o.x = -.4 * e; o.y = 1.5 * sin(PI * f ** 1.6); },
  retake: (f, e, o) => { o.x = 0; o.y = .9 * abs(sin(3 * PI * f)); },
  blackout: (f, e, o) => { o.x = 1.2 * e ** 3; o.y = .85 * e ** 3; },
  command: (f, e, o) => { o.x = .3 * sin(4 * PI * f); o.y = .62 * e; },
  comet: (f, e, o) => { o.x = 1.5 * e * cos(1.55 * PI * f) * (1 - .12 * f); o.y = .55 * e * e; } };
R.PATHS = Object.keys(P); const own = { x: 0, y: 0 };
/** fills and returns out {x,y}. Without `out` it reuses one object, so read it straight away */
R.path = (name, f, out = own) => { if (f <= 0 || f >= 1) { out.x = 0; out.y = 0; } else (P[name] || P.curl)(f, sin(PI * f), out); return out; };
/** where the ball is at f 0..1 of its flight from the penalty spot: the line, the surprise gravity's arc and the path together. shot = { path, end, gravity, side } */
const tmp = { x: 0, y: 0 }, BIG = 1.1, TALL = .75;       // how wide and how high the bends are, to suit the goal
R.at = (shot, f, out) => { f = clamp(f, 0, 1); const e = f < 1 ? sin(PI * f) : 0, g = shot.gravity; R.path(shot.path, f, tmp);
  out.x = shot.end.x * f + tmp.x * BIG * (shot.side || 1); out.z = SPOT_Z * (1 - f);
  out.y = max(BALL, BALL + (shot.end.y - BALL) * (g === 'anti' ? f * f : f) + (g === 'heavy' ? .7 : g === 'anti' ? .05 : .3) * e + tmp.y * TALL); return out; };

/* ---- goalies' hands ---- how close is sure to be close enough (m), how far off a tap can be and he still has a chance (times reach), where hands wait, how fast they stretch (m a second), how long before they move,
   and how short of the ball his palm is when his fingertips only just miss */
const REACH = R.REACH = .81, ROUGH = 2.9, HOME = R.HANDS_AT = { x: 0, y: 1.1 }, HANDS = R.HANDS = 7, REACT = .1, MISS = R.MISS = .6;
/* ---- your kick ---- */
const CHANCE = { mid: [.65, .15 / 7], corner: [.4, .09 / 7], fire: [.18, .26 / 7] };       // saved at level 0, and how much each rival level adds
R.saveChance = (zone, corner, s = R.BASE, level = 0) => { const c = CHANCE[zone === 'fire' ? 'fire' : corner ? 'corner' : 'mid']; return clamp((c[0] + c[1] * level) * s.save * (corner ? s.corner : s.middle) * (zone === 'fire' ? s.fireSave : 1), 0, .95); };
R.kick = ({ aim, power, stats: s = R.BASE, gravity = 'moon', level = 0, flow, rnd, lean = 0, retaken = false }) => {
  const f = flow || s.flow || null, trick = f ? ST.flow[f].kick.trick : null, zone = R.zone(power, s), fire = zone === 'fire', dirn = n => n < 0 ? -1 : 1;
  const end = { x: clamp(aim.x, -EDGE, EDGE), y: clamp(clamp(aim.y, LOW, TOP) + ST.GRAVITY[gravity].shift * s.gravity, LOW, TOP) };
  const k = { zone, end, corner: false, outcome: 'goal', how: 'catch', dive: { x: 0, y: 1 }, late: false, flight: max(.24, (fire ? .62 : 1.12 - .35 * power) * s.flight), path: f ? trick : fire ? s.path || 'straight' : 'curl', side: dirn(end.x), gravity, trick, retake: false };
  if (zone === 'over') { end.y = ST.GOAL.h + .55 + rnd() * .7; k.outcome = 'over'; k.dive.x = trick === 'foresee' && lean ? dirn(lean) : clamp(end.x * .8, -2.5, 2.5); k.dive.y = ST.GOAL.h - .5; k.retake = trick === 'retake' && !retaken; return k; }
  if (trick === 'lockon') { end.x = dirn(end.x) * LOCK.x; end.y = aim.y > ST.GOAL.h / 2 ? LOCK.high : LOCK.low; k.lock = { x: end.x, y: end.y }; }
  k.corner = abs(end.x) >= CORNER;
  const told = trick === 'foresee' && lean, wrong = told && abs(end.x) > .5 && dirn(end.x) !== dirn(lean);
  const saved = !wrong && rnd() < R.saveChance(zone, k.corner, s, level), a = rnd(), b = rnd(), c = rnd();
  if (trick === 'ghosts') k.ghosts = [2, 4].map((d, i) => { let x = end.x + d * 1.25; if (x > EDGE) x -= 6.9; return { x: clamp(x, -EDGE, EDGE), y: LOW + .2 + (i ? a : b) * 1.6 }; });
  if (saved) { k.outcome = 'save'; k.how = fire || c < .45 ? 'punch' : 'catch'; k.dive.x = end.x; k.dive.y = end.y; k.retake = trick === 'retake' && !retaken; return k; }
  // a goal: about half the time he goes the right way and his fingertips only just miss, otherwise he was sent the wrong way
  const far = hypot(end.x - HOME.x, end.y - HOME.y), nearly = () => { const g = max(0, 1 - MISS / far); k.dive.x = HOME.x + (end.x - HOME.x) * g; k.dive.y = HOME.y + (end.y - HOME.y) * g; };
  const mid = abs(end.x) < .5, away = mid ? (b < .5 ? -1 : 1) : -dirn(end.x); k.late = a < .55 && !told && far > 1.6; k.dive.x = away * (mid ? 2.3 + b * 1.1 : 1.4 + b * 2); k.dive.y = .35 + c * 1.6;
  if (k.late) nearly(); if (told) { if (wrong) k.dive.x = dirn(lean) * (1.4 + b * 2); else { k.late = true; nearly(); if (dirn(k.dive.x) !== dirn(lean) || abs(k.dive.x) < .4) k.dive.x = dirn(lean) * (abs(end.x) + .8); } }
  if (trick === 'freeze') { k.frozen = k.late = true; k.dive.x = 0; k.dive.y = .95; }
  else if (trick === 'command') { k.kneel = k.late = true; k.dive.x = 0; k.dive.y = .35; }
  else if (trick === 'burn') { k.burn = true; k.late = false; k.dive.x = end.x; k.dive.y = end.y; }
  else if (trick === 'ghosts') { const g = k.ghosts[b < .5 ? 0 : 1]; k.late = false; k.dive.x = g.x; k.dive.y = g.y; }
  else if (trick === 'wild' || trick === 'blackout') { k[trick === 'wild' ? 'clueless' : 'blind'] = true; if (k.late) { k.late = false; k.dive.x = -dirn(end.x) * 2.6; k.dive.y = .5; } }
  return k; };

/* ---- the rival's kick ---- */
/** alien (optional) = who is kicking, for their own fire shot's path.
    Each kick goes about halfway out to one side, so reading the lean is worth it; better rivals go wider, higher, lower and faster.
    Always fair: the ball never gets there before hands that set off, for the right spot, as the boot met it */
R.rivalKick = ({ level = 0, flow = null, rnd, gravity = 'moon', alien = null }) => {
  const q = clamp(level / 7, 0, 1), u = q ** .6, roll = rnd(), bell = () => rnd() + rnd() - 1, dir = rnd() < .5 ? -1 : 1, aim = { x: clamp(dir * (1.83 + .46 * u + bell() * (.82 + .32 * u)), -EDGE, EDGE), y: clamp(1.1 + .08 * u + bell() * (.62 + .45 * u), LOW, TOP) }, over = roll < .06 - .035 * q, fire = !over && (flow || roll > .95 - .38 * q), side = aim.x < 0 ? -1 : 1;
  const end = { x: aim.x, y: over ? ST.GOAL.h + .6 + rnd() * .5 : clamp(aim.y + ST.GRAVITY[gravity].shift, LOW, TOP) }, a = alien && ST.alien[alien], fl = flow && ST.flow[flow], fair = REACT + .06 + hypot(end.x - HOME.x, min(end.y, TOP) - HOME.y) / HANDS;
  return { aim, end, level, luck: rnd(), zone: over ? 'over' : fire ? 'fire' : 'normal', power: over ? .96 : fire ? .76 : .42 + rnd() * .2, flight: max(fair, (.92 - .26 * u) * (fire ? .86 : 1) * (fl ? min(1, .6 + .4 * (fl.kick.flight || 1)) : 1)), path: fl ? fl.kick.trick : fire && a ? a.shot.path : 'curl', side, gravity, flow: flow || null, trick: fl ? fl.kick.trick : null }; };

/* ---- your save ---- */
R.plan = (shot, s = R.BASE) => { const t = s.trick, freeze = t === 'freezeball' ? { at: .55, secs: .7 } : null; return { flight: shot.flight / s.time + (freeze ? freeze.secs : 0), freeze, mark: t === 'foresee' ? { x: shot.end.x, y: shot.end.y } : null, tremble: t === 'pressure', slow: t === 'timeslow' }; };
/** the chance of a save when the best hand ends up d metres from the ball: certain when it's close, then less and less. A tap that was only roughly right still helps a lot, because he can see the ball too */
R.stretch = (d, reach, hard = 1) => d <= reach ? 1 : d >= reach * ROUGH ? 0 : hard * (.94 - .62 * ((d - reach) / (reach * (ROUGH - 1))));
R.keep = ({ taps = [], shot, stats: s = R.BASE, level = shot.level || 0, luck = shot.luck === undefined ? 1 : shot.luck }) => {
  const plan = R.plan(shot, s), t = s.trick, end = { x: shot.end.x, y: shot.end.y }, reach = REACH * s.reach, q = clamp(level / 7, 0, 1), fire = shot.zone === 'fire', out = { saved: false, outcome: 'goal', how: 'catch', hand: { x: HOME.x, y: HOME.y }, end, flight: plan.flight };
  if (!taps.length) { if (shot.zone === 'over') out.outcome = 'over'; return out; }       // your goalie does what you tell him, and nothing else
  const hard = (1 - .16 * q) * (fire ? .94 : 1);
  // how far a hand gets towards each tap before the ball arrives
  const grab = p => { const x = clamp(p.x, -ST.GOAL.w / 2, ST.GOAL.w / 2), y = clamp(p.y, .1, ST.GOAL.h), left = plan.flight + s.tap - p.t - (t === 'pounce' ? 0 : REACT), need = hypot(x - HOME.x, y - HOME.y) / (HANDS * s.stretch), f = need < .001 ? 1 : clamp(left / need, 0, 1); return { x: HOME.x + (x - HOME.x) * f, y: HOME.y + (y - HOME.y) * f }; };
  const two = t === 'twotaps' || t === 'secondtap', used = taps.slice(0, two ? 2 : 1), hands = used.map(grab); let best = Infinity;
  if (t === 'mirror') { out.ghost = { x: -hands[0].x, y: hands[0].y }; hands.push(out.ghost); }
  hands.forEach((h, i) => { const d = hypot(h.x - end.x, h.y - end.y); if (d < best) { best = d; out.hand = h; if (out.ghost) out.by = i ? 'ghost' : 'robot'; } });
  if (two) out.hands = hands;
  if (shot.zone === 'over') { out.outcome = 'over'; return out; }
  if (t === 'gravitywell') { end.x += (out.hand.x - end.x) * s.pull; end.y = max(BALL, end.y + (out.hand.y - end.y) * s.pull); best *= 1 - s.pull; out.pulled = true; }
  const chance = R.stretch(best, reach, hard);
  out.saved = chance >= 1 || luck < chance; if (out.saved) { out.outcome = 'save'; if (best > reach) out.hand.x = end.x, out.hand.y = end.y; }
  out.how = t === 'goldgloves' ? 'catch' : t === 'blast' || fire || best > reach * .55 ? 'punch' : 'catch';
  if (t === 'goldgloves') out.gold = true; if (t === 'blast') out.blast = out.saved; return out; };

/* ---- the Flow meter, 0..100 ---- events: goal, fire (instead of goal), corner (as well), save, and miss/saved/let/over */
const FILL = { goal: 30, fire: 45, corner: 10, save: 35 };
R.meter = { start: (s = R.BASE) => clamp(s.startMeter, 0, 100), add: (m, event, s = R.BASE) => clamp(Math.round(m + (FILL[event] || 10) * s.meter + (event === 'goal' || event === 'fire' ? s.goalMeter : event === 'save' ? s.saveMeter : 0)), 0, 100) };

/* ---- the shootout ---- */
/** state = { mode, me:[true = goal, ...my kicks], them:[true = goal, ...their kicks] }. In 'kick' and 'keep' there are five kicks, and three goals or three saves win.
    gives { turn 'me'|'them'|null (who kicks next), round (from 1), sudden, over, won true|false|null, meGoals, themGoals }. In 'keep', meGoals = saves; in 'kick', themGoals = kicks that didn't go in */
R.shootout = ({ mode = 'full', me = [], them = [] }) => { const yes = l => l.reduce((n, v) => n + (v ? 1 : 0), 0), N = R.KICKS;
  if (mode !== 'full') { const l = mode === 'kick' ? me : them, g = yes(l), over = l.length >= N, my = mode === 'kick' ? g : l.length - g, th = l.length - my; return { turn: over ? null : mode === 'kick' ? 'me' : 'them', round: min(N, l.length + 1), sudden: false, over, won: over ? my > th : null, meGoals: my, themGoals: th }; }
  const a = yes(me), b = yes(them), na = me.length, nb = them.length, sudden = na >= N && nb >= N;
  const over = sudden ? na === nb && a !== b : a > b + max(0, N - nb) || b > a + max(0, N - na);
  return { turn: over ? null : na <= nb ? 'me' : 'them', round: min(na, nb) + 1, sudden: sudden && !over, over, won: over ? a > b : null, meGoals: a, themGoals: b }; };

/** true when a miss now could lose it: the other side would win there and then, or with their very next kick. For Big Moment */
R.mustScore = ({ mode = 'full', me = [], them = [] }) => { if (mode === 'keep') return false; const after = R.shootout({ mode, me: [...me, false], them: mode === 'full' ? [...them, true] : [] }); return mode === 'kick' ? me.filter(v => !v).length >= 2 && me.filter(Boolean).length < 3 : after.over && after.won === false; };

/* ---- the slot machines ---- luck = spins in a row without an Epic or better */
const EPIC = 3;
/** the 8 chances out of 100, common first. pity = the MORE LUCK button: false = the plain chances every time */
R.odds = (luck = 0, pity = true) => { if (!pity) luck = 0; const E = ST.ECON, w = ST.RARITIES.map(r => r.weight), hi = w.slice(EPIC).reduce((a, b) => a + b), want = luck >= E.luckSure - 1 ? 100 : min(99, hi * (1 + E.luckStep * max(0, luck - E.luckFrom + 1))); return w.map((v, i) => i >= EPIC ? v * want / hi : v * (100 - want) / (100 - hi)); };
/** pool 'alien'|'flow'; owned = list of ids, or an object with a key for each id. Inside a rarity, one you don't have is three times as likely as a repeat. pity false: luck does nothing and comes back unchanged */
R.spin = ({ pool, owned = {}, luck = 0, pity = true, rnd }) => { const odds = R.odds(luck, pity), has = id => Array.isArray(owned) ? owned.includes(id) : !!owned[id], list = Array.isArray(pool) ? pool : pool === 'flow' ? ST.FLOWS : ST.ALIENS;
  let r = rnd() * 100, i = 0; while (i < 7 && r >= odds[i]) r -= odds[i++]; while (odds[i] === 0) i++;
  const from = list.filter(x => x.rarity === ST.RARITIES[i].id), w = from.map(x => has(x.id) ? 1 : 3); let q = rnd() * w.reduce((a, b) => a + b), j = 0; while (j < from.length - 1 && q >= w[j]) q -= w[j++];
  return { id: from[j].id, rarity: from[j].rarity, repeat: has(from[j].id), luck: !pity ? luck : i >= EPIC ? 0 : luck + 1 }; };
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
