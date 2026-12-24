import * as THREE from 'three';
import { forge, lit, met, tone, blend, lerp, prof, horn } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';
import { meshGear } from './humanoid.js';
import { gearMaterial } from './gearMesh.js';
import { PIT as P, HORN, burn, mark, noise } from './forgedPit.js';
import { TOMB as T, feather, sign } from './forgedTomb.js';

/**
 * Catalog, bag, Exchange and ground models of what the Hellmaw and the Tomb of Riddles leave behind, in the fine grain
 * of the weapons made from them: a branded square of hellhide, a Ravager's claw, a length of the Pit Tyrant's horn; a
 * roll of written grave linen, a jackal's fang capped in gold, a plume from the wing of the Great Sphinx.
 *
 * Sculpted standing (x across, z up, front at -y), stood on the ground and about a metre and a quarter high, as the
 * other materials are.
 */

let mat = null;
/** Meshes a sculpt with its foot on the ground, `tall` metres high (or wide, whichever is more). */
export function stood(r, tall = 1.25) {
  const { sx, sy, sz } = r.M, size = tall / Math.max(sx, sz);
  const g = meshGear({ ...r, ox: sx / 2, oy: sy / 2, oz: 1 }, (mat ||= gearMaterial()), size);
  g.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.material.toneMapped = false; });
  g.rotation.x = -Math.PI / 2;
  const out = new THREE.Group();
  out.add(g);
  return out;
}

/** Blood-red hide, cut square and hung by its corners, the brand of the pit burnt through it. */
function hellhide() {
  const f = forge({ K: 1.7, x: 22, y: 8, z: [-2, 40] });
  f.fill(-20, -7, 0, 20, 7, 38, (x, y, z) => {
    const ax = Math.abs(x), v = z / 36;
    // Drawn in at the sides between four pegged corners, sagging a little.
    const w = 16.4 - Math.sin(v * Math.PI) * 2.6 + (noise(0, 0, z, 2.2, 21) - 0.5) * 1.1, top = 36.4 - (1 - (ax / 16) ** 2) * 2.2, foot = 1.4 + (1 - (ax / 16) ** 2) * 2.6 + noise(x, 0, 0, 2, 22);
    const s = Math.sin(x * 0.32 + z * 0.1) * 1.3 + Math.sin(z * 0.3) * 0.7;
    if (ax > w || z > top || z < foot || Math.abs(y - s) > 1) return null;
    const edge = Math.min(w - ax, top - z, z - foot);
    if (y > s + 0.2) return tone(0xb47a62, 0.9 + noise(x, 0, z, 1.4, 23) * 0.2);
    if (mark(x, z - 19, 6.2)) return burn(0.62 - Math.hypot(x, z - 19) * 0.03);
    if (mark(x * 1.08, (z - 19) * 1.08, 6.2) || mark(x * 0.92, (z - 19) * 0.92, 6.2)) return P.brand;
    if (edge < 1) return P.brand;
    if (Math.abs(ax - 12.4) < 1.5 && Math.abs(Math.abs(z - 19) - 12) < 1.5) return P.brand;
    const n = noise(x, 0, z, 2.6, 24);
    return Math.abs(wrapT(x + z * 0.6 + Math.sin(z * 0.4) * 2, 13) - 6.5) < 0.4 && n > 0.4 ? P.hideHi : n > 0.72 ? blend(P.hide, P.hideHi, 0.4) : n < 0.2 ? P.hideLo : P.hide;
  });
  for (const k of [-1, 1]) for (const z of [3.4, 35]) f.orb(k * 14.8, 0, z, 1.8, 3, 1.8, (dx, dy, dz) => met(dx + dz < -0.2 ? P.ironHi : P.iron));
  return stood(f.done(), 1.15);
}

