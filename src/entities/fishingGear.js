/**
 * What a hunter fishes with: the cane rod and the two boat rods, the landing nets and the pots. In forgeKit.js units,
 * the grip at the origin and the business end along +z; a rod bends up (+y) and a bag of netting hangs down.
 * The line leaves the cane rod at (0, 5.3, 130.7) and a boat rod under its last ring (rodTip in src/systems/gatherFx.js).
 */
import { shade, hash3 } from '../engine/voxel.js';
import { forge, met, tone, prof, wraps, ring } from './forgeKit.js';

const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
/** Points round a circle: `at(angle)` gives each. Closed. */
const round = (n, at) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * TAU));
const wood = (c, seed = 1) => (z, a) => tone(c, 0.94 + Math.sin(a * 3 + Math.sin(z * 0.17 + seed) * 1.4) * 0.1);
const cork = (z, a) => { const h = hash3(Math.floor(z * 1.7), Math.floor(a * 3.4), 0, 6); return mod(z, 4.4) < 0.3 ? 0x9a7448 : h > 0.86 ? 0x8a6238 : tone(0xd0a46c, 0.94 + h * 0.12); };

/** A fly reel hung under the grip at z: a pierced drum of line, its foot, and a handle on the crank. */
function drumReel(f, x, y, z, r, wide, line, { cage = 0x4a505c, rim = 0xc8d0da, knob = 0x2a1c14, pierce = 6 } = {}) {
  f.tube([[x, y * 0.2, z - r * 0.9], [x, y * 0.42, z], [x, y * 0.2, z + r * 0.9]], 0.75, met(rim));
  f.tube([[x, y * 0.2, z], [x, y - Math.sign(y) * r, z]], 0.8, met(rim));
  f.fill(x - wide - 1.6, y - r, z - r, x + wide + 1.6, y + r, z + r, (px, py, pz) => {
    const d = Math.hypot(py - y, pz - z) / r, ax = Math.abs(px - x), a = Math.atan2(pz - z, py - y);
    if (d > 1) return null;
    if (ax < wide) return d < 0.86 ? tone(line, 0.84 + (Math.floor(px * 3) & 1) * 0.22 + (d > 0.7 ? 0.08 : 0)) : null;
    if (d < 0.24) return met(0xe0b458);
    const hole = mod(a / TAU * pierce, 1);
    if (ax > wide && d > 0.38 && d < 0.78 && Math.abs(hole - 0.5) < 0.3) return ax < wide + 0.5 ? shade(cage, 0.5) : null;
    return met(d > 0.86 ? rim : cage);
  });
  // The crank, on the hunter's right.
  f.tube([[x + wide + 1.7, y, z], [x + wide + 2, y + r * 0.62, z + r * 0.3]], 0.62, met(rim));
  f.tube([[x + wide + 1.8, y + r * 0.62, z + r * 0.3], [x + wide + 4.4, y + r * 0.62, z + r * 0.3]], 1.05, knob);
}

