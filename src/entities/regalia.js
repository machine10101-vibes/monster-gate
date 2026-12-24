import { forge, prof } from './forgeKit.js';

/**
 * Finely sculpted pieces of armour, worn on the hunter's joints over the painted plates (see `buildTrophies` in
 * weaponModels.js): a whole helm, a cuirass, a pauldron, made with forgeKit.js as the weapons are.
 *
 * A piece is sculpted standing: x across the hunter, z up, and y depth with the FRONT AT -y. Units are forgeKit's (1.5
 * cm, half a body voxel) from the joint it hangs on. What the joints have round them, in those units:
 *
 *   head      the head is 12 wide each way and 26 tall; the face stands at y -13, the eyes at z 11
 *   chest     the body is 16 wide each way and 14 deep, the belt at z 0 to 9, the shoulders at z 38
 *   back      the same frame, but left off when a shield, a cape or a quiver hangs there
 *   shoulder  the arm hangs down from z 12, 12 wide each way, a little behind y 0
 *   forearm   the elbow is at z 0 and the wrist at z -14; 7 wide each way about y 1
 *   hand      the fist is at z -8 to 0
 *   thigh     the hip is at z 0 and the knee at z -28; 9 wide each way about x 1
 *   knee      the knee is at z 0 and the ankle at z -22; 9 wide each way about x 1
 *   foot      the ankle is at z 0, the sole at z -8, the toes at y -16
 *
 * Limb pieces are sculpted for the right side (+x is outward) and mirrored for the left.
 */

/** Voxels to a unit. A suit covers the whole hunter and there may be twenty in a town: this keeps one near 230,000 triangles. */
export const GRAIN = { head: 1.5, body: 1.2, limb: 1.25 };

const num = (v) => (typeof v === 'function' ? v : () => v);

/** A sheet for one piece: `forge` with room for the joint it is made for. */
export const piece = (K, x, y, z) => forge({ K, x, y, z });

/**
 * A round-cornered trunk from z0 to z1, `a` half wide, `front` and `back` deep: the body in a breastplate, a skirt, a
 * robe. `inner` hollows it to a shell that thick. paint(p) reads p.d the depth in from the surface, p.u the way round it
 * from the middle of the front (in units, + to +x), p.ang the same as an angle (folds that keep their number as the
 * cloth widens), p.z, p.x, p.y and p.front; null carves.
 */
export function trunk(f, z0, z1, a, front, back, paint, { pow = 2.6, inner = 0, core = null, skin = 1.7 } = {}) {
  const A = num(a), F = num(front), B = num(back);
  let m = 0;
  for (let i = 0; i <= 24; i++) { const z = z0 + ((z1 - z0) * i) / 24; m = Math.max(m, A(z), F(z), B(z)); }
  const p = { x: 0, y: 0, z: 0, d: 0, u: 0, ang: 0, front: true, a: 0, b: 0 };
  f.fill(-m, -m, z0, m, m, z1, (x, y, z) => {
    if (z < z0 || z > z1) return null;
    const ax = A(z), b = y < 0 ? F(z) : B(z);
    const q = ((Math.abs(x) / ax) ** pow + (Math.abs(y) / b) ** pow) ** (1 / pow);
    if (q > 1) return null;
    const d = (1 - q) * Math.min(ax, b);
    if (inner && d > inner) return null;
    if (core !== null && d > skin) return core;
    p.x = x; p.y = y; p.z = z; p.d = d; p.front = y < 0; p.a = ax; p.b = b;
    p.ang = Math.atan2(x / ax, -y / b);
    p.u = p.ang * (ax + b) * 0.5;
    return paint(p);
  });
}

/**
 * A helm or hood over the head: straight to `brow`, then a dome to `top`; `w` half wide, `front` and `back` deep, and
 * `flare(z)` widens it below. Same paint as `trunk`, with p.h the height up the dome (0 at the brow, 1 at the crown).
 */
export function dome(f, z0, brow, top, w, front, back, paint, { flare = null, pow = 2.1, inner = 0, core = null, skin = 1.7, crown = 2 } = {}) {
  const r = (z) => (z <= brow ? 1 + (flare ? flare(z) : 0) : Math.max(0, 1 - ((z - brow) / (top - brow)) ** crown) ** 0.5);
  trunk(f, z0, top, (z) => Math.max(0.01, w * r(z)), (z) => Math.max(0.01, front * r(z)), (z) => Math.max(0.01, back * r(z)), (p) => { p.h = Math.max(0, (p.z - brow) / (top - brow)); return paint(p); }, { pow, inner, core, skin });
}

/** The same sheet with its x and y changed over, so that what faces front in the hand faces outward on a shoulder. */
export const sideways = (f) => ({
  ...f,
  orb: (x, y, z, rx, ry, rz, paint, pow) => f.orb(y, x, z, ry, rx, rz, typeof paint === 'function' ? (dx, dy, dz, X, Y, Z) => paint(dy, dx, dz, Y, X, Z) : paint, pow),
  block: (x, y, z, hx, hy, hz, paint, round) => f.block(y, x, z, hy, hx, hz, typeof paint === 'function' ? (X, Y, Z, e) => paint(Y, X, Z, e) : paint, round),
  tube: (pts, r, paint, o) => f.tube(pts.map(([x, y, z]) => [y, x, z]), r, paint, o),
});

/**
 * Four fingers closed round the grip, side by side along the weapon, from the back of the hand under the fist to the
 * palm. `paint(t, i, y)` colours finger i at t of the way from knuckle to tip.
 */
export function fingers(f, paint, r = 2.3) {
  for (let i = 0; i < 4; i++) {
    const y = -5.2 + i * 4.3;
    f.tube([[8.7, y, -2.6], [9.5, y, -8.4], [6.6, y, -12.4], [0, y, -13.2], [-6.4, y, -12.2], [-8.8, y, -8.2]], r, (t, q, X, Y) => paint(t, i, Math.abs(Y - y) / r), { flat: 0.94 });
  }
}

/** Finish a piece: it stands up when it is hung (see humanoid.js). */
export const stand = (f, o = {}) => ({ ...f.done(o), stand: true, broad: true });

export { prof };
