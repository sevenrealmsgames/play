/* Television cameras. Each one says where it wants to be; the director moves there smoothly, or cuts. */
(function (root) {
'use strict';
const UA = root.UA = root.UA || {}, { sin, cos, abs, min, max, hypot, exp, PI, sign, atan2 } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
/* a view: p = where, t = looking at, fov = how wide, up and down */
const view = () => ({ px: 0, py: 16, pz: 50, tx: 0, ty: 0, tz: 0, fov: 30, roll: 0 }), KEYS = Object.keys(view());
class Director {
  constructor(cam) { this.cam = cam; this.now = view(); this.want = view(); this.shake = 0; this.fx = this.fz = 0; this.zoom = 'tv'; this.k = 5; this.t = 0; this.free = null; }
  set(v, k) { Object.assign(this.want, v); if (k !== undefined) this.k = k; }
  cut() { Object.assign(this.now, this.want); this.apply(0); }
  /** the match camera: high behind the attack, looking up the pitch, always a little ahead of the ball. way = the direction that is up the screen */
  field(dt, ball, way, aspect) { const [back, high, on, fov] = { close: [14.5, 9, 2.4, 36], tv: [18, 12.5, 2.8, 36], wide: [23.500, 17.500, 3, 36] }[this.zoom] || [18, 12.5, 2.8, 36], wide = clamp(1.95 / aspect, .9, 1.35), lead = clamp(ball.vx * way * .22, -3.5, 4.5), x = clamp(ball.x * way + lead, -46, 49), z = clamp(ball.z * .9 + clamp(ball.vz * .16, -2.5, 2.5), -29, 29);
    if (dt > 5) { this.fx = x; this.fz = z; } const f = this.fx; this.fx += (x - this.fx) * (1 - exp(-dt * 3)); this.fz += (z - this.fz) * (1 - exp(-dt * 3.4)); if (abs(x - f) > 40) this.fx = x; const px = max(-57.4, this.fx - back), b = this.fx - px, k = clamp(b / back, .5, 1), high2 = lerp(high * .82, high, k) + max(0, ball.y - 5) * .22; this.set({ px: px * way, py: high2, pz: this.fz * .94, tx: (this.fx + on) * way, ty: .4 + max(0, ball.y - 5) * .3, tz: this.fz, fov: fov * wide * lerp(1.32, 1, k), roll: 0 }, 11); }
  /** behind somebody who is about to kick towards (gx, gz) */
  behind(x, z, gx, gz, back = 7.5, up = 2.6, side = .9, fov = 38) { const d = hypot(gx - x, gz - z) || 1, ux = (gx - x) / d, uz = (gz - z) / d; this.set({ px: x - ux * back - uz * side, py: up, pz: z - uz * back + ux * side, tx: x + ux * min(d * .7, 9), ty: .25, tz: z + uz * min(d * .7, 9), fov, roll: 0 }, 3.4); }
  /** walking backwards in front of a celebrating player */
  hero(p, t, near = 4.6) { const a = p.face + sin(t * .35) * .5; this.set({ px: p.x + sin(a) * near, py: 1.5, pz: p.z + cos(a) * near, tx: p.x, ty: .98, tz: p.z, fov: 36, roll: 0 }, 4.5); }
  step(dt) { const n = this.now, w = this.want, k = 1 - exp(-dt * this.k); for (const q of KEYS) n[q] += (w[q] - n[q]) * k; this.apply(dt); }
  apply(dt) { const n = this.now, c = this.cam; this.t += dt; this.shake *= exp(-dt * 6); const s = this.shake, a = this.t; c.position.set(n.px + sin(a * 47) * s * .1, n.py + sin(a * 53 + 1) * s * .08, n.pz); c.up.set(sin(n.roll), cos(n.roll), 0); c.lookAt(n.tx, n.ty, n.tz); if (abs(c.fov - n.fov) > .01) { c.fov = n.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
  yaw() { return atan2(this.now.px - this.now.tx, this.now.pz - this.now.tz); } }
UA.camera = { Director, view, ease, lerp, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
