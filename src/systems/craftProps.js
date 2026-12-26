/**
 * What the hunter's hands hold while crafting (craftWork.js): the shaving knife, distaff and spindle, hand loom and
 * shuttle, tanning frame and scraper, and the needle and the piece it goes through. Sculpted with forgeKit.js and
 * drawn as the weapons are. Each is laid out as PROP_AIM holds it: its own +z along the tool, +y up, in units of 1.5 cm.
 * `look` holds the colours of what is being worked { wool, woolLo, cloth, clothLo, trim }.
 */
import * as THREE from 'three';
import { hash3, shade } from '../engine/voxel.js';
import { forge, met, tone, blend, prof, wraps, ring } from '../entities/forgeKit.js';
import { fineMesh, gearMaterial } from '../entities/gearMesh.js';

const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
const TURNED = 0x8a5a32, DARK = 0x6e4424, BRASS = 0xc9a24a;
const wood = (c, seed = 1) => (x, y, z) => tone(c, 0.95 + Math.sin(z * 0.9 + Math.sin(x * 0.7 + seed) * 1.6 + y) * 0.08);
/** The same, for what is turned on a lathe. */
const turned = (c) => (z, a) => tone(c, 0.94 + Math.sin(a * 3 + Math.sin(z * 0.2) * 1.4) * 0.1);
/** Loose wool: locks of it, lighter at the crown. */
const fleece = (look) => (dx, dy, dz, x, y, z) => {
  const h = hash3(Math.floor(x * 1.1 + Math.sin(z) * 0.8), Math.floor(y * 1.1), Math.floor(z * 0.8 + Math.sin(x)), 5), curl = Math.sin(x * 2.3 + Math.sin(z * 1.7) * 2) * Math.sin(z * 2.1 + y);
  return tone(blend(look.woolLo, look.wool, 0.45 + h * 0.55), 0.97 + curl * 0.07);
};

/** Shapes built once for each set of colours; every hunter's props are drawn from the same geometry. */
const made = new Map();
function prop(name, look, sculpt) {
  const key = name + (look ? Object.values(look).join() : '');
  if (!made.has(key)) {
    const g = fineMesh({ ...sculpt(look), held: true }, gearMaterial());
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    made.set(key, g);
  }
  const out = new THREE.Group();
  out.add(made.get(key).clone());
  return out;
}

/** A short wrapped handle, a brass guard and a narrow blade. The blade points down +z. */
export const buildKnife = () => prop('knife', null, () => {
  const f = forge({ K: 4, x: 3, y: 4, z: [-6, 17] });
  f.lathe(-4.6, 3.2, prof([-4.6, 1.5], [-3.4, 1.35], [0, 1.6], [3.2, 1.2]), wraps.wind(0x5a3820, 0x2a1a10, 1.7), { flat: 1.15 });
  f.lathe(-5.4, -4.2, prof([-5.4, 0.7], [-4.8, 1.6], [-4.2, 1.5]), met(BRASS));
  f.block(0, 0, 3.8, 1.1, 2.5, 0.5, (x, y, z, e) => met(e < 0.35 ? 0xffe09a : BRASS), 0.5);
  // The edge looks down (-y).
  f.fill(-1, -2, 4.2, 1, 2.6, 15.6, (x, y, z) => {
    const t = (z - 4.2) / 11.4, top = 1.7 - t * 0.5, low = t < 0.72 ? -1.3 : -1.3 + (((t - 0.72) / 0.28) ** 1.6) * 2.5;
    if (y > top || y < low || Math.abs(x) > Math.min(0.42, 0.13 + (y - low) * 0.26)) return null;
    return met(y - low < 0.34 ? 0xffffff : y - low < 1 ? 0xe4ebf2 : y > top - 0.3 ? 0x7c8690 : 0xb8c2cc);
  });
  return f.done();
});

