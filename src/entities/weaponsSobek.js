/**
 * The weapon set made from Sobekar, the River King, and the Sickleclaw Raptors that keep the gorge down to him:
 * banded river-slate hide, bone-white conical fangs, the hooked black claws of his thumbs, the tall spines of his sail
 * with their membrane (orange flushing to blood red, barred in dark blue, a pale eyespot in every panel), and for trim
 * the raptors' russet quills barred in black and their teal crest feathers.
 *
 * Also three of his four rare drops: the Sailcrest Aegis (a shield), Riverfang (a dagger) and the Spinebow of the
 * River King. The fourth, the Riptide Quiver, is sculpted with the other quivers (src/entities/quivers.js).
 */
import { SOBEK as P } from '../data/sobekar.js';
import { J, lerp, shade, mix, hash3, vnoise, sweep, curve, tube, eyeGem, scaleCol, bowShape, crossbowShape } from './monsterKit.js';
import { HILT } from './greatswordKit.js';

/** The Sobekar theme for the shared weapon builders (hammer grips, shield and book bases). */
export const SOBEK_THEME = {
  wrap: P.hide, wrapLo: P.band, wrapHi: P.hideHi, blade: P.bone, edge: P.toothHi, dark: P.scute,
  guard: P.scuteHi, guardHi: P.boneHi, glow: P.eye, glow2: P.eyeHi, wood: P.boneLo, string: P.bellyHi,
  membrane: P.sail, membraneHi: P.sailHi, claw: P.claw, horn: P.bone, hornDark: P.boneLo,
};

/* ------------------------------ materials ------------------------------ */

/** River-slate hide: small keeled scales, banded in black every few rows along z. */
export function slateHide(x, y, z, seed = 4000) {
  const wob = Math.round(Math.sin(x * 0.7 + y * 0.5 + seed) * 1.2);
  const band = (((z + wob) % 9) + 9) % 9;
  if (band < 2) return J(band === 0 ? P.band : P.bandHi, x, y, z, seed, 0.04);
  return scaleCol(P.hideLo, P.hide, P.hideHi, x + 40, y + 40, z + 40, 3, seed + 1);
}

/** The pale ochre hide of his belly, in broad plates. */
export function bellyHide(x, y, z, seed = 4010) {
  const row = (((z + 400) % 4) + 4) % 4;
  return J(row === 0 ? P.bellyLo : hash3(x >> 1, y, z >> 2, seed) > 0.7 ? P.bellyHi : P.belly, x, y, z, seed + 1, 0.04);
}

/** Spine bone: grey-cream, the grain running along z. */
export function spineBone(x, y, z, seed = 4020) {
  const n = vnoise(x * 0.5, y * 0.5, z * 0.11, seed);
  return J(n > 0.66 ? P.boneHi : n < 0.3 ? P.boneLo : P.bone, x, y, z, seed + 1, 0.035);
}

/** Black back scute, a little green where the light catches. */
export function scute(x, y, z, seed = 4030) {
  const h = hash3(x >> 1, y >> 1, z >> 1, seed);
  return J(h > 0.78 ? P.scuteHi : h < 0.3 ? P.scuteLo : P.scute, x, y, z, seed + 1, 0.04);
}

/**
 * The colour of the sail at height u (0 at the root, 1 at the rim): slate where it leaves the back, flushing from
 * yellow-orange through orange to blood red, barred twice in dark blue. Returns the colour before any eyespot.
 */
export function sailCol(u, x, y, z, seed = 4040) {
  if (u < 0.1) return J(P.sailRoot, x, y, z, seed, 0.04);
  if (u > 0.9) return J(P.sailRim, x, y, z, seed + 1, 0.04);
  if (Math.abs(u - 0.4) < 0.055 || Math.abs(u - 0.7) < 0.045) return J(hash3(x, y, z, seed + 2) > 0.6 ? P.sailBarHi : P.sailBar, x, y, z, seed + 3, 0.03);
  const col = u < 0.4 ? mix(P.sailHi, P.sailMid, u / 0.4) : u < 0.7 ? mix(P.sailMid, P.sail, (u - 0.4) / 0.3) : mix(P.sail, P.sailRim, (u - 0.7) / 0.2);
  return J(col, x, y, z, seed + 4, 0.045);
}

const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((n) => n / l);
};

/** A grip of banded river hide with a ring of spine bone at each end. */
function hideGrip(K, c, z0, z1, r, seed = 4050) {
  K.rod(c, z0, z1, r, (x, y, z) => slateHide(x, y, z, seed));
  for (const z of [z0, z1]) K.rod(c, z, z, r + 0.45, (x, y, zz) => spineBone(x, y, zz, seed + 3));
}

/** A haft of spine bone, bound in hide every `every` voxels. */
function boneHaft(K, c, z0, z1, r, seed = 4060, every = 0) {
  K.rod(c, z0, z1, r, (x, y, z) => (every && (((z - z0) % every) + every) % every < 3 ? slateHide(x, y, z, seed + 2) : spineBone(x, y, z, seed)));
}

/** One conical river fang from p along dir: smooth, cream at the root and white at the point. */
export function fang(c, p, dir, len, r = 1.5, seed = 4070) {
  const d = norm(dir);
  tube(c, curve((s) => [p[0] + d[0] * len * s, p[1] + d[1] * len * s, p[2] + d[2] * len * s], len), (s) => lerp(r, 0.45, s ** 0.8), (s, q, x, y, z) => J(s > 0.7 ? P.toothHi : s < 0.18 ? P.toothLo : P.tooth, x, y, z, seed, 0.025));
}

/** A hooked black claw along pts: flattened like a blade, horn-brown at the root, pale along the tip. */
export function hookClaw(c, pts, r0, seed = 4080, flat = 0.62, r1 = 0.5) {
  tube(c, pts, (t) => lerp(r0, r1, t ** 0.85), (t, d, x, y, z) => {
    if (t > 0.9) return J(P.clawHi, x, y, z, seed, 0.03);
    if (t < 0.1) return J(P.boneLo, x, y, z, seed + 1, 0.04);
    const ring = Math.floor(t * 18) % 5 === 0;
    return J(d > 0.8 ? shade(P.clawHi, 0.8) : ring ? P.clawLo : P.claw, x, y, z, seed + 2, 0.035);
  }, false, flat);
}

