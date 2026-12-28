/* Your progress: coins, level, what you own, quests and the daily prize. Kept on this phone only; nothing is ever sent anywhere.
   Works without a page (tests) and when the phone blocks storage (it just forgets when you close it).
   me() = { alien, flow, stars, flowStars, level, xp, xpNeed, coins, wins, beaten, trial }. While trial() is true, me().flow is 'cosmic' (lent); get().flow is the one you own.
   Give both me().stars and me().flowStars to ST.rules.stats so repeats are worth having.
   goalie() / setGoalie('robot'|'alien') = who saves for Team Nana. ultimate() = how the race for the robot kicker is going.
   Humans live in the same place as the aliens: get().aliens has a key for everyone you own, and 'alien' as a kind means any player. hello() = the greeting this player hasn't had yet. */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {}, S = ST.save = {}, E = ST.ECON; S.KEY = 'spacetime.save.2';   // never change this: it's where everyone's progress already is
const int = (v, lo, hi, d) => typeof v === 'number' && Number.isFinite(v) && v >= lo ? Math.min(hi, Math.floor(v)) : d, isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d));
const TOTALS = ['games', 'wins', 'goals', 'saves', 'fireGoals', 'cornerGoals', 'awakenings', 'matches'], MAX = 9999999, FIRST = ['play2', 'score3', 'flow1'], ids = l => l.map(x => x.id), STARTERS = ['zoom', 'rookie'],
  OLD = [...ST.ALIENS, ST.ULTIMATE], PLAYERS = [...ST.PLAYERS, ST.ULTIMATE, ST.MINE];   // everyone you can own: all 32, the robot kicker, then the one you make yourself. OLD: how version 1 codes count, from before the humans came
let store = null, d = null;
/* the day where the player is, not UTC */
S.dateOf = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
S.clock = () => S.dateOf(new Date());

/* anything → a save that is safe to use. Unknown or silly parts become the starting value */
const own = (o, table, ...start) => { const out = {}; if (o && typeof o === 'object') for (const x of table) if (o[x.id]) out[x.id] = { stars: int(o[x.id].stars, 1, 5, 1) }; for (const id of start) if (!out[id]) out[id] = { stars: 1 }; return out; };
/* who still needs a greeting: 'choose' = brand new, so pick who to be; 'rookie' = played before the humans came, so meet Rookie; 'done' = neither */
const HELLO = ['choose', 'rookie', 'done'], played = o => !!o.finished || o.xp > 0 || ['aliens', 'flows'].some(k => o[k] && Object.keys(o[k]).some(id => id !== 'zoom' && id !== 'speed'));
/* side = who you play for, foe = who you play against, last = your captain for each side. You are whatever your player is; the robot can captain either */
const STAR = { alien: 'zoom', human: 'rookie' }, kindOf = id => ST.alien[id] && !ST.alien[id].robot && !ST.alien[id].own ? ST.alien[id].kind : null;
const sides = (o, aliens) => { const side = kindOf(aliens[o.alien] ? o.alien : 'zoom') || (o.side === 'human' ? 'human' : 'alien'), last = {}; for (const k of ST.KINDS) { const id = o.last && o.last[k]; last[k] = typeof id === 'string' && aliens[id] && [k, null].includes(kindOf(id)) ? id : STAR[k]; } if (aliens[o.alien]) last[side] = o.alien; return { side, foe: ST.KINDS.includes(o.foe) ? o.foe : ST.other(side), last }; };
/* the player you made: its looks are kept beside it, and one can't be there without the other */
const dress = (o, aliens) => { if (!aliens.mine) { ST.wear(null); return null; } return ST.wear(o.mine); };
const clean = o => { o = o && typeof o === 'object' ? o : {}; const aliens = own(o.aliens, PLAYERS, ...STARTERS), flows = own(o.flows, ST.FLOWS, 'speed'), seen = new Set(), l = o.luck || {}, t = o.totals || {}, dy = o.daily || {};
  const quests = (Array.isArray(o.quests) ? o.quests : []).filter(q => q && ST.QUESTS.some(x => x.id === q.id) && !seen.has(q.id) && seen.add(q.id)).slice(0, 3).map(q => ({ id: q.id, done: int(q.done, 0, 99, 0), paid: !!q.paid }));
  return { coins: int(o.coins, 0, MAX, E.start), xp: int(o.xp, 0, MAX, 0), alien: aliens[o.alien] ? o.alien : 'zoom', flow: flows[o.flow] ? o.flow : 'speed', aliens, flows, luck: { alien: int(l.alien, 0, E.luckSure - 1, 0), flow: int(l.flow, 0, E.luckSure - 1, 0) },
    beaten: ids(ST.RIVALS).filter(id => Array.isArray(o.beaten) && o.beaten.includes(id)), quests, questDay: isDate(o.questDay) ? o.questDay : '', daily: { last: isDate(dy.last) ? dy.last : '', day: int(dy.day, 0, E.daily.length, 0) },
    goalie: ST.KEEPERS.some(k => k.id === o.goalie) ? o.goalie : 'robot', totals: Object.fromEntries(TOTALS.map(k => [k, int(t[k], 0, MAX, 0)])), finished: !!o.finished, lucky: { alien: !(o.lucky && o.lucky.alien === false), flow: !(o.lucky && o.lucky.flow === false) }, sound: o.sound !== false, music: o.music !== false, hello: HELLO.includes(o.hello) ? o.hello : played(o) ? 'rookie' : 'choose', ...sides(o, aliens), mine: dress(o, aliens) }; };