/** A hank of fleece bound to a turned distaff. */
export const buildDistaff = (look) => prop('distaff', look, () => {
  const f = forge({ K: 2.7, x: 8, y: 8, z: [-10, 24] });
  f.lathe(-9, 22, (z) => 0.85 + (Math.abs(z + 7.6) < 1 ? 0.5 : 0) + (Math.abs(z - 2) < 0.7 ? 0.5 : 0) + Math.max(0, z - 19) * 0.12, turned(TURNED));
  f.orb(0, 0, 22.2, 1.4, 1.4, 1.5, tone(TURNED, 1.15));
  f.orb(0, 0, 11.6, 4.7, 4.5, 7.4, fleece(look), 2.2);
  for (const [x, y, z, r] of [[3, 1.4, 8.4, 2.8], [-3, -1, 14, 2.9], [1, -3.2, 10, 2.6], [-1.6, 3, 9, 2.7], [1.6, 2.4, 15, 2.6], [-2.6, 1.6, 6.8, 2.2]]) f.orb(x, y, z, r, r, r * 1.2, fleece(look));
  // The ribbon that holds it on, and the lock being drawn off.
  f.tube(Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = t * TAU * 2.5, r = 4.9 * Math.sin(0.5 + t * 2.1); return [Math.cos(a) * r, Math.sin(a) * r, 5.6 + t * 12]; }), 0.5, look.trim);
  f.tube([[3.4, 0, 6.6], [5.4, -0.6, 4.4], [6.6, -1.6, 1]], [1.2, 0.25], look.wool);
  return f.done({ whole: true });
});

/** The spindle hanging from the drawn thread: thread, shaft, whorl and the cop of spun wool on it. `userData.turn` spins. */
export function buildSpindle(look) {
  const g = new THREE.Group();
  g.add(prop('thread', look, () => {
    const f = forge({ K: 3, x: 1, y: 1, z: [-3, 20] });
    f.lathe(-1.4, 18.8, 0.34, (z, a) => (mod(z * 0.9 + a / TAU, 1) < 0.4 ? shade(look.wool, 0.84) : look.wool));
    return f.done();
  }));
  g.children[0].rotation.x = -Math.PI / 2;
  const top = new THREE.Group();
  top.position.y = -0.14;
  const body = prop('spindle', look, () => {
    const f = forge({ K: 3, x: 6, y: 6, z: [-13, 12] });
    f.lathe(-12, 10.6, prof([-12, 0.25], [-9, 0.75], [0, 0.85], [9, 0.55], [10.6, 0.45]), turned(TURNED));
    f.tube([[0, 0, 10], [0.9, 0, 11], [0, 0, 11.6]], 0.32, met(0xc8d0da));
    // The whorl: a turned disc with a ring of dots burnt into it.
    f.fill(-5, -5, -8, 5, 5, -5.6, (x, y, z) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), h = 1.05 - Math.max(0, r - 3.6) * 0.5; return r > 4.7 || Math.abs(z + 6.8) > h ? null : Math.hypot(r - 3.2, (mod(a / TAU * 10, 1) - 0.5) * 2) < 0.42 ? 0x4a2c16 : Math.abs(r - 4.1) < 0.2 || Math.abs(r - 2) < 0.2 ? DARK : tone(0xb98a4e, 0.95 + Math.sin(r * 5) * 0.08); });
    // Thread wound on in a cone, one way and then the other.
    f.lathe(-5.8, 4.6, prof([-5.8, 1.8], [-4, 3], [0, 2.1], [4.6, 0.9]), (z, a) => { const s = Math.floor(z / 2.6) & 1 ? 1 : -1; return tone(blend(look.woolLo, look.wool, 0.5), mod(z * 1.5 + s * a * 0.6, 1) < 0.35 ? 0.78 : 1.06); });
    return f.done();
  });
  body.rotation.x = -Math.PI / 2;
  top.add(body);
  g.add(top);
  g.userData.turn = top;
  return g;
}

