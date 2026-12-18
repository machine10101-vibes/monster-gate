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
  // A strand of sinew wound over the hide, sunk in its own shadow.
  K.rod(c, z0, z1, r, (x, y, z) => {
    const turn = (Math.atan2(y + 0.5, x + 0.5) * 3) / Math.PI;
    const a = (((Math.round(z + turn - z0) % 6) + 6) % 6);
    if (a === 0) return J(P.bellyLo, x, y, z, seed + 5, 0.03);
    return slateHide(x, y, z, seed);
  });
  for (const z of [z0, z1]) K.rod(c, z, z, r + 0.45, (x, y, zz) => spineBone(x, y, zz, seed + 3));
  for (const z of [z0 + 1, z1 - 1]) K.rod(c, z, z, r + 0.1, (x, y, zz) => scute(x, y, zz, seed + 4));
}

/** A small amber eye bead, lit. */
function eyeBead(K, c, x, y, z, r = 1.5) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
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
    // Horn-pale where it leaves the knuckle, black through the hook with raised growth rings, translucent at the point.
    if (t > 0.94) return J(P.toothLo, x, y, z, seed, 0.02);
    if (t > 0.82) return J(mix(P.claw, P.clawHi, (t - 0.82) / 0.12), x, y, z, seed, 0.025);
    if (t < 0.07) return J(P.boneLo, x, y, z, seed + 1, 0.04);
    if (t < 0.16) return J(mix(P.boneLo, P.claw, (t - 0.07) / 0.09), x, y, z, seed + 1, 0.03);
    const ring = Math.floor(t * 24) % 4 === 0;
    return J(ring ? shade(P.clawHi, 0.72) : d < 0.5 ? P.clawLo : P.claw, x, y, z, seed + 2, 0.025);
  }, false, flat);
}

/**
 * A great claw ground to a blade along its inner curve. path(t) is its centre line in the x-z plane, rad(t) its
 * half-width, inward(t) the unit [x, z] toward the cutting edge. Black horn with raised growth rings, a ridge of
 * dull scute down the back and a honed pale edge.
 */
