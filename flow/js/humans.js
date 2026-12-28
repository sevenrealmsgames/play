/* The other half of the squad. Load it straight after data.js.
   The 16 human footballers: anime-style, original, and just as special as the aliens. Same shape as ST.ALIENS in data.js.
   look.kind 'human': natural skin, human ears unless an extra says otherwise, no horns or antennae.
   Perk names that data.js doesn't already use:
     first = save chance on your first kick, last = save chance when a miss could lose it, middle = save chance for shots near the middle,
     fireTo = moves the far edge of the orange zone, rest = turns off the Flow's rest, tap = seconds later you can tap and still save,
     goalMeter = extra meter per goal, saveMeter = extra meter per save, tackle = tackle reach in a match, stamina = keeps top speed longer in a match */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {};
const H = (id, name, rarity, pos, o) => Object.assign({ id, name, rarity, pos, kind: 'human' }, o);
ST.HUMANS = [
  H('rookie', 'Rookie', 'common', 'All-rounder', { fav: 'speed', say: 'First day. Let’s go!', mood: 'New here, and not scared of anyone',
    look: { build: 'balanced', h: 1.7, skin: '#e8b48c', skin2: '#c98a62', hair: 'tousled', hc: '#4a2c1c', hc2: '#8a5a34', eye: 'round', ec: '#3f8f4a', brow: 'happy', mark: 'plaster', extra: 'none' },
    ability: { name: 'Beginner’s Luck', text: 'Your first kick is harder to save.', perk: { first: .5, speed: 1.05 } }, shot: { name: 'First Try', path: 'float', c: '#8fe06a' }, celeb: { id: 'phonecall', name: 'Call Nana' }, awaken: 'surprise' }),
  H('taj', 'Taj', 'common', 'Winger', { fav: 'golden', say: 'Smooth, right?', mood: 'Cool, funny, never in a rush',
    look: { build: 'agile', h: 1.74, skin: '#8a5636', skin2: '#643a22', hair: 'fadecurls', hc: '#1c1210', hc2: '#e8b83a', eye: 'soft', ec: '#6a3a1a', brow: 'flat', mark: 'browslit', extra: 'wristbands' },
    ability: { name: 'Silky Feet', text: 'Hard to tackle, and quick on the turn.', perk: { control: 1.3, stamina: 1.2 } }, shot: { name: 'Silk Road', path: 'lateral', c: '#ffd23a' }, celeb: { id: 'shoulders', name: 'Dust the Shoulders' }, awaken: 'coolwalk' }),
  H('hana', 'Hana', 'uncommon', 'Playmaker', { fav: 'vision', say: 'I saw that three passes ago.', mood: 'Quick mind, quicker jokes',
    look: { build: 'lean', h: 1.63, skin: '#f2cba6', skin2: '#d29f78', hair: 'twintails', hc: '#22304f', hc2: '#5f8fd8', eye: 'big', ec: '#7a4ad0', brow: 'happy', mark: 'none', extra: 'ribbon' },
    ability: { name: 'Pass Master', text: 'Your passes always find someone.', perk: { pass: 1.4, meter: 1.08 } }, shot: { name: 'Paper Plane', path: 'glide', c: '#9ad0ff' }, celeb: { id: 'selfie', name: 'Team Selfie' }, awaken: 'handseal' }),
  H('griff', 'Griff', 'uncommon', 'Defender', { fav: 'inferno', say: 'Nothing gets past me. Except lunch.', mood: 'Huge, gentle, always hungry',
    look: { build: 'powerful', h: 1.92, skin: '#f0c4a4', skin2: '#cc946e', hair: 'buzz', hc: '#a8652a', hc2: '#d89a4a', eye: 'sleepy', ec: '#4a6a8a', brow: 'thick', mark: 'freckles', extra: 'headguard' },
    ability: { name: 'The Wall', text: 'Longer tackles, and saves fill more meter.', perk: { tackle: 1.4, saveMeter: 12 } }, shot: { name: 'Wrecking Ball', path: 'heavy', c: '#ff9a4a' }, celeb: { id: 'flex', name: 'Big Flex' }, awaken: 'groundpound' }),
  H('suki', 'Suki', 'rare', 'Forward', { fav: 'frost', say: 'Blink and it is in.', mood: 'Tiny, fearless, very competitive',
    look: { build: 'agile', h: 1.56, skin: '#eec39a', skin2: '#c8946a', hair: 'pixie', hc: '#e84a8a', hc2: '#ffb0d0', eye: 'sharp', ec: '#1f9a9a', brow: 'fierce', mark: 'cheekstar', extra: 'none' },
    ability: { name: 'Snap Shot', text: 'Shots at the middle surprise the goalie.', perk: { middle: .7, flight: .94, shot: 1.08 } }, shot: { name: 'Hummingbird', path: 'flutter', c: '#ff8ac0' }, celeb: { id: 'cartwheel', name: 'Cartwheels' }, awaken: 'kata' }),
  H('koa', 'Koa', 'rare', 'Midfielder', { fav: 'monster', say: 'Ride the wave, bro.', mood: 'Surfer calm, big heart',
    look: { build: 'balanced', h: 1.81, skin: '#b87a4e', skin2: '#8f5a36', hair: 'surfer', hc: '#3a2416', hc2: '#e0b070', eye: 'soft', ec: '#2a8ab0', brow: 'soft', mark: 'wavelines', extra: 'necklace' },
    ability: { name: 'High Tide', text: 'Each goal fills more of the meter.', perk: { goalMeter: 12, control: 1.08 } }, shot: { name: 'Tidal Curl', path: 'breaker', c: '#4ad0e0' }, celeb: { id: 'surf', name: 'Surf’s Up' }, awaken: 'waverise' }),
  H('dex', 'Dex', 'epic', 'Midfielder', { fav: 'royal', say: 'Calculating... yes. Goal.', mood: 'Gadget genius, talks to robots',
    look: { build: 'lean', h: 1.73, skin: '#d9a273', skin2: '#b07a4e', hair: 'undercut', hc: '#2c3a34', hc2: '#5af0a0', eye: 'narrow', ec: '#35c07a', brow: 'thin', mark: 'none', extra: 'goggles' },
    ability: { name: 'Sweet Spot', text: 'The orange zone is wider at the top end.', perk: { fireTo: .05, bar: .94, pass: 1.15 } }, shot: { name: 'Pixel Perfect', path: 'grid', c: '#5af0a0' }, celeb: { id: 'typing', name: 'Hack the Score' }, awaken: 'bootup' }),
  H('marlo', 'Marlo', 'epic', 'Winger', { fav: 'phantom', say: 'Ta-da!', mood: 'A show-off who does magic tricks',
    look: { build: 'tall', h: 1.85, skin: '#6b4430', skin2: '#4c2e20', hair: 'hightop', hc: '#17110f', hc2: '#7a3ad0', eye: 'wild', ec: '#b0702a', brow: 'uneven', mark: 'dotliner', extra: 'glove' },
    ability: { name: 'Misdirection', text: 'You can tap a little later and still save.', perk: { tap: .14, control: 1.15 } }, shot: { name: 'Vanishing Act', path: 'blink', c: '#b48aff' }, celeb: { id: 'magic', name: 'Take a Bow, Pull a Rabbit' }, awaken: 'cardflick' }),
  H('kairo', 'Kairo', 'legendary', 'Striker', { fav: 'golden', say: 'Remember the name.', mood: 'Born for big games',
    look: { build: 'powerful', h: 1.87, skin: '#a86b45', skin2: '#7e4b2e', hair: 'twists', hc: '#2a1a14', hc2: '#ffcf4a', eye: 'sharp', ec: '#d08a1a', brow: 'fierce', mark: 'sunmark', extra: 'none' },
    ability: { name: 'Big Moment', text: 'When a miss could lose it, you are deadly.', perk: { last: .35, shot: 1.15 } }, shot: { name: 'Sun Chariot', path: 'arcing', c: '#ffcf4a' }, celeb: { id: 'throne', name: 'Sit on the Throne' }, awaken: 'sunrise' }),
  H('freya', 'Freya', 'legendary', 'Defender', { fav: 'frost', say: 'Hold the line!', mood: 'Brave, loud, loyal',
    look: { build: 'tall', h: 1.83, skin: '#f7d6c0', skin2: '#d6a88e', hair: 'warriorbraid', hc: '#e0c078', hc2: '#fff0c0', eye: 'big', ec: '#3a78d0', brow: 'thick', mark: 'facepaint', extra: 'none' },
    ability: { name: 'Shield Wall', text: 'Your goalie reaches further and stretches faster.', perk: { reach: 1.1, stretch: 1.3, tackle: 1.2 } }, shot: { name: 'Thunder Hammer', path: 'hammer', c: '#a8d8ff' }, celeb: { id: 'rowing', name: 'Row the Longship' }, awaken: 'warcry' }),
  H('zane', 'Zane', 'mythical', 'Forward', { fav: 'eclipse', say: 'You blinked.', mood: 'Mysterious. Writes poems about goals',
    look: { build: 'lean', h: 1.8, skin: '#d8b8a0', skin2: '#ac8a74', hair: 'halfup', hc: '#5a6472', hc2: '#c8d4e0', eye: 'narrow', ec: '#8a2a3a', brow: 'thin', mark: 'none', extra: 'scarf' },
    ability: { name: 'Second Wind', text: 'Your Flow never needs a rest.', perk: { rest: -1, speed: 1.1 } }, shot: { name: 'Midnight Ink', path: 'brush', c: '#c8d4e0' }, celeb: { id: 'poem', name: 'Read a Poem' }, awaken: 'inkstorm' }),
  H('juno', 'Juno', 'mythical', 'Winger', { fav: 'speed', say: 'Catch me on the replay.', mood: 'Skater, daredevil, giggles in goal celebrations',
    look: { build: 'agile', h: 1.68, skin: '#7a4a30', skin2: '#573220', hair: 'puffs', hc: '#20130f', hc2: '#ff5a7a', eye: 'round', ec: '#8a5a2a', brow: 'happy', mark: 'nosestrip', extra: 'kneepads' },
    ability: { name: 'Full Send', text: 'Faster shots, faster feet, faster everything.', perk: { flight: .82, save: .88, speed: 1.18, stamina: 1.3 } }, shot: { name: 'Half Pipe', path: 'halfpipe', c: '#ff5a7a' }, celeb: { id: 'kickflip', name: 'Kickflip' }, awaken: 'grind' }),
  H('rune', 'Rune', 'world', 'Playmaker', { fav: 'vision', say: 'Every goal is already written.', mood: 'Quiet and very, very good',
    look: { build: 'tall', h: 1.88, skin: '#eed2bc', skin2: '#c6a48c', hair: 'wolfcut', hc: '#2f5f5a', hc2: '#9ae8d8', eye: 'sharp', ec: '#e0a83a', brow: 'thin', mark: 'runes', extra: 'earring' },
    ability: { name: 'Read the Runes', text: 'Kickers give themselves away, and corners are yours.', perk: { hint: 1.5, corner: .75, pass: 1.2 } }, shot: { name: 'Ancient Sign', path: 'glyph', c: '#9ae8d8' }, celeb: { id: 'archer', name: 'Loose the Arrow' }, awaken: 'runecircle' }),
  H('blaise', 'Blaise', 'world', 'Striker', { fav: 'inferno', say: 'Hotter. Faster. Again.', mood: 'All fire, then says sorry after',
    look: { build: 'powerful', h: 1.84, skin: '#c98d62', skin2: '#9c6440', hair: 'spikeback', hc: '#f4f0ea', hc2: '#ff5a2a', eye: 'sharp', ec: '#ff7a2a', brow: 'fierce', mark: 'burnstripe', extra: 'headband' },
    ability: { name: 'Hot Streak', text: 'A wider orange zone that burns past goalies.', perk: { fireFrom: -.05, fireSave: .65, shot: 1.2 } }, shot: { name: 'Backdraft', path: 'surge', c: '#ff5a2a' }, celeb: { id: 'matador', name: 'Olé!' }, awaken: 'flamedraw' }),
  H('orion', 'Orion', 'master', 'Everything', { fav: 'cosmic', say: 'Look up. That one is mine.', mood: 'Kind, calm, and nobody has worked out how to stop them',
    look: { build: 'balanced', h: 1.86, skin: '#9a6242', skin2: '#6f432c', hair: 'comettail', hc: '#1b2a6a', hc2: '#ff5ac8', eye: 'big', ec: '#4ac8ff', brow: 'soft', mark: 'starline', extra: 'none' },
    ability: { name: 'Star Power', text: 'Start with meter, fill it faster, keep Flow longer.', perk: { startMeter: 30, meter: 1.25, flowTurns: 1, speed: 1.1, control: 1.15, shot: 1.1 } }, shot: { name: 'Orion’s Belt', path: 'threestar', c: '#ff5ac8' }, celeb: { id: 'starthrow', name: 'Throw a Star' }, awaken: 'starfall' }),
  H('kaida', 'Kaida', 'master', 'Captain', { fav: 'predator', say: 'Dragons do not ask twice.', mood: 'Fearless leader with a dragon’s roar',
    look: { build: 'tall', h: 1.82, skin: '#efc8a0', skin2: '#c89a70', hair: 'dragonbraid', hc: '#7a0f24', hc2: '#ffb03a', eye: 'sharp', ec: '#d8a01a', brow: 'fierce', mark: 'scales', extra: 'sash' },
    ability: { name: 'Dragon Heart', text: 'Harder shots, sharper corners, no mercy.', perk: { save: .82, corner: .8, shot: 1.25, fireFrom: -.05, bar: .92 } }, shot: { name: 'Dragon Coil', path: 'coil', c: '#ffb03a' }, celeb: { id: 'dragon', name: 'Dragon Dance' }, awaken: 'dragonrise' })];
