/* Ultimate Football Flow Awakening: everything that describes the game's aliens, Flows, rarities, rivals and prizes.
   Only facts live here. The rules are in rules.js. */
(function (root) {
'use strict';
const ST = root.ST = root.ST || {};
/* The game's name, and the pitch it's played on */
ST.NAME = 'Ultimate Football Flow Awakening'; ST.NAME_LINES = ['Ultimate Football', 'Flow Awakening']; ST.PITCH = 'Space Time';

/* weight = chance out of 100 on a spin with no built-up luck */
ST.RARITIES = [
  { id: 'common',    name: 'Common',      weight: 40,  color: '#9aa3ad', color2: '#dfe4ea' },
  { id: 'uncommon',  name: 'Uncommon',    weight: 25,  color: '#35b558', color2: '#a5f0a8' },
  { id: 'rare',      name: 'Rare',        weight: 15,  color: '#2f7df0', color2: '#9ad0ff' },
  { id: 'epic',      name: 'Epic',        weight: 9,   color: '#9a3df0', color2: '#e0a8ff' },
  { id: 'legendary', name: 'Legendary',   weight: 5.5, color: '#f2a51d', color2: '#ffe58a' },
  { id: 'mythical',  name: 'Mythical',    weight: 3,   color: '#e8304a', color2: '#ff9a8a' },
  { id: 'world',     name: 'World Class', weight: 1.7, color: '#17c3c9', color2: '#e8ffff' },
  { id: 'master',    name: 'Master',      weight: .8,  color: '#ff3fb4', color2: '#3fd0ff' }];

/* 12 Flows. c = [main, second, touch]. fx = what the effects are made of (see fx.js).
   kick/keep/field = the numbers the rules use; anything left out is the normal value (see rules.js BASE).
   kick.trick / keep.trick = the one thing only this Flow does. */
ST.FLOWS = [
  { id: 'speed', name: 'Speed Flow', rarity: 'common', c: ['#ff2a1f', '#ff9a1f', '#ffe27a'], word: 'BLITZ',
    line: 'Too fast to follow.', shot: 'Redline Rocket', fx: { style: 'streaks', extra: 'afterimage' },
    kick: { trick: 'blitz', flight: .42, save: .3, run: 1.9 }, keep: { trick: 'latehands', stretch: 3.2 }, field: { trick: 'dash', speed: 1.45, shot: 1.1 },
    kickText: 'Sprints in and shoots before the goalie can move.', keepText: 'Arms fire out so fast you can tap late.', fieldText: 'Gets a burst of blurring speed with every touch. Nobody can catch you.' },
  { id: 'vision', name: 'Vision Flow', rarity: 'common', c: ['#7fd4ff', '#ffffff', '#4a90ff'], word: 'FORESEE',
    line: 'I have already seen this.', shot: 'Third Eye Curl', fx: { style: 'rings', extra: 'sigil' },
    kick: { trick: 'foresee', save: .35, flight: .9 }, keep: { trick: 'foresee', reach: 1.1 }, field: { trick: 'seer', speed: 1.1, pass: 1.6, shot: 1.05 },
    kickText: 'Shows which way the goalie will dive.', keepText: 'Marks where the ball will go as the kicker runs up.', fieldText: 'Lights up the perfect pass, and nobody can cut it out.' },
  { id: 'frost', name: 'Frost Flow', rarity: 'uncommon', c: ['#a8ecff', '#ffffff', '#4fb6e8'], word: 'FREEZE',
    line: 'Everything stops.', shot: 'Absolute Zero', fx: { style: 'snow', extra: 'crystals' },
    kick: { trick: 'freeze', bar: .45, save: .3 }, keep: { trick: 'freezeball', reach: 1.1 }, field: { trick: 'icefield', speed: 1.1, control: 1.6, chill: .75 },
    kickText: 'The power bar crawls and the goalie freezes to the line.', keepText: 'The ball freezes in mid-air for a moment.', fieldText: 'The grass around you freezes and rivals slip and slide.' },
  { id: 'monster', name: 'Monster Flow', rarity: 'uncommon', c: ['#4dff5a', '#5a1a8a', '#c6ff4a'], word: 'GO WILD',
    line: 'Even I do not know where it is going.', shot: 'Wild Thing', fx: { style: 'ooze', extra: 'jaws' },
    kick: { trick: 'wild', save: .28, flight: 1.1 }, keep: { trick: 'twotaps' }, field: { trick: 'wilddribble', speed: 1.15, control: 1.9 },
    kickText: 'The ball zigzags and the goalie has no idea.', keepText: 'Tap two places and cover both.', fieldText: 'The ball zigzags on its own and tackles bounce off.' },
  { id: 'phantom', name: 'Phantom Flow', rarity: 'rare', c: ['#5a2aa8', '#120818', '#b48aff'], word: 'VANISH',
    line: 'You missed me.', shot: 'Ghost Triplets', fx: { style: 'smoke', extra: 'ghosts' },
    kick: { trick: 'ghosts', save: .24 }, keep: { trick: 'mirror' }, field: { trick: 'fade', speed: 1.25, control: 1.7 },
    kickText: 'Three balls fly. Only one is real.', keepText: 'A ghost goalie covers the other side too.', fieldText: 'You turn to smoke and run straight through rivals.' },
  { id: 'golden', name: 'Golden Flow', rarity: 'rare', c: ['#ffd23a', '#fff6c2', '#f09a1a'], word: 'PERFECT',
    line: 'One touch. Perfect.', shot: 'Gold Standard', fx: { style: 'glitter', extra: 'halo' },
    kick: { trick: 'nored', save: .24 }, keep: { trick: 'goldgloves', reach: 1.3 }, field: { trick: 'goldtouch', speed: 1.1, shot: 1.35, control: 1.2 },
    kickText: 'The red zone disappears. You cannot blast it over.', keepText: 'Giant golden gloves that reach further and never drop the ball.', fieldText: 'Every shot goes exactly where you aim, right in the corner.' },
  { id: 'predator', name: 'Predator Flow', rarity: 'epic', c: ['#e01020', '#14060a', '#ff6a5a'], word: 'HUNT',
    line: 'Found the weak spot.', shot: 'Claw Strike', fx: { style: 'slashes', extra: 'claws' },
    kick: { trick: 'lockon', save: .18, flight: .75 }, keep: { trick: 'pounce', stretch: 9, reach: 1.1 }, field: { trick: 'hunt', speed: 1.15, shot: 1.6 },
    kickText: 'Finds the gap the goalie cannot reach and locks on.', keepText: 'Pounces the moment you tap.', fieldText: 'You pounce on the ball from far away and always win it.' },
  { id: 'inferno', name: 'Inferno Flow', rarity: 'epic', c: ['#ff6a10', '#ff2a10', '#ffd24a'], word: 'IGNITE',
    line: 'Too hot to hold.', shot: 'Meteor Drop', fx: { style: 'flames', extra: 'embers' },
    kick: { trick: 'burn', save: .15, flight: .8 }, keep: { trick: 'blast', reach: 1.25 }, field: { trick: 'burnthrough', speed: 1.2, shot: 1.5 },
    kickText: 'Burns straight through the goalie’s hands.', keepText: 'A ring of fire blasts the ball away.', fieldText: 'Shots burn through defenders and knock the goalie backwards.' },
  { id: 'royal', name: 'Royal Flow', rarity: 'legendary', c: ['#1a3ad0', '#ffd76a', '#8ab0ff'], word: 'BY DECREE',
    line: 'We shall try that again.', shot: 'Crown Jewel', fx: { style: 'banners', extra: 'crown' },
    kick: { trick: 'retake', save: .2 }, keep: { trick: 'secondtap', reach: 1.15 }, field: { trick: 'court', speed: 1.2, pass: 1.5, shot: 1.25, control: 1.25 },
    kickText: 'If it does not go in, you take it again.', keepText: 'Tapped the wrong spot? Tap again.', fieldText: 'Your whole team glows, runs faster and passes perfectly.' },
  { id: 'eclipse', name: 'Eclipse Flow', rarity: 'mythical', c: ['#c0102a', '#050308', '#ff5a3a'], word: 'BLACKOUT',
    line: 'Lights out.', shot: 'Total Eclipse', fx: { style: 'corona', extra: 'disc' },
    kick: { trick: 'blackout', save: .1 }, keep: { trick: 'gravitywell', reach: 1.15, pull: .55 }, field: { trick: 'lightsout', speed: 1.25, shot: 1.6, control: 1.3 },
    kickText: 'The lights go out and the goalie is blind.', keepText: 'A black hole drags the ball towards you.', fieldText: 'The lights go out and rivals cannot find you.' },
  { id: 'emperor', name: 'Emperor Flow', rarity: 'world', c: ['#8a2aff', '#2ab4ff', '#e0b0ff'], word: 'KNEEL',
    line: 'The goal is mine.', shot: 'Imperial Impact', fx: { style: 'blades', extra: 'cape' },
    kick: { trick: 'command', fireFrom: -.2, save: .08, flight: .6, rest: -1 }, keep: { trick: 'pressure', reach: 1.3, time: .7 }, field: { trick: 'kneel', speed: 1.35, shot: 1.6, rest: .5 },
    kickText: 'A huge orange zone, a brutal shot and a shorter rest.', keepText: 'The kicker trembles and shoots slower.', fieldText: 'Rivals who come close drop to their knees.' },
  { id: 'cosmic', name: 'Cosmic Flow', rarity: 'master', c: ['#1ea8ff', '#ff2fb0', '#9a4aff'], word: 'AWAKEN',
    line: 'The whole universe is on my side.', shot: 'Cosmic Comet', fx: { style: 'galaxy', extra: 'lightning' },
    kick: { trick: 'comet', bar: .6, fireFrom: -.08, save: .05, flight: 1.05 }, keep: { trick: 'timeslow', time: .5, reach: 1.4 }, field: { trick: 'bend', speed: 1.4, shot: 1.7, control: 1.6, pass: 1.2 },
    kickText: 'Time bends, and the ball swerves like a comet.', keepText: 'Time slows and the goalie stretches further.', fieldText: 'Time slows for everyone but you, and shots swerve like comets.' }];

/* 16 aliens (the 16 humans are in humans.js). look.* is what body.js draws; perk = small always-on numbers (rules.js); shot.path = the shape only their fire shot makes. */
const A = (id, name, rarity, pos, o) => Object.assign({ id, name, rarity, pos, kind: 'alien' }, o);
ST.ALIENS = [
  A('zoom', 'Zoom', 'common', 'Winger', { fav: 'speed', say: 'Try and keep up!', mood: 'Cheeky and always first',
    look: { build: 'lean', h: 1.72, skin: '#5cc8e8', skin2: '#3a9cc4', hair: 'sweptspikes', hc: '#ffd83a', hc2: '#ff9a2a', eye: 'sharp', ec: '#ff7a1a', brow: 'fast', ears: 'fins', mark: 'bolts', extra: 'none' },
    ability: { name: 'Quick Boots', text: 'Every shot flies faster.', perk: { flight: .88, speed: 1.12 } }, shot: { name: 'Zoom Zinger', path: 'straight', c: '#ffe14a' }, celeb: { id: 'laps', name: 'Lap of Honour' }, awaken: 'sprintstart' }),
  A('boomer', 'Boomer', 'common', 'Striker', { fav: 'inferno', say: 'BOOM! Did you see that?', mood: 'Loud, proud and friendly',
    look: { build: 'powerful', h: 1.88, skin: '#ff9b6b', skin2: '#d86a48', hair: 'mane', hc: '#c22a1a', hc2: '#ff6a2a', eye: 'round', ec: '#3a7a2a', brow: 'thick', ears: 'round', mark: 'cheeks', extra: 'tusks' },
    ability: { name: 'Big Boot', text: 'The orange zone is wider.', perk: { fireFrom: -.07, shot: 1.12 } }, shot: { name: 'Boom Ball', path: 'pulse', c: '#ff6a2a' }, celeb: { id: 'chest', name: 'Drum the Chest' }, awaken: 'roar' }),
  A('pebble', 'Pebble', 'uncommon', 'Defender', { fav: 'monster', say: '...Rock on.', mood: 'Quiet, solid, very kind',
    look: { build: 'stocky', h: 1.62, skin: '#a9a4b8', skin2: '#7a748c', hair: 'crystals', hc: '#6a5acd', hc2: '#b0a0ff', eye: 'sleepy', ec: '#8a4ad0', brow: 'flat', ears: 'none', mark: 'cracks', extra: 'none' },
    ability: { name: 'Steady On', text: 'Surprise gravity barely moves the ball.', perk: { gravity: .25, control: 1.15 } }, shot: { name: 'Skipping Stone', path: 'skip', c: '#b0a0ff' }, celeb: { id: 'statue', name: 'Turn to Stone' }, awaken: 'stomp' }),
  A('fizz', 'Fizz', 'uncommon', 'Midfielder', { fav: 'frost', say: 'Hehe! Pop!', mood: 'Bubbly and never sits still',
    look: { build: 'agile', h: 1.55, skin: '#ff9ad0', skin2: '#e066a8', hair: 'bubbles', hc: '#4ad8d0', hc2: '#b8fff4', eye: 'big', ec: '#0a9a9a', brow: 'happy', ears: 'antennae', mark: 'freckles', extra: 'none' },
    ability: { name: 'Pop the Top', text: 'Your Flow meter starts part full.', perk: { startMeter: 25, speed: 1.05 } }, shot: { name: 'Fizzy Pop', path: 'corkscrew', c: '#4ad8d0' }, celeb: { id: 'bounce', name: 'Bubble Bounce' }, awaken: 'spinup' }),
  A('moss', 'Moss', 'rare', 'Midfielder', { fav: 'vision', say: 'No rush. It will grow in.', mood: 'Calm, patient, loves plants',
    look: { build: 'balanced', h: 1.76, skin: '#8fd07a', skin2: '#5c9c50', hair: 'vines', hc: '#2a6a3a', hc2: '#e86aa0', eye: 'soft', ec: '#c07a1a', brow: 'soft', ears: 'leaf', mark: 'spots', extra: 'none' },
    ability: { name: 'Deep Roots', text: 'The power bar moves slower.', perk: { bar: .82, control: 1.1 } }, shot: { name: 'Vine Swing', path: 'banana', c: '#8fe06a' }, celeb: { id: 'garden', name: 'Water the Garden' }, awaken: 'meditate' }),
  A('echo', 'Echo', 'rare', 'Playmaker', { fav: 'phantom', say: 'Heard you coming. Coming. Coming.', mood: 'Clever, listens first',
    look: { build: 'lean', h: 1.7, skin: '#c9b6f2', skin2: '#9a80d0', hair: 'bob', hc: '#2a2a4a', hc2: '#5ad0ff', eye: 'narrow', ec: '#2ab0ff', brow: 'thin', ears: 'bat', mark: 'waves', extra: 'none' },
    ability: { name: 'Sonar', text: 'The kicker’s lean is easier to spot.', perk: { hint: 1.6, pass: 1.2 } }, shot: { name: 'Sound Barrier', path: 'wave', c: '#5ad0ff' }, celeb: { id: 'dj', name: 'Drop the Beat' }, awaken: 'listen' }),
  A('jinx', 'Jinx', 'epic', 'Forward', { fav: 'monster', say: 'Oops. Was that your ankle?', mood: 'A trickster with a huge grin',
    look: { build: 'agile', h: 1.66, skin: '#7be0b0', skin2: '#3fae80', hair: 'lopsided', hc: '#1a1a26', hc2: '#ff4aa0', eye: 'wild', ec: '#ff4aa0', brow: 'uneven', ears: 'long', mark: 'stripes', extra: 'fang' },
    ability: { name: 'Sold You!', text: 'The goalie dives the wrong way more often.', perk: { save: .8, control: 1.2 } }, shot: { name: 'Double Bluff', path: 'doublebend', c: '#ff4aa0' }, celeb: { id: 'moonwalk', name: 'Moonwalk' }, awaken: 'puppet' }),
  A('glacier', 'Glacier', 'epic', 'Sweeper', { fav: 'frost', say: 'Cool.', mood: 'Ice cold, says one word at a time',
    look: { build: 'tall', h: 2.0, skin: '#dff4ff', skin2: '#9ccbe8', hair: 'longstraight', hc: '#3a86c8', hc2: '#c8f0ff', eye: 'narrow', ec: '#5ae0ff', brow: 'flat', ears: 'point', mark: 'tearline', extra: 'none' },
    ability: { name: 'Long Reach', text: 'Your goalie reaches further.', perk: { reach: 1.12, control: 1.1 } }, shot: { name: 'Icicle', path: 'drop', c: '#c8f0ff' }, celeb: { id: 'skate', name: 'Ice Skate' }, awaken: 'rise' }),
  A('ember', 'Ember', 'legendary', 'Striker', { fav: 'inferno', say: 'I was born for this kick.', mood: 'Fierce, never gives up',
    look: { build: 'balanced', h: 1.78, skin: '#7a2f3a', skin2: '#531c28', hair: 'flame', hc: '#ff5a1a', hc2: '#ffd84a', eye: 'sharp', ec: '#ffb01a', brow: 'fierce', ears: 'point', mark: 'warpaint', extra: 'horns' },
    ability: { name: 'Never Say Die', text: 'When you are behind, the meter fills faster.', perk: { behind: 1.7, shot: 1.12 } }, shot: { name: 'Phoenix Dive', path: 'swoop', c: '#ff8a1a' }, celeb: { id: 'wings', name: 'Phoenix Wings' }, awaken: 'ignite' }),
  A('orbit', 'Orbit', 'legendary', 'Playmaker', { fav: 'royal', say: 'I did the maths. It goes in.', mood: 'A genius who counts stars',
    look: { build: 'lean', h: 1.74, skin: '#f2d27a', skin2: '#c89c48', hair: 'bun', hc: '#5a3a8a', hc2: '#f0a8ff', eye: 'soft', ec: '#5a3ad0', brow: 'thin', ears: 'none', mark: 'rings', extra: 'ring' },
    ability: { name: 'Perfect Angle', text: 'Corner shots are harder to save.', perk: { corner: .6, pass: 1.25 } }, shot: { name: 'Ring Road', path: 'orbit', c: '#f0a8ff' }, celeb: { id: 'planet', name: 'Spin the Planet' }, awaken: 'float' }),
  A('vex', 'Vex', 'mythical', 'Forward', { fav: 'eclipse', say: 'You should have stayed on your planet.', mood: 'Dramatic. Secretly loves kittens',
    look: { build: 'tall', h: 1.93, skin: '#5d4a86', skin2: '#3c2c62', hair: 'curtain', hc: '#12101c', hc2: '#d0203a', eye: 'sharp', ec: '#ff2a4a', brow: 'fierce', ears: 'point', mark: 'crescent', extra: 'bighorns' },
    ability: { name: 'Stare Down', text: 'The goalie reacts late to fire shots.', perk: { fireSave: .4, shot: 1.15 } }, shot: { name: 'Night Raid', path: 'sidewind', c: '#d0203a' }, celeb: { id: 'cape', name: 'Bow and Vanish' }, awaken: 'shroud' }),
  A('tempo', 'Tempo', 'mythical', 'Winger', { fav: 'golden', say: 'Feel that? That is the beat.', mood: 'Everything is a dance',
    look: { build: 'agile', h: 1.79, skin: '#2f8f8a', skin2: '#1c625f', hair: 'locs', hc: '#3a1a4a', hc2: '#ffc83a', eye: 'big', ec: '#ffc83a', brow: 'happy', ears: 'round', mark: 'dots', extra: 'headband' },
    ability: { name: 'On the Beat', text: 'Each goal in a row slows the bar more.', perk: { streakBar: .9, speed: 1.12 } }, shot: { name: 'Drum Roll', path: 'stairs', c: '#ffc83a' }, celeb: { id: 'spin', name: 'Windmill' }, awaken: 'dance' }),
  A('saber', 'Saber', 'world', 'Striker', { fav: 'predator', say: 'One chance is all I need.', mood: 'Sharp, focused, hates losing',
    look: { build: 'powerful', h: 1.86, skin: '#e8e0d4', skin2: '#b8a898', hair: 'crest', hc: '#d01c30', hc2: '#1a1016', eye: 'narrow', ec: '#f03a2a', brow: 'fierce', ears: 'point', mark: 'scar', extra: 'fins' },
    ability: { name: 'Clean Cut', text: 'A wider orange zone and faster shots.', perk: { fireFrom: -.08, flight: .85, shot: 1.2 } }, shot: { name: 'Sword Line', path: 'slice', c: '#ff4a3a' }, celeb: { id: 'sheathe', name: 'Sheathe the Sword' }, awaken: 'draw' }),
  A('lyra', 'Lyra', 'world', 'Playmaker', { fav: 'emperor', say: 'Watch closely. I only do this once.', mood: 'Graceful and a little bit royal',
    look: { build: 'tall', h: 1.84, skin: '#b06ae0', skin2: '#8040b0', hair: 'ponytail', hc: '#f4f0ff', hc2: '#ffb8e8', eye: 'big', ec: '#ffd84a', brow: 'thin', ears: 'long', mark: 'stars', extra: 'none' },
    ability: { name: 'Encore', text: 'Flow lasts one turn longer.', perk: { flowTurns: 1, meter: 1.3, pass: 1.25 } }, shot: { name: 'Star Song', path: 'loop', c: '#ffb8e8' }, celeb: { id: 'ballet', name: 'Star Twirl' }, awaken: 'twirl' }),
  A('nebula', 'Nebula', 'master', 'Everything', { fav: 'cosmic', say: 'I remember when this moon was new.', mood: 'Ancient, gentle, unstoppable',
    look: { build: 'lean', h: 1.9, skin: '#26305e', skin2: '#141a3a', hair: 'galaxy', hc: '#ff4ab8', hc2: '#3ac8ff', eye: 'big', ec: '#8affff', brow: 'soft', ears: 'long', mark: 'galaxy', extra: 'halo' },
    ability: { name: 'Stardust', text: 'The Flow meter fills much faster.', perk: { meter: 1.5, speed: 1.12, control: 1.2 } }, shot: { name: 'Shooting Star', path: 'helix', c: '#8affff' }, celeb: { id: 'constellation', name: 'Draw the Stars' }, awaken: 'bigbang' }),
  A('zenith', 'Zenith', 'master', 'Captain', { fav: 'emperor', say: 'Everyone, behind me.', mood: 'A born captain who lifts the team',
    look: { build: 'powerful', h: 1.95, skin: '#f7f3e6', skin2: '#cbbf98', hair: 'crown', hc: '#ffc21a', hc2: '#fff3b0', eye: 'sharp', ec: '#2a6aff', brow: 'thick', ears: 'fins', mark: 'thirdeye', extra: 'shoulderspikes' },
    ability: { name: 'Captain’s Call', text: 'A bit better at absolutely everything.', perk: { fireFrom: -.05, bar: .9, flight: .92, save: .88, reach: 1.08, meter: 1.2, speed: 1.1, shot: 1.12, control: 1.12, pass: 1.12 } }, shot: { name: 'Summit', path: 'climb', c: '#ffe27a' }, celeb: { id: 'trophy', name: 'Lift the Cup' }, awaken: 'command' })];

/* The ultimate prize: the robot as a kicker. Above Master, never in the slot machine, won by beating all eight rivals.
   It isn't in ST.ALIENS (the 16 you can spin for), but ST.alien.stretch finds it. Drawn by kickbot.js, not body.js. */
ST.ULTIMATE_RARITY = { id: 'ultimate', name: 'Ultimate', weight: 0, color: '#12e6c8', color2: '#ffffff' };
ST.ULTIMATE = A('stretch', 'Stretch', 'ultimate', 'Goalie gone rogue', { robot: true, fav: 'cosmic', say: 'I was built to save goals. Now I score them.', mood: 'A goalie who always dreamed of taking the penalty',
    look: { build: 'robot', h: 1.9 },
    ability: { name: 'Spring Loaded', text: 'Legs like springs: harder, faster shots and a wider orange zone.', perk: { fireFrom: -.09, flight: .84, shot: 1.25, reach: 1.1, meter: 1.25, speed: 1.12, control: 1.15 } }, shot: { name: 'Boing of Doom', path: 'spring', c: '#12e6c8' }, celeb: { id: 'helicopter', name: 'Helicopter Arms' }, awaken: 'overclock' });

/* Goalies. Both are there from the start; you choose who plays for Team Nana. Same skill, different style. */
ST.KEEPERS = [
  { id: 'robot', name: 'Stretch', kind: 'Robot', line: 'Four arms, spring legs, zero fear.', save: 'Springs out and grabs it.' },
  { id: 'alien', name: 'Gloop', kind: 'Alien', line: 'Stretchy, slimy and full of lightning.', save: 'Oozes across the goal and zaps it.' }];

/* The seven celebrations: anyone can pick these after a goal */
ST.CELEBS = [
  { id: 'kneeslide', name: 'Knee slide' }, { id: 'coolhead', name: 'Cool head' }, { id: 'backflip', name: 'Moon backflip' }, { id: 'robot', name: 'Robot dance' },
  { id: 'rocket', name: 'Rocket run' }, { id: 'worm', name: 'Worm wiggle' }, { id: 'wave', name: 'Alien wave' }];

ST.GRAVITY = {
  moon:  { name: 'MOON GRAVITY',   g: 1.9,  shift: 0,    color: '#cfe3ff' },
  anti:  { name: 'ANTI-GRAVITY!',  g: -5,   shift: .35, color: '#8ff7ff' },
  heavy: { name: 'HEAVY GRAVITY!', g: 16,   shift: -.35, color: '#ffb36b' } };

/* kit: shirt/stripe/shorts/socks/trim. Team Nana is always black and white. */
ST.NANA = { name: 'Team Nana', short: 'NANA', kit: { shirt: '#ffffff', stripe: '#15151c', shorts: '#15151c', socks: '#ffffff', trim: '#15151c', num: '#15151c' }, robot: { body: '#f4f4f8', dark: '#1b1b24', glow: '#5af0ff' },
  away: { shirt: '#1a1a24', stripe: '#ffffff', shorts: '#ffffff', socks: '#1a1a24', trim: '#ffffff', num: '#ffffff' } };       // the same kit inside out, for away games
const R = (id, name, short, level, kicker, flow, shirt, stripe, glow) => ({ id, name, short, level, kicker, flow, goalie: level % 2 ? 'alien' : 'robot', kit: { shirt, stripe, shorts: stripe, socks: shirt, trim: '#ffffff', num: '#ffffff' }, robot: { body: shirt, dark: '#241a26', glow } });
ST.RIVALS = [
  R('crater', 'Crater Crushers', 'CRTR', 0, 'pebble', null, '#d8433a', '#7a1a22', '#ffe14a'),
  R('saturn', 'Saturn Slammers', 'STRN', 1, 'fizz', null, '#e8a02a', '#8a4a12', '#5af0a0'),
  R('comet', 'Comet Kickers', 'COMT', 2, 'echo', 'speed', '#2f8fe0', '#133a78', '#ff9a3a'),
  R('swamp', 'Slime City', 'SLIM', 3, 'jinx', 'monster', '#3fae4a', '#4a1a6a', '#d8ff4a'),
  R('ice', 'Ice Moon United', 'ICE', 4, 'glacier', 'frost', '#7ac8e8', '#24507a', '#ffffff'),
  R('sun', 'Sunspot Rovers', 'SUN', 5, 'ember', 'inferno', '#ff6a1a', '#a81a10', '#ffe27a'),
  R('dark', 'Dark Side FC', 'DARK', 6, 'vex', 'eclipse', '#4a2a78', '#120a1e', '#ff3a4a'),
  R('galaxy', 'Galaxy Eleven', 'GLXY', 7, 'zenith', 'emperor', '#c9a227', '#2a1a4a', '#8a5aff')];

ST.ECON = {
  spin: 35, start: 200,
  win: 60, draw: 35, lose: 20, goal: 5, save: 5, fire: 5, // coins at the end of a game
  levelUp: 50, xpWin: 60, xpPlay: 30, xpGoal: 8,           // level n needs 80 + 30*(n-1) xp
  repeat: 20,                                             // coins back for something you already own (it also gains a star, up to 5)
  luckStep: .08, luckFrom: 3, luckSure: 20,               // each spin without Epic or better makes Epic-and-better 8% likelier; the 20th is certain
  daily: [50, 60, 70, 80, 100, 120, 200] };
ST.QUESTS = [
  { id: 'score3', text: 'Score 3 goals', stat: 'goals', n: 3, coins: 40 }, { id: 'score8', text: 'Score 8 goals', stat: 'goals', n: 8, coins: 70 },
  { id: 'save3', text: 'Make 3 saves', stat: 'saves', n: 3, coins: 40 }, { id: 'save6', text: 'Make 6 saves', stat: 'saves', n: 6, coins: 70 },
  { id: 'fire2', text: 'Score 2 fire goals', stat: 'fireGoals', n: 2, coins: 50 }, { id: 'corner3', text: 'Score 3 goals in the corners', stat: 'cornerGoals', n: 3, coins: 50 },
  { id: 'flow1', text: 'Awaken your Flow', stat: 'awakenings', n: 1, coins: 40 }, { id: 'flow3', text: 'Awaken your Flow 3 times', stat: 'awakenings', n: 3, coins: 70 },
  { id: 'win1', text: 'Win a game', stat: 'wins', n: 1, coins: 50 }, { id: 'win3', text: 'Win 3 games', stat: 'wins', n: 3, coins: 90 },
  { id: 'match1', text: 'Play a full-field match', stat: 'matches', n: 1, coins: 50 }, { id: 'play2', text: 'Play 2 games', stat: 'games', n: 2, coins: 40 }];

const by = l => { const m = {}; l.forEach((x, i) => { m[x.id] = x; x.i = i; }); return m; };
ST.keeper = by(ST.KEEPERS); ST.alien = by(ST.ALIENS); ST.alien.stretch = ST.ULTIMATE; ST.flow = by(ST.FLOWS); ST.rarity = by(ST.RARITIES); ST.rarity.ultimate = ST.ULTIMATE_RARITY; ST.rival = by(ST.RIVALS); ST.celeb = by(ST.CELEBS);
if (typeof module !== 'undefined') module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