/** A Sickleclaw quill lying along dir from p, its vane in the plane holding `side`: russet barred black, cream at the tip. */
export function quill(c, p, dir, side, len, w = 2, seed = 4090, teal = false) {
  const d = norm(dir);
  for (let s = 0; s <= len; s += 0.5) {
    const f = s / len;
    const ww = Math.sin(Math.min(1, f * 1.3) * Math.PI * 0.5) * w * (1 - f * 0.45);
    for (let q = -ww; q <= ww; q += 0.5) {
      const x = p[0] + d[0] * s + side[0] * q;
      const y = p[1] + d[1] * s + side[1] * q;
      const z = p[2] + d[2] * s + side[2] * q;
      const shaft = Math.abs(q) < 0.5;
      const bar = Math.floor(s / 2.4) % 2 === 1;
      const ix = Math.round(x), iy = Math.round(y), iz = Math.round(z);
      let col;
      if (teal) col = shaft ? P.crestHi : J(f > 0.75 ? P.crestHi : Math.abs(q) > ww - 0.7 ? P.crestLo : P.crest, ix, iy, iz, seed, 0.04);
      else col = shaft ? P.quillTip : f > 0.86 ? J(P.quillTip, ix, iy, iz, seed, 0.03) : bar ? J(P.quillBar, ix, iy, iz, seed + 1, 0.03) : J(Math.abs(q) > ww - 0.7 ? P.quillHi : f < 0.3 ? P.quillLo : P.quill, ix, iy, iz, seed + 2, 0.04);
      c.set(x, y, z, col);
    }
  }
}

/** A bead of river water that never falls: bright at the heart. */
function waterBead(K, c, x, y, z, r) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => {
    const q = d + (hash3(xx, yy, zz, 4100) - 0.5) * 0.2;
    return q < 0.38 ? P.foam : q < 0.72 ? P.waterHi : P.water;
  }, true);
}

/**
 * A sail fin: bone spines standing off a base line with barred membrane stretched between them.
 *  base(s)   point on the base line for s 0..1
 *  up        direction the spines rise in
 *  h(s)      height of the sail at s
 *  n         number of spines
 *  len       length of the base line in voxels
 *  shear     drift per voxel of height (leans the spines)
 *  thick     second layer offset (to make the membrane two voxels thick), or null
 *  over      how far each spine stands clear of the membrane
 */
export function sailFin(c, o) {
  const { base, h, n = 5, len, seed = 4110, shear = [0, 0, 0], thick = null, over = 2.5, r = 0.95, spots = true, glow = false } = o;
  const up = norm(o.up);
  const steps = Math.ceil(len * 2);
  const panel = len / Math.max(1, n - 1);
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const b = base(s);
    const f = s * (n - 1);
    const fr = f - Math.floor(f);
    const full = Math.max(1, h(s));
    const H = full * (1 - 0.2 * Math.sin(fr * Math.PI));
    for (let k = 0; k <= H; k += 0.5) {
      const u = k / full;
      const x = b[0] + (up[0] + shear[0]) * k;
      const y = b[1] + (up[1] + shear[1]) * k;
      const z = b[2] + (up[2] + shear[2]) * k;
      const ix = Math.round(x), iy = Math.round(y), iz = Math.round(z);
      let col = sailCol(u, ix, iy, iz, seed);
      let lit = glow && u > 0.12 && u < 0.9;
      if (spots && full >= 8 && panel >= 5) {
        const d = Math.hypot((fr - 0.5) * panel, k - 0.55 * full);
        if (d < 1.25) { col = J(P.sailSpot, ix, iy, iz, seed + 5, 0.02); lit = glow; } else if (d < 2.3) { col = J(P.sailBar, ix, iy, iz, seed + 6, 0.03); lit = false; }
      }
      c.set(x, y, z, col, lit);
      if (thick) c.set(x + thick[0], y + thick[1], z + thick[2], shade(col, 0.92), lit);
    }
  }
  for (let j = 0; j < n; j++) {
    const s = n > 1 ? j / (n - 1) : 0.5;
    const b = base(s);
    const L = h(s) + over;
    tube(c, curve((t) => [b[0] + (up[0] + shear[0]) * L * t, b[1] + (up[1] + shear[1]) * L * t, b[2] + (up[2] + shear[2]) * L * t], L), (t) => lerp(r, 0.5, t), (t, d, x, y, z) => J(t > 0.82 ? P.boneHi : t < 0.2 ? P.boneLo : P.bone, x, y, z, seed + 7, 0.03));
  }
}

/** Points along a path in the x-z plane from (x0, z0), heading a0 (0 = +z, positive toward +x) and turning `turn` over len. */
function arcPath(x0, z0, a0, turn, len) {
  const pts = [];
  let x = x0, z = z0;
  const n = Math.ceil(len * 1.5);
  for (let i = 0; i <= n; i++) {
    pts.push([x, 0, z]);
    const a = a0 + turn * (i / n);
    x += Math.sin(a) * (len / n);
    z += Math.cos(a) * (len / n);
  }
  return pts;
}

/** A blade of spine bone: white along the cutting edge, a dark scute back, a channel of slate down the flat. */
function boneBlade(p, o = {}) {
  const { seed = 4120, fuller = true } = o;
  const { ed, side, x, y, z, top, bot, u, t } = p;
  if (side > 0 && ed < 1.1) return J(P.toothHi, x, y, z, seed, 0.02);
  if (side > 0 && ed < 2.2) return J(P.boneHi, x, y, z, seed + 1, 0.03);
  if (side < 0 && ed < 1.3) return scute(x, y, z, seed + 2);
  if (fuller && u < 0.3 && (top || bot) && t > 0.04 && t < 0.74) return (((z % 9) + 9) % 9 < 2) ? J(P.band, x, y, z, seed + 3, 0.04) : J(P.hide, x, y, z, seed + 4, 0.05);
  const col = spineBone(x, y, z, seed + 5);
  return top || bot ? col : shade(col, 0.88);
}