/** One black hooked claw, still in its cuticle of red hide, warm at the root. */
function ravagerclaw() {
  const f = forge({ K: 2, x: [-14, 22], y: 8, z: [-2, 44] });
  f.tube([[4, 0, 5], [9, 0, 14], [10, 0, 26], [4, 0, 36], [-8, 0, 41]], prof([0, 5.6], [0.3, 5], [0.7, 3], [1, 0.4]), (t, q, x, y, z, side) => {
    const h = t < 0.26 ? burn(1 - t * 3.4) : null;
    if (h && Math.abs(Math.sin(side * 0.6 + t * 30)) < 0.24) return h;
    return tone(t < 0.3 ? blend(P.hornLo, P.horn, t / 0.3) : t < 0.8 ? blend(P.horn, P.hornHi, (t - 0.3) / 0.5) : blend(P.hornHi, P.hornTip, (t - 0.8) / 0.2), wrapT(t * 13, 1) < 0.14 ? 0.72 : 1.06);
  }, { flat: 0.78 });
  f.tube([[-1, 0, 1.6], [3.4, 0, 4], [6.4, 0, 8.6]], [6.8, 6.2], (t, q, x, y, z) => (t > 0.86 ? P.hideLo : noise(x, y, z, 1.8, 25) > 0.66 ? P.hideHi : P.hide), { flat: 0.86 });
  f.orb(-1.6, 0, 1.8, 5.6, 5, 3.6, (dx, dy, dz) => (Math.hypot(dx, dy) < 0.4 ? P.bone : P.hideLo));
  return stood(f.done(), 1.25);
}

/** A length of ridged black horn, broken off, hellfire burning up the core of it. */
function tyranthorn() {
  const f = forge({ K: 1.8, x: [-14, 24], y: 10, z: [-2, 50] });
  const skin = HORN(13, 0.7);
  f.tube([[-3, 0, 6], [6, 0, 14], [12, 0, 27], [6, 0, 40], [-5, 0, 47]], prof([0, 8], [0.5, 5.4], [1, 0.6]), skin);
  // The broken end: a splintered ring with the fire showing in it.
  f.orb(-4, 0, 5, 8.6, 8, 4.6, (dx, dy, dz, x, y, z) => { const r = Math.hypot(dx, dy); return dz > 0.5 ? null : r < 0.62 ? burn(1.1 - r) : z < 1.4 + noise(x, y, 0, 1.6, 26) * 2.4 ? null : P.hornLo; });
  for (const [a, l] of [[0.3, 5], [1.5, 7], [2.7, 5.4], [3.9, 7.4], [5.1, 6]]) f.tube([[-4 + Math.cos(a) * 6.6, Math.sin(a) * 6.4, 5], [-5 + Math.cos(a) * 7, Math.sin(a) * 6.8, 5 - l * 0.7]], [1.7, 0.4], (t) => blend(P.horn, P.hornHi, t), { curve: false });
  return stood(f.done(), 1.3);
}

/** A roll of tomb bandage standing on its end, its loose tail written on from top to bottom. */
function gravelinen() {
  const f = forge({ K: 1.8, x: [-12, 26], y: 12, z: [-1, 34] });
  f.lathe(1, 29, (z) => 9.6 + Math.sin(z * 1.1) * 0.24, (z, ang, q) => {
    if (z > 27.8) return wrapT(q * 6 + ang / 6.283, 1) < 0.34 ? T.linenLo : T.linen;
    if (Math.abs(z - 15) < 1.6) return Math.abs(z - 15) > 1.1 ? T.carnLo : T.carn;
    const k = Math.floor(wrapT(ang * 9.6, 60.3) / 5), row = Math.floor(z / 4.4);
    if (z > 3 && z < 26.6 && Math.abs(z - 15) > 2.4 && sign(wrapT(ang * 9.6, 5) / 5, wrapT(z, 4.4) / 4.4, k * 5 + row)) return T.ink;
    return tone(T.linen, 0.9 + noise(ang * 9, z, 0, 3, 27) * 0.16);
  });
  // The tail, come loose and trailing.
  f.fill(4, -11, 0, 25, 2, 28, (x, y, z) => {
    const u = (x - 5) / 19, s = -9.2 + Math.sin(u * 5.4) * 2.6 + u * 3, top = 27 - u * u * 12, foot = 2.2 - Math.min(1, u * 3) * 2 + Math.max(0, u - 0.9) * 8 * noise(0, 0, z, 1.6, 28);
    if (u < 0 || u > 1 || Math.abs(y - s) > 0.9 || z > top || z < foot) return null;
    if (z > top - 0.8 || z < foot + 0.8) return T.linenLo;
    const row = Math.floor(z / 4.4);
    return sign(wrapT(x, 5) / 5, wrapT(z, 4.4) / 4.4, Math.floor(x / 5) * 3 + row) && z < top - 2 ? T.ink : tone(T.linenHi, 0.9 + noise(x, 0, z, 3, 29) * 0.1);
  });
  return stood(f.done(), 1.1);
}