/** Split cane: a cork grip, a brass reel seat, whipped rings and a tip that gives. */
function caneRod() {
  const f = forge({ K: 2.8, x: [-5, 9], y: [-9, 9], z: [-15, 133] });
  const up = (z) => (z < 30 ? 0 : ((z - 30) / 98) ** 2 * 5), R = (z) => (z < 30 ? 1.75 : 1.65 - ((z - 30) / 101) * 1.05);
  f.lathe(-14.4, -11, prof([-14.4, 1.4], [-13, 2.7], [-11, 2.5]), (z) => (z < -12.6 ? 0x3a2416 : met(z < -12 ? 0xffe09a : 0xc9a24a)));
  f.lathe(-11, 11.6, prof([-11, 2.4], [-4, 2.75], [4, 2.35], [11.6, 1.95]), cork);
  f.lathe(11.6, 20.6, 2.05, (z) => (Math.abs(mod(z, 3) - 1.5) < 0.24 ? met(0x8a6a24) : met(0xc9a24a)));
  for (const z of [11.8, 20.4]) ring(f, z, 2, 0xffe09a, { w: 0.7 });
  f.lathe(20.6, 30, prof([20.6, 2], [24, 2.3], [30, 1.75]), wraps.cross(0xc83232, 0x6a1a1a, 0xf0c84a, 3));
  // The cane, six-sided, dark at the nodes.
  f.fill(-3, -3, 30, 3, 9, 130.6, (x, y, z) => {
    const cy = up(z), a = Math.atan2(y - cy, x), w = TAU / 6, d = Math.hypot(x, y - cy) * Math.cos(mod(a, w) - w / 2) / Math.cos(w / 2);
    if (d > Math.max(0.42, R(z))) return null;
    const n = mod(z + Math.floor(mod(a, TAU) / w) * 3.4, 17);
    return n < 0.7 ? 0x9a6a34 : n < 1.2 ? 0xf0cf96 : tone(0xd9ae70, 0.95 + (Math.floor(mod(a, TAU) / w) % 3) * 0.05);
  });
  for (const z of [34, 58, 82]) f.fill(-3, -3, z - 1.9, 3, 9, z + 1.9, (x, y, q) => { const d = Math.hypot(x, y - up(q)); return d < R(q) + 0.45 ? met(Math.abs(q - z) > 1.3 ? 0xffe09a : 0xb88a34) : null; });
  // Rings for the line, each whipped on in red.
  for (const z of [46, 66, 84, 99, 111, 121]) {
    const r = 1.7 - (z - 46) * 0.011, cy = up(z);
    for (const s of [-1, 1]) f.fill(-3, -3, z + s * 2 - 0.9, 3, 9, z + s * 2 + 0.9, (x, y, q) => (Math.hypot(x, y - up(q)) < R(q) + 0.32 ? 0xc83232 : null));
    f.tube([[0, cy + R(z), z - 2], [0, cy + R(z) + r * 0.4, z]], 0.36, met(0xd8dee6)); f.tube([[0, cy + R(z), z + 2], [0, cy + R(z) + r * 0.4, z]], 0.36, met(0xd8dee6));
    f.tube(round(12, (a) => [Math.cos(a) * r, cy + R(z) + r + Math.sin(a) * r, z]), 0.36, met(0xe8eef4), { curve: false });
  }
  f.tube(round(10, (a) => [Math.cos(a) * 0.8, 5.3 + Math.sin(a) * 0.8, 130.4]), 0.4, met(0xffffff), { curve: false });
  drumReel(f, 0, -5.4, 16, 3.5, 1, 0xe8e2c8, { pierce: 5 });
  return f.done({ whole: true });
}