export function clawBlade(c, path, len, rad, inward, seed = 4085, flat = 0.5) {
  tube(c, curve(path, len), rad, (t, d, x, y, z) => {
    const p = path(t);
    const n = inward(t);
    const R = rad(t);
    const e = ((x + 0.5 - p[0]) * n[0] + (z + 0.5 - p[2]) * n[1]) / Math.max(1, R);
    if (t > 0.95) return J(P.toothLo, x, y, z, seed, 0.02);
    if (t < 0.06) return J(P.boneLo, x, y, z, seed + 1, 0.04);
    if (e > 0.7) return J(P.boneHi, x, y, z, seed + 2, 0.02);
    if (e > 0.42) return J(mix(P.clawHi, P.bone, (e - 0.42) / 0.28 * 0.6), x, y, z, seed + 3, 0.025);
    if (t < 0.14) return J(mix(P.boneLo, P.claw, (t - 0.06) / 0.08), x, y, z, seed + 1, 0.03);
    if (e < -0.62) return scute(x, y, z, seed + 4);
    const ring = Math.floor(t * 30) % 4 === 0;
    return J(ring ? shade(P.clawHi, 0.7) : t > 0.82 ? mix(P.claw, P.clawHi, (t - 0.82) / 0.13 * 0.7) : P.claw, x, y, z, seed + 5, 0.025);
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
      else col = f > 0.86 ? J(P.quillTip, ix, iy, iz, seed, 0.03) : shaft ? (bar ? P.quillLo : P.quillHi) : bar ? J(P.quillBar, ix, iy, iz, seed + 1, 0.03) : J(Math.abs(q) > ww - 0.7 ? P.quillHi : f < 0.3 ? P.quillLo : P.quill, ix, iy, iz, seed + 2, 0.04);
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
  const upAt = typeof o.up === 'function' ? (s) => norm(o.up(s)) : ((u) => () => u)(norm(o.up));
  const steps = Math.ceil(len * 2);
  const panel = len / Math.max(1, n - 1);
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const b = base(s);
    const up = upAt(s);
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
    const up = upAt(s);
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
  if (fuller && u < 0.34 && (top || bot) && t > 0.04 && t < 0.74) {
    const k = ((z % 9) + 9) % 9;
    // A channel of banded slate hide let into the flat, an amber stud in the middle of every other band.
    if (o.studs && k === 5 && u < 0.14 && (((Math.floor(z / 9) % 2) + 2) % 2 === 0)) return { c: P.eye, g: true };
    if (u > 0.26) return J(P.scuteLo, x, y, z, seed + 3, 0.03);
    return k < 2 ? J(P.band, x, y, z, seed + 3, 0.04) : J(k === 2 ? P.hideHi : k === 8 ? P.hideLo : P.hide, x, y, z, seed + 4, 0.035);
  }
  const col = spineBone(x, y, z, seed + 5);
  return top || bot ? col : shade(col, 0.88);
}

/* ------------------------------- swords ------------------------------- */

/** Gharial Sabre: a long narrow blade of sail spine with a row of river fangs down its edge, a hooked claw for a guard. */
function sobekSword(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1, 4200);
  K.ball(c, 0, 0, -8, 3, (x, y, z) => spineBone(x, y, z, 4201));
  for (const y of [2.7, -2.7]) eyeBead(K, c, 0, y, -8, 1.3);
  fang(c, [0, 0, -10], [0.2, 0, -1], 6, 1.7, 4202);
  K.rod(c, 10, 13, 3.4, (x, y, z) => scute(x, y, z, 4203));
  // The guard: one thumb claw hooking forward under the edge, a short spur behind.
  hookClaw(c, curve((t) => [3 + t * 9 - t * t * 2.5, 0, 11.5 + t * t * 14], 18), 2.6, 4204);
  hookClaw(c, curve((t) => [-3 - t * 6, 0, 11.5 - t * t * 5], 9), 1.9, 4205);
  for (const y of [3.2, -3.2]) eyeGem(c, [0, y, 11.5], 2.5, P.eye, P.pupil, P.clawHi);
  const z0 = 14, z1 = 96;
  const right = (t) => 5 * (1 - t ** 3) + 0.4;
  const left = (t) => 3 * (1 - t ** 1.6) + 0.4;
  const bend = (t) => -6 * t * t;
  sweep(c, { z0, z1, right, left, bend, thick: (t) => Math.round(lerp(5, 2, t)), paint: (p) => boneBlade(p, { seed: 4206, studs: true }) });
  // A gharial's jaw of fangs, long and short by turns, each raked a little toward the point.
  let k = 0;
  for (let z = z0 + 7; z <= z0 + 72; z += 5) {
    const t = (z - z0) / (z1 - z0);
    fang(c, [bend(t) + right(t) - 0.8, 0, z], [1, 0, 0.45], (k++ % 2 ? 3.4 : 5.6) * (1 - t * 0.35), 1.6, 4207 + z);
  }
  // A low fin of his sail down the back of the blade.
  const sz0 = z0 + 3, sz1 = z0 + 43;
  sailFin(c, {
    base: (s) => { const z = lerp(sz0, sz1, s); const t = (z - z0) / (z1 - z0); return [bend(t) - left(t) + 0.5, 0, z]; },
    up: [-1, 0, 0], shear: [0, 0, 0.18], h: (s) => 2.5 + 6.2 * Math.sin(Math.PI * s) ** 0.8, n: 5, len: sz1 - sz0, thick: [0, -1, 0], over: 2, r: 0.8, seed: 4210,
  });
  quill(c, [3, 0, 10], [0.7, 0, -1], [0, 1, 0], 10, 1.7, 4208);
  quill(c, [-3, 0, 10], [-0.6, 0, -1], [0, 1, 0], 8, 1.5, 4209, true);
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
  // The knuckle the claw grew from: black scute, an amber eye on each face, two fangs for a catch under the hook.
  K.ball(c, 0, 0, 11, 3.9, (x, y, z) => scute(x, y, z, 4253), false, 1, 0.72);
  K.rod(c, 9, 9, 2.6, (x, y, z) => spineBone(x, y, z, 4253));
  for (const y of [2.6, -2.6]) eyeGem(c, [0, y, 11], 2, P.eye, P.pupil, P.clawHi);
  fang(c, [3, 0, 11], [1, 0, 0.7], 4.4, 1.3, 4258);
  fang(c, [3, 0, 14.5], [1, 0, 0.9], 3, 1.1, 4259);
  // The claw: nearly straight for a hand's breadth, then it comes round like a gaff. Honed along the inside.
  const path = (t) => { const a = t * 2.15; return [-1.5 + 13 * (1 - Math.cos(a)), 0, 12 + 30 * t + 13 * Math.sin(a)]; };
  const tan = (t) => { const a = t * 2.15; const v = [13 * 2.15 * Math.sin(a), 30 + 13 * 2.15 * Math.cos(a)]; const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const rad = (t) => lerp(4.6, 0.55, t ** 0.85);
  clawBlade(c, path, 70, rad, (t) => { const v = tan(t); return [v[1], -v[0]]; }, 4254, 0.55);
  // A fin of sail on the back of the hook, as on the back that grew it.
  sailFin(c, {
    base: (s) => { const t = 0.06 + s * 0.5; const p = path(t); const v = tan(t); return [p[0] - v[1] * (rad(t) - 0.8), 0, p[2] + v[0] * (rad(t) - 0.8)]; },
    up: (s) => { const v = tan(0.06 + s * 0.5); return [-v[1], 0, v[0]]; },
    h: (s) => 2.5 + 6 * Math.sin(Math.PI * (0.1 + s * 0.9)) ** 0.8, n: 5, len: 30, thick: [0, -1, 0], over: 2, r: 0.75, seed: 4260,
  });
  for (const s of [-1, 1]) quill(c, [s * 2, 0, 9], [s * 0.9, 0, -0.5], [0, 1, 0], 6, 1.3, 4255 + s, true);
  quill(c, [0, 2, 9], [0, 0.9, -0.5], [1, 0, 0], 5, 1.2, 4257, true);
  quill(c, [0, -2, 9], [0, -0.9, -0.6], [1, 0, 0], 6, 1.2, 4261);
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
  // The socket: a collar of black scute with an amber eye on each face and a crown of fangs clasping the head.
  K.rod(c, 98, 106, 3.4, (x, y, z) => scute(x, y, z, 4264));
  for (const z of [98, 106]) K.rod(c, z, z, 3.9, (x, y, zz) => spineBone(x, y, zz, 4264));
  for (const y of [3.4, -3.4]) eyeGem(c, [0, y, 102], 2.5, P.eye, P.pupil, P.clawHi);
  for (const y of [-1, 1]) for (const x of [-1.6, 1.6]) fang(c, [x, y * 2.6, 106], [x * 0.12, y * 0.1, 1], 7, 1.2, 4271);
  const z0 = 106, z1 = 156;
  const w = (t) => (t < 0.3 ? 2.6 + (t / 0.3) * 5 : 7.6 * (1 - ((t - 0.3) / 0.7) ** 1.5)) + 0.4;
  sweep(c, {
    z0, z1, right: w, left: w, thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => {
      const { ed, x, y, z, top, bot, u, t } = p;
      if (ed < 1.1) return J(P.toothHi, x, y, z, 4265, 0.02);
      if (ed < 2.2) return J(P.boneHi, x, y, z, 4266, 0.03);
      // A dark midrib, and a panel of banded slate hide let into each flat either side of it.
      if (u < 0.16 && (top || bot)) return J(t > 0.86 ? P.boneLo : P.scute, x, y, z, 4267, 0.03);
      if (u < 0.62 && ed > 3 && (top || bot) && t > 0.1 && t < 0.72) return slateHide(x, y, z, 4272);
      const col = spineBone(x, y, z, 4268);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  // Barbs: two fangs hooked back from under the head, as on a fish spear, and a lesser pair above them.
  for (const d of [-1, 1]) {
    tube(c, curve((t) => [d * (2.5 + t * 9), 0, 109 - t * t * 12], 15), (t) => lerp(2.1, 0.45, t ** 0.8), (t, q, x, y, z) => J(t > 0.7 ? P.toothHi : t < 0.15 ? P.toothLo : P.tooth, x, y, z, 4269, 0.025));
    tube(c, curve((t) => [d * (6 + t * 5), 0, 121 - t * t * 7], 9), (t) => lerp(1.5, 0.45, t ** 0.8), (t, q, x, y, z) => J(t > 0.6 ? P.toothHi : P.tooth, x, y, z, 4273, 0.025));
  }
  // A ruff of barred quills under the socket and a pennant of sail streaming below it.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    quill(c, [Math.cos(a) * 2.5, Math.sin(a) * 2.5, 97], [Math.cos(a) * 0.75, Math.sin(a) * 0.75, -1], [-Math.sin(a), Math.cos(a), 0], 10, 1.6, 4270 + i, i % 4 === 2);
  }
  sailFin(c, { base: (s) => [2.5, 0, lerp(90, 62, s)], up: [1, 0, -0.18], h: (s) => 10.5 * (1 - s * 0.62), n: 4, len: 28, thick: [0, -1, 0], over: 2, r: 0.75, seed: 4280 });
  return c.done();
}

/** Sailreaper: the River King's thumb claw crosswise on a spine-bone snath, a fan of sail membrane behind the hook. */
function sobekScythe(K) {
  const c = K.ctx();
  boneHaft(K, c, -14, 94, 2.1, 4290, 0);
  hideGrip(K, c, -10, 20, 2.3, 4291);
  hideGrip(K, c, 42, 52, 2.3, 4292);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => scute(x, y, z, 4293));
  fang(c, [0, 0, -17], [0, 0, -1], 5, 1.5, 4308);
  K.rod(c, 84, 95, 3.6, (x, y, z) => scute(x, y, z, 4294));
  for (const z of [84, 95]) K.rod(c, z, z, 4.1, (x, y, zz) => spineBone(x, y, zz, 4294));
  for (const y of [3.6, -3.6]) eyeGem(c, [0, y, 89.5], 3, P.eye, P.pupil, P.clawHi);
  // The claw: thick at the knuckle, sweeping out and down to a gaff point, honed along the inside of the hook.
  const A0 = -1.05, TURN = -1.9, LEN = 60;
  const pts = arcPath(-1, 94, A0, TURN, LEN);
  const path = (t) => pts[Math.max(0, Math.min(pts.length - 1, Math.round(t * (pts.length - 1))))];
  const rad = (t) => lerp(6.4, 0.6, t ** 0.8);
  const out = (t) => { const a = A0 + TURN * t; return [Math.cos(a), -Math.sin(a)]; };
  clawBlade(c, path, LEN, rad, (t) => { const o = out(t); return [-o[0], -o[1]]; }, 4295, 0.42);
  // His sail along the back of the claw, standing off it between bone spines.
  sailFin(c, {
    base: (s) => { const t = 0.05 + s * 0.6; const p = path(t); const o = out(t); return [p[0] + o[0] * (rad(t) - 1), 0, p[2] + o[1] * (rad(t) - 1)]; },
    up: (s) => { const o = out(0.05 + s * 0.6); return [o[0], 0, o[1]]; },
    h: (s) => 3 + 5.5 * Math.sin(Math.PI * (0.05 + s * 0.95)) ** 0.8, n: 6, len: 38, thick: [0, -1, 0], over: 1.6, r: 0.8, seed: 4300,
  });
  // A row of fangs under the knuckle, on the cutting side.
  for (let i = 0; i < 3; i++) fang(c, [-3 - i * 0.4, 0, 86 + i * 3.4], [-1, 0, -0.5], 4.6 - i * 0.7, 1.3, 4309 + i);
  quill(c, [0, 2.5, 83], [0, 0.5, -1], [1, 0, 0], 10, 1.7, 4305);
  quill(c, [0, -2.5, 83], [0, -0.5, -1], [1, 0, 0], 9, 1.6, 4306);
  quill(c, [2.5, 0, 83], [0.5, 0, -1], [0, 1, 0], 8, 1.5, 4307, true);
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/** Floodcaller Staff: the head a crook of spine bone with a little sail on its back, curled round a bead of river water. */
function sobekStaff(K) {
  const c = K.ctx();
  boneHaft(K, c, -14, 92, 2, 4310, 30);
  hideGrip(K, c, -6, 26, 2.3, 4311);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => scute(x, y, z, 4312));
  K.rod(c, 86, 93, 3.2, (x, y, z) => scute(x, y, z, 4313));
  for (const z of [86, 93]) K.rod(c, z, z, 3.7, (x, y, zz) => spineBone(x, y, zz, 4313));
  for (const y of [3.2, -3.2]) eyeGem(c, [0, y, 89.5], 2.4, P.eye, P.pupil, P.clawHi);
  for (let i = 0; i <= 200; i++) {
    const z = 56 + (i / 200) * 29;
    const a = (z - 56) * 0.55;
    c.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, z, i % 11 === 0 ? P.foam : i % 3 ? P.waterHi : P.water, true);
  }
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
  quill(c, [3, 0, 86], [0.35, 0, -1], [0, 1, 0], 11, 1.8, 4326);
  quill(c, [-3, 0, 86], [-0.35, 0, -1], [0, 1, 0], 9, 1.6, 4327, true);
  return c.done();
}

/** Brinetooth Wand: one river fang on a grip of banded hide, a drop of water at its point. */
function sobekWand(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 15, 1.9, 4330);
  K.ball(c, 0, 0, -7, 2.4, (x, y, z) => scute(x, y, z, 4331));
  for (const y of [2.2, -2.2]) eyeBead(K, c, 0, y, -7, 1.2);
  // A gum of dark red where the root of the fang is set, and three black claws clasping it like a talon.
  K.rod(c, 15, 16, 2.7, (x, y, z) => scute(x, y, z, 4331));
  K.ball(c, 0, 0, 18.5, 2.9, (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 4332) > 0.55 ? P.gum : P.gumLo, x, y, z, 4333, 0.03));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    tube(c, curve((t) => { const r = 2.6 + Math.sin(t * Math.PI) * 1.5 - t * 1.1; return [Math.cos(a) * r, Math.sin(a) * r, 15 + t * 11]; }, 13), (t) => lerp(1.05, 0.5, t), (t, d, x, y, z) => J(t > 0.86 ? P.clawHi : t < 0.12 ? P.scuteHi : Math.floor(t * 12) % 3 === 0 ? P.clawLo : P.claw, x, y, z, 4337 + i, 0.025));
  }
  const path = (t) => [Math.sin(t * 1.4) * 2.4, 0, 18 + t * 32];
  const rT = (t) => lerp(3, 0.55, t ** 0.8);
  tube(c, curve(path, 33), rT, (t, d, x, y, z) => J(t > 0.72 ? P.toothHi : t < 0.2 ? P.toothLo : P.tooth, x, y, z, 4334, 0.02));
  // A thread of river water winds up the fang to the drop it holds at its point.
  for (let i = 0; i <= 260; i++) {
    const t = 0.16 + (i / 260) * 0.8;
    const p = path(t);
    const R = rT(t) + 0.55;
    const a = t * 15;
    c.set(p[0] + Math.cos(a) * R, Math.sin(a) * R, p[2], i % 9 === 0 ? P.foam : i % 3 ? P.waterHi : P.water, true);
  }
  waterBead(K, c, 2.6, 0, 53, 2.9);
  for (const [x, y, z] of [[5.5, 1.5, 50], [-0.5, -2, 55.5], [4, -1.5, 57]]) c.set(x, y, z, P.waterHi, true);
  // Two small fins of sail at the collar, like the flights of a dart, and quills hanging under them.
  for (const d of [-1, 1]) sailFin(c, { base: (s) => [d * 1.6, 0, lerp(6, 14, s)], up: [d, 0, -0.3], h: (s) => 2.5 + 4.6 * Math.sin(Math.PI * (0.3 + s * 0.7)), n: 3, len: 8, spots: false, over: 1.4, r: 0.6, seed: 4340 + d });
  quill(c, [0, 2, 14], [0, 0.6, -1], [1, 0, 0], 8, 1.4, 4335);
  quill(c, [0, -2, 14], [0, -0.6, -1], [1, 0, 0], 7, 1.3, 4336, true);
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
        let n = 0;
        for (let k = 10; k <= 27; k += 3.4) quill(c, [0, dir * k, limbZ(k / L) + 2], [0, dir * (0.35 + (k - 10) * 0.02), 1], [1, 0, 0], 7 + Math.sin(((k - 10) / 17) * Math.PI) * 3.5, 1.7, 4342 + Math.round(k), n++ % 3 === 1);
        quill(c, [0, dir * 6.5, 1], [0, dir * 0.3, 1], [1, 0, 0], 6, 1.4, 4350, true);
        // Bindings of sinew where the limb leaves the riser, and a fang set in each.
        for (const y of [8, 9]) for (let x = -4; x <= 3; x++) for (let z = -6; z <= 4; z++) if (c.has(x, dir * y, z)) c.set(x, dir * y, z, J(y === 8 ? P.belly : P.bellyLo, x, y, z, 4351, 0.03));
        fang(c, [0, dir * 8.5, limbZ(8.5 / L) + 2], [0, dir * 0.2, 1], 4, 1.1, 4352);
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
  const SPAN = 25;
  const prodZ = (a) => 60 - 10 * a ** 1.5 + (a > 0.8 ? ((a - 0.8) / 0.2) * 7 : 0);
  return crossbowShape(K, {
    span: SPAN,
    stock: (x, y, z, pistol) => (pistol ? slateHide(x, y, z, 4380) : y < -1 ? bellyHide(x, y, z, 4381) : y >= 2 && z < 20 ? scute(x, y, z, 4379) : slateHide(x, y, z, 4382)),
    prod: (a) => ({ z: prodZ(a), th: a < 0.2 ? 7 : a < 0.6 ? 6 : a < 0.85 ? 4 : 3 }),
    // The prod: two sickle claws lashed tip-out, black with raised rings, honed pale along the front.
    prodPaint: ({ a, x, y, z, q }) => {
      if (a > 0.93) return J(P.toothLo, x, y, z, 4383, 0.02);
      if (a < 0.13) return spineBone(x, y, z, 4384);
      if (a < 0.17) return J(P.belly, x, y, z, 4384, 0.03);
      if (q === 2) return J(a > 0.8 ? P.boneHi : P.clawHi, x, y, z, 4385, 0.025);
      return J(Math.floor(a * 24) % 4 === 0 ? shade(P.clawHi, 0.72) : P.claw, x, y, z, 4386, 0.025);
    },
    stringCol: P.bellyHi,
    rail: (c) => {
      for (let z = 22; z <= 54; z++) for (const x of [-1, 0]) c.set(x, 3, z, z % 8 === 0 ? P.boneHi : spineBone(x, 3, z, 4387));
    },
    decor: (c) => {
      // The head of the stock is his snout: slate above, pale below, the mouth a dark seam with gum behind the fangs.
      const C = [-0.5 + 0.5, -0.4, 62], RX = 6.2, RY = 3.8, RZ = 10;
      for (let x = -7; x <= 6; x++) for (let y = -5; y <= 4; y++) for (let z = 51; z <= 73; z++) {
        const zz = (z + 0.5 - C[2]) / RZ;
        // Narrow through the middle of the snout, a bulb at its end.
        const pinch = 1 - 0.22 * Math.sin(Math.max(0, Math.min(1, (zz + 0.2) / 0.9)) * Math.PI) + (zz > 0.55 ? 0.12 : 0);
        const d = Math.hypot((x + 0.5 - C[0]) / (RX * pinch), (y + 0.5 - C[1]) / RY, zz);
        if (d > 1) continue;
        let col;
        if (y === -1 && d > 0.62) col = J(P.gumLo, x, y, z, 4388, 0.03);
        else if (y < -1) col = bellyHide(x, y, z, 4388);
        else if (y >= 2 && Math.abs(x + 0.5) < 2.2) col = scute(x, y, z, 4389);
        else col = slateHide(x, y, z, 4389);
        c.set(x, y, z, col);
      }
      for (const x of [-3, 2]) { c.set(x, 3, 70, P.pupil); c.set(x, 3, 69, P.scuteLo); }
      // Fangs down both jaws, meshing; longer at the bulb of the snout.
      for (let z = 54; z <= 70; z += 4) for (const s of [-1, 1]) {
        const w = z > 64 ? 5.2 : 4.4;
        fang(c, [s * w - 0.5, -0.5, z], [s * 0.45, -1, 0.1], z > 64 ? 4.4 : 3.4, 1.1, 4390 + z);
        fang(c, [s * w - 0.5, -2.2, z + 2], [s * 0.5, 1, 0.1], 2.6, 1, 4391 + z);
      }
      for (let z = 26; z <= 48; z += 6) for (const s of [-1, 1]) fang(c, [s * 2.4 - 0.5, -1, z], [s * 0.35, -1, 0.1], 3, 1.1, 4392 + z);
      // An amber eye each side of the skull behind the snout, and one over the trigger.
      for (const x of [3.6, -3.6]) K.ball(c, x, 1.2, 50, 2.3, (xx, yy, zz, d) => (d < 0.4 ? P.pupil : d < 0.75 ? P.eyeHi : P.eye), true);
      for (const x of [2.6, -2.6]) K.ball(c, x, 1.4, 14, 2.1, (xx, yy, zz, d) => (d < 0.4 ? P.pupil : d < 0.75 ? P.eyeHi : P.eye), true);
      // A web of his sail under each arm of the prod, stretched back to the stock on three spines.
      for (const s of [-1, 1]) {
        const X1 = SPAN * 0.84;
        const tipZ = prodZ(0.84) - 2;
        for (let xi = 3; xi <= X1; xi += 0.5) {
          const a = xi / SPAN;
          const f = (xi - 3) / (X1 - 3);
          const fr = (f * 3) % 1;
          const front = prodZ(a) - 2;
          const back = 38 + (tipZ - 38) * f ** 1.5 + 2.2 * Math.sin(fr * Math.PI) * (1 - f);
          for (let z = back; z <= front; z += 0.5) {
            const u = (front - z) / Math.max(1, front - (38 + (tipZ - 38) * f ** 1.5));
            const x = s > 0 ? xi : -xi - 1;
            c.set(x, -2, z, sailCol(0.06 + u * 0.9, Math.round(x), -2, Math.round(z), 4393));
            c.set(x, -3, z, shade(sailCol(0.06 + u * 0.9, Math.round(x), -3, Math.round(z), 4393), 0.9));
          }
        }
        for (const f of [0.02, 0.36, 0.68, 0.98]) {
          const xi = 3 + (X1 - 3) * f;
          const front = prodZ(xi / SPAN) - 1;
          const back = 38 + (tipZ - 38) * f ** 1.5 - 1.5;
          for (let z = back; z <= front; z += 0.5) for (const y of [-2, -3]) c.set(s > 0 ? xi : -xi - 1, y, z, J(z < back + 2 ? P.boneHi : P.bone, Math.round(xi), y, Math.round(z), 4394, 0.03));
        }
      }
      // The sail on the back of the stock and a cap of scute on the butt.
      sailFin(c, { base: (s) => [0, 2.5, lerp(-9, 11, s)], up: [0, 1, -0.12], h: (s) => 3.5 + 7 * Math.sin(Math.PI * s) ** 0.8, n: 4, len: 20, thick: [-1, 0, 0], over: 2, r: 0.75, seed: 4395 });
      K.rod(c, -13, -11, 3.6, (x, y, z) => scute(x, y, z, 4396));
      K.rod(c, -10, -10, 3.2, (x, y, z) => spineBone(x, y, z, 4396));
      quill(c, [2, 0, -12], [0.3, 0, -1], [0, 1, 0], 9, 1.6, 4397);
      quill(c, [-2, 0, -12], [-0.3, 0, -1], [0, 1, 0], 8, 1.5, 4398, true);
    },
  });
}

