/* UA27: nations, clubs, kits, players and teams. Everything is invented and always comes out the same,
   because it is generated from fixed seeds. Card ids are "club-number in its list": tan-00 .. tan-22, ico-00 .. ico-22.
   Never reorder CLUBS or change the order players are made in: saves and save codes point at them. */
(function (root) { 'use strict'; const UA = root.UA = root.UA || {};
  const D = UA.data = {};

  // ---------- small helpers ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sum = a => a.reduce((x, y) => x + y, 0);
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const weighted = (r, o) => { const e = Object.entries(o); let n = r() * sum(e.map(x => x[1])); for (const [k, w] of e) if ((n -= w) < 0) return k; return e[0][0]; };
  const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  Object.assign(D, { rng, hash, shuffle });

  // ---------- nations: name, how common in the league, and who lives there (chance of each face group: Black, white, East Asian, brown) ----------
  const N = { NZL: ['New Zealand', 30, 0, 26, 0, 74], SAM: ['Samoa', 16, 0, 0, 0, 100], TGA: ['Tonga', 14, 0, 0, 0, 100], FIJ: ['Fiji', 13, 45, 0, 0, 55], COK: ['Cook Islands', 7, 0, 0, 0, 100], TAH: ['Tahiti', 5, 0, 0, 0, 100], HAW: ['Hawaiʻi', 5, 0, 0, 0, 100],
    AUS: ['Australia', 4, 8, 78, 2, 12], ENG: ['England', 3, 24, 66, 0, 10], SCO: ['Scotland', 2, 6, 90, 0, 4], IRL: ['Ireland', 3, 8, 90, 0, 2], WAL: ['Wales', 2, 8, 88, 0, 4], FRA: ['France', 3, 34, 54, 0, 12], RSA: ['South Africa', 4, 46, 46, 0, 8], ARG: ['Argentina', 2, 0, 70, 0, 30], JPN: ['Japan', 2, 0, 0, 100, 0] };
  D.nations = Object.fromEntries(Object.entries(N).map(([id, n]) => [id, { id, name: n[0], weight: n[1], faces: n.slice(2) }]));
  D.ISLANDS = ['NZL', 'SAM', 'TGA', 'FIJ', 'COK', 'TAH', 'HAW'];

  // ---------- how a side sets up: always the same fifteen places, 1 to 15. x: own line -1 .. their line 1. z: -1 left .. 1 right when attacking ----------
  const F = {
    Balanced: 'PR .92 -.56|HK .92 0|PR .92 .56|LK .56 -.29|LK .56 .29|FL .56 -.87|FL .56 .87|N8 .17 .03|HB .1 -.56|FF -.2 -.12|WG -.62 -.84|CE -.22 .54|CE -.58 .16|WG -.62 .84|FB -.95 -.38',
    Forwards: 'PR .92 -.56|HK .92 0|PR .92 .56|LK .56 -.29|LK .56 .29|FL .56 -.87|FL .56 .87|N8 .18 .03|HB .16 -.56|FF -.2 -.12|WG -.66 -.8|CE -.22 .54|CE -.58 .16|WG -.66 .8|FB -.95 -.38',
    Backs: 'PR .92 -.56|HK .92 0|PR .92 .56|LK .56 -.29|LK .56 .29|FL .56 -.87|FL .56 .87|N8 .17 .03|HB .1 -.56|FF -.2 -.12|WG -.48 -.86|CE -.22 .54|CE -.58 .16|WG -.48 .86|FB -.93 -.38',
  };
  D.FORMATIONS = Object.fromEntries(Object.entries(F).map(([k, v]) => [k, v.split('|').map(s => { const [pos, x, z] = s.split(' '); return { pos, x: +x, z: +z }; })]));

  // ---------- positions ----------
  D.POSITIONS = { PR: 'Prop', HK: 'Hooker', LK: 'Lock', FL: 'Flanker', N8: 'Number 8', HB: 'Halfback', FF: 'First five', CE: 'Centre', WG: 'Wing', FB: 'Fullback' };
  D.group = pos => /PR|HK|LK/.test(pos) ? 'TIGHT' : /FL|N8/.test(pos) ? 'LOOSE' : /HB|FF/.test(pos) ? 'HALF' : 'BACK';
  D.GROUPS = { TIGHT: 'Tight five', LOOSE: 'Loose forwards', HALF: 'Halves', BACK: 'Backs' };
  D.STATS = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
  D.STATNAMES = { pac: 'Speed', sho: 'Kicking', pas: 'Hands', dri: 'Footwork', def: 'Tackling', phy: 'Power' };
  // How much each number counts towards the overall rating, by position (pac sho pas dri def phy)
  const W = { PR: [.06, 0, .06, .04, .38, .46], HK: [.08, 0, .14, .08, .34, .36], LK: [.08, 0, .08, .04, .36, .44], FL: [.16, 0, .08, .12, .4, .24], N8: [.16, 0, .12, .16, .26, .3], HB: [.16, .16, .4, .2, .08, 0], FF: [.1, .38, .32, .16, .04, 0], CE: [.22, .04, .22, .22, .18, .12], WG: [.42, .02, .1, .32, .06, .08], FB: [.26, .24, .16, .22, .12, 0] };
  // The usual shape of a player in each position: how far each number sits from his overall
  const P = { PR: [-16, -44, -10, -18, 1, 4], HK: [-10, -40, -2, -10, 0, 2], LK: [-14, -44, -10, -18, 0, 4], FL: [-2, -40, -6, -4, 3, 0], N8: [-2, -36, -4, -2, 0, 3], HB: [0, -2, 4, 0, -6, -20], FF: [-4, 3, 1, 0, -12, -18], CE: [1, -18, 0, 1, 0, -2], WG: [4, -24, -8, 2, -10, -6], FB: [2, 0, -2, 1, -4, -14] };
  D.ratingAt = (c, pos) => clamp(Math.round(sum(W[pos].map((w, i) => w * c[D.STATS[i]]))), 1, 99); // overall if he plays there, from his own numbers
  // 1 = his own position, .92 = one he knows, .8 = near it, .62 = a stranger there
  const NEAR = { PR: 'HK LK', HK: 'PR FL', LK: 'FL N8 PR', FL: 'N8 LK HK', N8: 'FL LK', HB: 'FF', FF: 'HB CE FB', CE: 'WG FF FB', WG: 'FB CE', FB: 'WG FF CE' };
  D.fit = (c, pos) => c.pos === pos ? 1 : c.alt.includes(pos) ? .92 : NEAR[c.pos].split(' ').includes(pos) ? .8 : .62;

  // ---------- clubs: id | name | short name | country | strength | set-up | ground | founded | main colour | second colour | third colour | home kit | change kit | sponsor ----------
  // A kit is: style c1 c2 c3 shorts socks sockTrim ink
  const CLUBS = `tan|Awaroa Taniwha|Awaroa|NZL|86|Balanced|Awaroa Park|1892|#0f5b4f|#e9e4d0|#c9a24a|hoops #0f5b4f #0a3f37 #e9e4d0 #0a3f37 #0f5b4f #e9e4d0 #ffffff|band #e9e4d0 #0f5b4f #c9a24a #e9e4d0 #e9e4d0 #0f5b4f #0a3f37|VELTRA
kau|Waikauri Rangers|Waikauri|NZL|84|Forwards|Kauri Grove|1888|#14181b|#d9dee3|#5b8f3c|plain #14181b #d9dee3 #d9dee3 #14181b #14181b #d9dee3 #ffffff|hoops #d9dee3 #5b8f3c #14181b #14181b #d9dee3 #5b8f3c #14181b|HOR
mak|Moana Mako|Moana|NZL|83|Backs|Mako Point|1921|#0b3f7a|#57c7e8|#ffffff|chevron #0b3f7a #57c7e8 #ffffff #0b3f7a #0b3f7a #57c7e8 #ffffff|fade #ffffff #57c7e8 #0b3f7a #ffffff #ffffff #0b3f7a #0b3f7a|TALYSS
sam|Fetū Savali|Fetū Savali|SAM|82|Forwards|Savali Stadium|1924|#1b4fc0|#ffffff|#d6202f|band #1b4fc0 #ffffff #d6202f #ffffff #1b4fc0 #ffffff #0d1b3a|plain #ffffff #1b4fc0 #d6202f #1b4fc0 #ffffff #1b4fc0 #1b4fc0|OSTRIX
ton|Kalia Warriors|Kalia|TGA|81|Forwards|Kalia Park|1926|#c8142b|#ffffff|#7d0a1c|sash #c8142b #ffffff #ffffff #ffffff #c8142b #ffffff #ffffff|plain #ffffff #c8142b #c8142b #c8142b #ffffff #c8142b #c8142b|KAVELLE
pou|Pounamu Coast|Pounamu|NZL|80|Balanced|Greenstone Ground|1896|#17805f|#0d2c25|#bff0d8|halves #17805f #0d2c25 #bff0d8 #0d2c25 #17805f #bff0d8 #ffffff|plain #bff0d8 #17805f #0d2c25 #bff0d8 #bff0d8 #17805f #0d2c25|HALCYNE
fij|Vonu Islanders|Vonu|FIJ|79|Backs|Turtle Bay Oval|1931|#ffffff|#101418|#3fb6d9|band #ffffff #101418 #3fb6d9 #101418 #ffffff #101418 #ffffff|sleeves #3fb6d9 #101418 #ffffff #101418 #3fb6d9 #101418 #101418|SOLUNE
ker|Kererū Park|Kererū|NZL|78|Balanced|The Aviary|1903|#4a2c7c|#38b29a|#ffffff|stripes #4a2c7c #38b29a #ffffff #4a2c7c #4a2c7c #38b29a #ffffff|plain #ffffff #4a2c7c #38b29a #4a2c7c #ffffff #4a2c7c #4a2c7c|MIRADOL
rsa|Springvlei|Springvlei|RSA|78|Forwards|Doringkop|1899|#0e5a34|#f2b51c|#ffffff|sleeves #0e5a34 #f2b51c #f2b51c #ffffff #0e5a34 #f2b51c #ffffff|hoops #f2b51c #ffffff #0e5a34 #0e5a34 #f2b51c #0e5a34 #0e5a34|GRAVIK
nal|Nalu Koa|Nalu Koa|HAW|76|Backs|Breakers Field|1958|#0b9fa8|#ff7a4d|#fff3d6|fade #0b9fa8 #ff7a4d #fff3d6 #0b9fa8 #ff7a4d #fff3d6 #ffffff|plain #fff3d6 #ff7a4d #0b9fa8 #fff3d6 #fff3d6 #ff7a4d #0b5f66|ARKENN
kow|Kōwhai Valley|Kōwhai|NZL|75|Backs|Goldenbloom Park|1909|#f5c21b|#1d2a57|#ffffff|hoops #f5c21b #1d2a57 #ffffff #1d2a57 #f5c21b #1d2a57 #1d2a57|plain #1d2a57 #f5c21b #f5c21b #1d2a57 #1d2a57 #f5c21b #f5c21b|FJELLA
fra|Montclar XV|Montclar|FRA|75|Balanced|Stade des Cimes|1907|#5aa9e6|#13294b|#ff5a4d|pinstripes #5aa9e6 #13294b #ff5a4d #13294b #5aa9e6 #13294b #13294b|plain #ff5a4d #13294b #ffffff #ffffff #ff5a4d #13294b #ffffff|CORVANE
coo|Avatea Lagoon|Avatea|COK|74|Backs|Lagoon Road|1946|#127a4a|#ffd84a|#ffffff|sash #127a4a #ffd84a #ffffff #ffffff #127a4a #ffd84a #ffffff|chevron #ffd84a #127a4a #ffffff #127a4a #ffd84a #127a4a #0b4a2d|ELMARIS
bat|Bati Rangers|Bati|FIJ|73|Balanced|Coral Coast Park|1938|#e3631b|#2b1a10|#ffe7c7|chevron #e3631b #2b1a10 #ffe7c7 #2b1a10 #e3631b #2b1a10 #ffffff|hoops #ffe7c7 #e3631b #2b1a10 #2b1a10 #ffe7c7 #e3631b #2b1a10|ZENOVIA
afi|Afi Malosi|Malosi|SAM|72|Forwards|Ember Oval|1952|#8f1020|#ff9d2e|#1a1012|fade #8f1020 #1a1012 #ff9d2e #1a1012 #8f1020 #ff9d2e #ffffff|plain #ff9d2e #8f1020 #1a1012 #1a1012 #ff9d2e #8f1020 #1a1012|LUMETTI
irl|Ballycormac|Ballycormac|IRL|72|Forwards|Cormac Road|1884|#1f7a3f|#ffffff|#d9b45a|hoops #1f7a3f #ffffff #d9b45a #ffffff #1f7a3f #ffffff #123f22|plain #ffffff #1f7a3f #d9b45a #1f7a3f #ffffff #1f7a3f #1f7a3f|BRISKELL
tui|Tūī Harbour|Tūī Harbour|NZL|71|Balanced|Flaxbush Lane|1912|#12304f|#3aa0a8|#ffffff|sleeves #12304f #3aa0a8 #ffffff #12304f #12304f #3aa0a8 #ffffff|halves #ffffff #3aa0a8 #12304f #ffffff #ffffff #12304f #12304f|PLINTON
tah|Tiare Moana|Tiare Moana|TAH|70|Backs|Reef Terrace|1949|#e8476a|#ffffff|#5b1330|halves #e8476a #ffffff #5b1330 #ffffff #e8476a #ffffff #5b1330|plain #5b1330 #e8476a #ffffff #5b1330 #5b1330 #e8476a #ffffff|KINTARI
arg|Pampas del Sur|Pampas|ARG|69|Balanced|Campo Largo|1917|#8cc6ec|#ffffff|#1b2f52|stripes #8cc6ec #ffffff #1b2f52 #1b2f52 #8cc6ec #1b2f52 #1b2f52|plain #1b2f52 #8cc6ec #ffffff #1b2f52 #1b2f52 #8cc6ec #ffffff|BOREVA
sco|Glenbrae Thistle|Glenbrae|SCO|68|Forwards|Thistle Brae|1879|#5a3a86|#7fc08a|#ffffff|band #5a3a86 #ffffff #7fc08a #ffffff #5a3a86 #7fc08a #2e1a4a|pinstripes #ffffff #5a3a86 #7fc08a #5a3a86 #ffffff #5a3a86 #5a3a86|BRENNTAL`;
  const kitOf = (s, sponsor, badge) => { const [style, c1, c2, c3, shorts, socks, sockTrim, ink] = s.split(' '); return { style, c1, c2, c3, shorts, socks, sockTrim, ink, sponsor, badge }; };
  const clubOf = l => { const v = l.split('|'); return { id: v[0], name: v[1], city: v[2], short: v[0].toUpperCase(), nation: v[3], strength: +v[4], formation: v[5], stadium: v[6], founded: +v[7], primary: v[8], secondary: v[9], third: v[10], kit: kitOf(v[11], v[13], v[0]), alt: kitOf(v[12], v[13], v[0]), sponsor: v[13], stars: clamp(Math.round((+v[4] - 60) / 26 * 10) / 2, 1, 5) }; };
  D.clubs = CLUBS.split('\n').map(clubOf);
  // Two sides that are not in the league: the heroes of the old days, and the person's own Elite Squad
  D.icons = clubOf('ico|Old School Legends|Legends|NZL|93|Balanced|The Old Paddock|1995|#16181b|#f1ead8|#b99a4a|plain #16181b #f1ead8 #f1ead8 #16181b #16181b #f1ead8 #ffffff|hoops #f4eedd #b99a4a #1a1a1a #1a1a1a #f4eedd #b99a4a #1a1a1a|LEGENDS');
  D.mine = clubOf('you|My Elite Squad|Elite Squad|NZL|70|Balanced|Floodlight Park|2027|#10151a|#ffc81f|#ffffff|chevron #10151a #ffc81f #ffffff #10151a #10151a #ffc81f #ffc81f|plain #f4f7f2 #10151a #ffc81f #f4f7f2 #f4f7f2 #10151a #10151a|FLOODLIT');
  D.sides = [...D.clubs, D.icons]; // everybody you can pick for a quick match
  const byClub = Object.fromEntries([...D.clubs, D.icons, D.mine].map(c => [c.id, c]));
  D.club = id => byClub[id];
  D.leagues = [{ id: 'oce', name: 'Ocean League', short: 'Ocean', clubs: D.clubs.map(c => c.id) }];
  D.cup = { id: 'moa', name: 'Moana Cup' };

  // ---------- players ----------
  const HEIGHT = { PR: 1.84, HK: 1.81, LK: 1.99, FL: 1.89, N8: 1.91, HB: 1.75, FF: 1.8, CE: 1.86, WG: 1.85, FB: 1.84 }, BUILD = { PR: .92, HK: .84, LK: .7, FL: .62, N8: .74, HB: .28, FF: .34, CE: .54, WG: .5, FB: .4 };
  const ALT = { PR: ['HK'], HK: ['PR'], LK: ['FL', 'N8'], FL: ['N8', 'LK'], N8: ['FL', 'LK'], HB: ['FF'], FF: ['FB', 'CE'], CE: ['WG', 'FF'], WG: ['FB', 'CE'], FB: ['WG', 'FF'] };
  const SHIRT = { PR: [1, 3, 17, 18], HK: [2, 16], LK: [4, 5, 19], FL: [6, 7, 20], N8: [8, 20], HB: [9, 21], FF: [10, 22], CE: [12, 13, 23], WG: [11, 14, 23], FB: [15, 22] };
  const BOOTS = ['#ffffff', '#ffffff', '#101114', '#101114', '#ffc81f', '#ff3b5c', '#2f6bff', '#ff8a1c', '#19d3c5', '#f4d03f', '#f27bd0'];
  const rarityOf = o => o >= 84 ? 'elite' : o >= 75 ? 'gold' : o >= 65 ? 'silver' : 'bronze'; D.rarityOf = rarityOf;
  D.RARITIES = ['bronze', 'silver', 'gold', 'elite', 'icon']; D.RARITYNAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', elite: 'Elite', icon: 'Icon' };

  // A believable look: the face group follows the country, and hair follows the face
  const lookOf = (r, nation, pos, pakeha) => {
    const g = nation === 'NZL' ? pakeha ? 1 : 3 : +weighted(r, Object.fromEntries(D.nations[nation].faces.map((w, i) => [i, w]))), face = [0, 5, 10, 13][g] + Math.floor(r() * [5, 5, 3, 3][g]);
    const hair = weighted(r, [{ buzz: 34, short01: 14, short04: 8, afro01: 24, bald: 12, ponytail01: 8 }, { short01: 24, short02: 24, short03: 20, short04: 18, buzz: 10, bald: 6 }, { short01: 26, short02: 26, short03: 22, short04: 20, buzz: 6 }, { short01: 16, short02: 14, short03: 14, short04: 14, buzz: 22, afro01: 12, bald: 6, ponytail01: 10 }][g]);
    const hairColor = g !== 1 ? pick(r, ['#0f0c0a', '#15100d', '#1c1410', g === 3 && r() < .08 ? '#b98a3c' : '#120e0c']) : pick(r, nation === 'IRL' || nation === 'SCO' ? ['#7a3b1c', '#4a3220', '#2c1d13', '#8a6235', '#a04a1e'] : ['#1a1410', '#2c1d13', '#3a2718', '#4a3220', '#6b4526', '#b98d4e']);
    return { face, hair, hairColor, beard: +weighted(r, g === 2 ? { 0: 80, 1: 17, 2: 3 } : { 0: 40, 1: 26, 2: 21, 3: 13 }), build: Math.round(clamp(BUILD[pos] + (r() - .5) * .22, 0, 1) * 100) / 100, boots: pick(r, BOOTS) }; };

  // Six numbers that suit the position and add up to exactly the overall we want
  const numbersFor = (r, pos, ovr) => {
    const jit = () => (r() + r() - 1) * 9, v = P[pos].map(o => clamp(Math.round(ovr + o + jit()), 12, 96)); let guard = 0;
    while (guard++ < 200) { const now = Math.round(sum(W[pos].map((w, i) => w * v[i]))); if (now === ovr) break; const i = Math.floor(r() * 6); if (W[pos][i] > .04) v[i] = clamp(v[i] + Math.sign(ovr - now), 12, 97); }
    const o = {}; D.STATS.forEach((k, i) => o[k] = v[i]); return o; };

  const used = new Set(), usedShort = {};
  const nameFor = (r, nation, mates, pakeha) => { const n = UA.names[nation === 'NZL' ? pakeha ? 'NZP' : 'MAO' : nation]; for (let t = 0; t < 400; t++) { const a = pick(r, n.first), b = pick(r, n.last), name = a + ' ' + b, many = usedShort[b] || 0; if (used.has(name) || mates.has(b) || many > (t < 60 ? 1 : t < 200 ? 3 : 7)) continue; used.add(name); mates.add(b); usedShort[b] = many + 1; return [name, b.toUpperCase()]; } throw Error('out of names for ' + nation); };
  const WORLD = Object.fromEntries(Object.values(D.nations).map(n => [n.id, n.weight]));
  const makeCard = (r, id, club, pos, ovr, nation, mates, taken, hero) => {
    const pakeha = nation === 'NZL' && r() < .2, [name, short] = hero ? [hero.name, hero.short] : nameFor(r, nation, mates, pakeha), foot = r() < (pos === 'WG' || pos === 'FF' ? .3 : .16) ? 'L' : 'R';
    const alt = ALT[pos].filter((a, i) => r() < (i ? .3 : .62)); let number = SHIRT[pos].find(x => !taken.has(x)); if (!number) { number = 24; while (taken.has(number)) number++; } taken.add(number); mates.add(short);
    return { id, name, short, nation, club, pos, alt, ovr, ...numbersFor(r, pos, ovr), rarity: club === 'ico' ? 'icon' : rarityOf(ovr), foot, height: Math.round((HEIGHT[pos] + (r() + r() - 1) * .07) * 100) / 100, number, look: lookOf(r, nation, pos, pakeha) }; };

  // Each club's 23: one to fifteen, then eight for the bench. A club takes its own country first, then the rest of the islands
  const START = [4, 5, 3, 2, 2, 1, 1, 0, 1, 0, 0, -1, -1, -2, -2], BENCH = ['HK', 'PR', 'PR', 'LK', 'FL', 'HB', 'FF', 'WG'], COVER = [-4, -4, -5, -5, -4, -6, -6, -5], FIFTEEN = D.FORMATIONS.Balanced.map(s => s.pos);
  const heroes = UA.heroes.slice(23), isle = c => D.ISLANDS.includes(c.nation); D.players = [];
  // Which stars of the old days play where: at a club of their own country when there is one, otherwise where there is room for one
  const starsOf = {}; for (const h of heroes) { const ok = D.clubs.filter(c => (starsOf[c.id] || []).length < 2 && !(starsOf[c.id] || []).some(x => x.pos === h.pos) && Math.abs(c.strength + 5 - h.ovr) < 12), n = c => (starsOf[c.id] || []).length, c = ok.filter(c => c.nation === h.nation).sort((a, b) => n(a) - n(b))[0] || (isle(h) ? ok : ok.filter(c => !isle(c)).concat(ok)).sort((a, b) => n(a) - n(b))[0] || D.clubs.find(c => n(c) < 3); (starsOf[c.id] = starsOf[c.id] || []).push(h); }
  for (const c of D.clubs) {
    const r = rng(hash('ua27-' + c.id)), mates = new Set(), taken = new Set(), stars = (starsOf[c.id] || []).slice(), off = shuffle(r, START);
    const list = [...FIFTEEN.map((p, i) => [p, c.strength + off[i]]), ...BENCH.map((p, i) => [p, c.strength + COVER[i]])], count = {};
    const nationFor = () => { let n; do n = r() < (isle(c) ? .5 : .4) ? c.nation : weighted(r, WORLD); while ((count[n] || 0) >= (n === c.nation ? n === 'NZL' ? 13 : Math.min(12, UA.names[n].last.length - 2) : isle({ nation: n }) ? 5 : 2)); count[n] = (count[n] || 0) + 1; return n; };
    list.forEach(([pos, o], i) => { const k = i < 15 ? stars.findIndex(h => h.pos === pos) : -1, hero = k >= 0 ? stars.splice(k, 1)[0] : null; D.players.push(makeCard(r, `${c.id}-${String(i).padStart(2, '0')}`, c.id, pos, hero ? hero.ovr : clamp(o, 57, 90), hero ? hero.nation : nationFor(), mates, taken, hero)); });
  }
  { const r = rng(hash('ua27-legends')), mates = new Set(), taken = new Set(); UA.heroes.slice(0, 23).forEach((h, i) => D.players.push(makeCard(r, 'ico-' + String(i).padStart(2, '0'), 'ico', h.pos, h.ovr, h.nation, mates, taken, h))); }
  const byId = Object.fromEntries(D.players.map((c, i) => [c.id, c])), index = Object.fromEntries(D.players.map((c, i) => [c.id, i]));
  D.player = id => byId[id]; D.indexOf = id => id in index ? index[id] : -1; D.squadOf = id => D.players.filter(c => c.club === id);

  // ---------- choosing a fifteen ----------
  const worth = (c, pos) => c.ovr * D.fit(c, pos);
  D.best = (cards, formation) => { // best fifteen for the set-up, by filling the hardest slots first and then trying every swap
    const slots = D.FORMATIONS[formation], left = cards.slice(), xi = Array(15).fill(null);
    slots.map((s, i) => i).sort((a, b) => cards.filter(c => D.fit(c, slots[a].pos) >= .92).length - cards.filter(c => D.fit(c, slots[b].pos) >= .92).length).forEach(i => { let b = -1; left.forEach((c, k) => { if (b < 0 || worth(c, slots[i].pos) > worth(left[b], slots[i].pos)) b = k; }); if (b >= 0) xi[i] = left.splice(b, 1)[0]; });
    for (let go = true, n = 0; go && n < 20; n++) { go = false;
      for (let i = 0; i < 15; i++) { for (let j = i + 1; j < 15; j++) if (xi[i] && xi[j] && worth(xi[i], slots[j].pos) + worth(xi[j], slots[i].pos) > worth(xi[i], slots[i].pos) + worth(xi[j], slots[j].pos) + .01) { [xi[i], xi[j]] = [xi[j], xi[i]]; go = true; }
        for (let k = 0; k < left.length; k++) if (xi[i] && worth(left[k], slots[i].pos) > worth(xi[i], slots[i].pos) + .01) { [xi[i], left[k]] = [left[k], xi[i]]; go = true; } } }
    return { xi, rest: left.sort((a, b) => b.ovr - a.ovr) }; };
  D.bench = rest => { const out = [], left = rest.slice(), want = ['HK', 'PR', 'LK', 'FL', 'HB', 'FF', 'WG']; for (const p of want) { const i = left.findIndex(c => c.pos === p); if (i >= 0) out.push(left.splice(i, 1)[0]); } while (out.length < 7 && left.length) out.push(left.shift()); return out; };

  // Forwards, backs and goal-kicking out of 99, and the overall, from a list of fifteen in shirt order
  D.lines = (xi, formation) => { const s = D.FORMATIONS[formation], avg = (a, b) => { const v = xi.map((c, i) => c && i >= a && i <= b ? worth(c, s[i].pos) : 0).filter(Boolean); return v.length ? Math.round(sum(v) / v.length) : 0; }; return { fwd: avg(0, 7), bck: avg(8, 14), kic: Math.max(0, ...xi.map(c => c ? c.sho : 0)), ovr: Math.round(sum(xi.map((c, i) => c ? worth(c, s[i].pos) : 0)) / 15) }; };

  // A full Team. id is a club; pass { formation } or { players:[15 cards or ids], subs:[7] } to choose them yourself
  D.team = (id, { formation, players, subs } = {}) => { const c = byClub[id], f = formation || c.formation, cards = D.squadOf(id), card = x => typeof x === 'string' ? byId[x] : x;
    let xi, bench; if (players) { xi = players.map(card); bench = (subs || D.bench(cards.filter(p => !xi.includes(p)).sort((a, b) => b.ovr - a.ovr))).map(card).filter(Boolean); } else { const b = D.best(cards, f); xi = b.xi; bench = D.bench(b.rest); }
    return { id: c.id, name: c.name, short: c.short, kit: { ...c.kit }, alt: { ...c.alt }, formation: f, players: xi, subs: bench, primary: c.primary, secondary: c.secondary, stadium: c.stadium }; };

  // ---------- Elite Squad: chemistry and teams ----------
  const LINKS = Object.fromEntries(Object.entries(D.FORMATIONS).map(([k, s]) => { const out = []; // who stands next to whom
    const dist = (a, b) => Math.hypot((s[a].x - s[b].x) * 1.25, s[a].z - s[b].z); const near = s.map((_, i) => s.map((_, j) => j).filter(j => j !== i).sort((a, b) => dist(i, a) - dist(i, b)));
    for (let i = 0; i < 15; i++) for (const j of near[i].slice(0, 3)) if (dist(i, j) < .95 && !out.some(l => l[0] === Math.min(i, j) && l[1] === Math.max(i, j))) out.push([Math.min(i, j), Math.max(i, j)]);
    if (!out.some(l => l[0] === 0)) out.push([0, near[0][0]]); return [k, out]; })); D.LINKS = LINKS;
  // 0 none, 1 weak (same country, or a legend), 2 good (same club), 3 perfect (both). each = 0..10 for every player, total 0..100
  D.link = (a, b) => !a || !b ? 0 : (a.club === b.club ? 2 : 0) + (a.nation === b.nation ? 1 : 0) || (a.rarity === 'icon' || b.rarity === 'icon' ? 1 : 0);
  D.chemistry = (xi, formation) => { const s = D.FORMATIONS[formation], links = LINKS[formation].map(([a, b]) => ({ a, b, n: xi[a] && xi[b] ? D.link(xi[a], xi[b]) : -1 }));
    const each = xi.map((c, i) => { if (!c) return 0; const mine = links.filter(l => l.a === i || l.b === i), avg = mine.length ? sum(mine.map(l => Math.max(0, l.n))) / mine.length : 0, f = D.fit(c, s[i].pos); return Math.round(clamp((f === 1 ? 3 : f > .9 ? 2 : f > .7 ? 1 : 0) + avg * 3.2, 0, 10)); });
    return { links, each, total: Math.min(100, Math.round(sum(each) / 1.4)) }; };
  // Good chemistry adds up to 4 to every number on the pitch, poor chemistry takes up to 4 away
  D.boost = (c, chem) => { const o = { ...c }, d = Math.round((chem - 5) * .8); for (const k of D.STATS) o[k] = clamp(c[k] + d, 1, 99); o.ovr = clamp(c.ovr + d, 1, 99); o.base = c.ovr; return o; };
  // squad = { name, formation, xi:[15 ids], bench:[7 ids], kit: clubId or 'you' }
  D.eliteTeam = squad => { const c = byClub[squad.kit] || D.mine, xi = squad.xi.map(id => byId[id] || null), chem = D.chemistry(xi, squad.formation);
    return { id: 'you', name: squad.name || D.mine.name, short: (squad.name || 'Elite').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X'), kit: { ...c.kit }, alt: { ...c.alt }, formation: squad.formation, players: xi.map((p, i) => p && D.boost(p, chem.each[i])), subs: squad.bench.map(id => byId[id]).filter(Boolean), primary: c.primary, secondary: c.secondary, stadium: D.mine.stadium, badge: c.id }; };
  // A made-up rival for a division match: a mixed side of about the right strength
  const RIVALS = 'Up and Unders|The Loose Heads|Blindside Boys|Mud and Glory|The Sidesteppers|Oranges at Half-time|Golden Boots|The Rolling Mauls|Island Thunder|Hāngī Crew|Big Boots XV|Old Boys XV|Third Half XV|The Dummy Runners|Cauliflower Ears|Sunday Scrummers|Touchline Uncles|Kia Kaha XV|Coconut Wireless|Bare Feet XV';
  D.RIVALS = RIVALS.split('|');
  D.divStrength = d => [0, 85, 83, 81, 79, 77, 75, 72, 69, 66, 63][d]; // Division 10 is about 63, Division 1 about 85
  D.rival = (div, seed) => { const r = rng(hash('rival' + div + '-' + seed)), want = D.divStrength(div) + Math.floor(r() * 3) - 1, formation = pick(r, Object.keys(D.FORMATIONS)), club = pick(r, D.clubs), lean = pick(r, D.clubs).id, taken = new Set(), out = [];
    const take = (pos, o) => { const c = D.players.filter(p => !taken.has(p.id) && p.pos === pos && p.rarity !== 'icon').map(p => [p, Math.abs(p.ovr - o) + r() * 3 - (p.club === lean ? 2 : 0)]).sort((a, b) => a[1] - b[1])[0][0]; taken.add(c.id); return c; };
    for (const s of D.FORMATIONS[formation]) out.push(take(s.pos, want)); const subs = ['HK', 'PR', 'LK', 'FL', 'HB', 'FF', 'WG'].map(p => take(p, want - 4)), name = pick(r, D.RIVALS);
    return { id: club.id, name, short: name.replace(/^The /, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), kit: { ...club.kit }, alt: { ...club.alt }, formation, players: out, subs, primary: club.primary, secondary: club.secondary, stadium: club.stadium, badge: club.id }; };

  // ---------- which kits to wear ----------
  const lab = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, X = f((v[0] * .4124 + v[1] * .3576 + v[2] * .1805) / .9505), Y = f(v[0] * .2126 + v[1] * .7152 + v[2] * .0722), Z = f((v[0] * .0193 + v[1] * .1192 + v[2] * .9505) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const SHARE = { plain: 0, stripes: .5, hoops: .5, sash: .18, halves: .5, pinstripes: .08, chevron: .18, fade: .4, sleeves: .22, band: .18 };
  const tone = k => mix(mix(lab(k.c1), lab(k.c2), SHARE[k.style]), lab(k.shorts), .22); // what the kit looks like from the stand
  D.colourGap = (a, b) => gap(lab(a), lab(b)); // under about 40 two blocks of colour look alike
  D.kitGap = (a, b) => { let g = gap(tone(a), tone(b)); if (gap(lab(a.c1), lab(b.c1)) < 26) g = Math.min(g, 20); if (SHARE[a.style] > .3 && gap(lab(a.c2), lab(b.c1)) < 22 || SHARE[b.style] > .3 && gap(lab(b.c2), lab(a.c1)) < 22) g = Math.min(g, 28); return g; }; // under 34 = too alike
  const SPARE = ['plain #f5f7f8 #11161b #11161b #f5f7f8 #f5f7f8 #11161b #11161b', 'plain #14181d #f5f7f8 #f5f7f8 #14181d #14181d #f5f7f8 #f5f7f8', 'plain #ffd21c #14181d #14181d #ffd21c #ffd21c #14181d #14181d', 'plain #1d4fd0 #ffffff #ffffff #1d4fd0 #1d4fd0 #ffffff #ffffff'];
  // home and away may be club ids or Teams. The home side always wears its home kit; everyone else changes around it
  D.kits = (home, away) => { const h = typeof home === 'string' ? byClub[home] : home, a = typeof away === 'string' ? byClub[away] : away, dress = (k, s) => ({ ...kitOf(k, s.kit.sponsor, s.kit.badge) });
    const H = { ...h.kit }, opts = [a.kit, a.alt, ...SPARE.map(k => dress(k, a))], A = { ...(opts.find(k => D.kitGap(H, k) >= 34) || opts.slice().sort((x, y) => D.kitGap(H, y) - D.kitGap(H, x))[0]) };
    return { home: H, away: A }; };
  // Two Teams ready for UA.game.play, dressed so nobody clashes
  D.match = (home, away) => { const k = D.kits(home, away); return { home: { ...home, kit: k.home }, away: { ...away, kit: k.away } }; };

  // ---------- results nobody plays: a likely score from two strengths ----------
  // tries (most of them converted) and penalties. Gives points
  D.simScore = (r, a, b, atHome = true) => { const few = m => { let L = Math.exp(-m), k = 0, p = 1; do { k++; p *= r(); } while (p > L && k < 10); return k - 1; }, d = (a - b) / 9 + (atHome ? .22 : 0), side = d => { const t = few(clamp(2.5 * Math.exp(d * .45), .4, 7)); let n = t * 5; for (let i = 0; i < t; i++) if (r() < .72) n += 2; return n + few(1.5) * 3; }; return [side(d), side(-d)]; };
  // How many tries are in a score, near enough, and who ran them in: the backs most of the time
  D.triesIn = n => { for (let t = Math.floor(n / 5); t >= 0; t--) for (let c = t; c >= 0; c--) if ((n - t * 5 - c * 2) >= 0 && (n - t * 5 - c * 2) % 3 === 0 && (n - t * 5 - c * 2) / 3 < 5) return t; return Math.floor(n / 6); };
  D.simScorers = (r, clubId, points) => { const xi = D.squadOf(clubId).slice(0, 15), w = Object.fromEntries(xi.map(c => [c.id, { BACK: 9, HALF: 3, LOOSE: 4, TIGHT: 1.500 }[D.group(c.pos)] * (c.ovr / 70) ** 4])); return Array.from({ length: D.triesIn(points) }, () => weighted(r, w)); };
})(typeof window !== 'undefined' ? window : globalThis);