/** A hand loom: a pegged frame, the warp strung over it, the heddle bar, and the finished cloth climbing from its foot. */
export const buildLoom = (look) => prop('loom', look, () => {
  const f = forge({ K: 2.6, x: 15, y: 4, z: [-10, 25] });
  for (const s of [-1, 1]) {
    f.block(s * 11.4, 0, 7, 1.15, 1.3, 15.4, (x, y, z, e) => tone(wood(TURNED, s)(z * 0.14, y, x * 3), e < 0.35 ? 1.14 : 1), 0.5);
    f.orb(s * 11.4, 0, 22.8, 1.5, 1.5, 1.4, tone(TURNED, 1.12)); f.orb(s * 11.4, 0, -8.8, 1.5, 1.5, 1.4, tone(TURNED, 1.12));
  }
  for (const z of [-6.8, 20]) { f.tube([[-13, 0.4, z], [13, 0.4, z]], 1.2, (t, q, x) => tone(DARK, 0.95 + Math.sin(x * 1.1) * 0.1), { curve: false }); for (const s of [-1, 1]) f.orb(s * 13.2, 0.4, z, 0.9, 1.5, 1.5, met(BRASS)); }
  // The warp, each thread over the bars, and a row of notches it sits in.
  for (let i = -8; i <= 8; i++) f.tube([[i * 1.16, 1.5, -6.6], [i * 1.16, 0.9 + (i & 1 ? 0.7 : -0.1), 9], [i * 1.16, 1.5, 20]], 0.3, i & 1 ? look.wool : look.woolLo);
  f.tube([[-12, 1.7, 12.4], [12, 1.7, 12.4]], 0.7, tone(0xb98a4e, 1.05), { curve: false });
  for (let i = -8; i <= 8; i += 2) f.tube(Array.from({ length: 7 }, (_, k) => { const a = k / 6 * TAU; return [i * 1.16, 1.2 + Math.cos(a) * 0.9, 12.4 + Math.sin(a) * 0.9]; }), 0.26, look.trim, { curve: false });
  // The cloth: over and under, a band of the trim's colour worked through it.
  f.fill(-10, 0, -6, 10, 2.2, 6.4, (x, y, z) => {
    const u = Math.floor(x / 0.58), v = Math.floor((z + 6) / 0.62), over = (u + v) & 1, edge = 9.7 + Math.sin(z * 1.3) * 0.16;
    if (Math.abs(x) > edge || z > 5.6 + Math.sin(x * 0.9) * 0.4 || Math.abs(y - 1) > (over ? 0.62 : 0.42)) return null;
    const row = v % 12, motif = Math.abs(mod(u, 8) - 4) === Math.abs(row - 7);
    return tone(row === 3 || row === 11 || motif ? look.trim : v % 6 < 3 ? look.cloth : look.clothLo, over ? 1.04 : 0.86);
  });
  return f.done();
});

/** The shuttle: a boat of pale wood shod in brass, a bobbin of the thread in its well. */
export const buildShuttle = (look) => prop('shuttle', look, () => {
  const f = forge({ K: 4, x: 3, y: 3, z: [-8, 8] });
  f.fill(-2.4, -1.6, -7, 2.4, 1.6, 7, (x, y, z) => {
    const w = 1.65 * (1 - Math.abs(z / 7) ** 2.4), h = 1.15 * (1 - Math.abs(z / 7) ** 3), d = Math.max(Math.hypot(x / (w + 0.01), y / (h + 0.01) * 0.9), Math.abs(y) / (h + 0.01));
    if (d > 1) return null;
    if (y > -0.3 && Math.abs(x) < 0.95 && Math.abs(z) < 3.6) return null;
    return Math.abs(z) > 5.6 ? met(Math.abs(z) > 6.4 ? 0xffe09a : BRASS) : wood(y > 0 ? 0xe2bd84 : 0xc49555)(x * 3, y, z * 0.5);
  });
  f.lathe(-3.4, 3.4, prof([-3.4, 0.4], [-2.6, 0.95], [2.6, 0.95], [3.4, 0.4]), (z) => tone(look.trim, mod(z, 0.7) < 0.24 ? 0.76 : 1.06), { cy: 0.35 });
  return f.done();
});