/* ------------------------------ the maul ------------------------------ */

/**
 * The River King's snout as a hammer head, crosswise at height Z0 and scaled by k: broad at the back of the skull
 * (-x), narrowing to the snout (+x) with a bulb at its end. Fangs along the jaw, an amber eye on each cheek, the sail
 * on the crown and a thumb claw hooked off the back.
 */
export function snoutHead(K, c, Z0, k = 1, seed = 4405) {
  const X0 = -22 * k, X1 = 23 * k;
  const rad = (x) => {
    const t = (x - X0) / (X1 - X0);
    return (13.5 - t * 6.5 + (t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) * 2.2 : 0) - (t < 0.08 ? (0.08 - t) * 40 : 0)) * k;
  };
  const top = Math.ceil(14 * k);
  for (let x = Math.floor(X0); x <= Math.ceil(X1); x++) {
    const R = rad(x + 0.5);
    if (R <= 0.5) continue;
    for (let y = -Math.ceil(R); y <= Math.ceil(R); y++)
      for (let z = Z0 - top; z <= Z0 + top; z++) {
        const dy = (y + 0.5) / (R * 0.78);
        const dz = (z + 0.5 - Z0) / (R * 0.92);
        const d = Math.hypot(dy, dz);
        if (d > 1) continue;
        const up = z + 0.5 - Z0;
        // The mouth: a dark seam low on each side, gums behind the fangs.
        const seam = Math.abs(up + R * 0.28) < 0.8 && d > 0.7;
        let col;
        if (seam) col = J(P.gumLo, x, y, z, seed, 0.04);
        else if (up < -R * 0.28) col = bellyHide(x, y, z, seed + 1);
        else if (d > 0.82 && up > R * 0.55) col = scute(x, y, z, seed + 2);
        else col = slateHide(z, y, x, seed + 3);
        c.set(x, y, z, col);
      }
  }
  // Fangs along both sides of the jaw, alternately from above and below so they mesh.
  for (let x = X0 + 8 * k; x <= X1 - 3 * k; x += 4) {
    const R = rad(x);
    for (const s of [-1, 1]) {
      const yy = s * R * 0.74;
      fang(c, [x, yy, Z0 - R * 0.22], [0, s * 0.35, -1], 4.6 * Math.sqrt(k), 1.4, seed + 5 + Math.round(x));
      fang(c, [x + 2, yy, Z0 - R * 0.36], [0, s * 0.35, 1], 3.4 * Math.sqrt(k), 1.2, seed + 15 + Math.round(x));
    }
  }
  // Amber eyes high on each cheek under a brow of scute, nostrils at the end of the snout.
  const ex = X0 + 9 * k;
  for (const s of [-1, 1]) {
    K.ball(c, ex, s * rad(ex) * 0.66, Z0 + 5 * k, Math.max(2.1, 2.7 * k), (x, y, z, d) => (d < 0.4 ? P.pupil : d < 0.78 ? P.eyeHi : P.eye), true);
    for (let x = ex - 3; x <= ex + 3; x++) c.set(x, s * rad(ex) * 0.7 + (s > 0 ? 0 : -1), Z0 + 5 * k + Math.max(2.1, 2.7 * k) + 0.6, scute(Math.round(x), 0, 0, seed + 30));
    c.set(X1 - 2, s * 2.5 * k, Z0 + 5 * k, P.pupil);
  }
  // The sail down the crown.
  const s0 = X0 + 4 * k, s1 = X0 + 32 * k;
  sailFin(c, { base: (s) => { const x = lerp(s0, s1, s); return [x, 0, Z0 + rad(x) * 0.88]; }, up: [0, 0, 1], shear: [-0.12, 0, 0], h: (s) => (4 + 10 * Math.sin(Math.PI * s) ** 0.8) * Math.max(k, 0.8), n: k < 0.9 ? 4 : 6, len: s1 - s0, thick: [0, -1, 0], seed: seed + 25 });
  // A thumb claw hooked off the back of the skull.
  hookClaw(c, curve((t) => [X0 + 1 - t * 11 * k + t * t * 2 * k, 0, Z0 - 2 * k - t * t * 15 * k], 20 * k), 3.2 * Math.sqrt(k), seed + 30);
}