/** A boat rod: long grips fore and aft of a geared reel, roller rings under it, and no give to speak of. */
function boatRod(ocean) {
  const L = ocean ? 131 : 113, f = forge({ K: 2.5, x: [-9, 14], y: [-13, 7], z: [-19, L + 3] });
  const C = ocean ? { rod: 0x2c5a6c, hi: 0x5a94a8, bind: 0xe0b04a, grip: 0x26303c, gripLo: 0x141a22, frame: 0x22303e, rim: 0xe0b04a, line: 0x9adfe8 }
    : { rod: 0x8a6a3a, hi: 0xc09a5a, bind: 0xb0382c, grip: 0x3a2c22, gripLo: 0x1c1410, frame: 0x5a4632, rim: 0xd8b070, line: 0xe8dcb8 };
  const r0 = ocean ? 2.7 : 2.4, R = (z) => r0 - (Math.max(0, z - 40) / (L - 40)) * (r0 - 1.05);
  // A gimbal foot to stand in a fighting belt.
  f.lathe(-18, -13.6, prof([-18, 2.6], [-16.4, 3.2], [-13.6, 2.8]), (z, a) => (z < -16.6 && Math.abs(mod(a / TAU * 4, 1) - 0.5) < 0.16 ? null : met(z > -14.4 ? C.rim : 0x8a929e)));
  f.lathe(-13.6, 11, (z) => 2.85 + Math.sin((z + 13.6) / 24.6 * Math.PI) * 0.35, ocean ? wraps.scale(C.grip, C.gripLo, 0x4a5a6a, 2.2) : wraps.cross(C.grip, C.gripLo, met(C.rim), 4));
  f.lathe(11, 26, 2.9, (z, a) => (Math.abs(z - 18.5) > 6 ? met(mod(z, 1.6) < 0.5 ? shade(C.rim, 0.6) : C.rim) : met(tone(0x9aa4b0, 0.94 + (Math.floor(a * 3) & 1) * 0.1))));
  f.lathe(26, 41, (z) => 2.5 + Math.sin((z - 26) / 15 * Math.PI) * 0.9, ocean ? wraps.scale(C.grip, C.gripLo, 0x4a5a6a, 2.2) : wraps.cross(C.grip, C.gripLo, met(C.rim), 4));
  for (const z of [-13.4, 11, 26, 41]) ring(f, z, 2.7, C.rim, { w: 0.9 });
  f.lathe(41, L, R, (z, a) => { const u = mod(a / TAU * 2 + z * 0.045, 1); return u < 0.1 ? C.bind : u < 0.14 ? shade(C.rod, 0.6) : tone(u > 0.5 ? C.hi : C.rod, 0.94 + Math.sin(z * 0.5) * 0.05); });
  // Roller rings under the rod, so a fish pulls down on them.
  const at = ocean ? [54, 70, 85, 99, 111, 122] : [54, 69, 83, 95, 105];
  for (const z of [...at, L - 1.4]) {
    const q = R(z), last = z > L - 2;
    for (const s of last ? [-1] : [-1, 1]) f.lathe(z + s * 2.4 - 1.1, z + s * 2.4 + 1.1, q + 0.5, (w) => (Math.abs(w - z - s * 2.4) > 0.7 ? met(C.rim) : C.bind));
    for (const s of [-1, 1]) f.tube([[s * 1.5, -q * 0.6, z - 1.6], [s * 1.7, -q - 2.2, z]], 0.5, met(0xb8c2cc));
    f.tube([[-1.7, -q - 2, z], [1.7, -q - 2, z]], 1, (t) => met(Math.abs(t - 0.5) < 0.3 ? 0xffe09a : 0x8a929e));
  }
  f.lathe(L, L + 1.2, 1.3, met(0xe8eff2));
  // The reel sits above: a barrel of line between two plates, a star drag and a long crank.
  const cy = 0, cx = ocean ? 7.4 : 6.6, rr = ocean ? 5.6 : 4.8, z0 = 18.5;
  f.tube([[2.4, cy, z0 - 5], [3.4, cy, z0], [2.4, cy, z0 + 5]], 1, met(C.rim));
  f.fill(cx - rr, -8, z0 - rr, cx + rr, 7, z0 + rr, (x, y, z) => {
    const d = Math.hypot(x - cx, z - z0) / rr, ay = Math.abs(y);
    if (d > 1 || ay > 4.8) return null;
    if (ay < 3.8) return d < 0.8 ? tone(C.line, 0.84 + (Math.floor(y * 2.6) & 1) * 0.2) : Math.abs(mod(Math.atan2(z - z0, x - cx) / TAU * 5, 1) - 0.5) < 0.07 && d > 0.84 ? met(C.rim) : null;
    return met(d > 0.86 ? C.rim : d < 0.24 ? 0xffe09a : Math.abs(d - 0.56) < 0.05 ? C.rim : C.frame);
  });
  f.fill(cx - 3.4, -6.2, z0 - 3.4, cx + 3.4, -4.6, z0 + 3.4, (x, y, z) => { const d = Math.hypot(x - cx, z - z0), a = Math.atan2(z - z0, x - cx); return d < 2 + Math.max(0, Math.cos(a * 5)) * 1.3 ? met(d < 1 ? 0xffffff : C.rim) : null; });
  f.tube([[cx, -6.8, z0], [cx + 1.4, -7, z0 + 4.6]], 0.75, met(0xd8dee6));
  f.tube([[cx + 1.4, -7, z0 + 4.6], [cx + 1.4, -11.4, z0 + 4.6]], [1.1, 1.5], ocean ? 0x1c2630 : 0x3a2416);
  return f.done({ whole: true });
}

/**
 * Netting hung in a hoop of radius R at (0, 0, cz): cords running down both ways, knotted where they cross, gathered
 * at the bottom, D deep.
 */
function bag(f, cz, R, D, n, turn, c, { w = 0.3, knots = true, sag = 0.9 } = {}) {
  const at = (v, a) => { const r = R * Math.cos(v * Math.PI / 2) ** sag; return [Math.cos(a) * r, -0.4 - Math.sin(v * Math.PI / 2) * D, cz + Math.sin(a) * r + Math.sin(v * Math.PI) * 0.8]; };
  const steps = 12, end = 0.93, ties = n >> 1;
  // Half the cords stop at the drawstring, so the foot of the bag does not clot.
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) f.tube(Array.from({ length: steps + 1 }, (_, k) => { const v = (k / steps) * (i & 1 ? 0.76 : end); return at(v, (i / n) * TAU + s * v * turn); }), w, c, { curve: false });
  f.tube(round(ties * 2, (a) => at(0.76, a)), w + 0.2, (t) => tone(c, mod(t * ties, 1) < 0.5 ? 0.72 : 0.9), { curve: false });
  if (knots) for (let i = 0; i < n; i++) for (let k = 1; k < 9; k++) { const v = (k * Math.PI) / (n * turn); if (v > end - 0.12) break; const p = at(v, ((i + (k & 1) * 0.5) / n) * TAU); f.orb(...p, w + 0.28, w + 0.28, w + 0.28, tone(c, 1.12)); }
  f.orb(0, -D - 0.4, cz, 1.3, 1.1, 1.3, tone(c, 0.75));
  return at;
}