/** A jackal's eye tooth, capped in worked gold where it met the jaw. */
function jackalfang() {
  const f = forge({ K: 2.1, x: [-12, 16], y: 9, z: [-2, 40] });
  f.tube([[-3, 0, 9], [3, 0, 18], [4, 0, 28], [-3, 0, 38]], prof([0, 5.4], [0.5, 4], [1, 0.4]), (t, q, x, y, z, side) => (Math.abs(side) < 9 && t < 0.72 && Math.abs(wrapT(t * 3 + side * 0.03, 1) - 0.5) < 0.05 ? T.boneLo : horn(T.boneLo, T.bone, T.boneHi, 0)(Math.min(1, t * 1.2 + 0.2), q, x, y, z)));
  f.tube([[-8, 0, 1.4], [-5, 0, 5], [-2, 0, 11.4]], (t) => lerp(5.8, 6.4, t), (t, q, x, y, z) => {
    const u = wrapT(Math.atan2(y, x + 4) * 5, 3.2);
    if (t < 0.12 || (t > 0.84 && t < 0.98)) return met(T.goldHi);
    if (t > 0.3 && t < 0.62) return u < 0.6 ? met(T.goldLo) : wrapT(Math.floor(Math.atan2(y, x + 4) * 5 / 3.2), 2) ? T.lapis : T.carn;
    return met(t > 0.76 ? T.goldLo : T.gold);
  });
  f.tube([[-8, 0, 2], [-10, 0, -0.6], [-7, 0, -1.4]], [1.3, 1.3], met(T.goldHi));
  return stood(f.done(), 1.2);
}

/** A flight feather as long as an arm, gold to the tip and barred in lapis. */
function sunplume() {
  const f = forge({ K: 2, x: [-12, 22], y: 6, z: [-1, 66] });
  f.tube([[-6, 0, 0.6], [-4, 0, 8], [-1, 0, 16]], [0.8, 1.2], (t) => met(t < 0.5 ? T.goldHi : T.goldMid));
  feather(f, -2, 11, 0.22, 53, 7.4, { h: 0.9, bend: -4.4, bars: 3 });
  // Down at the root, and motes of light in the vane.
  for (const [x, z, a] of [[-4, 11, -0.9], [0, 12, 1], [-3.4, 14.6, -0.7], [1, 16, 0.9]]) f.tube([[x, 0, z], [x + Math.sin(a) * 5, a > 0 ? 1 : -1, z + 3.4]], [1.1, 0.4], T.linenHi);
  for (const [x, z] of [[4, 27], [1, 34], [7, 41], [4.6, 50], [8.4, 56]]) f.orb(x, 0, z, 0.9, 1.7, 0.9, lit(T.sunHi));
  return stood(f.done(), 1.5);
}

export const PIT_TOMB_MATERIALS = { hellhide, ravagerclaw, tyranthorn, gravelinen, jackalfang, sunplume };
