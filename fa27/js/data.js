/* FA27 Ultimate Football: nations, clubs, kits, players and teams. Everything is invented and always comes out the same,
   because it is generated from fixed seeds. Card ids are "club-number in its list": nor-00 .. nor-21, ico-00 .. ico-15.
   Never reorder CLUBS or change the order players are made in: saves and save codes point at them. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {};
  const D = FA.data = {};

  // ---------- small helpers ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sum = a => a.reduce((x, y) => x + y, 0);
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const weighted = (r, o) => { const e = Object.entries(o); let n = r() * sum(e.map(x => x[1])); for (const [k, w] of e) if ((n -= w) < 0) return k; return e[0][0]; };
  const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  Object.assign(D, { rng, hash, shuffle });

  // ---------- nations: name, how common in the league, and who lives there (chance of each face group: Black, white, East Asian, brown) ----------
  const N = { ENG: ['England', 9, 34, 54, 0, 12], SCO: ['Scotland', 4, 10, 86, 0, 4], IRL: ['Ireland', 3, 12, 86, 0, 2], FRA: ['France', 8, 46, 34, 0, 20], ESP: ['Spain', 8, 8, 72, 0, 20], POR: ['Portugal', 5, 24, 56, 0, 20], ITA: ['Italy', 7, 8, 82, 0, 10], GER: ['Germany', 7, 18, 66, 0, 16], NED: ['Netherlands', 5, 34, 54, 0, 12], BEL: ['Belgium', 3, 34, 54, 0, 12],
    AUT: ['Austria', 2, 12, 80, 0, 8], SUI: ['Switzerland', 2, 22, 66, 0, 12], DEN: ['Denmark', 3, 10, 86, 0, 4], SWE: ['Sweden', 3, 14, 80, 0, 6], NOR: ['Norway', 3, 10, 88, 0, 2], FIN: ['Finland', 2, 6, 94, 0, 0], POL: ['Poland', 3, 2, 98, 0, 0], CZE: ['Czechia', 2, 2, 98, 0, 0], CRO: ['Croatia', 3, 0, 100, 0, 0], SRB: ['Serbia', 2, 0, 100, 0, 0], GRE: ['Greece', 3, 4, 82, 0, 14], TUR: ['Turkey', 3, 0, 50, 0, 50], UKR: ['Ukraine', 2, 0, 100, 0, 0],
    BRA: ['Brazil', 9, 42, 22, 0, 36], ARG: ['Argentina', 6, 2, 60, 0, 38], URU: ['Uruguay', 3, 8, 62, 0, 30], COL: ['Colombia', 3, 44, 12, 0, 44], MEX: ['Mexico', 2, 2, 12, 0, 86], USA: ['United States', 3, 38, 40, 2, 20], NGA: ['Nigeria', 4, 100, 0, 0, 0], SEN: ['Senegal', 4, 100, 0, 0, 0], GHA: ['Ghana', 3, 100, 0, 0, 0], CIV: ['Ivory Coast', 3, 100, 0, 0, 0], CMR: ['Cameroon', 2, 100, 0, 0, 0],
    MAR: ['Morocco', 4, 12, 4, 0, 84], EGY: ['Egypt', 2, 10, 4, 0, 86], JPN: ['Japan', 4, 0, 0, 100, 0], KOR: ['South Korea', 3, 0, 0, 100, 0], AUS: ['Australia', 2, 8, 80, 2, 10],
    KHM: ['Cambodia', 0, 0, 0, 100, 0] };
  D.nations = Object.fromEntries(Object.entries(N).map(([id, n]) => [id, { id, name: n[0], weight: n[1], faces: n.slice(2) }]));

  // ---------- formations: goalkeeper first. x: own goal line -1 .. their goal line 1. z: -1 left .. 1 right when attacking ----------
  const F = {
    '4-3-3': 'GK -.94 0|LB -.42 -.76|CB -.58 -.27|CB -.58 .27|RB -.42 .76|CM -.02 -.44|CDM -.2 0|CM -.02 .44|LW .46 -.7|ST .62 0|RW .46 .7',
    '4-4-2': 'GK -.94 0|LB -.44 -.76|CB -.58 -.27|CB -.58 .27|RB -.44 .76|LM .1 -.78|CM -.08 -.26|CM -.08 .26|RM .1 .78|ST .56 -.25|ST .56 .25',
    '4-2-3-1': 'GK -.94 0|LB -.42 -.76|CB -.58 -.27|CB -.58 .27|RB -.42 .76|CDM -.2 -.28|CDM -.2 .28|LM .26 -.72|CAM .24 0|RM .26 .72|ST .64 0',
    '4-1-4-1': 'GK -.94 0|LB -.44 -.76|CB -.6 -.27|CB -.6 .27|RB -.44 .76|CDM -.26 0|LM .18 -.78|CM .08 -.28|CM .08 .28|RM .18 .78|ST .62 0',
    '3-5-2': 'GK -.94 0|CB -.56 -.5|CB -.62 0|CB -.56 .5|LM .06 -.84|CM -.06 -.36|CDM -.24 0|CM -.06 .36|RM .06 .84|ST .56 -.26|ST .56 .26',
    '3-4-3': 'GK -.94 0|CB -.56 -.5|CB -.62 0|CB -.56 .5|LM -.02 -.8|CM -.14 -.26|CM -.14 .26|RM -.02 .8|LW .48 -.66|ST .62 0|RW .48 .66',
    '5-3-2': 'GK -.94 0|LB -.3 -.84|CB -.56 -.44|CB -.62 0|CB -.56 .44|RB -.3 .84|CM .02 -.42|CDM -.16 0|CM .02 .42|ST .56 -.26|ST .56 .26',
  };
  D.FORMATIONS = Object.fromEntries(Object.entries(F).map(([k, v]) => [k, v.split('|').map(s => { const [pos, x, z] = s.split(' '); return { pos, x: +x, z: +z }; })]));

  // ---------- positions ----------
  D.POSITIONS = { GK: 'Goalkeeper', LB: 'Left back', CB: 'Centre back', RB: 'Right back', CDM: 'Defensive midfielder', CM: 'Centre midfielder', CAM: 'Attacking midfielder', LM: 'Left midfielder', RM: 'Right midfielder', LW: 'Left winger', RW: 'Right winger', CF: 'Centre forward', ST: 'Striker' };
  D.group = pos => pos === 'GK' ? 'GK' : /B$/.test(pos) ? 'DEF' : /M$/.test(pos) ? 'MID' : 'ATT';
  D.STATS = ['pac', 'sho', 'pas', 'dri', 'def', 'phy']; D.GKSTATS = ['div', 'han', 'kic', 'ref', 'spd', 'pos_'];
  D.STATNAMES = { pac: 'Pace', sho: 'Shooting', pas: 'Passing', dri: 'Dribbling', def: 'Defending', phy: 'Strength', div: 'Diving', han: 'Handling', kic: 'Kicking', ref: 'Reflexes', spd: 'Speed', pos_: 'Positioning' };
  // How much each number counts towards the overall rating, by position (pac sho pas dri def phy; goalkeepers div han kic ref spd pos_)
  const W = { GK: [.24, .2, .08, .26, .04, .18], CB: [.1, 0, .06, .02, .54, .28], LB: [.26, 0, .18, .14, .32, .1], RB: [.26, 0, .18, .14, .32, .1], CDM: [.05, .03, .26, .12, .34, .2], CM: [.07, .12, .36, .25, .12, .08], CAM: [.13, .22, .33, .3, 0, .02], LM: [.26, .15, .29, .28, 0, .02], RM: [.26, .15, .29, .28, 0, .02], LW: [.28, .24, .16, .32, 0, 0], RW: [.28, .24, .16, .32, 0, 0], CF: [.18, .36, .18, .26, 0, .02], ST: [.2, .45, .06, .17, 0, .12] };
  // The usual shape of a player in each position: how far each number sits from his overall
  const P = { GK: [1, -1, -5, 2, -22, 0], CB: [-9, -34, -14, -14, 2, 4], LB: [4, -20, -3, -3, 0, -4], RB: [5, -20, -3, -3, 0, -4], CDM: [-10, -17, -1, -4, 2, 3], CM: [-5, -6, 3, 1, -8, -4], CAM: [-2, -3, 2, 2, -32, -14], LM: [4, -5, -1, 2, -28, -14], RM: [4, -5, -1, 2, -28, -14], LW: [5, -3, -5, 3, -40, -16], RW: [5, -3, -5, 3, -40, -16], CF: [2, 1, -4, 2, -42, -10], ST: [2, 3, -14, -2, -44, 1] };
  D.ratingAt = (c, pos) => { // overall if he plays there, from his own numbers
    if ((pos === 'GK') !== (c.pos === 'GK')) return pos === 'GK' ? 22 : 28; const k = pos === 'GK' ? D.GKSTATS : D.STATS; return clamp(Math.round(sum(W[pos].map((w, i) => w * c[k[i]]))), 1, 99); };
  // 1 = his own position, .92 = one he knows, .8 = near it, .62 = a stranger there, .3 = goalkeeper mix-up
  const NEAR = { LB: 'LM CB RB', RB: 'RM CB LB', CB: 'CDM LB RB', CDM: 'CM CB', CM: 'CDM CAM LM RM', CAM: 'CM CF LM RM', LM: 'LW LB CM RM', RM: 'RW RB CM LM', LW: 'LM RW CF ST', RW: 'RM LW CF ST', CF: 'ST CAM LW RW', ST: 'CF LW RW', GK: '' };
  D.fit = (c, pos) => c.pos === pos ? 1 : (c.pos === 'GK') !== (pos === 'GK') ? .3 : c.alt.includes(pos) ? .92 : NEAR[c.pos].split(' ').includes(pos) ? .8 : .62;

  // ---------- clubs: id | name | short name | country | strength | formation | stadium | founded | main colour | second colour | third colour | home kit | change kit | goalkeeper | sponsor | press width line tempo ----------
  // A kit is: style c1 c2 c3 shorts socks sockTrim ink
  const CLUBS = `cas|Castellmar CF|Castellmar|ESP|86|4-3-3|Estadi del Far|1899|#b3122b|#f4b932|#16202e|stripes #b3122b #f4b932 #7d0a1c #16202e #b3122b #f4b932 #ffffff|plain #f6ead0 #b3122b #f4b932 #f6ead0 #f6ead0 #b3122b #7d0a1c|plain #31d67b #0d5a36 #0d5a36 #31d67b #31d67b #0d5a36 #06301c|VELTRA|.7 .6 .75 .55
nor|Norhavn FK|Norhavn|NOR|84|4-2-3-1|Fjordgate Arena|1908|#0d2550|#bfe6ff|#f4f8fb|sleeves #0d2550 #bfe6ff #bfe6ff #0d2550 #0d2550 #bfe6ff #ffffff|hoops #f7fafc #cfe6f5 #0d2550 #f7fafc #f7fafc #0d2550 #0d2550|plain #ff8a1c #3a1c00 #3a1c00 #ff8a1c #ff8a1c #3a1c00 #1c0e00|NORDVIK|.75 .5 .7 .7
val|Valdoro AC|Valdoro|ITA|83|3-5-2|Stadio Montefiore|1902|#121212|#e2b13c|#ffffff|pinstripes #121212 #e2b13c #e2b13c #121212 #121212 #e2b13c #f0c65a|plain #e2b13c #121212 #121212 #e2b13c #e2b13c #121212 #121212|plain #8fd3ff #123a5a #123a5a #8fd3ff #8fd3ff #123a5a #0a2438|OSTRIX|.45 .45 .4 .4
kin|Kingsmere Athletic|Kingsmere|ENG|81|4-3-3|Meadowgate|1886|#4c1f91|#ffffff|#d9c7ff|band #4c1f91 #ffffff #d9c7ff #ffffff #4c1f91 #ffffff #ffffff|sash #f3eefc #4c1f91 #4c1f91 #4c1f91 #f3eefc #4c1f91 #2d1060|plain #ffe14a #403500 #403500 #ffe14a #ffe14a #403500 #2a2300|HALCYNE|.7 .65 .65 .7
hoh|SV Hohenbruck|Hohenbruck|GER|80|4-2-3-1|Bruckstadion|1911|#0a6b3b|#ffffff|#d8b25a|hoops #0a6b3b #ffffff #d8b25a #0a6b3b #0a6b3b #ffffff #0b2a1a|plain #f5f5f2 #0a6b3b #d8b25a #111413 #f5f5f2 #0a6b3b #0a6b3b|plain #ff4f8b #4a0a22 #4a0a22 #ff4f8b #ff4f8b #4a0a22 #35051a|BRENNTAL|.85 .5 .8 .8
mon|Olympique Montclar|Montclar|FRA|79|4-3-3|Stade des Cimes|1920|#5fb2ec|#ff6a1f|#0f2742|chevron #5fb2ec #0f2742 #ff6a1f #0f2742 #5fb2ec #0f2742 #0f2742|fade #ff6a1f #c43c00 #0f2742 #ff6a1f #ff6a1f #0f2742 #ffffff|plain #b6f03a #2c4200 #2c4200 #b6f03a #b6f03a #2c4200 #1d2c00|SOLUNE|.55 .7 .6 .6
rav|Ravensgate United|Ravensgate|ENG|78|4-4-2|The Rookery|1893|#d0121b|#0d0d10|#c9ced3|halves #d0121b #0d0d10 #0d0d10 #0d0d10 #0d0d10 #d0121b #ffffff|pinstripes #c9ced3 #0d0d10 #d0121b #c9ced3 #c9ced3 #0d0d10 #0d0d10|plain #37d0c8 #053e3b #053e3b #37d0c8 #37d0c8 #053e3b #032826|CORVANE|.65 .6 .55 .75
alv|Sporting Alvarim|Alvarim|POR|77|4-3-3|Estádio da Barra|1914|#007b7e|#ffffff|#ff6f59|halves #007b7e #ffffff #ff6f59 #ffffff #007b7e #ffffff #ff6f59|plain #ff6f59 #007b7e #ffffff #ff6f59 #ff6f59 #ffffff #ffffff|plain #f7e23b #3d3700 #3d3700 #f7e23b #f7e23b #3d3700 #2a2600|MIRADOL|.55 .7 .6 .55
zor|NK Zoravik|Zoravik|CRO|76|4-1-4-1|Zvonara Park|1926|#ffffff|#d81e2c|#15264d|stripes #ffffff #d81e2c #15264d #ffffff #ffffff #d81e2c #15264d|chevron #15264d #d81e2c #ffffff #15264d #15264d #d81e2c #ffffff|plain #9b6bff #210a57 #210a57 #9b6bff #9b6bff #210a57 #160440|TALYSS|.5 .5 .5 .5
ost|FC Ostermark|Ostermark|AUT|75|4-4-2|Donautor|1905|#1456c8|#0b0d12|#e9edf2|stripes #1456c8 #0b0d12 #e9edf2 #0b0d12 #0b0d12 #1456c8 #ffffff|band #e9edf2 #1456c8 #0b0d12 #e9edf2 #e9edf2 #1456c8 #0b0d12|plain #ffab2e #3f2400 #3f2400 #ffab2e #ffab2e #3f2400 #2b1800|ARKENN|.7 .5 .6 .6
lin|Lindeborg IF|Lindeborg|SWE|74|4-4-2|Lindevallen|1910|#ffd21c|#0d5a36|#ffffff|sleeves #ffd21c #0d5a36 #0d5a36 #0d5a36 #ffd21c #0d5a36 #0d3f27|hoops #0d5a36 #0a462a #ffd21c #0d5a36 #0d5a36 #ffd21c #ffd21c|plain #d9dee3 #2b333b #2b333b #d9dee3 #d9dee3 #2b333b #1c2228|FJELLA|.6 .6 .5 .6
zui|SC Zuiderlaak|Zuiderlaak|NED|73|3-4-3|De Molen|1919|#ff7a00|#14213f|#ffffff|plain #ff7a00 #14213f #ffffff #14213f #ff7a00 #14213f #14213f|sash #14213f #ff7a00 #ff7a00 #14213f #14213f #ff7a00 #ffffff|plain #7be0ff #0b3a4a #0b3a4a #7be0ff #7be0ff #0b3a4a #062631|KAVELLE|.75 .8 .75 .7
eis|Eisenfeld 1904|Eisenfeld|GER|72|4-2-3-1|Hammerwerk|1904|#a7b0b8|#c8102e|#1c2126|band #a7b0b8 #c8102e #1c2126 #1c2126 #a7b0b8 #c8102e #14181c|stripes #1c2126 #2b3238 #c8102e #1c2126 #1c2126 #c8102e #ffffff|plain #3ddc68 #06381a #06381a #3ddc68 #3ddc68 #06381a #042612|GRAVIK|.85 .45 .65 .75
har|Harrowfield Town|Harrowfield|ENG|71|4-4-2|Stagshead Lane|1882|#6d1230|#f3e7cf|#c9a24a|plain #6d1230 #f3e7cf #f3e7cf #f3e7cf #6d1230 #f3e7cf #f3e7cf|halves #f3e7cf #e3cfa6 #6d1230 #6d1230 #f3e7cf #6d1230 #6d1230|plain #5ad1ff #06354a #06354a #5ad1ff #5ad1ff #06354a #04222f|PLINTON|.55 .6 .4 .65
tel|Deportivo San Velmo|San Velmo|ESP|70|4-3-3|Campo del Faro|1923|#0d8f5a|#ffffff|#f2c23a|sash #ffffff #0d8f5a #f2c23a #ffffff #ffffff #0d8f5a #0a5a39|plain #0d8f5a #ffffff #f2c23a #0d8f5a #0d8f5a #ffffff #ffffff|plain #e36bff #3f0a4c #3f0a4c #e36bff #e36bff #3f0a4c #2b0535|ELMARIS|.5 .7 .5 .5
bel|US Bellacorte|Bellacorte|ITA|69|4-1-4-1|Stadio delle Rose|1909|#f191b4|#17213f|#ffffff|pinstripes #f191b4 #17213f #17213f #17213f #17213f #f191b4 #17213f|plain #17213f #f191b4 #f191b4 #17213f #17213f #f191b4 #f191b4|plain #c6f24e #2f4204 #2f4204 #c6f24e #c6f24e #2f4204 #1f2d02|ZENOVIA|.4 .5 .35 .45
kar|FC Karvala|Karvala|FIN|68|5-3-2|Järvi Arena|1931|#17b3ac|#ffffff|#0e3b43|chevron #17b3ac #ffffff #0e3b43 #0e3b43 #17b3ac #ffffff #062c33|fade #ffffff #cdeeec #0e3b43 #ffffff #ffffff #17b3ac #0e3b43|plain #ff5d3d #471205 #471205 #ff5d3d #ff5d3d #471205 #2f0b02|LUMETTI|.45 .5 .4 .5
tha|AO Thalassos|Thalassos|GRE|67|4-2-3-1|Poseidon Park|1925|#1c4fd6|#ffffff|#e8c15a|stripes #1c4fd6 #ffffff #e8c15a #1c4fd6 #ffffff #1c4fd6 #0b1f5a|plain #f2dc9c #1c4fd6 #1c4fd6 #f2dc9c #f2dc9c #1c4fd6 #0f2f8a|plain #20242a #ff5d3d #ff5d3d #20242a #20242a #ff5d3d #ffffff|KINTARI|.5 .55 .45 .55
bra|Brackwater Rovers|Brackwater|SCO|67|3-5-2|Anchor Road|1888|#f2a516|#0d4350|#ffffff|hoops #f2a516 #0d4350 #ffffff #0d4350 #f2a516 #0d4350 #ffffff|fade #0d4350 #06242c #f2a516 #0d4350 #0d4350 #f2a516 #f2a516|plain #e7eaee #3a4048 #3a4048 #e7eaee #e7eaee #3a4048 #20242a|BRISKELL|.6 .55 .5 .75
zal|KS Zalesin|Zalesin|POL|66|4-4-2|Stadion Skarpa|1922|#5c1024|#8fd0f0|#ffffff|halves #5c1024 #8fd0f0 #ffffff #5c1024 #8fd0f0 #5c1024 #ffffff|plain #8fd0f0 #5c1024 #5c1024 #8fd0f0 #8fd0f0 #5c1024 #5c1024|plain #f9f34d #3b3900 #3b3900 #f9f34d #f9f34d #3b3900 #282700|BOREVA|.6 .5 .45 .6`;
  const kitOf = (s, sponsor, badge) => { const [style, c1, c2, c3, shorts, socks, sockTrim, ink] = s.split(' '); return { style, c1, c2, c3, shorts, socks, sockTrim, ink, sponsor, badge }; };
  const clubOf = l => { const v = l.split('|'); const [press, width, line, tempo] = v[15].split(' ').map(Number); return { id: v[0], name: v[1], city: v[2], short: v[0].toUpperCase(), nation: v[3], strength: +v[4], formation: v[5], stadium: v[6], founded: +v[7], primary: v[8], secondary: v[9], third: v[10], kit: kitOf(v[11], v[14], v[0]), alt: kitOf(v[12], v[14], v[0]), gk: kitOf(v[13], v[14], v[0]), sponsor: v[14], tactics: { press, width, line, tempo }, stars: clamp(Math.round((+v[4] - 58) / 28 * 10) / 2, 1, 5) }; };
  D.clubs = CLUBS.split('\n').map(clubOf);
  // Two sides that are not in the league: the all-time greats, and the person's own Elite Squad
  D.icons = clubOf("ico|Legends|Legends|ENG|90|4-3-3|Hall of Legends|1880|#f1ead8|#1a1a1a|#b99a4a|plain #f4eedd #1a1a1a #b99a4a #f4eedd #f4eedd #b99a4a #1a1a1a|plain #1a1a1a #f4eedd #b99a4a #1a1a1a #1a1a1a #b99a4a #b99a4a|plain #7b2a3a #f4eedd #f4eedd #7b2a3a #7b2a3a #f4eedd #ffffff|LEGENDS|.6 .6 .6 .6");
  D.mine = clubOf("you|My Elite Squad|Elite Squad|ENG|70|4-3-3|Floodlight Park|2027|#10151a|#c8ff2e|#ffffff|chevron #10151a #c8ff2e #ffffff #10151a #10151a #c8ff2e #c8ff2e|plain #f4f7f2 #10151a #c8ff2e #f4f7f2 #f4f7f2 #10151a #10151a|plain #ff5bb0 #45062a #45062a #ff5bb0 #ff5bb0 #45062a #2e031b|FLOODLIT|.6 .6 .6 .6");
  const byClub = Object.fromEntries([...D.clubs, D.icons, D.mine].map(c => [c.id, c]));
  D.club = id => byClub[id];
  D.leagues = [{ id: 'mer', name: 'Meridian League', short: 'Meridian', clubs: D.clubs.map(c => c.id) }];
  D.cup = { id: 'flo', name: 'Floodlight Cup' };

  // ---------- players ----------
  const HEIGHT = { GK: 1.91, CB: 1.88, LB: 1.78, RB: 1.79, CDM: 1.83, CM: 1.8, CAM: 1.77, LM: 1.76, RM: 1.77, LW: 1.75, RW: 1.75, CF: 1.8, ST: 1.84 };
  const ALT = { GK: [], CB: ['CDM', 'RB', 'LB'], LB: ['LM', 'CB'], RB: ['RM', 'CB'], CDM: ['CM', 'CB'], CM: ['CDM', 'CAM'], CAM: ['CM', 'CF'], LM: ['LW', 'LB'], RM: ['RW', 'RB'], LW: ['LM', 'RW'], RW: ['RM', 'LW'], CF: ['ST', 'CAM'], ST: ['CF'] };
  const SHIRT = { GK: [1, 13, 31], LB: [3, 23, 33], RB: [2, 22, 32], CB: [4, 5, 15, 24], CDM: [6, 16, 26], CM: [8, 14, 18, 28], CAM: [10, 20, 30], LM: [11, 21, 27], RM: [7, 17, 25], LW: [11, 21, 27], RW: [7, 17, 25], CF: [9, 29, 19], ST: [9, 19, 29, 12] };
  const BOOTS = ['#ffffff', '#ffffff', '#101114', '#101114', '#c8ff2e', '#ff3b5c', '#2f6bff', '#ff8a1c', '#19d3c5', '#f4d03f', '#f27bd0'];
  const rarityOf = o => o >= 84 ? 'elite' : o >= 75 ? 'gold' : o >= 65 ? 'silver' : 'bronze'; D.rarityOf = rarityOf;
  D.RARITIES = ['bronze', 'silver', 'gold', 'elite', 'icon']; D.RARITYNAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', elite: 'Elite', icon: 'Icon' };

  // A believable look: the face group follows the country, and hair follows the face
  const lookOf = (r, nation, pos, club) => {
    const g = +weighted(r, Object.fromEntries(D.nations[nation].faces.map((w, i) => [i, w]))), face = [0, 5, 10, 13][g] + Math.floor(r() * [5, 5, 3, 3][g]);
    const hair = weighted(r, [{ buzz: 34, short01: 14, short04: 8, afro01: 24, bald: 12, ponytail01: 8 }, { short01: 24, short02: 24, short03: 20, short04: 18, buzz: 8, bald: 3, ponytail01: 4 }, { short01: 26, short02: 26, short03: 22, short04: 20, buzz: 6 }, { short01: 22, short02: 18, short03: 20, short04: 18, buzz: 14, afro01: 4, bald: 2, ponytail01: 3 }][g]);
    const north = 'SWE NOR DEN FIN POL GER NED'.includes(nation), hairColor = g !== 1 ? pick(r, ['#0f0c0a', '#15100d', '#1c1410', g === 0 && r() < .12 ? '#b98a3c' : '#120e0c']) : pick(r, north ? ['#b98d4e', '#8a6235', '#c9a566', '#4a3220', '#6b4526', '#2c1d13'] : nation === 'IRL' || nation === 'SCO' ? ['#7a3b1c', '#4a3220', '#2c1d13', '#8a6235', '#a04a1e'] : ['#1a1410', '#2c1d13', '#3a2718', '#4a3220', '#6b4526']);
    const big = { CB: .22, GK: .1, ST: .12, CDM: .1 }[pos] || -.04;
    return { face, hair, hairColor, beard: +weighted(r, g === 2 ? { 0: 80, 1: 17, 2: 3 } : g === 3 ? { 0: 30, 1: 28, 2: 26, 3: 16 } : { 0: 44, 1: 26, 2: 19, 3: 11 }), build: Math.round(clamp(.44 + big + (r() - .5) * .5, 0, 1) * 100) / 100, boots: pick(r, BOOTS) }; };

  // Six numbers that suit the position and add up to exactly the overall we want
  const numbersFor = (r, pos, ovr) => {
    const jit = () => (r() + r() - 1) * 9, v = P[pos].map(o => clamp(Math.round(ovr + o + jit()), 12, 96)); let guard = 0;
    while (guard++ < 200) { const now = Math.round(sum(W[pos].map((w, i) => w * v[i]))); if (now === ovr) break; const i = Math.floor(r() * 6); if (W[pos][i] > .04) v[i] = clamp(v[i] + Math.sign(ovr - now), 12, 97); }
    const o = {}; (pos === 'GK' ? D.GKSTATS : D.STATS).forEach((k, i) => o[k] = v[i]);
    if (pos === 'GK') Object.assign(o, { pac: clamp(v[4], 25, 65), sho: 14 + Math.floor(r() * 10), pas: clamp(Math.round(v[2] * .6), 25, 60), dri: 16 + Math.floor(r() * 14), def: 14 + Math.floor(r() * 10), phy: clamp(Math.round(ovr * .7 + r() * 16), 40, 80) }); return o; };

  const used = new Set(), usedShort = {};
  const nameFor = (r, nation, mates) => { const n = FA.names[nation]; for (let t = 0; t < 400; t++) { const a = pick(r, n.first), b = pick(r, n.last), name = a + ' ' + b, many = usedShort[b] || 0; if (used.has(name) || mates.has(b) || many > (t < 60 ? 0 : t < 200 ? 1 : 3)) continue; used.add(name); mates.add(b); usedShort[b] = many + 1; return [name, b.toUpperCase()]; } throw Error('out of names for ' + nation); };
  const WORLD = Object.fromEntries(Object.values(D.nations).map(n => [n.id, n.weight]));
  const makeCard = (r, id, club, pos, ovr, nation, mates, taken, rarity) => {
    const [name, short] = nameFor(r, nation, mates), left = /^L/.test(pos) ? r() < .78 : /^R/.test(pos) ? r() < .08 : r() < .2;
    const alt = ALT[pos].filter((a, i) => r() < (i ? .3 : .62)).slice(0, 2); let number = SHIRT[pos].find(x => !taken.has(x)); if (!number) { number = 34; while (taken.has(number)) number++; } taken.add(number);
    const look = lookOf(r, nation, pos, club);
    return { id, name, short, nation, club, pos, alt, ovr, ...numbersFor(r, pos, ovr), rarity: rarity || rarityOf(ovr), foot: left ? 'L' : 'R', height: Math.round((HEIGHT[pos] + (r() + r() - 1) * .085) * 100) / 100, number, look }; };

  // Each club's 22: the eleven its formation needs, then cover for every part of the pitch
  const START = [4, 5, 2, 1, 2, 0, 1, -1, 0, -2, -1], COVER = [-4, -3, -4, -5, -5, -6, -6, -7, -8, -9, -11];
  const cover = f => { const wide = D.FORMATIONS[f].some(s => s.pos === 'LW') ? ['LW', 'RW'] : ['LM', 'RM']; return ['GK', 'ST', 'CB', 'CM', wide[0], wide[1], 'LB', 'RB', 'CDM', 'CB', 'ST']; };
  D.players = [];
  for (const c of D.clubs) {
    const r = rng(hash('fa27-' + c.id)), start = D.FORMATIONS[c.formation].map(s => s.pos), mates = new Set(), taken = new Set();
    const star = shuffle(r, start.map((p, i) => i)).sort((a, b) => (/ST|W|CAM|CM/.test(start[b]) ? 1 : 0) * r() - (/ST|W|CAM|CM/.test(start[a]) ? 1 : 0) * r()), off = []; star.forEach((slot, i) => off[slot] = [...START].sort((a, b) => b - a)[i]);
    const list = [...start.map((p, i) => [p, c.strength + off[i]]), ...cover(c.formation).map((p, i) => [p, c.strength + COVER[i] + (r() < .3 ? 1 : 0)])]; if (c.founded % 2) list[21] = ['GK', c.strength - 12];
    const count = {}, nationFor = () => { let n; do n = r() < .42 ? c.nation : weighted(r, WORLD); while ((count[n] || 0) >= (n === c.nation ? 8 : 3)); count[n] = (count[n] || 0) + 1; return n; }; // up to eight from home, three from anywhere else
    list.forEach(([pos, o], i) => D.players.push(makeCard(r, `${c.id}-${String(i).padStart(2, '0')}`, c.id, pos, clamp(o, 57, 91), nationFor(), mates, taken)));
  }
  // Sixteen made-up legends
  { const r = rng(hash('fa27-legends')), mates = new Set(), taken = new Set();
    'ST BRA 95|CAM ARG 94|GK GER 92|CB ITA 93|CM NED 92|LW POR 93|RW ENG 91|CDM FRA 92|LB BRA 90|RB SCO 90|CB CRO 91|CM ESP 93|ST NGA 92|LM CMR 90|RM KOR 90|GK POL 90'.split('|').forEach((s, i) => { const [pos, nat, o] = s.split(' '); D.players.push(makeCard(r, 'ico-' + String(i).padStart(2, '0'), 'ico', pos, +o, nat, mates, taken, 'icon')); }); }
  // Norhavn's number 10, the first face anyone sees, has a face and a haircut made just for him (making/star.py)
  Object.assign(D.players.find(c => c.id === 'nor-08').look, { face: 16, hair: 'curls', hairColor: '#1a120d' });
  // one Cambodian player, set by hand so that he is the same on every phone
  { const p = D.players.find(c => c.id === 'har-03'); Object.assign(p, { name: 'Vibol Hor', short: 'HOR', nation: 'KHM' }); Object.assign(p.look, { face: 17, hair: 'short02', hairColor: '#120e0c', beard: 0, tone: .8 }); }
  const byId = Object.fromEntries(D.players.map((c, i) => [c.id, c])), index = Object.fromEntries(D.players.map((c, i) => [c.id, i]));
  D.player = id => byId[id]; D.indexOf = id => id in index ? index[id] : -1; D.squadOf = id => D.players.filter(c => c.club === id);

  // ---------- choosing an eleven ----------
  const worth = (c, pos) => c.ovr * D.fit(c, pos);
  D.best = (cards, formation) => { // best eleven for the formation, by filling the hardest slots first and then trying every swap
    const slots = D.FORMATIONS[formation], left = cards.slice(), xi = Array(11).fill(null);
    slots.map((s, i) => i).sort((a, b) => cards.filter(c => D.fit(c, slots[a].pos) >= .92).length - cards.filter(c => D.fit(c, slots[b].pos) >= .92).length).forEach(i => { let b = -1; left.forEach((c, k) => { if (b < 0 || worth(c, slots[i].pos) > worth(left[b], slots[i].pos)) b = k; }); if (b >= 0) xi[i] = left.splice(b, 1)[0]; });
    for (let go = true, n = 0; go && n < 20; n++) { go = false;
      for (let i = 0; i < 11; i++) { for (let j = i + 1; j < 11; j++) if (xi[i] && xi[j] && worth(xi[i], slots[j].pos) + worth(xi[j], slots[i].pos) > worth(xi[i], slots[i].pos) + worth(xi[j], slots[j].pos) + .01) { [xi[i], xi[j]] = [xi[j], xi[i]]; go = true; }
        for (let k = 0; k < left.length; k++) if (xi[i] && worth(left[k], slots[i].pos) > worth(xi[i], slots[i].pos) + .01) { [xi[i], left[k]] = [left[k], xi[i]]; go = true; } } }
    return { xi, rest: left.sort((a, b) => b.ovr - a.ovr) }; };
  D.bench = rest => { const gk = rest.find(c => c.pos === 'GK'), out = rest.filter(c => c.pos !== 'GK').slice(0, gk ? 6 : 7); return gk ? [gk, ...out] : out; };

  // Attack, midfield and defence out of 99, and the overall, from a list of eleven in formation order
  D.lines = (xi, formation) => { const s = D.FORMATIONS[formation], avg = g => { const v = xi.map((c, i) => c && g.includes(D.group(s[i].pos)) ? worth(c, s[i].pos) : 0).filter(Boolean); return v.length ? Math.round(sum(v) / v.length) : 0; }; return { att: avg(['ATT']) || avg(['MID']), mid: avg(['MID']), def: avg(['DEF', 'GK']), ovr: Math.round(sum(xi.map((c, i) => c ? worth(c, s[i].pos) : 0)) / 11) }; };

  // A full Team. id is a club; pass { formation } or { players:[11 cards or ids], subs:[7] } to choose them yourself
  D.team = (id, { formation, players, subs } = {}) => { const c = byClub[id], f = formation || c.formation, cards = D.squadOf(id), card = x => typeof x === 'string' ? byId[x] : x;
    let xi, bench; if (players) { xi = players.map(card); bench = (subs || D.bench(cards.filter(p => !xi.includes(p)).sort((a, b) => b.ovr - a.ovr))).map(card).filter(Boolean); } else { const b = D.best(cards, f); xi = b.xi; bench = D.bench(b.rest); }
    return { id: c.id, name: c.name, short: c.short, kit: { ...c.kit }, gk: { ...c.gk }, alt: { ...c.alt }, formation: f, players: xi, subs: bench, tactics: { ...c.tactics }, primary: c.primary, secondary: c.secondary, stadium: c.stadium }; };

  // ---------- Elite Squad: chemistry and teams ----------
  const LINKS = Object.fromEntries(Object.entries(D.FORMATIONS).map(([k, s]) => { const out = []; // who stands next to whom
    const dist = (a, b) => Math.hypot((s[a].x - s[b].x) * 1.25, s[a].z - s[b].z); const near = s.map((_, i) => s.map((_, j) => j).filter(j => j !== i).sort((a, b) => dist(i, a) - dist(i, b)));
    for (let i = 0; i < 11; i++) for (const j of near[i].slice(0, 3)) if (dist(i, j) < .95 && !out.some(l => l[0] === Math.min(i, j) && l[1] === Math.max(i, j))) out.push([Math.min(i, j), Math.max(i, j)]);
    if (!out.some(l => l[0] === 0)) out.push([0, near[0][0]]); return [k, out]; })); D.LINKS = LINKS;
  // 0 none, 1 weak (same country, or a legend), 2 good (same club), 3 perfect (both). each = 0..10 for every player, total 0..100
  D.link = (a, b) => !a || !b ? 0 : (a.club === b.club ? 2 : 0) + (a.nation === b.nation ? 1 : 0) || (a.rarity === 'icon' || b.rarity === 'icon' ? 1 : 0);
  D.chemistry = (xi, formation) => { const s = D.FORMATIONS[formation], links = LINKS[formation].map(([a, b]) => ({ a, b, n: xi[a] && xi[b] ? D.link(xi[a], xi[b]) : -1 }));
    const each = xi.map((c, i) => { if (!c) return 0; const mine = links.filter(l => l.a === i || l.b === i), avg = mine.length ? sum(mine.map(l => Math.max(0, l.n))) / mine.length : 0, f = D.fit(c, s[i].pos); return Math.round(clamp((f === 1 ? 3 : f > .9 ? 2 : f > .7 ? 1 : 0) + avg * 3.2, 0, 10)); });
    return { links, each, total: Math.min(100, Math.round(sum(each) / 1.02)) }; };
  // Good chemistry adds up to 4 to every number on the pitch, poor chemistry takes up to 4 away
  D.boost = (c, chem) => { const o = { ...c }, d = Math.round((chem - 5) * .8); for (const k of c.pos === 'GK' ? D.GKSTATS : D.STATS) o[k] = clamp(c[k] + d, 1, 99); o.ovr = clamp(c.ovr + d, 1, 99); o.base = c.ovr; return o; };
  // squad = { name, formation, xi:[11 ids], bench:[7 ids], kit: clubId or 'you' }
  D.eliteTeam = squad => { const c = byClub[squad.kit] || D.mine, xi = squad.xi.map(id => byId[id] || null), chem = D.chemistry(xi, squad.formation);
    return { id: 'you', name: squad.name || D.mine.name, short: (squad.name || 'Elite').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X'), kit: { ...c.kit }, gk: { ...c.gk }, alt: { ...c.alt }, formation: squad.formation, players: xi.map((p, i) => p && D.boost(p, chem.each[i])), subs: squad.bench.map(id => byId[id]).filter(Boolean), tactics: { ...D.mine.tactics }, primary: c.primary, secondary: c.secondary, stadium: D.mine.stadium, badge: c.id }; };
  // A made-up rival for a division match: a mixed side of about the right strength
  const RIVALS = 'Midnight Eleven|Paper Lanterns|Long Throw FC|Northbank Select|The Offside Trap|Copper Boots|Sunday Best|Silver Whistle|Back Post XI|Harbour Lights|Route One Rovers|Clean Sheet Club|Extra Time XI|Granite City Select|The Nutmegs|Far Post United|Velvet Touch|Third Kit FC|Hat Trick Heroes|Last Minute XI';
  D.RIVALS = RIVALS.split('|');
  D.divStrength = d => [0, 85, 83, 81, 79, 77, 75, 72, 69, 66, 63][d]; // Division 10 is about 63, Division 1 about 85
  D.rival = (div, seed) => { const r = rng(hash('rival' + div + '-' + seed)), want = D.divStrength(div) + Math.floor(r() * 3) - 1, formation = pick(r, Object.keys(D.FORMATIONS)), club = pick(r, D.clubs), lean = pick(r, D.clubs).id, taken = new Set(), out = [];
    const take = (pos, o) => { const c = D.players.filter(p => !taken.has(p.id) && p.pos === pos && p.rarity !== 'icon').map(p => [p, Math.abs(p.ovr - o) + r() * 3 - (p.club === lean ? 2 : 0)]).sort((a, b) => a[1] - b[1])[0][0]; taken.add(c.id); return c; };
    for (const s of D.FORMATIONS[formation]) out.push(take(s.pos, want)); const subs = ['GK', 'CB', 'CB', 'CM', 'CM', 'ST', 'ST'].map(p => take(p, want - 4)), name = pick(r, D.RIVALS);
    return { id: club.id, name, short: name.replace(/^The /, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), kit: { ...club.kit }, gk: { ...club.gk }, alt: { ...club.alt }, formation, players: out, subs, tactics: { ...club.tactics }, primary: club.primary, secondary: club.secondary, stadium: club.stadium, badge: club.id }; };

  // ---------- which kits to wear ----------
  const lab = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, X = f((v[0] * .4124 + v[1] * .3576 + v[2] * .1805) / .9505), Y = f(v[0] * .2126 + v[1] * .7152 + v[2] * .0722), Z = f((v[0] * .0193 + v[1] * .1192 + v[2] * .9505) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const SHARE = { plain: 0, stripes: .5, hoops: .5, sash: .18, halves: .5, pinstripes: .08, chevron: .18, fade: .4, sleeves: .22, band: .18 };
  const tone = k => mix(mix(lab(k.c1), lab(k.c2), SHARE[k.style]), lab(k.shorts), .22); // what the kit looks like from the stand
  D.colourGap = (a, b) => gap(lab(a), lab(b)); // under about 40 two blocks of colour look alike
  D.kitGap = (a, b) => { let g = gap(tone(a), tone(b)); if (gap(lab(a.c1), lab(b.c1)) < 26) g = Math.min(g, 20); if (SHARE[a.style] > .3 && gap(lab(a.c2), lab(b.c1)) < 22 || SHARE[b.style] > .3 && gap(lab(b.c2), lab(a.c1)) < 22) g = Math.min(g, 28); return g; }; // under 34 = too alike
  const SPARE = ['plain #f5f7f8 #11161b #11161b #f5f7f8 #f5f7f8 #11161b #11161b', 'plain #14181d #f5f7f8 #f5f7f8 #14181d #14181d #f5f7f8 #f5f7f8', 'plain #ffd21c #14181d #14181d #ffd21c #ffd21c #14181d #14181d', 'plain #1d4fd0 #ffffff #ffffff #1d4fd0 #1d4fd0 #ffffff #ffffff'], GKS = ['#31d67b', '#ff8a1c', '#ff5bb0', '#f7e23b', '#5ad1ff', '#9b6bff', '#d9dee3', '#e5383b'];
  // home and away may be club ids or Teams. The home side always wears its home kit; everyone else changes around it
  D.kits = (home, away) => { const h = typeof home === 'string' ? byClub[home] : home, a = typeof away === 'string' ? byClub[away] : away, dress = (k, s) => ({ ...kitOf(k, s.kit.sponsor, s.kit.badge) });
    const H = { ...h.kit }, opts = [a.kit, a.alt, ...SPARE.map(k => dress(k, a))], A = { ...(opts.find(k => D.kitGap(H, k) >= 34) || opts.slice().sort((x, y) => D.kitGap(H, y) - D.kitGap(H, x))[0]) };
    const keeper = (own, s, rest) => { const o = [own, ...GKS.map(c => dress(`plain ${c} #14181d #14181d ${c} ${c} #14181d #0d1014`, s))], score = k => Math.min(...rest.map(x => D.kitGap(k, x))); return { ...(o.find(k => score(k) >= 34) || o.sort((x, y) => score(y) - score(x))[0]) }; };
    const HG = keeper(h.gk, h, [H, A]), AG = keeper(a.gk, a, [H, A, HG]); return { home: H, away: A, homeGk: HG, awayGk: AG }; };
  // Two Teams ready for FA.game.play, dressed so nobody clashes
  D.match = (home, away) => { const k = D.kits(home, away); return { home: { ...home, kit: k.home, gk: k.homeGk }, away: { ...away, kit: k.away, gk: k.awayGk } }; };

  // ---------- results nobody plays: a likely score from two strengths ----------
  D.simScore = (r, a, b, atHome = true) => { const goals = m => { let L = Math.exp(-m), k = 0, p = 1; do { k++; p *= r(); } while (p > L && k < 9); return k - 1; }, d = (a - b) / 9 + (atHome ? .22 : 0); return [goals(clamp(1.35 * Math.exp(d * .55), .2, 4.6)), goals(clamp(1.35 * Math.exp(-d * .55), .2, 4.6))]; };
  // Who scored them: attackers most of the time
  D.simScorers = (r, clubId, n) => { const xi = D.squadOf(clubId).slice(0, 11), w = Object.fromEntries(xi.map(c => [c.id, { ATT: 9, MID: 4, DEF: 1, GK: 0 }[D.group(c.pos)] * (c.ovr / 70) ** 4])); return Array.from({ length: n }, () => weighted(r, w)); };
})(typeof window !== 'undefined' ? window : globalThis);