/* ------------------------------- swords ------------------------------- */

/** Gharial Sabre: a long narrow blade of sail spine with a row of river fangs down its edge, a hooked claw for a guard. */
function sobekSword(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1, 4200);
  K.ball(c, 0, 0, -8, 3, (x, y, z) => spineBone(x, y, z, 4201));
  fang(c, [0, 0, -10], [0.2, 0, -1], 6, 1.7, 4202);
  K.rod(c, 10, 13, 3.4, (x, y, z) => scute(x, y, z, 4203));
  // The guard: one thumb claw hooking forward under the edge, a short spur behind.
  hookClaw(c, curve((t) => [3 + t * 9 - t * t * 2.5, 0, 11.5 + t * t * 14], 18), 2.5, 4204);
  hookClaw(c, curve((t) => [-3 - t * 6, 0, 11.5 - t * t * 5], 9), 1.9, 4205);
  for (const y of [3.2, -3.2]) eyeGem(c, [0, y, 11.5], 2.5, P.eye, P.pupil, P.clawHi);
  const z0 = 14, z1 = 96;
  const right = (t) => 4.4 * (1 - t ** 3) + 0.4;
  const left = (t) => 2.6 * (1 - t ** 1.6) + 0.4;
  const bend = (t) => -6 * t * t;
  sweep(c, { z0, z1, right, left, bend, thick: (t) => Math.round(lerp(5, 2, t)), paint: (p) => boneBlade(p, { seed: 4206 }) });
  // A gharial's jaw of fangs, each raked a little toward the point.
  for (let z = z0 + 8; z <= z0 + 70; z += 6) {
    const t = (z - z0) / (z1 - z0);
    fang(c, [bend(t) + right(t) - 0.8, 0, z], [1, 0, 0.45], 5.2 * (1 - t * 0.35), 1.6, 4207 + z);
  }
  quill(c, [3, 0, 10], [0.7, 0, -1], [0, 1, 0], 10, 1.7, 4208);
  quill(c, [-3, 0, 10], [-0.6, 0, -1], [0, 1, 0], 8, 1.5, 4209);
  return c.done();
}

/**
 * Sailback Greatblade: a broad cleaver of spine bone on the shared two-handed hilt, the River King's sail standing off
 * its back, fangs down the cutting edge and a thumb claw hooking forward off each end of the guard.
 */
function sobekGreatsword(K) {
  const c = K.ctx();
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, (x, y, z) => slateHide(x, y, z, 4220));
  for (const z of [HILT.grip0, HILT.grip1, HILT.riser, HILT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => spineBone(x, y, zz, 4221));
  // The pommel: a knuckle of bone with a fang for a spike.
  K.ball(c, 0, 0, HILT.pommel - 2, 3.2, (x, y, z) => spineBone(x, y, z, 4222));
  fang(c, [0, 0, HILT.pommel - 4], [0, 0, -1], 7, 1.9, 4223);
  // The guard: a bar of black scute, a thumb claw hooking forward from each end, an amber eye on each face.
  K.rod(c, HILT.guard, HILT.blade - 1, 3.2, (x, y, z) => scute(x, y, z, 4224));
  for (const d of [-1, 1]) hookClaw(c, curve((t) => [d * (3 + t * 12 - t * t * 3), 0, HILT.guard + 2 + t * t * 15], 20), 2.7, 4225 + d);
  for (const y of [3.4, -3.4]) eyeGem(c, [0, y, HILT.guard + 2.5], 3, P.eye, P.pupil, P.clawHi);
  const z0 = HILT.blade, z1 = 122;
  const right = (t) => (t < 0.8 ? 7.8 - t * 1.4 : (7.8 - 0.8 * 1.4) * (1 - ((t - 0.8) / 0.2) ** 1.2)) + 0.3;
  const left = (t) => (t < 0.74 ? 4.6 : 4.6 * (1 - ((t - 0.74) / 0.26) ** 0.9)) + 0.3;
  const bend = (t) => -t * t * 2.5;
  sweep(c, { z0, z1, right, left, bend, thick: (t) => Math.round(lerp(7, 3, t)), paint: (p) => boneBlade(p, { seed: 4227 }) });
  for (let z = z0 + 9; z <= z0 + 86; z += 7) {
    const t = (z - z0) / (z1 - z0);
    fang(c, [bend(t) + right(t) - 0.8, 0, z], [1, 0, 0.4], 5.6 * (1 - t * 0.3), 1.8, 4228 + z);
  }
  // The sail down the back of the blade, tallest over the middle.
  const sz0 = z0 + 6, sz1 = z0 + 80;
  sailFin(c, {
    base: (s) => { const z = lerp(sz0, sz1, s); const t = (z - z0) / (z1 - z0); return [bend(t) - left(t) + 0.5, 0, z]; },
    up: [-1, 0, 0], shear: [0, 0, 0.16], h: (s) => 4 + 11 * Math.sin(Math.PI * s) ** 0.8, n: 6, len: sz1 - sz0, thick: [0, -1, 0], seed: 4240,
  });
  return c.done();
}