/** The piece being sewn, folded over the hand: its weave or its nap, a turned hem, and the stitches gone in so far. */
export const buildPiece = (look) => prop('piece', look, () => {
  const f = forge({ K: 2.7, x: 4, y: [-18, 3], z: [-9, 16] });
  f.fill(-3.4, -16.6, -8, 3.4, 1.8, 15, (x, y, z) => {
    const drop = (1.4 - y) / 17, edge = 9.8 + Math.sin(y * 0.6) * 0.4 + drop * 0.8, hang = -15.6 + Math.sin(z * 0.7) * 0.6;
    if (Math.abs(z - 3.4) > edge || y < hang) return null;
    // Two folds of it, apart at the hem, rippling as it hangs.
    const out = 0.35 + drop * 1.5 + Math.sin(z * 0.75 + drop * 2) * 0.75 * drop, near = Math.abs(Math.abs(x) - out);
    if (y > 0.6 ? Math.hypot(x, y - 0.6) > 1.05 : near > 0.5) return null;
    const stitch = Math.abs(y - hang - 2.2) < 0.26 && mod(z, 1.5) < 0.85;
    if (y - hang < 1.8) return tone(look.trim, y - hang < 0.5 ? 1.12 : 0.96);
    if (stitch) return blend(look.trim, 0xffffff, 0.45);
    const over = (Math.floor(z / 0.62) + Math.floor(y / 0.62)) & 1, fold = Math.sin(z * 0.75 + drop * 2);
    return tone(fold > 0.1 ? look.cloth : look.clothLo, (over ? 1.05 : 0.93) + fold * 0.05);
  });
  return f.done();
});

/** A bone-smooth steel needle, its eye threaded, the tail of the thread curling away behind. */
export const buildNeedle = (look) => prop('needle', look, () => {
  const f = forge({ K: 5, x: 3, y: 4, z: [-14, 10] });
  f.lathe(-2, 9.2, prof([-2, 0.5], [2, 0.48], [7, 0.3], [9.2, 0.1]), (z, a) => met(a > 0.4 && a < 1.6 ? 0xffffff : 0xd4dce4));
  for (const s of [-1, 1]) f.tube([[0, 0, -1.6], [s * 0.72, 0, -2.6], [s * 0.62, 0, -3.8], [0, 0, -4.8]], 0.3, met(0xe8c468));
  f.tube([[0, 0.5, -3.2], [0, 0, -3.3], [0.2, -0.7, -5.4], [0.9, -0.2, -8], [0, 0.7, -10.6], [-1, -0.4, -13]], 0.27, (t) => (mod(t * 26, 1) < 0.4 ? shade(look.trim, 0.8) : look.trim));
  return f.done();
});

