/* The player you make yourself: SUPER MASTER, one step above Master. Load it straight after humans.js.
   You choose the looks from the lists below and type a name. It stays on your phone, in your save and your save code; nothing is ever sent anywhere.
   ST.alien.mine is always there (with the looks it starts with) so the rest of the game can treat it like anybody else. It isn't in ST.PLAYERS: you can't spin for it. */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {};
ST.SUPER_RARITY = { id: 'super', name: 'Super Master', weight: 0, color: '#ffe14a', color2: '#ff6ad5', i: 7 };
ST.rarity.super = ST.SUPER_RARITY;
/* what you can choose. Only ever add to the END of a list: saves and codes count along them. The first of each is the starting look */
const L = ST.LOOKS = {
  skin: [['#efc6a0', '#cd9b72'], ['#f7d6c0', '#d6a88e'], ['#d9a273', '#b07a4e'], ['#b87a4e', '#8f5a36'], ['#8a5636', '#643a22'], ['#5f3c28', '#43281a'], ['#5cc8e8', '#3a9cc4'], ['#8fd07a', '#5c9c50'], ['#ff9ad0', '#e066a8'], ['#9a7ae0', '#6f52b4']],
  hair: [['quiff', 'Swept'], ['tousled', 'Messy'], ['buzz', 'Buzz cut'], ['undercut', 'Undercut'], ['spikeback', 'Spiky'], ['surfer', 'Long'], ['twintails', 'Two tails'], ['pixie', 'Pixie'], ['fadecurls', 'Curls'], ['hightop', 'High top'], ['twists', 'Twists'], ['puffs', 'Puffs'], ['wolfcut', 'Side sweep'], ['comettail', 'Comet'], ['warriorbraid', 'Plaits']],
  hc: [['#3a2820', '#6b4a38'], ['#17110f', '#3a2f38'], ['#6b4226', '#a8703c'], ['#e0b85a', '#fff0b0'], ['#b8441c', '#ff9a4a'], ['#f4f0ea', '#c8d4e0'], ['#2a5ad8', '#7ad0ff'], ['#e84a8a', '#ffb0d0'], ['#2f9a4a', '#a5f08a'], ['#7a3ad0', '#d8a8ff'], ['#d01c30', '#ffb03a']],
  ec: ['#5a3218', '#8a5a2a', '#3f8f4a', '#2a8ad8', '#e0a01a', '#d8304a', '#8a4ad8'],
  extra: [['smart', 'Shirt and tie'], ['none', 'Nothing'], ['headband', 'Headband'], ['goggles', 'Goggles'], ['scarf', 'Scarf'], ['necklace', 'Necklace'], ['wristbands', 'Wristbands'], ['earring', 'Earring'], ['glove', 'Magic glove'], ['kneepads', 'Knee pads'], ['sash', 'Sash']],
  col: ['#ffd23a', '#ff5a2a', '#ff3fb4', '#9a4aff', '#2a9aff', '#17c3c9', '#46d160', '#ffffff'],
  size: [['Small', 'agile', 1.6], ['Medium', 'balanced', 1.74], ['Tall', 'lean', 1.88], ['Strong', 'powerful', 1.88]],
  celeb: [['trophy', 'Lift the Cup'], ['backflip', 'Moon backflip'], ['kneeslide', 'Knee slide'], ['rocket', 'Rocket run'], ['starthrow', 'Throw a Star'], ['kickflip', 'Kickflip'], ['archer', 'Loose the Arrow'], ['flex', 'Big Flex'], ['moonwalk', 'Moonwalk'], ['dragon', 'Dragon Dance'], ['spin', 'Windmill'], ['worm', 'Worm wiggle'], ['magic', 'Magic trick']] };
ST.LOOK_KEYS = ['skin', 'hair', 'hc', 'ec', 'extra', 'col', 'size', 'celeb'];
const NAME = 'Superstar';
/** anything → looks that are safe to use: { name, skin: 0.., hair: 0.., ... } */
ST.cleanLooks = o => { o = o && typeof o === 'object' ? o : {}; const out = { name: (typeof o.name === 'string' ? o.name : '').replace(/[^\p{L}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 10) || NAME }; for (const k of ST.LOOK_KEYS) { const v = o[k]; out[k] = Number.isInteger(v) && v >= 0 && v < L[k].length ? v : 0; } return out; };
const X = ST.MINE = { id: 'mine', rarity: 'super', kind: 'human', own: true, i: 33, pos: 'Everything', fav: 'cosmic', favAll: true, say: 'This one is me!', mood: 'One of a kind. Nobody else in the universe has this player', awaken: 'starfall',
  ability: { name: 'One of a Kind', text: 'The best at everything, and every Flow is their favourite.', perk: { fireFrom: -.08, bar: .86, flight: .86, save: .82, reach: 1.12, meter: 1.3, flowTurns: 1, speed: 1.15, shot: 1.25, control: 1.2, pass: 1.2 } }, shot: { name: 'Super Nova', path: 'supernova', c: '#ffd23a' }, celeb: { id: 'trophy', name: 'Lift the Cup' } };
/** dresses ST.alien.mine in these looks */
ST.wear = o => { const c = ST.cleanLooks(o), s = L.size[c.size], sk = L.skin[c.skin], h = L.hc[c.hc], e = L.celeb[c.celeb]; X.name = c.name; X.shot.c = L.col[c.col]; X.celeb = { id: e[0], name: e[1] };
  X.look = { build: s[1], h: s[2], skin: sk[0], skin2: sk[1], hair: L.hair[c.hair][0], hc: h[0], hc2: h[1], eye: 'round', ec: L.ec[c.ec], brow: 'happy', mark: 'none', extra: L.extra[c.extra][0] }; if (c.skin > 5) X.look.ears = 'point'; return c; };
ST.wear(null); ST.alien.mine = X;
/** wins you need before you can make one */
ST.ECON.mineWins = 3;
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