/** Twin Thumb Hooks: a hooked black claw in each hand, a collar of teal crest feathers and a fang at the butt. */
function sobekDual(K) {
  const c = K.ctx();
  hideGrip(K, c, -4, 8, 1.8, 4250);
  K.ball(c, 0, 0, -6, 2.4, (x, y, z) => spineBone(x, y, z, 4251));
  fang(c, [0, 0, -7.5], [-0.25, 0, -1], 5, 1.4, 4252);
  K.rod(c, 9, 11, 2.9, (x, y, z) => spineBone(x, y, z, 4253));
  // The claw: nearly straight for a hand's breadth, then it comes round like a gaff.
  hookClaw(c, curve((t) => { const a = t * 2.15; return [-1.5 + 13 * (1 - Math.cos(a)), 0, 12 + 30 * t + 13 * Math.sin(a)]; }, 70), 4.4, 4254, 0.55);
  for (const s of [-1, 1]) quill(c, [s * 2, 0, 10], [s * 0.9, 0, -0.5], [0, 1, 0], 6, 1.3, 4255 + s, true);
  quill(c, [0, 2, 10], [0, 0.9, -0.5], [1, 0, 0], 5, 1.2, 4257, true);
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** Fisher's Pike: a sail spine ground to a leaf point, two back-hooked fangs for barbs, a ruff of barred quills. */
function sobekSpear(K) {
  const c = K.ctx();
  boneHaft(K, c, -30, 104, 2, 4260, 34);
  hideGrip(K, c, -6, 30, 2.3, 4261);
  K.ball(c, 0, 0, -31, 3, (x, y, z) => scute(x, y, z, 4262));
  fang(c, [0, 0, -33], [0, 0, -1], 6, 1.6, 4263);
  K.rod(c, 100, 106, 3.3, (x, y, z) => scute(x, y, z, 4264));
  const z0 = 106, z1 = 156;
  const w = (t) => (t < 0.3 ? 2.4 + (t / 0.3) * 4.2 : 6.6 * (1 - ((t - 0.3) / 0.7) ** 1.5)) + 0.4;
  sweep(c, {
    z0, z1, right: w, left: w, thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => {
      const { ed, x, y, z, top, bot, u } = p;
      if (ed < 1.1) return J(P.toothHi, x, y, z, 4265, 0.02);
      if (ed < 2.1) return J(P.boneHi, x, y, z, 4266, 0.03);
      if (u < 0.22 && (top || bot)) return J(P.scuteHi, x, y, z, 4267, 0.04);
      const col = spineBone(x, y, z, 4268);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  // Barbs: two fangs hooked back from under the head, as on a fish spear.
  for (const d of [-1, 1]) tube(c, curve((t) => [d * (2.5 + t * 8), 0, 108 - t * t * 11], 14), (t) => lerp(2, 0.45, t ** 0.8), (t, q, x, y, z) => J(t > 0.7 ? P.toothHi : t < 0.15 ? P.toothLo : P.tooth, x, y, z, 4269, 0.025));
  // A ruff of barred quills under the socket and a strip of sail membrane streaming below it.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    quill(c, [Math.cos(a) * 2.5, Math.sin(a) * 2.5, 99], [Math.cos(a) * 0.75, Math.sin(a) * 0.75, -1], [-Math.sin(a), Math.cos(a), 0], 10, 1.6, 4270 + i);
  }
  sailFin(c, { base: (s) => [3, 0, lerp(92, 70, s)], up: [1, 0, -0.15], h: (s) => 7 * (1 - s * 0.7), n: 3, len: 22, thick: [0, -1, 0], spots: false, over: 1.5, r: 0.7, seed: 4280 });
  return c.done();
}

/** Sailreaper: the River King's thumb claw crosswise on a spine-bone snath, a fan of sail membrane behind the hook. */
function sobekScythe(K) {
  const c = K.ctx();
  boneHaft(K, c, -14, 94, 2.1, 4290, 0);
  hideGrip(K, c, -10, 20, 2.3, 4291);
  hideGrip(K, c, 42, 52, 2.3, 4292);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => scute(x, y, z, 4293));
  K.rod(c, 86, 97, 3.6, (x, y, z) => scute(x, y, z, 4294));
  for (const y of [3.6, -3.6]) eyeGem(c, [0, y, 91], 3, P.eye, P.pupil, P.clawHi);
  // The claw: thick at the knuckle, sweeping out and down to a gaff point.
  const pts = arcPath(-1, 96, -1.05, -1.9, 60);
  tube(c, pts, (t) => lerp(6.2, 0.6, t ** 0.8), (t, d, x, y, z) => {
    if (t > 0.92) return J(P.clawHi, x, y, z, 4295, 0.03);
    if (t < 0.08) return J(P.boneLo, x, y, z, 4296, 0.04);
    // Pale along the inside of the hook, where it cuts.
    const ring = Math.floor(t * 20) % 5 === 0;
    return J(d > 0.78 ? P.clawHi : ring ? P.clawLo : P.claw, x, y, z, 4297, 0.035);
  }, false, 0.42);
  // The sail fanned behind the hook, on the far side of the snath.
  sailFin(c, { base: (s) => [2, 0, lerp(80, 100, s)], up: [1, 0, 0.25], h: (s) => 6 + 9 * Math.sin(Math.PI * (0.15 + s * 0.85)) ** 0.9, n: 5, len: 20, thick: [0, -1, 0], seed: 4300 });
  quill(c, [0, 2.5, 85], [0, 0.5, -1], [1, 0, 0], 10, 1.7, 4305);
  quill(c, [0, -2.5, 85], [0, -0.5, -1], [1, 0, 0], 9, 1.6, 4306);
  fang(c, [-2.5, 0, 85], [-0.4, 0, -1], 6, 1.4, 4307);
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/** Floodcaller Staff: the head a crook of spine bone with a little sail on its back, curled round a bead of river water. */
function sobekStaff(K) {
  const c = K.ctx();
  boneHaft(K, c, -14, 92, 2, 4310, 30);
  hideGrip(K, c, -6, 26, 2.3, 4311);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => scute(x, y, z, 4312));
  K.rod(c, 88, 93, 3.1, (x, y, z) => scute(x, y, z, 4313));
  // The crook: up, out and back over, like the neck of the River King rising from the water.
  const crook = (t) => { const a = t * 3.5; return [-11 * Math.sin(Math.min(a, Math.PI)) * (t < 0.2 ? t / 0.2 : 1) + (a > Math.PI ? (a - Math.PI) * 9 : 0), 0, 93 + 12 * (1 - Math.cos(Math.min(a, Math.PI))) + (a > Math.PI ? -(a - Math.PI) * 6 : 0)]; };
  tube(c, curve(crook, 60), (t) => lerp(2.5, 1.2, t), (t, d, x, y, z) => (Math.floor(t * 30) % 6 === 0 ? J(P.boneLo, x, y, z, 4314, 0.03) : spineBone(x, y, z, 4315)));
  // The sail on the back of the crook.
  sailFin(c, {
    base: (s) => { const p = crook(0.08 + s * 0.62); return [p[0] - 1, 0, p[2]]; },
    up: [-1, 0, 0.35], h: (s) => 4 + 8 * Math.sin(Math.PI * s) ** 0.8, n: 5, len: 30, thick: [0, -1, 0], seed: 4320,
  });
  waterBead(K, c, 1, 0, 106, 5.2);
  for (const [x, y, z] of [[5, 2, 114], [-2, -3, 113], [4, -2, 99]]) waterBead(K, c, x, y, z, 1.1);
  // A fang at the lip of the crook pointing at the bead, and quills hanging under the collar.
  fang(c, crook(1), [-0.6, 0, -1], 5, 1.4, 4325);
  quill(c, [3, 0, 88], [0.35, 0, -1], [0, 1, 0], 11, 1.8, 4326);
  quill(c, [-3, 0, 88], [-0.35, 0, -1], [0, 1, 0], 9, 1.6, 4327, true);
  return c.done();
}

/** Brinetooth Wand: one river fang on a grip of banded hide, a drop of water at its point. */
function sobekWand(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 16, 1.9, 4330);
  K.ball(c, 0, 0, -7, 2.4, (x, y, z) => scute(x, y, z, 4331));
  // A gum of dark red where the root of the fang is set.
  K.ball(c, 0, 0, 18, 3.1, (x, y, z) => J(hash3(x, y, z, 4332) > 0.6 ? P.gum : P.gumLo, x, y, z, 4333, 0.04));
  tube(c, curve((t) => [Math.sin(t * 1.4) * 2.4, 0, 18 + t * 32], 33), (t) => lerp(2.8, 0.55, t ** 0.8), (t, d, x, y, z) => J(t > 0.72 ? P.toothHi : t < 0.2 ? P.toothLo : P.tooth, x, y, z, 4334, 0.025));
  waterBead(K, c, 2.6, 0, 53, 2.6);
  quill(c, [2, 0, 16], [0.6, 0, -1], [0, 1, 0], 9, 1.5, 4335);
  quill(c, [-2, 0, 16], [-0.6, 0, -1], [0, 1, 0], 8, 1.4, 4336, true);
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Limbs of river hide over spine bone off a hide grip. `decor(c, limbZ)` dresses each bow in its own way. */
function hideBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, k, dz, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return slateHide(x, z, ay, seed);
      if (a < riser) return ay % 6 === 0 ? scute(x, ay, z, seed + 1) : spineBone(x, z, ay, seed + 2);
      if (a > 0.9) return spineBone(x, z, ay, seed + 3);
      // Hide on the back of the limb, pale belly toward the string.
      if (k === 0) return bellyHide(x, z, ay, seed + 4);
      return o.bone ? spineBone(x, z, ay, seed + 5) : slateHide(x, z, ay, seed + 6);
    },
    decor: (c) => {
      // An amber bead in the arrow rest.
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.eyeHi : P.eye, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.bellyHi, glow: false },
  });
}