/** A river net: a bent ash hoop spliced to its pole, a bag of knotted cord and a cork to keep it up. */
function handNet() {
  const f = forge({ K: 2.4, x: 20, y: [-20, 5], z: [-13, 102] }), cz = 82, R = 16.4;
  f.lathe(-12, 63, prof([-12, 2.5], [-8, 2.1], [30, 2.1], [63, 2.4]), wood(0x8a5a30, 2));
  f.lathe(-10.4, -9, 2.7, met(0x9aa2ac));
  f.lathe(6, 25, 2.45, wraps.wind(0x7a5434, 0x3e2816, 2.4));
  for (const z of [6, 25]) ring(f, z, 2.2, 0xaab2bc, { w: 0.8 });
  // The two ends of the hoop come down and are bound to the pole.
  f.tube([[-2.4, 0, 54], [-3.4, 0, 60], [-9, 0, 67.6], [-15.4, 0, 76], [-R, 0, cz + 2], [-11.6, 0, cz + 11.8], [0, 0, cz + R + 0.4], [11.6, 0, cz + 11.8], [R, 0, cz + 2], [15.4, 0, 76], [9, 0, 67.6], [3.4, 0, 60], [2.4, 0, 54]], 1.25, (t, q, x, y, z) => tone(0xb8864c, 0.94 + Math.sin(t * 160 + y * 2) * 0.08));
  f.lathe(53, 62, 3.5, wraps.wind(0xd8c490, 0x8a7444, 1.3), { flat: 0.8 });
  f.lathe(62, 67, prof([62, 2.4], [67, 0.8]), wood(0x8a5a30, 2));
  // Lashings that hang the bag, and the bag.
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; if (Math.sin(a) < -0.86) continue; f.orb(Math.cos(a) * R, -0.4, cz + Math.sin(a) * R, 1, 1.7, 1, 0xe6d9b0); }
  const at = bag(f, cz, R - 0.4, 14.6, 20, 1.15, 0xe6d9b0);
  for (const a of [0.9, 2.5]) { const p = at(0.14, a); f.orb(...p, 1.8, 2.2, 1.8, (dx, dy) => (Math.abs(dy) < 0.24 ? 0xfff4e0 : 0xe8602c)); }
  return f.done({ whole: true });
}

/** The big net worked from a boat: an iron hoop on a braced pole, a deep bag of tarred cord and a line of floats. */
function boatNet() {
  const f = forge({ K: 2, x: 28, y: [-28, 5], z: [-15, 122] }), cz = 95, R = 23.4;
  f.lathe(-14, 73, prof([-14, 2.9], [-10, 2.5], [40, 2.6], [73, 2.9]), wood(0x765036, 4));
  f.lathe(-14.4, -11, 3.1, met(0x8a929e));
  for (const [a, b] of [[-6, 14], [34, 48]]) { f.lathe(a, b, 2.9, wraps.cross(0xc8b484, 0x6e5c38, 0xe8d8ac, 3.6)); for (const z of [a, b]) ring(f, z, 2.7, 0x9aa2ac, { w: 0.9 }); }
  f.lathe(64, 74.6, 3.6, (z) => met(mod(z, 5) < 0.7 ? 0x4a525c : 0x7c868f));
  const iron = (t, q, x, y, z) => met(hash3(Math.floor(x / 1.8), Math.floor(z / 1.8), 0, 4) > 0.86 ? 0x8a5a40 : 0x9aa8a8);
  f.tube(round(40, (a) => [Math.cos(a) * R, 0, cz + Math.sin(a) * R]), 1.15, iron, { curve: false });
  for (const s of [-1, 1]) f.tube([[s * 2, 0, 62], [s * 9, 0, 70], [s * 15, 0, cz - 17.8]], 1, iron);
  bag(f, cz, R - 0.6, 22.6, 24, 1.05, 0x9ec5be, { w: 0.46 });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; f.orb(Math.cos(a) * R, -0.5, cz + Math.sin(a) * R, 1.3, 1.9, 1.3, 0xd8e4dc); }
  for (const a of [0.35, 1.05, 2.1, 2.8, 3.7, 5.7]) f.orb(Math.cos(a) * (R + 0.6), 1.4, cz + Math.sin(a) * (R + 0.6), 2.5, 2, 2.5, (dx, dy) => (Math.abs(dy) < 0.2 ? 0x2c5a6c : dy > 0 ? 0xf0b43c : 0xd8902a));
  return f.done();
}