/** A hide laced into a frame, flesh side out: the scraper has cleaned it from the top down. */
export const buildHideFrame = (look) => prop('hideframe', look, () => {
  const f = forge({ K: 2.2, x: 21, y: 3.4, z: [-17, 33] });
  // Peeled poles, crossed at the corners and lashed.
  for (const s of [-1, 1]) f.tube([[s * 16.8, 0, -15.6], [s * 16.4, 0, 8], [s * 16.8, 0, 31.6]], (t) => 1.35 - Math.abs(t - 0.5) * 0.3, (t, q, x, y, z) => wood(TURNED, s)(z * 0.14, y, x * 3));
  for (const z of [-12, 28]) f.tube([[-19.6, 0.5, z], [0, 0.6, z + 0.3], [19.6, 0.5, z]], 1.3, (t, q, x, y) => wood(DARK, z)(x * 0.14, y, z));
  for (const s of [-1, 1]) for (const z of [-12, 28]) f.orb(s * 16.7, 0.3, z, 2.2, 2.2, 2.2, (dx, dy, dz) => (mod((dx + dz * s) * 3, 1) < 0.35 ? 0x9a8a62 : 0xe6d9ba));
  // The skin: shoulders, legs and neck still on it, holes along the rim where the lacing pulls.
  const rim = (a) => 1 - 0.09 * Math.cos(a * 4) ** 2 + 0.05 * Math.sin(a * 11) + 0.03 * Math.sin(a * 19 + 1);
  const holes = Array.from({ length: 22 }, (_, i) => { const a = (i + 0.5) / 22 * TAU, k = rim(a) * 0.94; return [Math.cos(a) * 13.4 * k, 8 + Math.sin(a) * 16.6 * k, a]; });
  f.fill(-14.6, -1, -11, 14.6, 1.4, 27, (x, y, z) => {
    const a = Math.atan2((z - 8) / 16.6, x / 13.4), d = Math.hypot(x / 13.4, (z - 8) / 16.6) / rim(a);
    if (d > 1 || Math.abs(y - 0.2 + (1 - d) * 0.5) > 0.5) return null;
    if (holes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 0.5)) return null;
    const done = z - (4 + Math.sin(x * 0.55) * 2.2 + Math.sin(x * 1.7) * 0.8), h = hash3(Math.floor(x / 1.3), Math.floor(z / 1.7), 0, 3);
    if (y < 0) return tone(look.wool, 0.9 + h * 0.16);
    if (d > 0.93) return shade(look.clothLo, 0.86);
    if (done > 0) return tone(blend(look.wool, 0xfff4e0, 0.18), (mod(x * 0.9 + Math.sin(z * 0.4), 2.2) < 0.3 ? 0.92 : 1.02));
    return done > -0.8 ? blend(look.wool, 0xffffff, 0.45) : tone(h > 0.62 ? look.clothLo : look.cloth, 0.9 + h * 0.22);
  });
  for (const [x, z, a] of holes) {
    const c = Math.cos(a), s = Math.sin(a), k = Math.min(16 / Math.abs(c || 1e-6), (s > 0 ? 19.4 : 19.4) / Math.abs(s || 1e-6));
    f.tube([[x, 0.4, z], [x + (c * k - x) * 0.5, 0.9, z + (8 + s * k - z) * 0.5], [c * k, 0.8, 8 + s * k]], 0.42, (t) => (mod(t * 7, 1) < 0.35 ? 0xb8a878 : 0xf0e6c8));
  }
  return f.done();
});

/** The scraper: a half-moon blade let into the end of a turned handle. */
export const buildScraper = () => prop('scraper', null, () => {
  const f = forge({ K: 3.4, x: 7, y: 3, z: [-7, 13] });
  f.lathe(-6, 4.6, prof([-6, 0.9], [-4.8, 1.7], [-1.6, 1.25], [2, 1.6], [4.6, 1.25]), turned(DARK));
  ring(f, 4.6, 1.2, BRASS, { w: 0.8 });
  for (const z of [-3.4, -2.6]) f.lathe(z - 0.2, z + 0.2, 1.6, 0x3a2010);
  f.slab(-6.4, 4, 6.4, 12, (x, z) => Math.max(Math.hypot(x / 1.12, z - 5.2) - 5.6, 5 - z + Math.abs(x) * 0.12), (d) => Math.min(0.5, 0.16 + d * 0.2), (d, y, x, z) => { const e = 5.6 - Math.hypot(x / 1.12, z - 5.2); return met(e < 0.45 ? 0xffffff : e < 1.3 ? 0xdfe6ee : Math.hypot(x, z - 6.4) < 0.6 ? 0x6a7480 : tone(0xa8b2bc, 0.94 + hash3(Math.floor(x), Math.floor(z * 2), 0, 2) * 0.12)); });
  return f.done();
});