/** Sicklequill Shortbow: short hide limbs, a raptor's sickle claw at each nock and barred quills along the back. */
function sobekShortbow(K) {
  const L = 32;
  return hideBow(K, {
    L, D: 14, recurve: 7, grip: 5, riser: 0.36, r0: 2.2, seed: 4340,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        const z = limbZ(1);
        hookClaw(c, curve((t) => [0, dir * (L - 1 + t * 5 - t * t * 1.5), z + 1 + t * 7 - t * t * 2], 9), 1.7, 4341, 1);
        for (let k = 12; k <= 26; k += 5) quill(c, [0, dir * k, limbZ(k / L) + 2], [0, dir * 0.55, 1], [1, 0, 0], 7, 1.4, 4342 + k);
        quill(c, [0, dir * 6.5, 1], [0, dir * 0.3, 1], [1, 0, 0], 6, 1.3, 4350, true);
      }
    },
  });
}

/** Sailspine Longbow: two sail spines for limbs, a web of barred membrane along the back of each, a fang at each tip. */
function sobekBow(K) {
  const L = 46;
  return hideBow(K, {
    L, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 4360, bone: true,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        sailFin(c, {
          base: (s) => { const y = lerp(13, 39, s); return [0, dir * y, limbZ(y / L) + 1]; },
          up: [0, dir * 0.25, 1], h: (s) => 2 + 7 * Math.sin(Math.PI * s) ** 0.8, n: 5, len: 26, thick: [-1, 0, 0], over: 2, r: 0.8, seed: 4361,
        });
        fang(c, [0, dir * (L - 1), limbZ(1) + 1], [0, dir * 0.6, 1], 6, 1.4, 4365);
      }
    },
  });
}

/**
 * Spinebow of the River King, his rare drop: the two tallest spines of his sail for limbs, the whole sail webbed along
 * their backs with lesser spines standing through it like nocked arrows, a hooked thumb claw curling at each tip and
 * an amber eye in the grip.
 */