/** A lobster pot: hazel laths over three bent bows on a slatted floor, netted at the ends, a funnel to climb in by. */
function lobsterPot() {
  const f = forge({ K: 2.5, x: 18, y: [-2, 26], z: [-18, 18] }), W = 14.6, H = 16.4, L = 15;
  const bow = (a, k = 1) => [Math.cos(a) * W * k, 1 + Math.sin(a) * H * k];
  const lath = (c, s) => (x, y, z, e) => tone(c, (e < 0.3 ? 1.08 : 0.96) + Math.sin(z * 0.8 + s * 2 + Math.sin(z * 0.2) * 2) * 0.07);
  for (let i = -3; i <= 3; i++) f.block(i * 4.3, 0, 0, 1.5, 0.75, L + 0.6, lath(0x7a5a3c, i), 0.4);
  for (const z of [-L, 0, L]) {
    f.block(0, -1, z, W + 0.8, 0.8, 1.3, lath(0x5e4028, z), 0.4);
    f.tube(Array.from({ length: 17 }, (_, i) => { const [x, y] = bow((i / 16) * Math.PI); return [x, y, z]; }), 0.95, (t) => tone(0x9a7450, 0.95 + Math.sin(t * 70) * 0.08), { curve: false });
  }
  // Laths along the bows, wider apart toward the top, each nailed to all three.
  for (let i = 0; i < 9; i++) {
    const a = 0.16 + (i / 8) * (Math.PI - 0.32), [x, y] = bow(a, 1.08), c = i & 1 ? 0x8a6440 : 0x9c764c;
    if (i === 4) continue;
    f.fill(-W - 3, -1, -L - 1.4, W + 3, H + 4, L + 1.4, (px, py, pz) => {
      const dx = px - x, dy = py - y, out = dx * Math.cos(a) + dy * Math.sin(a), along = -dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(out) > 0.62 || Math.abs(along) > 1.35) return null;
      if ([-L, 0, L].some((z) => Math.hypot(along, pz - z) < 0.52) && out > 0.1) return met(0xc8ced6);
      return tone(c, 0.95 + Math.sin(pz * 0.7 + i) * 0.08);
    });
  }
  // Netting across both ends, drawn in to a ring.
  const cord = 0x4e8a6a;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 10; i++) { const [x, y] = bow((i / 10) * Math.PI); f.tube([[x * 0.96, y, s * L], [x * 0.26, 7 + (y - 7) * 0.3, s * (L - 5.6)]], 0.42, cord); }
    for (let i = -3; i <= 3; i++) f.tube([[i * 4.3, 0.8, s * L], [i * 1.1, 4.6, s * (L - 5.6)]], 0.42, cord);
    for (const k of [0.82, 0.58]) f.tube([...Array.from({ length: 13 }, (_, i) => { const [x, y] = bow((i / 12) * Math.PI); const q = (k - 0.26) / 0.74; return [x * k, 7 + (y - 7) * k, s * (L - 5.6 * (1 - q))]; }), [W * -k, 1.4 + (1 - k) * 3, s * (L - 3)], [W * k, 1.4 + (1 - k) * 3, s * (L - 3)]], 0.42, cord, { curve: false });
    f.tube(round(16, (a) => [Math.cos(a) * 3.9, 7 + Math.sin(a) * 3.4, s * (L - 5.6)]), 0.6, 0xc8a060, { curve: false });
  }
  // Rope to haul it by, and a painted float tied on.
  f.tube([[0, H, -8], [0, H + 5.4, -4], [0, H + 6.6, 0], [0, H + 5.4, 4], [0, H, 8]], 0.95, (t, q, x, y) => (mod(t * 26 + y * 0.3, 1) < 0.3 ? 0x9a8250 : 0xd8c288));
  f.orb(9.4, H - 1.4, 0, 3, 3, 4.2, (dx, dy, dz) => (Math.abs(dz) < 0.26 ? 0xf4ecd8 : Math.abs(dz) > 0.9 ? 0x3a2416 : 0xd0402c));
  f.tube([[0, H + 3.4, 6], [5, H + 3, 6], [9.4, H - 1.4, 4]], 0.4, 0xd8c288);
  f.orb(0, 3, 0, 2.2, 2, 2.8, (dx, dy, dz) => (hash3(Math.floor(dx * 4), Math.floor(dy * 4), Math.floor(dz * 4), 2) > 0.5 ? 0xd08a7a : 0xe8b0a0));
  return f.done();
}