/** load(store) is for tests; the game calls load() and gets localStorage */
S.load = st => { store = st === undefined ? (() => { try { return root.localStorage; } catch (e) { return null; } })() : st; let o = null; try { o = JSON.parse(store.getItem(S.KEY)); } catch (e) {} d = clean(o); deal(); return d; };
S.get = () => d || S.load();
S.put = () => { try { store.setItem(S.KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
S.set = (k, v) => { S.get()[k] = v; S.put(); };
S.erase = () => { d = clean(null); deal(); S.put(); };

/** level n needs 80 + 30 × (n - 1) */
S.levelOf = xp => { let level = 1, need = 80; while (xp >= need) { xp -= need; level++; need += 30; } return { level, into: xp, need }; };
S.trial = () => !S.get().finished;
S.me = () => { S.get(); const l = S.levelOf(d.xp), flow = S.trial() ? 'cosmic' : d.flow; return { alien: d.alien, flow, stars: d.aliens[d.alien].stars, flowStars: d.flows[flow] ? d.flows[flow].stars : 1, level: l.level, xp: l.into, xpNeed: l.need, coins: d.coins, wins: d.totals.wins, beaten: d.beaten, trial: S.trial() }; };
/** can you play this rival yet? The first always; the others once you have beaten the one before */
S.open = id => { const r = ST.rival[id]; return !!r && (r.i === 0 || S.get().beaten.includes(ST.RIVALS[r.i - 1].id) || d.beaten.includes(id)); };

/* ---- the first hello ---- */
/** → 'choose' | 'rookie' | 'done' (see above) */
S.hello = () => S.get().hello;
/** they've been greeted. id = who they chose to play as, if they did */
S.greeted = id => { S.get().hello = 'done'; if (id && d.aliens[id]) captain(id); S.put(); };

/* ---- who you play for and against ---- */
/* a new captain. If they are from the other side you change sides, and an aliens against humans game stays one */
const captain = id => { const k = kindOf(id) || d.side; if (k !== d.side) { if (d.foe !== d.side) d.foe = d.side; d.side = k; } d.alien = id; d.last[k] = id; };
/** → { us, them: 'alien'|'human', home: are you at home } */
S.sides = () => { S.get(); const us = d.side = kindOf(d.alien) || d.side; return { us, them: d.foe, home: ST.atHome(us, d.foe) }; };
/** play for the aliens or the humans: the captain you last used for them comes back. Who you play against stays as it was */
S.playFor = k => { if (!ST.KINDS.includes(k)) return; S.get(); d.side = k; d.alien = d.aliens[d.last[k]] ? d.last[k] : STAR[k]; S.put(); };
S.playAgainst = k => { if (ST.KINDS.includes(k)) S.set('foe', k); };
/** what Team Nana wears: white at home, black away */
S.kit = () => S.sides().home ? ST.NANA.kit : ST.NANA.away;

/* ---- who saves for Team Nana ---- */
S.goalie = () => S.get().goalie;
S.setGoalie = id => { if (!ST.KEEPERS.some(k => k.id === id)) return false; S.set('goalie', id); return true; };
/* ---- the ultimate prize: beat all 8 rivals, in any mode ---- */
/** → { won, beaten: how many, of: 8, left: [rival ids still to beat] } */
S.ultimate = () => { const left = ids(ST.RIVALS).filter(id => !S.get().beaten.includes(id)); return { won: !!d.aliens[ST.ULTIMATE.id], beaten: ST.RIVALS.length - left.length, of: ST.RIVALS.length, left }; };

/* ---- the player you make yourself (looks and lists: mine.js) ---- */
/** → { made, open: can you make one, wins, need } */
S.mine = () => ({ made: !!S.get().aliens.mine, open: !!d.aliens.mine || d.totals.wins >= E.mineWins, wins: Math.min(d.totals.wins, E.mineWins), need: E.mineWins });
S.looks = () => S.get().mine || ST.cleanLooks(null);
/** keeps the looks, and the player is yours. → true the first time */
S.make = looks => { if (!S.mine().open) return false; const first = !d.aliens.mine; if (first) d.aliens.mine = { stars: 5 }; d.mine = ST.wear(looks); S.put(); return first; };

/* ---- quests: three at a time. A finished one is swapped the next day; the others wait, keeping their progress ---- */
const quest = id => ST.QUESTS.find(q => q.id === id), dayNo = s => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
const deal = () => { const today = S.clock(); if (d.questDay && dayNo(d.questDay) - dayNo(today) > 1) d.questDay = '';   // the phone's date was moved on and put back
  if (d.quests.length === 3 && (d.questDay >= today || !d.quests.some(q => q.paid))) { if (d.questDay < today) { d.questDay = today; S.put(); } return; }
  const old = ids(d.quests), first = !old.length; d.quests = d.quests.filter(q => !q.paid); const all = ST.QUESTS, from = first ? FIRST.map(quest) : all.map((x, i) => all[(i * 5 + dayNo(today) * 7) % all.length]);
  for (const strict of [true, false]) for (const q of from) if (d.quests.length < 3 && !d.quests.some(x => x.id === q.id) && !old.includes(q.id) && !(strict && d.quests.some(x => quest(x.id).stat === q.stat))) d.quests.push({ id: q.id, done: 0, paid: false });
  d.questDay = today; S.put(); };
/** → [{ id, text, stat, n, coins, done, ready, paid }] */
S.quests = () => { S.get(); deal(); return d.quests.map(q => { const x = quest(q.id), done = Math.min(q.done, x.n); return { id: x.id, text: x.text, stat: x.stat, n: x.n, coins: x.coins, done, ready: done >= x.n && !q.paid, paid: q.paid }; }); };
/** → coins paid, or 0 */
S.claimQuest = id => { const q = S.quests().find(x => x.id === id); if (!q || !q.ready) return 0; d.quests.find(x => x.id === id).paid = true; d.coins += q.coins; S.put(); return q.coins; };

/* ---- the daily prize: seven days, then round again. Missing a day never loses your place ---- */
S.canClaim = (today = S.clock()) => { S.get(); return isDate(today) && (!d.daily.last || today > d.daily.last || dayNo(d.daily.last) - dayNo(today) > 1); };
/** → { day 1-7, coins } or null if you've had today's */
S.claimDaily = (today = S.clock()) => { if (!S.canClaim(today)) return null; const day = d.daily.day % E.daily.length + 1, coins = E.daily[day - 1]; d.daily = { last: today, day }; d.coins += coins; S.put(); return { day, coins }; };

/* ---- after a game ---- */
/** → { coins: [{ why, n }], xp, levelUps: [levels reached], quests: [ids finished just now], daily (a prize is waiting), unlocked (rival id or null), first (it was your first game), ultimate (this game won you the robot kicker: true only once) } */
S.reward = r => { S.get(); deal(); const n = k => int(r[k], 0, 999, 0), rid = r.rival && (r.rival.id || r.rival), first = !d.finished, out = { coins: [], xp: 0, levelUps: [], quests: [], daily: false, unlocked: null, first, ultimate: false };
  const pay = (why, c) => { if (c > 0) { out.coins.push({ why, n: c }); d.coins += c; } }, won = r.won === true, many = (c, one, more) => `${c} ${c === 1 ? one : more}`;
  won ? pay('You won!', E.win) : r.won === null ? pay('Level game', E.draw) : pay('Good try', E.lose);
  pay(many(n('goals'), 'goal', 'goals'), n('goals') * E.goal); pay(many(n('saves'), 'save', 'saves'), n('saves') * E.save); pay(many(n('fireGoals'), 'fire goal', 'fire goals'), n('fireGoals') * E.fire);
  const was = S.levelOf(d.xp).level; out.xp = (won ? E.xpWin : E.xpPlay) + n('goals') * E.xpGoal; d.xp += out.xp; for (let l = was + 1; l <= S.levelOf(d.xp).level; l++) { out.levelUps.push(l); pay('Level ' + l + '!', E.levelUp); }
  const add = { games: 1, wins: won ? 1 : 0, matches: r.game === 'match' ? 1 : 0, goals: n('goals'), saves: n('saves'), fireGoals: n('fireGoals'), cornerGoals: n('cornerGoals'), awakenings: n('awakenings') };
  for (const k of TOTALS) d.totals[k] += add[k]; for (const q of d.quests) { const x = quest(q.id); if (q.done < x.n) { q.done = Math.min(x.n, q.done + add[x.stat]); if (q.done >= x.n) out.quests.push(q.id); } }
  if (won && ST.rival[rid] && !d.beaten.includes(rid)) { const next = ST.RIVALS[ST.rival[rid].i + 1]; if (next && !S.open(next.id)) out.unlocked = next.id; d.beaten = ids(ST.RIVALS).filter(x => x === rid || d.beaten.includes(x)); }
  if (!d.aliens[ST.ULTIMATE.id] && d.beaten.length === ST.RIVALS.length) { d.aliens[ST.ULTIMATE.id] = { stars: 1 }; out.ultimate = true; }
  d.finished = true; out.daily = S.canClaim(); S.put(); return out; };

/* ---- the slot machines ---- */
S.canSpin = () => S.get().coins >= E.spin;
/** MORE LUCK, remembered for each machine. On: the luck bar fills and makes an Epic likelier. Off: the same odds every spin, and the bar keeps what it had */
S.lucky = kind => S.get().lucky[kind];
S.setLucky = (kind, yes) => { S.get().lucky[kind] = !!yes; S.put(); };
/** the real chances of the next spin, common first */
S.odds = kind => ST.rules.odds(S.get().luck[kind], d.lucky[kind]);
/** how many more spins until an Epic or better is certain */
S.sure = kind => E.luckSure - S.get().luck[kind];
/** pays, picks, keeps and saves straight away. → { kind, id, rarity, repeat, stars, gained (a new star), back (coins), coins (what you have now) } or null if you can't afford it */
S.spin = (kind, rnd = Math.random) => { S.get(); if (d.coins < E.spin) return null; const has = kind === 'flow' ? d.flows : d.aliens, r = ST.rules.spin({ pool: kind === 'flow' ? kind : ST.PLAYERS, owned: has, luck: d.luck[kind], pity: d.lucky[kind], rnd }); d.coins -= E.spin; d.luck[kind] = r.luck; let back = 0, gained = false;
  if (r.repeat) { back = E.repeat; d.coins += back; if (has[r.id].stars < 5) { has[r.id].stars++; gained = true; } } else has[r.id] = { stars: 1 };
  S.put(); return { kind, id: r.id, rarity: r.rarity, repeat: r.repeat, stars: has[r.id].stars, gained, back, coins: d.coins }; };
S.equip = (kind, id) => { S.get(); if (!(kind === 'flow' ? d.flows : d.aliens)[id]) return false; if (kind === 'flow') d.flow = id; else captain(id); S.put(); return true; };

/* ---- the save code: everything packed into about 90 letters, with a check so a typing slip is noticed ---- */
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', VER = 3;   // version 1 had only the 16 aliens, version 2 no player of your own. Their codes must always work
const check = b => { let h = 0x811c9dc5; for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193); } return (h ^ h >>> 16) >>> 0; };
S.code = () => { S.get(); const b = [VER], num = v => { while (v > 127) { b.push(v & 127 | 128); v = Math.floor(v / 128); } b.push(v); }, day = s => num(s ? Math.max(0, dayNo(s) - 20000) : 0);
  const us = S.sides().us; num(d.coins); num(d.xp); num(PLAYERS.findIndex(a => a.id === d.alien)); num(ST.flow[d.flow].i); num(d.luck.alien); num(d.luck.flow); for (const [t, o] of [[ST.PLAYERS, d.aliens], [ST.FLOWS, d.flows]]) for (let i = 0; i < t.length; i += 2) num((o[t[i].id] ? o[t[i].id].stars : 0) + 8 * (o[t[i + 1].id] ? o[t[i + 1].id].stars : 0));
  num(ST.RIVALS.reduce((n, r) => n + (d.beaten.includes(r.id) ? 1 << r.i : 0), 0)); num((d.finished ? 1 : 0) + (d.lucky.alien ? 0 : 2) + (d.lucky.flow ? 0 : 4) + (d.goalie === 'alien' ? 8 : 0) + (d.aliens[ST.ULTIMATE.id] ? 16 : 0) + (us === 'human' ? 32 : 0) + (d.foe === 'human' ? 64 : 0)); num(d.daily.day); day(d.daily.last); day(d.questDay); for (const q of d.quests) num(ST.QUESTS.findIndex(x => x.id === q.id) * 32 + q.done * 2 + (q.paid ? 1 : 0)); for (const k of TOTALS) num(d.totals[k]);
  num(d.aliens.mine ? 1 : 0); if (d.aliens.mine) { for (const k of ST.LOOK_KEYS) num(d.mine[k]); num([...d.mine.name].length); for (const ch of d.mine.name) num(ch.codePointAt(0)); }
  const c = check(b); b.push(c & 255, c >> 8 & 255, c >> 16 & 255); let s = 'ST', bits = 0, n = 0; for (const x of b) { bits = bits << 8 | x; n += 8; while (n >= 6) { n -= 6; s += A64[bits >> n & 63]; } bits &= (1 << n) - 1; } if (n) s += A64[bits << 6 - n & 63]; return s; };
/** true if it worked. A code that isn't right changes nothing */
S.fromCode = text => { if (typeof text !== 'string') return false; const s = text.replace(/\s+/g, ''); if (!/^ST[\w-]{20,400}$/.test(s)) return false; const b = []; let bits = 0, n = 0; for (const ch of s.slice(2)) { bits = bits << 6 | A64.indexOf(ch); n += 6; if (n >= 8) { n -= 8; b.push(bits >> n & 255); } bits &= (1 << n) - 1; } if (n >= 6 || bits) return false;
  const sum = b.splice(-3), c = check(b); if (sum[0] !== (c & 255) || sum[1] !== (c >> 8 & 255) || sum[2] !== (c >> 16 & 255) || b[0] < 1 || b[0] > VER) return false; const old = b[0] === 1;
  let i = 1, ok = true; const num = () => { let v = 0, m = 1, x; do { if (i >= b.length) { ok = false; return 0; } x = b[i++]; v += (x & 127) * m; m *= 128; } while (x & 128); return v; }, day = () => { const v = num(); return v && v < 40000 ? new Date((v + 20000) * 864e5).toISOString().slice(0, 10) : ''; };
  const o = { coins: num(), xp: num(), alien: ((old ? OLD : PLAYERS)[num()] || {}).id, flow: (ST.FLOWS[num()] || {}).id, luck: { alien: num(), flow: num() }, aliens: {}, flows: {} };
  for (const [t, to] of [[old ? ST.ALIENS : ST.PLAYERS, o.aliens], [ST.FLOWS, o.flows]]) for (let j = 0; j < t.length; j += 2) { const v = num(); if (v & 7) to[t[j].id] = { stars: v & 7 }; if (v >> 3) to[t[j + 1].id] = { stars: v >> 3 }; }
  const mask = num(); o.beaten = ids(ST.RIVALS).filter((x, j) => mask >> j & 1); const flags = num(); o.finished = !!(flags & 1); o.lucky = { alien: !(flags & 2), flow: !(flags & 4) }; o.goalie = flags & 8 ? 'alien' : 'robot'; if (flags & 16) o.aliens[ST.ULTIMATE.id] = { stars: 1 }; if (!old) { o.side = flags & 32 ? 'human' : 'alien'; o.foe = flags & 64 ? 'human' : 'alien'; } o.daily = { day: num(), last: day() }; o.questDay = day(); o.quests = [0, 0, 0].map(() => { const v = num(); return { id: (ST.QUESTS[v >> 5] || {}).id, done: v >> 1 & 15, paid: !!(v & 1) }; }); o.totals = {}; for (const k of TOTALS) o.totals[k] = num();
  if (b[0] > 2 && num()) { o.aliens.mine = { stars: 5 }; o.mine = {}; for (const k of ST.LOOK_KEYS) o.mine[k] = num(); let n = num(); o.mine.name = ''; if (n > 10) return false; while (n-- > 0) { const v = num(); if (v < 1 || v > 0x10ffff) return false; o.mine.name += String.fromCodePoint(v); } }
  if (!ok || i !== b.length) return false; S.get(); o.sound = d.sound; o.music = d.music; o.hello = old && d.hello === 'rookie' ? 'rookie' : 'done'; d = clean(o); deal(); S.put(); return true; };
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