export function sobekarBowVoxels(K) {
  const L = 54;
  return hideBow(K, {
    L, D: 25, recurve: 11, grip: 6, riser: 0.26, r0: 3, seed: 4370, bone: true,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        sailFin(c, {
          base: (s) => { const y = lerp(10, 48, s); return [0, dir * y, limbZ(y / L) + 1]; },
          up: [0, dir * 0.3, 1], h: (s) => 3 + 11 * Math.sin(Math.PI * (0.08 + s * 0.92)) ** 0.75, n: 7, len: 38, thick: [-1, 0, 0], over: 4, r: 0.9, seed: 4371, glow: true,
        });
        // The thumb claw at the tip, hooking forward.
        hookClaw(c, curve((t) => [0, dir * (L - 1 + t * 8 - t * t * 5), limbZ(1) + 1 + t * 11 - t * t * 1], 14), 2.2, 4375, 1);
        // Bands of black scute where the limb leaves the grip.
        for (let y = 8; y <= 12; y += 2) for (let x = -4; x <= 3; x++) for (let z = -2; z <= 2; z++) if (c.has(x, dir * y, limbZ(y / L) + z)) c.set(x, dir * y, limbZ(y / L) + z, scute(x, y, z, 4376));
      }
      // The eye in the grip, looking out of both sides, and a ring of fangs round it.
      for (const x of [3.4, -3.4]) {
        K.ball(c, x, 0, 0.5, 2.6, (xx, yy, zz, d) => (d < 0.4 ? P.pupil : d < 0.75 ? P.eyeHi : P.eye), true, 1, 1);
      }
      for (const dir of [-1, 1]) fang(c, [0, dir * 6.5, 2], [0, dir * 0.4, 1], 5, 1.3, 4377);
    },
  });
}

/** Gharial Arbalest: a stock like his long snout, fangs down the rail, a prod of two sickle claws and a sail fin on its back. */
function sobekCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => (pistol ? slateHide(x, y, z, 4380) : y < -1 ? bellyHide(x, y, z, 4381) : slateHide(x, y, z, 4382)),
    prod: (a) => ({ z: 60 - 10 * a ** 1.5 + (a > 0.8 ? ((a - 0.8) / 0.2) * 7 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      if (a > 0.88) return J(P.clawHi, x, y, z, 4383, 0.03);
      if (a < 0.16) return spineBone(x, y, z, 4384);
      if (z >= 60 - 10 * a ** 1.5 + 1) return J(P.clawHi, x, y, z, 4385, 0.03);
      return J(Math.floor(a * 20) % 4 === 0 ? P.clawLo : P.claw, x, y, z, 4386, 0.04);
    },
    stringCol: P.bellyHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, z % 8 === 0 ? P.boneHi : spineBone(x, 3, z, 4387));
    },
    decor: (c) => {
      // The end of the snout: a knob of hide with two nostrils, fangs hanging along both sides of the rail.
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 56; z <= 70; z++) {
        if (Math.hypot((x + 0.5) / 5.2, (y + 0.2) / 3.6, (z - 62.5) / 8) > 1) continue;
        c.set(x, y, z, y < -1 ? bellyHide(x, y, z, 4388) : slateHide(x, y, z, 4389));
      }
      for (const x of [-3, 2]) c.set(x, 3, 67, P.pupil);
      for (let z = 26; z <= 68; z += 5) for (const s of [-1, 1]) fang(c, [s * 2.4 - 0.5, -1, z], [s * 0.35, -1, 0.1], z > 54 ? 4.2 : 3.2, 1.1, 4390 + z);
      // The eye over the trigger and the sail on the back of the stock.
      for (const x of [2.6, -2.6]) K.ball(c, x, 1.4, 14, 2.1, (xx, yy, zz, d) => (d < 0.4 ? P.pupil : d < 0.75 ? P.eyeHi : P.eye), true);
      sailFin(c, { base: (s) => [0, 2.5, lerp(-9, 10, s)], up: [0, 1, -0.1], h: (s) => 3 + 6 * Math.sin(Math.PI * s) ** 0.8, n: 4, len: 19, thick: [-1, 0, 0], spots: false, over: 2, r: 0.75, seed: 4395 });
      K.rod(c, -13, -11, 3.6, (x, y, z) => scute(x, y, z, 4396));
      quill(c, [2, 0, -12], [0.3, 0, -1], [0, 1, 0], 9, 1.6, 4397);
      quill(c, [-2, 0, -12], [-0.3, 0, -1], [0, 1, 0], 8, 1.5, 4398, true);
    },
  });
}

/* ------------------------------ the maul ------------------------------ */

/**
 * Snoutbreaker Maul, two-handed: the River King's whole snout carved from spine bone and bound in his hide, set
 * crosswise on a long haft. Fangs along the jaw, an amber eye on each cheek, a sail fin on the crown and a thumb
 * claw hooked off the back of the skull.
 */
function sobekHammerTwo(K) {
  const c = K.ctx();
  K.rod(c, -10, 70, 2.3, (x, y, z) => spineBone(x, y, z, 4400));
  hideGrip(K, c, -8, 36, 2.8, 4401);
  for (let z = 40; z <= 68; z += 7) K.rod(c, z, z + 1, 2.8, (x, y, zz) => scute(x, y, zz, 4402));
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => scute(x, y, z, 4403));
  fang(c, [0, 0, -13], [0, 0, -1], 6, 1.7, 4404);
  const Z0 = 84;
  // The skull: broad at the back (-x), narrowing to the snout (+x) with a bulb at its end, as a spinosaur's does.
  const rad = (x) => {
    const t = (x + 22) / 46;
    return 13.5 - t * 6.5 + (t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) * 2.2 : 0) - (t < 0.08 ? (0.08 - t) * 40 : 0);
  };
  for (let x = -22; x <= 23; x++) {
    const R = rad(x + 0.5);
    for (let y = -Math.ceil(R); y <= Math.ceil(R); y++)
      for (let z = Z0 - 14; z <= Z0 + 14; z++) {
        const dy = (y + 0.5) / (R * 0.78);
        const dz = (z + 0.5 - Z0) / (R * 0.92);
        const d = Math.hypot(dy, dz);
        if (d > 1) continue;
        const up = z + 0.5 - Z0;
        // The mouth: a dark seam low on each side, gums behind the fangs.
        const seam = Math.abs(up + R * 0.28) < 0.8 && d > 0.7;
        let col;
        if (seam) col = J(P.gumLo, x, y, z, 4405, 0.04);
        else if (up < -R * 0.28) col = bellyHide(x, y, z, 4406);
        else if (d > 0.82 && up > R * 0.55) col = scute(x, y, z, 4407);
        else col = slateHide(z, y, x, 4408);
        c.set(x, y, z, col);
      }
  }
  // Fangs along both sides of the jaw, alternately from above and below so they mesh.
  for (let x = -14; x <= 20; x += 4) {
    const R = rad(x);
    for (const s of [-1, 1]) {
      const yy = s * R * 0.74;
      fang(c, [x, yy, Z0 - R * 0.22], [0, s * 0.35, -1], 4.6, 1.4, 4410 + x);
      fang(c, [x + 2, yy, Z0 - R * 0.36], [0, s * 0.35, 1], 3.4, 1.2, 4420 + x);
    }
  }
  // Amber eyes high on each cheek, nostrils at the end of the snout.
  for (const s of [-1, 1]) {
    K.ball(c, -13, s * rad(-13) * 0.66, Z0 + 5, 2.7, (x, y, z, d) => (d < 0.4 ? P.pupil : d < 0.78 ? P.eyeHi : P.eye), true);
    c.set(21, s * 2.5, Z0 + 5, P.pupil);
  }
  // The sail down the crown.
  sailFin(c, { base: (s) => { const x = lerp(-18, 10, s); return [x, 0, Z0 + rad(x) * 0.88]; }, up: [0, 0, 1], shear: [-0.12, 0, 0], h: (s) => 4 + 10 * Math.sin(Math.PI * s) ** 0.8, n: 6, len: 28, thick: [0, -1, 0], seed: 4430 });
  // A thumb claw hooked off the back of the skull.
  hookClaw(c, curve((t) => [-21 - t * 11 + t * t * 2, 0, Z0 - 2 - t * t * 15], 20), 3.2, 4435);
  // Quills bound under the socket.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    quill(c, [Math.cos(a) * 3, Math.sin(a) * 3, Z0 - 15], [Math.cos(a) * 0.6, Math.sin(a) * 0.6, -1], [-Math.sin(a), Math.cos(a), 0], 9, 1.6, 4440 + i, i % 3 === 0);
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