/** A crab pot for cold water: two steel rings and struts wound in rope, heavy mesh, a funnel in the top. */
function crabPot() {
  const f = forge({ K: 2.2, x: 23, y: [-3, 31], z: [-23, 23] }), R0 = 19, R1 = 12.6, H = 19;
  const rAt = (y) => R0 + (R1 - R0) * (y / H), rope = (t, q, x, y, z) => (mod(t * 90 + Math.atan2(z, x), 1) < 0.28 ? 0x8a3a1c : 0xe07a34);
  f.tube(round(48, (a) => [Math.cos(a) * R0, 0, Math.sin(a) * R0]), 1.6, (t) => met(mod(t * 24, 1) < 0.5 ? 0x6a7480 : 0x8d98a4), { curve: false });
  f.tube(round(36, (a) => [Math.cos(a) * R1, H, Math.sin(a) * R1]), 1.5, rope, { curve: false });
  f.tube(round(42, (a) => [Math.cos(a) * rAt(9), 9, Math.sin(a) * rAt(9)]), 0.95, met(0x7c8894), { curve: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.tube([[Math.cos(a) * R0, 0, Math.sin(a) * R0], [Math.cos(a) * R1, H, Math.sin(a) * R1]], 1.25, rope); f.tube([[0, 0, 0], [Math.cos(a + 0.52) * R0, 0, Math.sin(a + 0.52) * R0]], 0.85, met(0x7c8894)); }
  f.orb(0, 0, 0, 3.2, 1.1, 3.2, met(0x9aa4b0));
  // Mesh: up the sides, across the floor, and down from the top ring into the funnel.
  const N = 20, cord = 0x2f6a78;
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const a = (i / N) * TAU;
    f.tube(Array.from({ length: 5 }, (_, k) => { const y = (k / 4) * H, b = a + s * (k / 4) * 0.94; return [Math.cos(b) * rAt(y), y, Math.sin(b) * rAt(y)]; }), 0.44, cord, { curve: false });
    if (s > 0) f.tube([[Math.cos(a) * R1, H, Math.sin(a) * R1], [Math.cos(a) * 5.2, H - 6.4, Math.sin(a) * 5.2]], 0.4, tone(cord, 1.2));
  }
  for (const r of [5.5, 10, 14.6]) f.tube(round(30, (a) => [Math.cos(a) * r, 0.2, Math.sin(a) * r]), 0.44, cord, { curve: false });
  f.tube(round(24, (a) => [Math.cos(a) * 9, H - 3.1, Math.sin(a) * 9]), 0.4, tone(cord, 1.2), { curve: false });
  f.tube(round(20, (a) => [Math.cos(a) * 5.2, H - 6.4, Math.sin(a) * 5.2]), 1, 0xf0ead8, { curve: false });
  // The bait jar on its line, a bridle of rope and the buoy.
  f.orb(0, 5, 0, 1.9, 2.6, 1.9, (dx, dy) => (dy > 0.6 ? 0xf0ead8 : 0xd86a5a)); f.tube([[0, 7, 0], [0, H - 6.4, 5]], 0.35, 0xd8c288);
  for (const a of [0.5, 0.5 + TAU / 3, 0.5 + 2 * TAU / 3]) f.tube([[Math.cos(a) * R1, H, Math.sin(a) * R1], [Math.cos(a) * 4, H + 7, Math.sin(a) * 4], [0, H + 9.6, 0]], 0.75, (t) => (mod(t * 16, 1) < 0.3 ? 0x9a8250 : 0xd8c288));
  f.orb(13.6, H + 2.2, 3, 3.6, 3.6, 3.6, (dx, dy) => (Math.abs(dy) < 0.24 ? 0xffffff : 0xf08a28));
  return f.done();
}

export const FISHING_GEAR = {
  fishrod: caneRod, fishnet: handNet, large_net: boatNet, lobster_pot: lobsterPot, crab_pot: crabPot,
  large_reel: () => boatRod(false), ocean_reel: () => boatRod(true),
};
