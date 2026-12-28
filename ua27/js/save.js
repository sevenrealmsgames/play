/* UA27: everything the game remembers on this phone, and the rules for coins, packs, season, cup, divisions and objectives.
   The save is plain data (ids and numbers) with a version. It is kept twice, so a broken copy never loses a collection,
   and the game still works when the browser refuses to store anything. */
(function (root) { 'use strict'; const UA = root.UA = root.UA || {}, D = UA.data, S = UA.save = {};
  const KEY = 'ua27.save', VERSION = 1, FORMS = Object.keys(D.FORMATIONS), PACKS = ['bronze', 'silver', 'gold', 'elite'];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, int = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(Math.round(+v), a, b) : d, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, arr = a => Array.isArray(a) ? a : [];
  const seedNow = () => Math.floor(Math.random() * 2 ** 31), isClub = id => D.clubs.some(c => c.id === id), isSide = id => D.sides.some(c => c.id === id);
  // The browser may throw as soon as storage is touched (private mode, blocked cookies)
  const disk = { get(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { root.localStorage.removeItem(k); } catch (e) {} } };

  // ---------- settings: every value the game may hold. The first one is what a new phone gets ----------
  S.CHOICES = { sound: [1, .5, 0], music: [.6, 1, .3, 0], halfMins: [3, 2, 4, 6], difficulty: [1, 0, 2, 3, 4, 5], lefty: [false, true], camera: ['tv', 'close', 'wide'], graphics: ['auto', 'low', 'medium', 'high'], time: ['night', 'day', 'dusk'] };
  S.DIFFICULTY = ['Beginner', 'Amateur', 'Semi-pro', 'Professional', 'World class', 'Legendary'];

  // ---------- a brand new save ----------
  const COUNTS = ['played', 'won', 'goals', 'clean', 'packs', 'cupWins', 'cups', 'seasonGames', 'eliteWins', 'bigWins', 'sold'];
  const fresh = () => { const seed = seedNow(), start = starter(seed);
    return { v: VERSION, seed, coins: 2000, xp: 0, club: 'tan', rival: 'kau', cards: start.all, squad: { name: 'My Elite Squad', kit: 'you', formation: 'Balanced', xi: start.xi, bench: start.bench }, packs: { bronze: 0, silver: 1, gold: 1, elite: 0 }, gift: { day: 0, streak: 0 }, season: null, cup: null, div: newDiv(10), best: 10, count: Object.fromEntries(COUNTS.map(k => [k, 0])), claimed: [], settings: Object.fromEntries(Object.entries(S.CHOICES).map(([k, v]) => [k, v[0]])) }; };
  const newDiv = n => ({ n, seed: seedNow(), w: 0, d: 0, l: 0, run: '' });
  // Twenty-two bronze and silver players who can really fill a side, a few of them from the same club or country
  function starter(seed) { const r = D.rng(seed), home = D.clubs[8 + Math.floor(r() * 12)], got = new Set(), take = (pos, a, b) => { const l = D.players.filter(p => p.pos === pos && p.ovr >= a && p.ovr <= b && !got.has(p.id)).map(p => [p, r() + (p.club === home.id ? .28 : 0) + (p.nation === home.nation ? .2 : 0)]).sort((x, y) => y[1] - x[1]); const c = (l[0] || D.players.filter(p => p.pos === pos && !got.has(p.id)).map(p => [p, p.ovr]).sort((x, y) => x[1] - y[1])[0])[0]; got.add(c.id); return c.id; };
    const xi = D.FORMATIONS.Balanced.map((s, i) => i === 10 ? take('WG', 68, 71) : take(s.pos, 59, i % 3 ? 65 : 68)), bench = ['HK', 'PR', 'LK', 'FL', 'HB', 'FF', 'WG'].map(p => take(p, 57, 64)); return { xi, bench, all: [...xi, ...bench] }; }

  // ---------- checking a save: anything missing or silly is put right, one field at a time ----------
  const card = id => typeof id === 'string' && D.player(id) ? id : null;
  function clean(raw) { const o = obj(raw), f = fresh(), had = arr(o.cards).filter(card); if (!had.length) had.push(...f.cards); const cards = [...new Set(had)], own = new Set(cards), seen = new Set();
    const slot = id => own.has(id) && !seen.has(id) ? (seen.add(id), id) : null, fill = (a, n) => Array.from({ length: n }, (_, i) => slot(arr(a)[i])), q = obj(o.squad), s = obj(o.settings), g = obj(o.gift), p = obj(o.packs), c = obj(o.count), d = obj(o.div), score = x => [int(arr(x)[0], 0, 250, 0), int(arr(x)[1], 0, 250, 0)];
    const out = { v: VERSION, seed: int(o.seed, 0, 2 ** 31, f.seed), coins: int(o.coins, 0, 99999999, f.coins), xp: int(o.xp, 0, 9999999, 0), club: isSide(o.club) ? o.club : f.club, rival: isSide(o.rival) ? o.rival : f.rival, cards,
      squad: { name: (typeof q.name === 'string' ? q.name : '').replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 18).trim() || f.squad.name, kit: q.kit === 'you' || isClub(q.kit) ? q.kit : 'you', formation: FORMS.includes(q.formation) ? q.formation : 'Balanced', xi: fill(q.xi, 15), bench: fill(q.bench, 7) },
      packs: Object.fromEntries(PACKS.map(k => [k, int(p[k], 0, 999, 0)])), gift: { day: int(g.day, 0, 99999, 0), streak: int(g.streak, 0, 9999, 0) }, season: null, cup: null, best: int(o.best, 1, 10, 10),
      div: { n: int(d.n, 1, 10, 10), seed: int(d.seed, 0, 2 ** 31, f.div.seed), run: (typeof d.run === 'string' ? d.run : '').replace(/[^WDL]/g, '').slice(0, 7), w: 0, d: 0, l: 0 }, count: Object.fromEntries(COUNTS.map(k => [k, int(c[k], 0, 9999999, 0)])), claimed: arr(o.claimed).filter(id => S.GOALS.some(x => x.id === id)),
      settings: Object.fromEntries(Object.entries(S.CHOICES).map(([k, v]) => [k, v.includes(s[k]) ? s[k] : v[0]])) };
    for (const x of out.div.run) out.div[x.toLowerCase()]++;
    const e = obj(o.season); if (isClub(e.club)) out.season = { club: e.club, seed: int(e.seed, 0, 2 ** 31, 1), mine: arr(e.mine).slice(0, 19).map(score), scorers: Object.fromEntries(Object.entries(obj(e.scorers)).filter(([k]) => card(k)).map(([k, v]) => [k, int(v, 0, 200, 0)])), paid: !!e.paid };
    const k = obj(o.cup); if (isClub(k.club)) out.cup = { club: k.club, seed: int(k.seed, 0, 2 ** 31, 1), mine: arr(k.mine).slice(0, 4).map(x => arr(x).length > 2 ? [...score(x), int(x[2], 0, 30, 0), int(x[3], 0, 30, 0)] : score(x)) };
    return out; }

  // ---------- reading and writing ----------
  // To change the shape of a save: raise VERSION and add MIGRATE[old] = o => the next version's shape. Never delete one
  const MIGRATE = {};
  const read = text => { let o; try { o = JSON.parse(text); } catch (e) { return null; } if (!o || typeof o !== 'object' || Array.isArray(o)) return null; let v = int(o.v, 0, 999, 0); if (!v) return null; if (v > VERSION) return 'newer'; while (v < VERSION) { o = MIGRATE[v](o); v++; } return clean(o); };
  S.problem = null; // 'broken' = the save was damaged and could not be mended, 'newer' = it comes from a newer game, 'full' = this phone won't store it
  S.load = () => { const a = disk.get(KEY), b = disk.get(KEY + '.bak'); S.problem = null; S.locked = false; let d = a ? read(a) : null;
    if (d === 'newer') { S.problem = 'newer'; S.locked = true; d = null; } else if (!d && b) { d = read(b); if (d === 'newer') { S.problem = 'newer'; S.locked = true; d = null; } } if (!d && a && !S.locked) { S.problem = 'broken'; disk.set(KEY + '.broken', a); }
    S.data = d || fresh(); if (!d) S.store(); return S.data; };
  S.store = () => { if (S.locked) return false; const text = JSON.stringify(S.data), old = disk.get(KEY); if (old && old !== text && read(old)) disk.set(KEY + '.bak', old); const ok = disk.set(KEY, text); if (ok && !disk.get(KEY + '.bak')) disk.set(KEY + '.bak', text); if (!ok) S.problem = 'full'; else if (S.problem === 'full') S.problem = null; return ok; };
  S.reset = () => { disk.del(KEY); disk.del(KEY + '.bak'); S.locked = false; S.problem = null; S.data = fresh(); S.store(); };
  Object.defineProperty(S, 'settings', { get: () => S.data.settings });
  S.set = (k, v) => { if (!S.CHOICES[k] || !S.CHOICES[k].includes(v)) return false; S.data.settings[k] = v; S.store(); return true; };
  const pay = n => { S.data.coins = clamp(S.data.coins + Math.round(n), 0, 99999999); };

  // ---------- levels ----------
  S.level = (xp = S.data.xp) => { let n = 1, need = 300; while (xp >= need) { xp -= need; n++; need = 200 + n * 100; } return { n, have: xp, need }; };

  // ---------- cards: owning, selling, the squad ----------
  S.owns = id => S.data.cards.includes(id);
  S.price = c => c.rarity === 'icon' ? 6000 : c.ovr >= 84 ? 1500 + (c.ovr - 84) * 350 : c.ovr >= 75 ? 200 + (c.ovr - 75) * 55 : c.ovr >= 65 ? 60 + (c.ovr - 65) * 8 : 25 + (c.ovr - 57) * 3;
  S.inSquad = id => { const q = S.data.squad; return q.xi.includes(id) ? 'xi' : q.bench.includes(id) ? 'bench' : ''; };
  S.sell = id => { const c = D.player(id); if (!c || !S.owns(id) || S.inSquad(id)) return 0; S.data.cards = S.data.cards.filter(x => x !== id); const n = S.price(c); pay(n); S.data.count.sold++; S.store(); return n; };
  S.collection = () => S.data.cards.map(D.player);
  // Puts a player in a place ('xi' or 'bench', number). Whoever was there takes his old place
  S.place = (where, i, id) => { const q = S.data.squad, was = q[where][i]; for (const l of ['xi', 'bench']) { const k = q[l].indexOf(id); if (k >= 0 && id) q[l][k] = was; } q[where][i] = id; S.store(); };
  S.formation = f => { if (!FORMS.includes(f)) return; const q = S.data.squad, b = D.best(q.xi.filter(Boolean).map(D.player), f); q.formation = f; q.xi = b.xi.map(c => c ? c.id : null); S.store(); };
  // The strongest fifteen from everything owned, with chemistry counted
  S.auto = () => { const q = S.data.squad, all = S.collection(), value = xi => D.lines(xi, q.formation).ovr * 15 + D.chemistry(xi, q.formation).total * .35, b = D.best(all, q.formation); let xi = b.xi, top = value(xi);
    for (let go = true, n = 0; go && n < 4; n++) { go = false; for (let i = 0; i < 15; i++) for (const c of all) if (xi[i] && !xi.includes(c) && D.fit(c, D.FORMATIONS[q.formation][i].pos) >= .92 && c.ovr > xi[i].ovr - 5) { const t = xi.slice(); t[i] = c; const v = value(t); if (v > top + .01) { xi = t; top = v; go = true; } } }
    q.xi = xi.map(c => c ? c.id : null); q.bench = D.bench(all.filter(c => !xi.includes(c)).sort((a, b) => b.ovr - a.ovr)).map(c => c.id); while (q.bench.length < 7) q.bench.push(null); S.store(); };
  S.squadInfo = () => { const q = S.data.squad, xi = q.xi.map(id => D.player(id) || null); return { xi, bench: q.bench.map(id => D.player(id) || null), full: xi.every(Boolean), chem: D.chemistry(xi, q.formation), lines: D.lines(xi, q.formation) }; };

  // ---------- packs. The chances here are the real ones, and the shop prints them ----------
  // sure = what the first card is drawn from, rest = every other card. Numbers are out of 100
  S.PACKS = { bronze: { name: 'Bronze pack', price: 500, cards: 4, promise: 'One silver or better', sure: { silver: 95, gold: 5 }, rest: { bronze: 72, silver: 26, gold: 2 } },
    silver: { name: 'Silver pack', price: 1500, cards: 4, promise: 'One gold or better', sure: { gold: 97, elite: 3 }, rest: { bronze: 25, silver: 65, gold: 9.5, elite: .5 } },
    gold: { name: 'Gold pack', price: 4000, cards: 5, promise: 'Two gold or better', twice: true, sure: { gold: 91, elite: 8.5, icon: .5 }, rest: { silver: 60, gold: 36, elite: 3.8, icon: .2 } },
    elite: { name: 'Elite pack', price: 10000, cards: 5, promise: 'One elite or better', sure: { elite: 94, icon: 6 }, rest: { gold: 88, elite: 11, icon: 1 } } };
  const roll = (r, o) => { let n = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((n -= o[k]) < 0) return k; return Object.keys(o)[0]; };
  const drawOne = (r, rarity, not) => { const l = D.players.filter(p => p.rarity === rarity && !not.has(p.id)), low = Math.min(...l.map(p => p.ovr)), w = l.map(p => .84 ** (p.ovr - low)); let n = r() * w.reduce((a, b) => a + b, 0); return l[Math.max(0, w.findIndex(x => (n -= x) < 0))]; };
  S.drawPack = (kind, r = Math.random) => { const p = S.PACKS[kind], not = new Set(), out = []; for (let i = 0; i < p.cards; i++) { const c = drawOne(r, roll(r, i < (p.twice ? 2 : 1) ? p.sure : p.rest), not); not.add(c.id); out.push(c); } return out; };
  S.buyPack = kind => { const p = S.PACKS[kind]; if (!p || S.data.coins < p.price) return false; S.data.coins -= p.price; S.data.packs[kind]++; S.store(); return true; };
  // Opens a pack you have. Best card last. A player you already own turns into coins straight away
  S.openPack = kind => { if (!S.data.packs[kind]) return null; S.data.packs[kind]--; S.data.count.packs++; const out = S.drawPack(kind).sort((a, b) => a.ovr - b.ovr).map(c => { const again = S.owns(c.id), coins = again ? S.price(c) : 0; if (again) pay(coins); else S.data.cards.push(c.id); return { card: c, again, coins }; }); S.store(); return out; };

  // ---------- the daily gift: seven days, then round again ----------
  S.GIFTS = [{ coins: 300 }, { coins: 400 }, { pack: 'bronze' }, { coins: 600 }, { pack: 'silver' }, { coins: 900 }, { pack: 'gold' }];
  S.today = () => { const n = new Date(); return Math.floor((n.getTime() - n.getTimezoneOffset() * 60000) / 86400000); };
  S.gift = () => { const g = S.data.gift, t = S.today(), kept = g.day === t - 1 || g.day === t; return { ready: t > g.day, day: (g.day === t ? g.streak - 1 : kept ? g.streak : 0) % 7 }; }; // day 0..6 = today's box
  S.takeGift = () => { const g = S.gift(); if (!g.ready) return null; const prize = S.GIFTS[g.day], d = S.data.gift; d.streak = d.day === S.today() - 1 ? d.streak + 1 : 1; d.day = S.today(); give(prize); S.store(); return prize; };
  const give = p => { if (p.coins) pay(p.coins); if (p.pack) S.data.packs[p.pack] += p.n || 1; };

  // ---------- objectives ----------
  S.GOALS = [['first', 'Play your first match', 'played', 1, { coins: 300 }], ['win1', 'Win a match', 'won', 1, { coins: 400 }], ['goals5', 'Score 5 tries', 'goals', 5, { pack: 'bronze' }], ['pack2', 'Open 2 packs', 'packs', 2, { coins: 400 }], ['chem50', 'Reach 50 chemistry in Elite Squad', 'chem', 50, { coins: 500 }], ['clean1', 'Finish a match without letting in a try', 'clean', 1, { coins: 500 }], ['elite3', 'Win 3 Elite Squad matches', 'eliteWins', 3, { pack: 'silver' }], ['cup1', 'Win a cup match', 'cupWins', 1, { coins: 500 }], ['season5', 'Play 5 season matches', 'seasonGames', 5, { pack: 'silver' }], ['big1', 'Win a match by 15 points or more', 'bigWins', 1, { coins: 600 }], ['rate70', 'Reach a squad rating of 70', 'rating', 70, { pack: 'silver' }], ['div8', 'Reach Division 8', 'climb', 2, { pack: 'gold' }], ['goals25', 'Score 25 tries', 'goals', 25, { coins: 1500 }], ['own50', 'Collect 50 players', 'owned', 50, { pack: 'silver' }], ['win10', 'Win 10 matches', 'won', 10, { pack: 'gold' }], ['chem85', 'Reach 85 chemistry in Elite Squad', 'chem', 85, { pack: 'gold' }], ['cups1', 'Win the Moana Cup', 'cups', 1, { pack: 'gold' }], ['rate78', 'Reach a squad rating of 78', 'rating', 78, { pack: 'gold' }], ['clean10', 'Let in no tries in 10 matches', 'clean', 10, { coins: 3000 }], ['own120', 'Collect 120 players', 'owned', 120, { pack: 'gold' }], ['div5', 'Reach Division 5', 'climb', 5, { pack: 'elite' }], ['goals100', 'Score 100 tries', 'goals', 100, { pack: 'elite' }], ['div1', 'Reach Division 1', 'climb', 9, { pack: 'elite' }]]
    .map(([id, text, stat, need, prize]) => ({ id, text, stat, need, prize }));
  const have = stat => stat === 'owned' ? S.data.cards.length : stat === 'climb' ? 10 - S.data.best : stat === 'chem' ? S.squadInfo().chem.total : stat === 'rating' ? S.squadInfo().lines.ovr : S.data.count[stat];
  S.goals = () => S.GOALS.map(g => { const h = have(g.stat), claimed = S.data.claimed.includes(g.id); return { ...g, have: claimed ? g.need : Math.min(h, g.need), done: claimed || h >= g.need, claimed }; });
  S.claim = id => { const g = S.goals().find(x => x.id === id); if (!g || !g.done || g.claimed) return null; S.data.claimed.push(id); give(g.prize); S.store(); return g.prize; };
  S.waiting = () => S.goals().filter(g => g.done && !g.claimed).length + (S.gift().ready ? 1 : 0);

  // ---------- season: 20 clubs meet once each, 19 rounds. Other results come from the seed, so only yours are stored ----------
  const E = S.season = {}; E.ROUNDS = 19;
  const memo = {}; const once = (k, f) => memo[k] || (memo[k] = f());
  E.start = club => { S.data.season = { club, seed: seedNow(), mine: [], scorers: {}, paid: false }; S.data.club = club; S.store(); };
  E.fixtures = (s = S.data.season) => once('f' + s.seed, () => { const t = D.shuffle(D.rng(s.seed), D.clubs.map(c => c.id)), out = []; for (let k = 0; k < 19; k++) { const o = [t[0], ...t.slice(1).map((_, i) => t[1 + (i + k) % 19])]; out.push(Array.from({ length: 10 }, (_, i) => { const a = o[i], b = o[19 - i]; return (i ? i % 2 : k % 2) ? [b, a] : [a, b]; })); } return out; });
  const strength = id => D.club(id).strength;
  E.others = (s, k) => once(`r${s.seed}-${k}`, () => { const r = D.rng(D.hash(s.seed + 'round' + k)); return E.fixtures(s)[k].map(([h, a]) => [h, a, ...D.simScore(r, strength(h), strength(a))]); });
  // Every match of a round that has been played: [home, away, goals, goals]
  E.results = (k, s = S.data.season) => k >= s.mine.length ? [] : E.others(s, k).map(m => m[0] === s.club || m[1] === s.club ? [m[0], m[1], ...s.mine[k]] : m);
  E.table = (s = S.data.season) => { const t = Object.fromEntries(D.clubs.map(c => [c.id, { club: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: '' }]));
    for (let k = 0; k < s.mine.length; k++) for (const [h, a, x, y] of E.results(k, s)) for (const [me, f, g] of [[t[h], x, y], [t[a], y, x]]) { me.p++; me.gf += f; me.ga += g; const w = f > g ? 'W' : f < g ? 'L' : 'D'; me[w.toLowerCase()]++; me.pts += w === 'W' ? 4 : w === 'D' ? 2 : g - f < 8 ? 1 : 0; me.form = (me.form + w).slice(-5); }
    return Object.values(t).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || D.club(a.club).name.localeCompare(D.club(b.club).name)).map((x, i) => ({ ...x, gd: x.gf - x.ga, place: i + 1 })); };
  E.place = (s = S.data.season) => E.table(s).find(x => x.club === s.club).place;
  E.next = (s = S.data.season) => { const k = s.mine.length; if (k >= 19) return null; const [home, away] = E.fixtures(s)[k].find(m => m.includes(s.club)); return { round: k, home, away, user: home === s.club ? 0 : 1 }; };
  E.path = (s = S.data.season) => E.fixtures(s).map((r, k) => { const [home, away] = r.find(m => m.includes(s.club)); return { round: k, home, away, score: s.mine[k] || null }; });
  // What the board asks for: a little better than the club should manage on paper
  E.goal = club => { const rank = [...D.clubs].sort((a, b) => b.strength - a.strength).findIndex(c => c.id === club) + 1, place = Math.max(1, Math.round(rank * .8)); return { place, text: place === 1 ? 'Win the league' : `Finish ${S.nth(place)} or higher` }; };
  E.prize = place => place === 1 ? { coins: 6000, pack: 'elite' } : place <= 4 ? { coins: 3500, pack: 'gold' } : { coins: 1500, pack: 'silver' };
  E.scorers = (s = S.data.season) => { const n = { ...s.scorers }; for (let k = 0; k < s.mine.length; k++) E.others(s, k).forEach(([h, a, x, y], i) => { if (h === s.club || a === s.club) return; const r = D.rng(D.hash(s.seed + 'goals' + k + '-' + i)); for (const id of [...D.simScorers(r, h, x), ...D.simScorers(r, a, y)]) n[id] = (n[id] || 0) + 1; }); return Object.entries(n).map(([id, goals]) => ({ card: D.player(id), goals })).filter(x => x.card).sort((a, b) => b.goals - a.goals || b.card.ovr - a.card.ovr).slice(0, 20); };
  S.nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // ---------- cup: 16 clubs, four rounds, no draws ----------
  const C = S.cup = {}; C.ROUNDS = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
  C.start = club => { S.data.cup = { club, seed: seedNow(), mine: [] }; S.data.club = club; S.store(); };
  C.won = (h, a, r) => r[0] > r[1] || (r[0] === r[1] && (r[2] || 0) > (r[3] || 0)) ? h : a;
  // The whole bracket: rounds[0..3] = [{ home, away, res:[goals, goals, pens?, pens?] or null }]. Rounds the person hasn't reached are empty
  C.bracket = (k = S.data.cup) => { const r = D.rng(k.seed), teams = D.shuffle(r, [k.club, ...D.shuffle(r, D.clubs.map(c => c.id).filter(c => c !== k.club)).slice(0, 15)]), rounds = []; let t = teams, out = false;
    for (let n = 0; n < 4; n++) { const ties = []; let known = true; const q = D.rng(D.hash(k.seed + 'cup' + n));
      for (let i = 0; i < t.length; i += 2) { const home = t[i], away = t[i + 1], mine = home === k.club || away === k.club, sim = D.simScore(q, home ? strength(home) : 70, away ? strength(away) : 70, false), p = q(); if (sim[0] === sim[1]) sim[p < .5 ? 0 : 1] += 3; ties.push({ home, away, mine, res: !home || !away ? null : mine ? k.mine[n] || null : n < k.mine.length || out ? sim : null }); }
      rounds.push(ties); if (ties.some(x => x.mine && x.res && C.won(x.home, x.away, x.res) !== k.club)) out = true; t = ties.map(x => x.res ? C.won(x.home, x.away, x.res) : null); }
    return { rounds, out, champion: t[0] || null, won: t[0] === k.club }; };
  C.next = (k = S.data.cup) => { const b = C.bracket(k); if (b.out || b.won) return null; const n = k.mine.length, x = b.rounds[n].find(t => t.mine); return { round: n, home: x.home, away: x.away, user: x.home === k.club ? 0 : 1 }; };
  C.PRIZES = [{ coins: 400 }, { coins: 800 }, { coins: 1500 }, { coins: 4000, pack: 'gold' }];

  // ---------- divisions: 10 up to 1. Eight matches to get enough points ----------
  const V = S.div = {}; V.MATCHES = 8; V.need = n => [0, 18, 16, 15, 15, 14, 13, 13, 12, 11, 10][n]; V.safe = n => n === 10 ? 0 : 6;
  V.points = (d = S.data.div) => d.w * 3 + d.d; V.left = (d = S.data.div) => 8 - d.run.length;
  V.prize = n => n > 7 ? { coins: 1500, pack: 'silver' } : n > 4 ? { coins: 2500, pack: 'gold' } : n > 1 ? { coins: 4000, pack: 'gold' } : { coins: 8000, pack: 'elite' };
  V.rival = () => { const d = S.data.div; return D.rival(d.n, d.seed + d.run.length * 7919); };

  // ---------- after a match: pays coins and moves everything forward ----------
  // Give it what UA.game's onEnd gave you plus { mode, user, home:clubId, away:clubId, halfMins, difficulty, names:[home cards, away cards] }.
  // Returns { won, drawn, lines:[[text, coins]], coins, xp, before, after, events:[{ kind, text, prize }] } for the results page
  S.reward = res => { const d = S.data, u = res.user === 1 ? 1 : 0, [x, y] = res.score, mine = res.score[u], theirs = res.score[1 - u], tries = res.tries ? res.tries[u] : D.triesIn(mine), against = res.tries ? res.tries[1 - u] : D.triesIn(theirs), pens = Array.isArray(res.pens) ? res.pens : null, won = mine > theirs || (mine === theirs && pens && pens[u] > pens[1 - u]), drawn = !won && mine === theirs && !(pens && pens[0] !== pens[1]);
    const level = Math.max(0, S.DIFFICULTY[res.difficulty] ? res.difficulty : 1), hard = [.8, 1, 1.15, 1.35, 1.55, 1.8][level], long = { 2: .8, 3: 1, 4: 1.2, 6: 1.5 }[res.halfMins] || 1, lines = [['Match played', 150 * long]], events = [];
    if (won) lines.push(['Win', 250 * long]); else if (drawn) lines.push(['Draw', 100 * long]); if (tries) lines.push([tries === 1 ? '1 try' : `${tries} tries`, Math.min(tries, 6) * 30]); if (!against) lines.push(['No tries let in', 60]);
    const base = lines.reduce((a, l) => a + l[1], 0); if (hard !== 1) lines.push([`${S.DIFFICULTY[level]} difficulty`, base * (hard - 1)]); if (res.mode === 'elite') lines.push(['Elite Squad bonus', base * .2]); for (const l of lines) l[1] = Math.round(l[1] / 5) * 5;
    const n = d.count; n.played++; if (won) n.won++; n.goals += tries; if (!against) n.clean++; if (won && mine - theirs >= 15) n.bigWins++;
    if (res.mode === 'season' && d.season && d.season.mine.length < 19) { const s = d.season, before = s.mine.length ? E.place(s) : null; s.mine.push([x, y]); n.seasonGames++; for (const g of res.scorers || []) { const id = g.team === u && g.kind === 'try' && res.names ? ((res.names[g.i < 15 ? 0 : 1] || [])[g.i % 15] || {}).id : null; if (card(id)) s.scorers[id] = (s.scorers[id] || 0) + 1; }
      const place = E.place(s); events.push({ kind: 'season', text: before && place < before ? `Up to ${S.nth(place)} in the league` : before && place > before ? `Down to ${S.nth(place)} in the league` : `${S.nth(place)} in the league` });
      if (s.mine.length === 19 && !s.paid) { s.paid = true; const p = E.prize(place), goal = E.goal(s.club), ok = place <= goal.place; give(p); events.push({ kind: 'final', text: place === 1 ? 'You are the champions' : `Season over: ${S.nth(place)} place`, prize: p }); if (ok) { give({ coins: 2000 }); events.push({ kind: 'goal', text: 'Season goal reached', prize: { coins: 2000 } }); } } }
    if (res.mode === 'cup' && d.cup && C.next()) { const k = d.cup, r = k.mine.length; let p = pens ? [int(pens[0], 0, 30, 0), int(pens[1], 0, 30, 0)] : []; if (x === y && (!p.length || p[0] === p[1])) p = u ? [3, 4] : [4, 3]; k.mine.push([x, y, ...(x === y ? p : [])]); const b = C.bracket(k); // a level score can't happen in a real cup match; if it does, the person goes through
      if (b.out) events.push({ kind: 'out', text: `Out of the cup in the ${C.ROUNDS[r].toLowerCase()}` }); else { n.cupWins++; give(C.PRIZES[r]); if (b.won) { n.cups++; events.push({ kind: 'final', text: 'You won the Moana Cup', prize: C.PRIZES[r] }); } else events.push({ kind: 'cup', text: `Through to the ${C.ROUNDS[r + 1].toLowerCase()}`, prize: C.PRIZES[r] }); } }
    if (res.mode === 'elite') { const v = d.div, k = won ? 'W' : drawn ? 'D' : 'L'; v.run += k; v[k.toLowerCase()]++; if (won) n.eliteWins++; const pts = V.points(v), left = V.left(v);
      if (pts >= V.need(v.n)) { const p = V.prize(v.n); give(p); events.push({ kind: 'up', text: v.n === 1 ? 'Division 1 champions' : `Promoted to Division ${v.n - 1}`, prize: p }); d.div = newDiv(Math.max(1, v.n - 1)); d.best = Math.min(d.best, d.div.n); }
      else if (left <= 0) { const down = pts < V.safe(v.n); events.push({ kind: down ? 'down' : 'stay', text: down ? `Down to Division ${v.n + 1}` : `Staying in Division ${v.n}` }); d.div = newDiv(down ? v.n + 1 : v.n); }
      else events.push({ kind: 'div', text: `${V.need(v.n) - pts} more point${V.need(v.n) - pts === 1 ? '' : 's'} to go up, ${left} match${left === 1 ? '' : 'es'} left` }); }
    const coins = lines.reduce((a, l) => a + l[1], 0); pay(coins); const before = S.level(), xp = Math.round((120 + (won ? 80 : drawn ? 40 : 0) + tries * 10) * hard); d.xp += xp; const after = S.level();
    for (let k = before.n + 1; k <= after.n; k++) { const p = k % 5 ? { coins: 200 + k * 50 } : { coins: 500, pack: 'gold' }; give(p); events.push({ kind: 'level', text: `Level ${k}`, prize: p }); }
    S.store(); return { won, drawn, lines, coins, xp, before, after, events }; };

  // ---------- the save code: the whole save squeezed into a short text, to type or paste on another phone ----------
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const to64 = b => { let s = ''; for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '') + (i + 2 < b.length ? B64[n & 63] : ''); } return s; };
  const from64 = s => { const b = []; for (let i = 0; i < s.length; i += 4) { const v = [0, 1, 2, 3].map(k => i + k < s.length ? B64.indexOf(s[i + k]) : 0); if (v.some(x => x < 0)) return null; const n = v[0] << 18 | v[1] << 12 | v[2] << 6 | v[3]; b.push(n >> 16 & 255); if (i + 2 < s.length) b.push(n >> 8 & 255); if (i + 3 < s.length) b.push(n & 255); } return b; };
  const check = b => { let h = 2166136261; for (const x of b) h = Math.imul(h ^ x, 16777619); return [h >>> 24 & 255, h >>> 12 & 255, h & 255]; };
  const clubNo = id => id === 'you' ? 99 : id === 'ico' ? 98 : D.clubs.findIndex(c => c.id === id), clubId = n => n === 99 ? 'you' : n === 98 ? 'ico' : (D.clubs[n] || {}).id;
  S.code = () => { const d = S.data, b = [VERSION], num = n => { n = Math.max(0, Math.round(n)); while (n > 127) { b.push(n % 128 | 128); n = Math.floor(n / 128); } b.push(n); }, bits = (a, n) => { for (let i = 0; i < n; i += 8) { let x = 0; for (let k = 0; k < 8; k++) if (a(i + k)) x |= 1 << k; b.push(x); } }, id = x => num(x ? D.indexOf(x) + 1 : 0);
    [d.seed, d.coins, d.xp, clubNo(d.club), clubNo(d.rival), d.gift.day, d.gift.streak, d.best].forEach(num); const own = new Set(d.cards); num(D.players.length); bits(i => D.players[i] && own.has(D.players[i].id), D.players.length);
    const name = [...new TextEncoder().encode(d.squad.name)]; num(name.length); b.push(...name); num(clubNo(d.squad.kit)); num(FORMS.indexOf(d.squad.formation)); d.squad.xi.forEach(id); d.squad.bench.forEach(id); PACKS.forEach(k => num(d.packs[k]));
    num(d.div.n); num(d.div.seed); num(d.div.run.length); for (const c of d.div.run) num('WDL'.indexOf(c)); num(COUNTS.length); COUNTS.forEach(k => num(d.count[k])); num(S.GOALS.length); bits(i => S.GOALS[i] && d.claimed.includes(S.GOALS[i].id), S.GOALS.length); const set = Object.entries(S.CHOICES); num(set.length); set.forEach(([k, v]) => num(v.indexOf(d.settings[k])));
    const s = d.season; num(s ? 1 : 0); if (s) { num(clubNo(s.club)); num(s.seed); num(s.paid ? 1 : 0); num(s.mine.length); s.mine.flat().forEach(num); const g = Object.entries(s.scorers); num(g.length); g.forEach(([k, v]) => { id(k); num(v); }); }
    const c = d.cup; num(c ? 1 : 0); if (c) { num(clubNo(c.club)); num(c.seed); num(c.mine.length); c.mine.forEach(r => { num(r.length); r.forEach(num); }); } return 'UA27-' + to64([...b, ...check(b)]); };
  // Returns the save inside a code, or null if the code is wrong. Nothing changes until S.useCode
  S.readCode = text => { try { const s = String(text).replace(/\s+/g, ''), m = s.match(/^UA27-([\w-]+)$/i); if (!m) return null; const all = from64(m[1]); if (!all || all.length < 40) return null; const b = all.slice(0, -3); if (check(b).some((x, i) => x !== all[all.length - 3 + i])) return null; let p = 0; const byte = () => { if (p >= b.length) throw 0; return b[p++]; }, num = () => { let n = 0, k = 1, x; do { x = byte(); n += (x & 127) * k; k *= 128; } while (x & 128); return n; }, bits = n => { const o = []; for (let i = 0; i < n; i += 8) { const x = byte(); for (let k = 0; k < 8; k++) if (x >> k & 1) o.push(i + k); } return o; }, id = () => { const n = num(); return n ? (D.players[n - 1] || {}).id : null; }, many = (n, f) => Array.from({ length: n }, f);
      if (byte() !== VERSION) return null; const o = { v: VERSION, seed: num(), coins: num(), xp: num(), club: clubId(num()), rival: clubId(num()), gift: { day: num(), streak: num() }, best: num() }; o.cards = bits(num()).map(i => (D.players[i] || {}).id);
      o.squad = { name: new TextDecoder().decode(new Uint8Array(many(num(), byte))), kit: clubId(num()), formation: FORMS[num()], xi: many(15, id), bench: many(7, id) }; o.packs = Object.fromEntries(PACKS.map(k => [k, num()])); o.div = { n: num(), seed: num(), run: many(num(), () => 'WDL'[num()]).join('') }; const counts = many(num(), num); o.count = Object.fromEntries(COUNTS.map((k, i) => [k, counts[i] || 0])); o.claimed = bits(num()).map(i => (S.GOALS[i] || {}).id); const v = many(num(), num); o.settings = Object.fromEntries(Object.entries(S.CHOICES).map(([k, c], i) => [k, c[v[i]]]));
      if (num()) { o.season = { club: clubId(num()), seed: num(), paid: !!num() }; o.season.mine = many(num(), () => [num(), num()]); o.season.scorers = Object.fromEntries(many(num(), () => [id(), num()])); } if (num()) { o.cup = { club: clubId(num()), seed: num() }; o.cup.mine = many(num(), () => many(num(), num)); } return clean(o); } catch (e) { return null; } };
  S.useCode = text => { const d = S.readCode(text); if (!d) return false; S.locked = false; S.data = d; S.store(); return true; };

  S.load();
})(typeof window !== 'undefined' ? window : globalThis);