/* --------------------------- the rare drops --------------------------- */

/**
 * Riverfang, his rare dagger: the longest tooth in his snout, its root sunk in dark red gum and gripped by a little
 * jaw of slate scale with a row of fangs of its own. A thread of river water runs down the tooth to a drop at the
 * point, and a fin of his sail stands on the back of the grip.
 */
export function sobekarFangVoxels(K) {
  const c = K.ctx();
  const G0 = -5, G1 = 8;
  K.rod(c, G0, G1, 2.1, (x, y, z) => slateHide(x, y, z, 4500));
  for (const z of [G0, G1]) K.rod(c, z, z, 2.6, (x, y, zz) => spineBone(x, y, zz, 4501));
  // Pommel: a knuckle of scute with an amber eye on each face.
  K.ball(c, 0, 0, G0 - 2.5, 3, (x, y, z) => scute(x, y, z, 4502));
  for (const y of [2.4, -2.4]) K.ball(c, 0, y, G0 - 2.5, 1.6, (x, yy, z, d) => (d < 0.45 ? P.eyeHi : P.eye), true);
  // The jaw that holds the tooth: two prongs of slate scale opening forward, gum between them.
  K.ball(c, 0, 0, G1 + 3.5, 4.6, (x, y, z) => J(hash3(x, y, z, 4503) > 0.55 ? P.gum : P.gumLo, x, y, z, 4504, 0.04), false, 0.8);
  for (const s of [-1, 1]) {
    tube(c, curve((t) => [s * (2.5 + t * 5.5 - t * t * 2.2), 0, G1 + 1 + t * 13], 15), (t) => lerp(2.9, 1.1, t), (t, d, x, y, z) => (t > 0.86 ? spineBone(x, y, z, 4505) : slateHide(x, y, z, 4506)), false, 0.8);
    for (let k = 0; k < 3; k++) fang(c, [s * (5.2 + k * 0.3), 0, G1 + 6 + k * 3], [-s, 0, 0.5], 2.6 - k * 0.3, 1, 4507 + k);
  }
  // The tooth itself: thick at the root, the least curve toward the edge side, smooth as a fish hook.
  const tooth = (t) => [1.6 * Math.sin(t * 1.5) - 0.4, 0, G1 + 6 + t * 37];
  const rT = (t) => lerp(4.3, 0.5, t ** 0.78);
  tube(c, curve(tooth, 39), rT, (t, d, x, y, z) => {
    if (t > 0.84) return J(P.toothHi, x, y, z, 4510, 0.015);
    if (t < 0.12) return J(P.toothLo, x, y, z, 4511, 0.03);
    const stain = hash3(x >> 1, y, z >> 2, 4512) < 0.12;
    return J(stain ? shade(P.tooth, 0.9) : d > 0.8 ? P.toothHi : P.tooth, x, y, z, 4513, 0.02);
  }, false, 0.78);
  // The water: a thread winding up both flats to a drop at the point.
  for (let i = 0; i <= 80; i++) {
    const t = 0.1 + (i / 80) * 0.78;
    const p = tooth(t);
    const off = Math.sin(t * 14) * rT(t) * 0.45;
    for (const s of [-1, 1]) {
      const yy = s > 0 ? Math.round(rT(t) * 0.78 * Math.sqrt(Math.max(0, 1 - (off / rT(t)) ** 2))) : -Math.round(rT(t) * 0.78 * Math.sqrt(Math.max(0, 1 - (off / rT(t)) ** 2))) - 1;
      c.set(p[0] + off, yy, p[2], i % 5 === 0 ? P.foam : P.waterHi, true);
    }
  }
  const tip = tooth(1);
  waterBead(K, c, tip[0] + 0.5, 0, tip[2] + 1.5, 1.7);
  // The fin of sail on the back of the grip.
  sailFin(c, { base: (s) => [-2, 0, lerp(G0 + 1, G1 - 1, s)], up: [-1, 0, 0], shear: [0, 0, -0.1], h: (s) => 2.5 + 4.5 * Math.sin(Math.PI * s) ** 0.8, n: 4, len: 11, thick: [0, -1, 0], spots: false, over: 1.6, r: 0.7, seed: 4520, glow: true });
  return c.done();
}

