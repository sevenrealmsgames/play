/* Paints a football kit onto one square picture. Where each part goes is fixed by making/players.py (RECT):
   front of the shirt top left, back top right, sleeves under the front, shorts under the back, socks, boots. */
(function (root) {
'use strict';
const FA = root.FA = root.FA || {}, K = FA.kits = {}, FONT = '"Sofia Sans Extra Condensed","Arial Narrow",Impact,sans-serif';
const hex = c => { c = String(c || '#888').replace('#', ''); if (c.length === 3) c = [...c].map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const shade = (c, k) => { const r = hex(c).map(v => k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${r.map(Math.round).join()})`; }, light = c => { const [r, g, b] = hex(c); return (r * .299 + g * .587 + b * .114) / 255; };
K.shade = shade; K.light = light; K.ink = k => k.ink || (light(k.c1) > .55 ? '#101014' : '#ffffff');
/** ao, boot: pictures loaded by players.js */
K.maps = { ao: null, boot: null };

/* the pattern, inside a rectangle. w = how much of the pattern's width this is, so that front, back and sleeves match */
const cloth = (g, k, x, y, w, h, part) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const c1 = k.c1, c2 = k.c2 || c1, c3 = k.c3 || c2, side = part === 'sleeve'; g.fillStyle = c1; g.fillRect(x, y, w, h);
  const bar = (a, b, c) => { g.fillStyle = c; g.fillRect(x + a * w, y, (b - a) * w + .5, h); };
  switch (k.style) {
    case 'stripes': if (!side) { const n = 7, s = 1 / n; for (let i = 0; i < n; i += 2) bar(i * s, (i + 1) * s, c2); } else for (let i = 1; i < 8; i += 2) bar(i / 8, (i + 1) / 8, c2); break;
    case 'pinstripes': g.globalAlpha = .75; for (let i = 0; i < 14; i++) bar((i + .5) / 14 - .003, (i + .5) / 14 + .003, c2); break;
    case 'hoops': g.fillStyle = c2; { const n = side ? 2 : 6; for (let i = 0; i < n; i++) g.fillRect(x, y + (i * 2 + 1) * h / (n * 2), w, h / (n * 2)); } break;
    case 'halves': if (part === 'front') bar(.5, 1, c2); else if (part === 'back') bar(0, .5, c2); else if (k._left) { g.fillStyle = c2; g.fillRect(x, y, w, h); } break;
    case 'sash': if (!side) { g.fillStyle = c2; g.beginPath(); const f = part === 'front' ? 1 : -1, X = u => x + (f > 0 ? u : 1 - u) * w; g.moveTo(X(-.05), y + h * .06); g.lineTo(X(.2), y - h * .1); g.lineTo(X(1.05), y + h * .78); g.lineTo(X(.86), y + h * 1.04); g.fill(); } break;
    case 'chevron': if (!side) { g.fillStyle = c2; g.beginPath(); g.moveTo(x, y + h * .22); g.lineTo(x + w / 2, y + h * .44); g.lineTo(x + w, y + h * .22); g.lineTo(x + w, y + h * .36); g.lineTo(x + w / 2, y + h * .58); g.lineTo(x, y + h * .36); g.fill(); } break;
    case 'fade': { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(side ? 0 : .25, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(x, y, w, h); } break;
    case 'sleeves': g.fillStyle = c2; if (side) g.fillRect(x, y, w, h); else for (const q of [x, x + w]) { g.beginPath(); g.ellipse(q, y + h * .22, w * .175, h * .255, 0, 0, 7); g.fill(); } break;       // a smooth curve round the armhole
    case 'band': if (!side) { g.fillStyle = c2; g.fillRect(x, y + h * .34, w, h * .2); } break; }
  /* a very fine weave, so cloth never looks like plastic */
  if (w > 200) { g.globalAlpha = .05; g.fillStyle = light(c1) > .5 ? '#000' : '#fff'; for (let i = 0; i < h; i += 3) g.fillRect(x, y + i, w, 1); }
  g.restore(); };
const text = (g, s, x, y, size, col, edge, wide = 1.36, weight = 700) => { g.save(); g.translate(x, y); g.scale(wide, 1); g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (edge) { g.lineWidth = size * .09; g.lineJoin = 'round'; g.strokeStyle = edge; g.strokeText(s, 0, 0); } g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };

/* club badges are drawn as SVG: turn each into a picture once */
const crests = {}; K.crest = (id, later) => { if (!FA.badgeSVG) return null; let i = crests[id]; if (!i) { i = crests[id] = new Image(); i.wait = []; i.onload = () => { i.ok = true; i.wait.forEach(f => f()); i.wait = []; }; let t = FA.badgeSVG(id, 256); if (!/xmlns=/.test(t)) t = t.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); if (!/ width=/.test(t.slice(0, t.indexOf('>')))) t = t.replace('<svg', '<svg width="256" height="256"'); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); } if (!i.ok && later) i.wait.push(later); return i; };
/** paints the whole kit. o: { number, name, size, boots, keeper } */
K.paint = (kit, o = {}) => { const S = o.size || 512, c = o.canvas || document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), s = S / 1024, ink = K.ink(kit); g.save(); g.scale(s, s); g.fillStyle = kit.c1; g.fillRect(0, 0, 1024, 1024);
  cloth(g, kit, 0, 0, 512, 512, 'front'); cloth(g, kit, 512, 0, 512, 512, 'back'); cloth(g, { ...kit, _left: true }, 0, 512, 256, 164, 'sleeve'); cloth(g, kit, 256, 512, 256, 164, 'sleeve');
  const trim = kit.c3 || kit.c2 || ink; g.fillStyle = trim; g.fillRect(0, 0, 1024, 15); g.fillRect(0, 655, 512, 22);        // collar and cuffs
  g.globalAlpha = .9; g.fillStyle = trim; for (const [x, w] of [[0, 4], [1020, 4], [508, 8]]) g.fillRect(x, 230, w, 282); g.globalAlpha = 1;       // side seams
  /* the back: name over number */
  const back = kit.style === 'stripes' || kit.style === 'hoops' ? kit.c1 : null; if (back) { g.fillStyle = back; g.globalAlpha = .96; g.fillRect(512 + 118, 74, 276, 300); g.globalAlpha = 1; }
  if (o.name) { const n = o.name.toUpperCase(); let z = 46; g.font = `700 ${z}px ${FONT}`; const w = g.measureText(n).width * 1.36; if (w > 270) z *= 270 / w; text(g, n, 768, 112, z, ink, null); } if (o.number != null) text(g, String(o.number), 768, 250, 218, ink, light(ink) > .5 ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.35)');
  /* the front: badge over the heart, sponsor, a small number */
  const crest = o.badge !== false && kit.badge && K.crest(kit.badge, () => o.onBadge && o.onBadge(c)); if (crest && crest.ok) g.drawImage(crest, 312, 108, 88, 66); else if (crest) {} else { g.fillStyle = trim; g.beginPath(); g.moveTo(326, 118); g.lineTo(378, 118); g.lineTo(378, 150); g.quadraticCurveTo(372, 170, 352, 176); g.quadraticCurveTo(332, 170, 326, 150); g.fill(); }
  g.fillStyle = ink; g.beginPath(); g.moveTo(140, 136); g.lineTo(190, 122); g.lineTo(178, 138); g.lineTo(152, 146); g.fill(); if (!o.keeper || kit.sponsor) { const w = kit.sponsor || ''; let z = 62; g.font = `700 ${z}px ${FONT}`; const m = g.measureText(w).width * 1.36; z = Math.min(112, z * 300 / (m || 1)); if (back && kit.style === 'stripes') { g.globalAlpha = .0; } g.globalAlpha = 1; text(g, w, 256, 232, z, ink, kit.style === 'stripes' || kit.style === 'hoops' ? kit.c1 : null); }
  /* shorts: a stripe down each side, a number on the left leg */
  g.fillStyle = kit.shorts || kit.c2; g.fillRect(512, 512, 512, 256); g.fillStyle = kit.shortsTrim || trim; for (const x of [640, 896]) { g.globalAlpha = .9; g.fillRect(x - 9, 512, 18, 256); } g.globalAlpha = 1; const si = light(kit.shorts || kit.c2) > .55 ? '#101014' : '#fff'; if (o.number != null) text(g, String(o.number), 566, 704, 50, si, null, 1.4);
  /* socks: a band under the knee */
  const so = kit.socks || kit.c1, st = kit.sockTrim || trim; g.fillStyle = so; g.fillRect(0, 676, 256, 348); g.fillStyle = st; g.fillRect(0, 700, 256, 12); g.fillRect(0, 722, 256, 6); g.globalAlpha = .05; g.fillStyle = light(so) > .5 ? '#000' : '#fff'; for (let i = 0; i < 256; i += 5) g.fillRect(i, 676, 2, 246); g.globalAlpha = 1;
  /* boots: the grey picture of the shoe, dyed */
  g.fillStyle = o.boots || '#f4f4f4'; g.fillRect(256, 676, 256, 348); const M = K.maps; g.globalCompositeOperation = 'multiply'; if (M.boot) { g.save(); g.beginPath(); g.rect(256, 676, 256, 348); g.clip(); g.globalAlpha = .85; g.drawImage(M.boot, 256, 676, 256, 348); g.restore(); } if (M.ao) { g.globalAlpha = .8; g.drawImage(M.ao, 0, 0, 1024, 1024); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.restore(); return c; };
})(typeof window !== 'undefined' ? window : globalThis);
