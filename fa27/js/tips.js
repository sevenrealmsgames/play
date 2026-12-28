/* The trick moves explained: a bar with a little moving thumb stick in the first two matches, the name of a trick when it comes off, and the list in the pause menu.
   The little stick always shows the thumb movement for the way your player is running at that moment. */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {}, { sin, cos, atan2, PI, abs } = Math, KEY = 'fa27.tips', GAMES = 2, LIST = FA.tricks.LIST;
/* what was seen before: { n: matches with tips, ok: tricks that came off }. Kept apart from the save, so save codes stay as they are */
const seen = () => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; return { n: o.n | 0, ok: Array.isArray(o.ok) ? o.ok.filter(k => LIST.some(t => t.id === k)) : [] }; } catch (e) { return { n: 0, ok: [] }; } }, keep = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
/* the thumb's road, forwards is up: [seconds, x, y]. Sideways ones are shown both ways in turn */
const flip = L => [...L, ...L.map(([t, x, y]) => [t, -x, y])], ROAD = { step: flip([[.35, 0, -.75], [.16, .78, -.2], [.2, -.78, -.2], [.5, -.78, -.2]]), stop: [[.35, 0, -.75], [.16, 0, .78], [.14, 0, .78], [.16, 0, -.78], [.55, 0, -.78]], drag: flip([[.35, 0, -.75], [.16, 0, .78], [.14, 0, .78], [.18, .8, 0], [.5, .8, 0]]), spin: [[.35, 0, -.75], ...Array.from({ length: 16 }, (_, i) => [.045, sin((i + 1) / 8 * PI) * .75, -cos((i + 1) / 8 * PI) * .75]), [.45, 0, -.75]] };
const ARROW = { step: 'M78 42H22M34 30L22 42L34 54M66 30L78 42L66 54', stop: 'M42 22V78M58 78V22M46 34L58 22L70 34', drag: 'M50 22V74H80M69 63L80 74L69 85M50 74H20M31 63L20 74L31 85', spin: 'M50 20A30 30 0 1 1 24 35M24 18V36H42' };
const glyph = id => `<svg class="h-gl" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><g><path d="${ARROW[id]}"/><circle class="th" cx="50" cy="50" r="13"/></g></svg>`;
const where = (id, t) => { const R = ROAD[id], all = R.reduce((n, q) => n + q[0], 0); t %= all; let i = 0; while (t > R[i][0]) t -= R[i++][0]; const a = R[(i || R.length) - 1], b = R[i], k = t / b[0]; return i ? [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] : [b[1], b[2]]; };
const drive = (svg, id, t, way) => { const g = svg.children[1], [x, y] = where(id, t); if (way !== undefined && way !== svg.way) { svg.way = way; g.style.transform = `rotate(${way}deg)`; } g.lastChild.setAttribute('transform', `translate(${(x * 34).toFixed(1)} ${(y * 34).toFixed(1)})`); };
class Tips {
  constructor(box, m) { this.box = document.createElement('div'); this.box.className = 'h-tip'; this.box.setAttribute('role', 'status'); box.append(this.box); this.m = m; this.o = seen(); this.on = m.user !== null && this.o.n < GAMES; this.wait = 2.5; this.now = null; this.t = this.up = 0; this.shown = {}; this.pop = 0; }
  /* the next one he has not done yet, the least shown first */
  next() { const L = LIST.filter(t => !this.o.ok.includes(t.id)); if (!L.length) { this.on = false; return null; } const t = L.sort((a, b) => (this.shown[a.id] || 0) - (this.shown[b.id] || 0))[0]; this.shown[t.id] = (this.shown[t.id] || 0) + 1; return t; }
  show(t) { if (!this.used) { this.used = true; this.o.n++; keep(this.o); } this.now = t; this.up = this.t = 0; this.box.className = 'h-tip on'; this.box.innerHTML = `${glyph(t.id)}<div><small>Trick move</small><b>${t.name}</b><span>${t.how}</span></div>`; this.svg = this.box.firstChild; }
  hide() { this.box.classList.remove('on'); }
  /* yaw: which way the camera looks. live: the ball is in play and nothing else is on the screen */
  update(dt, yaw, live) { const { m } = this, p = m.players[m.ctl], ball = p && live && m.state === 'play' && p.hasBall; if (this.pop > 0) { this.pop -= dt; if (this.pop <= 0 || !live) { this.pop = 0; this.hide(); this.now = null; } return; } if (!this.on) return;
    if (!this.now) { if (ball && (this.wait -= dt) <= 0) { const t = this.next(); t && this.show(t); } return; }
    const near = live && m.state === 'play' && m.mode === 'attack'; this.box.classList.toggle('on', !!near); if (!near) return; this.up += dt; const T = m.trick, h = T && T.i === m.ctl ? T.base : p.face, X = sin(h), Z = cos(h), a = Math.round(atan2(X * cos(yaw) - Z * sin(yaw), -(X * sin(yaw) + Z * cos(yaw))) / PI * 4) * 45, was = this.svg.way ?? a; let d = (a - was) % 360; d = d > 180 ? d - 360 : d < -180 ? d + 360 : d; if (!FA.calm) this.t += dt; drive(this.svg, this.now.id, FA.calm ? .1 : this.t, was + d);
    if (this.up > 14) { this.hide(); this.now = null; this.wait = 5; } }
  /* a trick has come off */
  did(e) { const first = !this.o.ok.includes(e.kind); if (first) { this.o.ok.push(e.kind); keep(this.o); } const tip = this.now && this.on; this.box.className = 'h-tip did on'; this.box.innerHTML = `<div><b>${e.name}</b>${e.combo > 1 ? `<i>Combo x${e.combo}</i>` : ''}${tip && this.now.id === e.kind ? '<span>That’s it!</span>' : ''}</div>`; this.pop = tip ? 1.7 : 1.1; this.wait = 4; }
  dispose() { this.box.remove(); } }
/** all of them on one page, for the pause menu */
Tips.page = box => { box.innerHTML = LIST.map(t => `<li>${glyph(t.id)}<div><b>${t.name}</b><span>${t.how}</span></div></li>`).join('') + '<li class="all"><div><span>Do them while you run with the ball. Up on these pictures is the way you are running. String them together for a combo.</span></div></li>'; const L = [...box.querySelectorAll('.h-gl')]; let t0 = 0; const go = t => { if (!box.isConnected) return; t0 = t0 || t; L.forEach((s, i) => drive(s, LIST[i].id, FA.calm ? .1 : (t - t0) / 1000)); requestAnimationFrame(go); }; requestAnimationFrame(go); };
FA.Tips = Tips;
})(typeof window !== 'undefined' ? window : globalThis);