/**
 * The Sailcrest Aegis, his rare shield: the sail itself. Seven spines fan from a boss of black scute set with an
 * amber eye, the membrane between them flushed orange to red and barred in dark blue with an eyespot in every panel,
 * on a rim of slate scale set with fangs. Flat, face up on +y, as the other shields are.
 */
export function sailcrestAegisVoxels(K) {
  const c = K.ctx();
  const hub = [0, 17];
  const N = 7;
  const A0 = -Math.PI * 0.5 - 1.22, A1 = -Math.PI * 0.5 + 1.22;
  const reach = (a) => { const f = (a - A0) / (A1 - A0); return 31 + 9 * Math.sin(Math.PI * f) ** 0.8; };
  for (let z = -27; z <= 23; z++)
    for (let x = -30; x <= 29; x++) {
      const dx = x + 0.5 - hub[0];
      const dz = z + 0.5 - hub[1];
      const r = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      // The fan of the sail, and a short slate skirt under the hub so the whole thing reads as a shield.
      const inFan = a >= A0 - 0.06 && a <= A1 + 0.06;
      const f = (a - A0) / (A1 - A0);
      const fp = f * (N - 1);
      const fr = fp - Math.floor(fp);
      const R = reach(Math.max(A0, Math.min(A1, a))) * (1 - 0.07 * Math.sin(fr * Math.PI));
      const skirt = !inFan && r < 9.5;
      if (!(inFan && r <= R) && !skirt) continue;
      const u = r / R;
      const rim = inFan && u > 0.93;
      const h = skirt || r < 10 ? 4 : rim ? 4 : u > 0.8 ? 3 : 3 + (u < 0.45 ? 1 : 0);
      for (let y = 0; y < h; y++) c.set(x, y, z, shade(J(P.hideLo, x, y, z, 4600, 0.05), 0.75));
      let col;
      let lit = false;
      if (skirt || r < 10) col = slateHide(x, 4, z, 4601);
      else if (rim) col = slateHide(x, 4, z * 3, 4602);
      else {
        const uu = (r - 10) / (R * 0.93 - 10);
        col = sailCol(0.1 + uu * 0.8, x, 4, z, 4603);
        const panelW = (r * (A1 - A0)) / (N - 1);
        const d = Math.hypot((fr - 0.5) * panelW, r - (10 + (R * 0.93 - 10) * 0.56));
        if (d < 1.5) { col = J(P.sailSpot, x, 4, z, 4604, 0.02); lit = true; } else if (d < 2.7) col = J(P.sailBar, x, 4, z, 4605, 0.03);
        else lit = uu > 0.05 && uu < 0.9 && !(Math.abs(0.1 + uu * 0.8 - 0.4) < 0.055 || Math.abs(0.1 + uu * 0.8 - 0.7) < 0.045);
      }
      c.set(x, h, z, col, lit);
    }
  // The seven spines, standing proud of the membrane and past the rim.
  for (let j = 0; j < N; j++) {
    const a = lerp(A0, A1, j / (N - 1));
    const L = reach(a) + 3.5;
    tube(c, curve((t) => [hub[0] + Math.cos(a) * (6 + (L - 6) * t), 5.2 - t * 0.6, hub[1] + Math.sin(a) * (6 + (L - 6) * t)], L), (t) => lerp(1.9, 0.7, t), (t, d, x, y, z) => J(t > 0.86 ? P.boneHi : Math.floor(t * 24) % 6 === 0 ? P.boneLo : P.bone, x, y, z, 4610, 0.03));
  }
  // Fangs set along the rim between the spines, pointing out.
  for (let j = 0; j < N - 1; j++) for (const q of [0.3, 0.5, 0.7]) {
    const a = lerp(A0, A1, (j + q) / (N - 1));
    const R = reach(a) * (1 - 0.07 * Math.sin(q * Math.PI)) - 1;
    fang(c, [hub[0] + Math.cos(a) * R, 4.5, hub[1] + Math.sin(a) * R], [Math.cos(a), 0.05, Math.sin(a)], 4, 1.2, 4620 + j);
  }
  // The boss: lapped black scutes round an amber eye that burns.
  K.ball(c, hub[0], 4.5, hub[1] - 1, 8.2, (x, y, z, d) => scute(x, y, z, 4630), false, 1, 0.55);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    K.ball(c, hub[0] + Math.cos(a) * 7.4, 5.6, hub[1] - 1 + Math.sin(a) * 7.4, 1.7, (x, y, z) => J(P.scuteHi, x, y, z, 4631, 0.04), false, 1, 0.7);
  }
  K.ball(c, hub[0], 8, hub[1] - 1, 4.4, (x, y, z, d) => {
    const dx = Math.abs(x + 0.5 - hub[0]);
    if (dx < 0.9 && Math.abs(z + 0.5 - hub[1] + 1) < 3.4) return P.pupil;
    return d < 0.5 ? P.eyeHi : d < 0.85 ? P.eye : P.amberLo;
  }, true, 1, 0.75);
  // Two thumb claws hooked down from the hub, crossing under it.
  for (const s of [-1, 1]) hookClaw(c, curve((t) => [s * (8 + t * 9 - t * t * 13), 5, hub[1] - 1 + t * 12 - t * t * 2], 18), 2.4, 4640 + s);
  const r = c.done();
  r.oy += 2;
  return r;
}

export function sobekWeapons(K) {
  return {
    sobekhammer_twohand: () => sobekHammerTwo(K),
    sobeksword: () => sobekSword(K),
    sobekgreatsword: () => sobekGreatsword(K),
    sobekdual: () => sobekDual(K),
    sobekspear: () => sobekSpear(K),
    sobekscythe: () => sobekScythe(K),
    sobekstaff: () => sobekStaff(K),
    sobekwand: () => sobekWand(K),
    sobekshortbow: () => sobekShortbow(K),
    sobekbow: () => sobekBow(K),
    sobekcrossbow: () => sobekCrossbow(K),
    sobekarbow: () => sobekarBowVoxels(K),
    sobekarfangdagger: () => sobekarFangVoxels(K),
  };
}