/* everyone in the slot machine, aliens first. The order never changes: save codes count along it. ST.alien[id] finds anybody */
ST.PLAYERS = [...ST.ALIENS, ...ST.HUMANS]; ST.HUMANS.forEach((x, i) => { x.i = 16 + i; ST.alien[x.id] = x; });
/* HOME AND AWAY. Space Time is the aliens' home, so aliens are the home team and humans the away team. You choose who to play for and against.
   Every rival team has an alien line-up and a human one, captain first. Same kit, goalie, Flow and level whichever turns up */
const LINES = { crater: ['pebble boomer moss fizz', 'griff rookie taj koa'], saturn: ['fizz orbit tempo echo', 'hana taj dex rookie'], comet: ['echo zoom orbit tempo', 'juno suki hana marlo'], swamp: ['jinx moss fizz pebble', 'koa marlo dex griff'],
  ice: ['glacier lyra echo moss', 'freya rune suki griff'], sun: ['ember tempo boomer saber', 'blaise kairo taj juno'], dark: ['vex saber jinx glacier', 'zane dex marlo rune'], galaxy: ['zenith nebula lyra ember', 'kaida orion rune kairo'] };
ST.KINDS = ['alien', 'human']; ST.other = kind => kind === 'human' ? 'alien' : 'human'; ST.SIDE = { alien: 'Aliens', human: 'Humans' };
for (const r of ST.RIVALS) { const l = LINES[r.id]; r.lines = { alien: l[0].split(' '), human: l[1].split(' ') }; }
/** a rival team as it turns up today: ST.lineup(ST.rival.ice, 'human') is Ice Moon United with Freya as captain (.kicker) and .squad */
ST.lineup = (r, kind) => ({ ...r, kind, squad: r.lines[kind], kicker: r.lines[kind][0] });
/** are you at home? Aliens are, against humans. Two teams of the same kind: you are */
ST.atHome = (us, them) => us === them || us === 'alien';
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