/**
 * Snoutbreaker Maul, two-handed: the River King's whole snout carved from spine bone and bound in his hide, set
 * crosswise on a long haft.
 */
function sobekHammerTwo(K) {
  const c = K.ctx();
  K.rod(c, -10, 70, 2.3, (x, y, z) => spineBone(x, y, z, 4400));
  hideGrip(K, c, -8, 36, 2.8, 4401);
  for (let z = 40; z <= 68; z += 7) K.rod(c, z, z + 1, 2.8, (x, y, zz) => scute(x, y, zz, 4402));
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => scute(x, y, z, 4403));
  fang(c, [0, 0, -13], [0, 0, -1], 6, 1.7, 4404);
  const Z0 = 84;
  snoutHead(K, c, Z0, 1, 4405);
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
  hideGrip(K, c, G0, G1, 2.1, 4500);
  // Pommel: a knuckle of scute with an amber eye on each face and a small thumb claw hooked back from it.
  K.ball(c, 0, 0, G0 - 2.5, 3, (x, y, z) => scute(x, y, z, 4502));
  for (const y of [2.4, -2.4]) K.ball(c, 0, y, G0 - 2.5, 1.6, (x, yy, z, d) => (d < 0.45 ? P.eyeHi : P.eye), true);
  hookClaw(c, curve((t) => [-1.5 - t * 4.5 + t * t * 1.5, 0, G0 - 4 - t * 3 + t * t * 6], 8), 1.6, 4530, 0.8);
  // The guard is his own jaws thrown wide: a snout to each side, slate above and pale below, fanged, an eye at the hinge.
  K.ball(c, 0, 0, G1 + 3.5, 4.4, (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 4503) > 0.55 ? P.gum : P.gumLo, x, y, z, 4504, 0.03), false, 0.8, 0.85);
  for (const s of [-1, 1]) {
    const jaw = (t) => [s * (2 + t * 9.5), 0, G1 + 2.5 + t * 3.5 + Math.sin(t * Math.PI) * 1.2];
    tube(c, curve(jaw, 11), (t) => lerp(2.9, 1.5, t) + (t > 0.8 ? Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.7 : 0), (t, d, x, y, z) => {
      const p = jaw(t);
      if (z + 0.5 > p[2] + 0.9) return bellyHide(x, y, z, 4505);
      if (z + 0.5 < p[2] - 1.2) return scute(x, y, z, 4506);
      return slateHide(z, y, x, 4506);
    }, false, 0.85);
    for (let k = 0; k < 4; k++) fang(c, [s * (4 + k * 2.2), 0, G1 + 5.2 + k * 0.8], [s * 0.25, 0, 1], 3.4 - k * 0.35, 1.05, 4507 + k);
    for (const y of [2.2, -2.2]) K.ball(c, s * 3.6, y, G1 + 2.6, 1.3, (x, yy, z, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
    c.set(s > 0 ? 11 : -12, 1, G1 + 6, P.pupil);
    c.set(s > 0 ? 11 : -12, -2, G1 + 6, P.pupil);
  }
  // The tooth itself: thick at the root, bellied toward the edge and swept back at the point like a sabre fang.
  const tooth = (t) => [2.6 * Math.sin(t * Math.PI * 0.92) - 1.6 * t - 0.2, 0, G1 + 6 + t * 37];
  const rT = (t) => lerp(5.2, 0.55, t ** 0.85);
  tube(c, curve(tooth, 40), rT, (t, d, x, y, z) => {
    const p = tooth(t);
    const R = rT(t);
    const e = (x + 0.5 - p[0]) / R;
    // River water runs in a channel down each flat, with a little branch toward the edge every few voxels.
    if (t > 0.1 && t < 0.9 && d > 0.5 && (Math.abs(x + 0.5 - p[0]) < 0.6 || (z % 7 === 0 && e > 0 && e < 0.5 && t < 0.7))) return { c: z % 7 === 3 ? P.foam : P.waterHi, g: true };
    if (t > 0.9) return J(P.toothHi, x, y, z, 4510, 0.015);
    if (t < 0.1) return J(mix(P.gum, P.toothLo, t / 0.1), x, y, z, 4511, 0.03);
    if (e > 0.5) return J(P.toothHi, x, y, z, 4512, 0.015);
    if (e < -0.55) return J(t < 0.4 ? P.toothLo : shade(P.tooth, 0.9), x, y, z, 4513, 0.02);
    return J(t < 0.22 ? mix(P.toothLo, P.tooth, (t - 0.1) / 0.12) : P.tooth, x, y, z, 4514, 0.02);
  }, false, 0.62);
  const tip = tooth(1);
  waterBead(K, c, tip[0] + 0.3, 0, tip[2] + 1.4, 1.8);
  for (const [x, y, z] of [[tip[0] + 3, 1, tip[2] - 2], [tip[0] - 2.5, -2, tip[2] - 4]]) c.set(x, y, z, P.waterHi, true);
  // A crest of his sail along the back of the tooth, lit from within.
  sailFin(c, {
    base: (s) => { const t = 0.04 + s * 0.46; const p = tooth(t); return [p[0] - rT(t) + 0.8, 0, p[2]]; },
    up: [-1, 0, 0.18], h: (s) => 2.5 + 6 * Math.sin(Math.PI * (0.12 + s * 0.88)) ** 0.8, n: 4, len: 18, thick: [0, -1, 0], over: 1.8, r: 0.75, seed: 4520, glow: true,
  });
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
