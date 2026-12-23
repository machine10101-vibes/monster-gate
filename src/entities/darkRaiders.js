import * as THREE from 'three';
import { warband, BLADE_GUARD, GRIP } from './orc.js';
import { lit } from './sculptKit.js';

const { U, kit, slab, mesh, tone, IRON, BRASS, RED, FUR, LEATHER, WOOD } = warband;
const { K, newModel, blob, tube, curve } = kit;
const ash = [0x251b31, 0x40304b, 0x594565, 0x80628c, 0xa786b2, 0xcbabcf];
const shale = [0x201c28, 0x362f3f, 0x544650, 0x705863, 0x92737a, 0xbd928e];
const silver = [0x313041, 0x5a617c, 0x8596b0, 0xb6cad4, 0xe9f5f2];
const rust = [0x200f14, 0x431d17, 0x732f1b, 0xb35325, 0xe79042];
const sable = [0x17121e, 0x2d2024, 0x503333, 0x875244, 0xb47a57];
const violet = [0x171326, 0x302143, 0x553475, 0x905ba3];
const pine = [0x101c21, 0x1c3839, 0x2c6154, 0x609876];
const wine = [0x1d101e, 0x401a31, 0x852442, 0xcb4760];
const soot = 0x130e1a;
// Angles shared by the idle preview and the moving combat rig.
export const dwarfGrip = { armL: -0.5, armLZ: 0.55, flexL: -0.5, chop: -0.1, chopZ: 0, flex: -1.35 };
const sides = [-1, 1];
const shade = (pal, level) => (x, y, z, dx, dy) => tone(pal, level + dy * 0.85, x, y, z, 71);
const line = (m, a, b, r, c) => tube(m, [a, b], r, r, c);

// The head pivot is (18, 1, 16), with positive Z facing the player.
function face({ dwarf, rogue, hunter, mage, warrior, gem }) {
  let m = newModel(38, 36, 36);
  const skin = dwarf ? shale : ash;
  const hair = dwarf ? (warrior ? silver : hunter ? sable : rust) : silver;
  const w = dwarf ? 9 : 7;
  slab(m, 18, 10, 16, w, 9, 7.3, shade(skin, 2.9), 2.5);
  slab(m, 18, 5.6, 18.3, w - 1.6, 4.8, 5.2, shade(skin, 2.3), 2.6);
  for (const s of sides) {
    const x = 18 + s * 3.3;
    blob(m, x, 8, 21.6, 3, 1.85, 1.45, shade(skin, 3.2));
    slab(m, x, 10, 22.4, 2.85, 1.9, 1.2, () => soot);
    line(m, [18 + s * 2, 9.7, 23.65], [18 + s * 4.6, 10.45, 23.5], dwarf ? 0.96 : 0.74, lit(gem));
    tube(m, [[18 + s, 11, 23.6], [x, 12, 23.5], [18 + s * 6, 12.6, 22]], 1.18, 0.65, dwarf ? hair[2] : ash[1]);
    if (!dwarf) {
      // Two tapered strokes under each eye, following the cheekbone.
      tube(m, [[18 + s * 3, 8.5, 23.2], [18 + s * 5.6, 5.6, 21.8]], 0.69, 0.32, rogue ? wine[3] : violet[2]);
      // Swept ears with a recessed inner rim and brass ear cuffs.
      const tip = [18 + 17 * s, 17, 11];
      tube(m, [[18 + 5 * s, 9, 16], [18 + 10 * s, 11, 15], tip], 3.25, 0.32, (t) => ash[t > 0.65 ? 4 : 3]);
      tube(m, [[18 + 8 * s, 9.6, 18], [18 + 11 * s, 11.6, 16.6], tip], 1.3, 0.2, ash[1]);
      line(m, [18 + 9 * s, 8.2, 16.7], [18 + 9 * s, 10, 17.6], 0.6, BRASS[2]);
      blob(m, 18 + 9 * s, 7.4, 17, 0.7, 1, 0.8, gem);
    }
  }
  slab(m, 18, 8.9, 23.4, dwarf ? 2.65 : 1.2, 2.6, dwarf ? 2.8 : 1.45, shade(skin, 3.6));
  if (dwarf) {
    const skull = m;
    m = newModel(38, 20, 36);
    // Braided forked beard, with independent rope strands and hammered clasps.
    for (let i = -2; i <= 2; i++) {
      const end = 1 + Math.abs(i) * 2;
      for (let j = 0; j < 3; j++) {
        const points = [];
        for (let k = 0; k <= 14; k++) {
          const a = j * 2.094 + k * 0.91;
          points.push([18 + i * (3.1 - k * 0.06) + Math.cos(a), 12 - (12 - end) * k / 14, 22.5 + k * 0.34 - Math.abs(i) + Math.sin(a)]);
        }
        tube(m, points, 1.45, 0.72, hair[j + 1]);
      }
      slab(m, 18 + i * 2.4, end + 2, 26.5 - Math.abs(i), 1.65, 1, 1.8, shade(BRASS, 1.9));
    }
    for (const s of sides) {
      tube(m, [[18, 12.3, 26], [18 + s * 4, 12.2, 27], [18 + s * 8, 10, 24]], 1.9, 0.8, hair[3]);
      blob(m, 18 + s * 7, 12, 20, 2.5, 4.1, 3, shade(hair, 2));
    }
    // Offset the whole face up in its grid to leave room for the beard.
    const beard = m;
    m = newModel(38, 44, 36);
    for (const [layer, offset] of [[skull, 8], [beard, 1]]) {
      for (let z = 0; z < layer.sz; z++)
        for (let y = 0; y < layer.sy; y++)
          for (let x = 0; x < layer.sx; x++)
            if (layer.has(x, y, z)) m.data[m.idx(x, y + Math.round(offset * K), z)] = layer.get(x, y, z);
    }
    // Domed iron cap with inset panels, a riveted brow and cheek guards.
    const cap = hunter ? pine : IRON;
    slab(m, 18, 22, 16, 10.2, 7.4, 9, shade(cap, 1.5), 2.4);
    slab(m, 18, 22, 16, 10.7, 1.6, 9.6, shade(BRASS, 1.5));
    for (const s of sides) {
      for (let i = 1; i < 5; i++) blob(m, 18 + s * i * 2, 22, 25.6 - i * i * 0.14, 0.6, 0.67, 0.67, BRASS[3]);
      slab(m, 18 + s * 8.3, 18.8, 19.7, 2, 4.2, 3.6, shade(cap, 1.5));
      if (hunter) {
        const x = 18 + s * 4.4;
        for (const [r, z, c] of [[4, 23, LEATHER[0]], [3.55, 24, BRASS[2]], [2.8, 25, IRON[0]], [2.1, 25.5, 0x318576]]) {
          blob(m, x, 24.3, z, r, r, 1.2, c);
        }
        blob(m, x - 0.7, 25.2, 26.6, 0.9, 0.65, 0.55, 0xb9ffcb);
      }
    }
    // Split cheek guards, a brow boss and two ridges over the helmet.
    for (const s of sides) {
      const trim = hunter ? pine : warrior ? RED : BRASS;
      tube(m, [[18, 23, hunter ? 22 : 26], [18 + 6 * s, 26, hunter ? 20 : 23], [18 + 7 * s, 29, 16], [18 + 5 * s, 26, 9]], 1.46, 0.58, trim[2]);
      tube(m, [[18 + 8 * s, 22, 22], [18 + 8 * s, 16, 23], [18 + 6 * s, 13, 24]], 1.63, 0.72, hunter ? pine[2] : IRON[2]);
      line(m, [18 + 8 * s, 20, 24], [18 + 7 * s, 15, 25], 0.59, BRASS[3]);
      if (!hunter) {
        const horn = curve([18 + 8 * s, 22, 16], [18 + 19 * s, 22, 13], [18 + 14 * s, warrior ? 34 : 30, 9], 20);
        tube(m, horn, 3.1, 0.42, t => t < 0.26 ? BRASS[2] : t < 0.36 ? BRASS[0] : t < 0.75 ? IRON[2] : FUR[5]);
      }
      tube(m, [[18 + 6 * s, 12, 23], [18 + 7 * s, 8, 25], [18 + 5 * s, 4, 27]], 1.75, 0.63, hair[2]);
      blob(m, 18 + 6 * s, 6, 26, 1.53, 0.88, 1.45, BRASS[2]);
    }
    if (hunter) {
      // A stitched green hood wraps around the goggles, with a swept feather fan.
      for (const s of sides) {
        tube(m, [[18, 29, 21], [18 + s * 8, 28, 20], [18 + s * 11, 18, 17], [18 + s * 9, 12, 10]], 2.15, 1.6, pine[2]);
        line(m, [18 + s * 8, 26, 23], [18 + s * 10, 19, 19], 0.7, BRASS[2]);
      }
    } else {
      blob(m, 18, 24, 25.5, 2.5, 2.9, 1.5, shade(BRASS, 2));
      blob(m, 18, 24, 27, 1.31, 1.8, 0.9, lit(gem));
    }
    if (warrior) {
      // A swept oxblood crest and broad hinged cheek plates.
      for (let i = 0; i < 8; i++) {
        tube(m, [[18, 28, 20 - i], [18, 35 - i * 0.35, 18 - i], [18, 36 - i, 9 - i]],
          2.2, 0.5, t => RED[t < 0.3 ? 0 : 1 + i % 3]);
      }
      for (const s of sides) {
        slab(m, 18 + s * 7, 17, 22, 2, 4, 2.4, shade(IRON, 1.45));
        line(m, [18 + s * 6, 20, 24], [18 + s * 6, 14, 24], 0.61, BRASS[2]);
      }
      line(m, [18, 20, 25], [18, 30, 19], 1.3, BRASS[2]);
    } else if (hunter) {
      for (let i = 0; i < 4; i++)
        tube(m, [[10, 23, 14], [6 + i, 28 + i, 11], [1 + i * 4, 30 + i * 3, 6]], 2.15, 0.33,
          t => t > 0.79 ? FUR[5] : i % 2 ? pine[3] : pine[2]);
    } else {
      tube(m, [[18, 20, 25], [18, 27, 23], [18, 30, 16], [18, 26, 8]], 1.6, 1.3, BRASS[2]);
      blob(m, 18, 23, 26.3, 1, 1.55, 0.9, lit(gem));
    }
  } else {
    const crown = rogue ? [soot, 0x24182e, 0x39274b, 0x4b345a] : silver;
    slab(m, 18, 15.5, 15, 8.35, 5.65, 8.9, shade(crown, 1.9), 2.4);
    slab(m, 18, 10, 11.5, 8, 8.5, 5.6, shade(crown, 1.5));
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const start = [18 + s * i * 1.5, 15 + i * 0.23, 23 - i * 0.7];
        tube(m, curve(start, [18 + s * 10, 23 - i, 14], [18 + s * (6 + i), 5 + i, 5]), 1.52, 0.48, crown[1 + i % 3]);
      }
      tube(m, [[18 + s * 5.8, 14, 21], [18 + s * 7, 10, 21], [18 + s * 6.5, 2, 23]], 1.44, 0.31, silver[3]);
    }
    // A chased metal comb, with twin temple chains and teardrop stones.
    for (const s of sides) {
      const trim = rogue ? IRON : mage ? BRASS : silver;
      for (let n = 0; n < 3; n++) {
        tube(m, [[18 + s * 5, 14 + n, 22], [18 + s * (8 + n), 17 + n, 18],
          [18 + s * (9 + n), (rogue ? 19 : 24) - n * 2, 10 - n]], 1.2, 0.22, trim[1 + n]);
      }
      line(m, [18 + s * 9, 8, 17], [18 + s * 9, 4, 18], 0.55, trim[3]);
      blob(m, 18 + s * 9, 4, 18, 1, 1.65, 1, lit(gem));
    }
    if (rogue) {
      // Deep hood with two stitched seams sweeping back from the brow.
      slab(m, 18, 17, 14, 8.7, 5.7, 9, shade(crown, 1.45), 2.3);
      for (const s of sides) {
        tube(m, [[18 + s * 7, 13, 21], [18 + s * 5, 19, 22], [18 + s * 3, 22, 16], [18, 22, 10]], 0.7, 0.45, wine[2]);
        tube(m, [[18 + s * 6, 14, 20], [18 + s * 8, 8, 19], [18 + s * 7, 3, 18]], 2.2, 2.9, crown[1]);
      }
      slab(m, 18, 5.3, 20, 7.1, 4, 5.2, shade(wine, 1.35));
      for (const s of sides) {
        tube(m, [[18, 8.1, 25], [18 + 5 * s, 7, 24.2], [18 + 7 * s, 8, 21]], 0.86, 0.55, wine[3]);
        tube(m, [[18, 13.1, 25], [18 + 6 * s, 15, 22], [18 + 8 * s, 10, 20], [18 + 8 * s, 3, 20]], 1.78, 1.1, violet[1]);
        line(m, [18, 13, 26], [18 + 6 * s, 15, 23.8], 0.55, BRASS[2]);
      }
      blob(m, 18, 14, 26, 1, 1.4, 0.7, gem);
    } else {
      line(m, [15, 5, 23.5], [21, 5, 23.5], 0.48, soot);
      if (mage) {
        for (const s of sides) {
          tube(m, [[18, 14, 24], [18 + s * 7, 17, 21], [18 + s * 10, 25, 13]], 1.7, 0.4, BRASS[2]);
          tube(m, [[18 + s * 5, 16, 22], [18 + s * 4, 20, 22], [18, 24, 20]], 1, 0.4, BRASS[3]);
          tube(m, [[18 + s * 5, 18, 12], [18 + s * 7, 11, 8], [18 + s * 6, 1, 6]], 3, 1, silver[3]);
        }
        blob(m, 18, 18, 24, 1.8, 3.6, 1.3, lit(gem));
      } else {
        for (let i = -2; i <= 2; i++) {
          tube(m, [[18 + i, 19, 14], [18 + i, 24, 10], [18 + i * 2, 22, 5], [18 + i * 2, 12, 1]], 1.9, 0.3, silver[2 + Math.abs(i)]);
        }
        slab(m, 18, 21.5, 12.5, 3.8, 1.3, 3.4, shade(BRASS, 2));
      }
      for (const s of sides) line(m, [18, 12.8, 24], [18 + 7 * s, 15, 20], 0.78, IRON[2]);
      blob(m, 18, 13.4, 24.7, 1.1, 1.6, 0.7, gem);
    }
  }
  return m;
}

// The blade curves forward in the plane of the swing. A raised spine
// separates the tempered edge from the inset channel.
function blade({ rogue, gem }, elbow, mat) {
  const m = newModel(14, 46, 26);
  const length = rogue ? 18 : 23;
  const h = length + 9;
  line(m, [7, h - 6, 9], [7, h + 6, 9], 1.4, LEATHER[1]);
  blob(m, 7, h + 6, 9, 1.85, 1.6, 1.85, BRASS[2]);
  tube(m, [[7, h - 4, 3], [7, h - 6, 9], [7, h - 8, 15]], 1.18, 0.65, BRASS[2]);
  for (let i = 0; i <= length * K; i++) {
    const t = i / (length * K);
    const z = 9 + 7 * t ** 3;
    const width = (rogue ? 2.4 : 3.35) * (1 - t ** 3);
    for (let j = -Math.round(width * K); j <= width * K; j++) {
      const rim = Math.abs(j) >= width * K - 1;
      const color = rim ? IRON[3] : j === 0 && t < 0.7 ? gem : j > 0 ? IRON[2] : IRON[1];
      for (let x = -1; x <= 1; x++) m.set(Math.round(7 * K) + x, Math.round((h - 6) * K) - i, Math.round(z * K) + j, color);
    }
  }
  for (const s of sides) {
    tube(m, [[7, h - 5, 9], [7, h - 4, 9 + 5 * s], [7, h - 10, 9 + 8 * s]],
      1.35, 0.53, t => t > 0.65 ? silver[4] : rogue ? wine[2] : silver[2]);
    blob(m, 7 + s * 1.3, h - 5, 9, 0.9, 1.6, 1.2, lit(gem));
  }
  const hand = new THREE.Group();
  hand.name = 'dagger';
  hand.position.set(0, -13 * U, 0.3 * U);
  hand.rotation.x = BLADE_GUARD.wrist;
  hand.add(mesh(m, 7, h, 9, mat));
  elbow.add(hand);
}

function rangedWeapon({ hunter, gem }, upper, mat) {
  const m = newModel(54, 28, 54);
  if (hunter) {
    slab(m, 27, 11, 21, 2.45, 2.6, 19, shade(WOOD, 2));
    slab(m, 27, 14, 25, 2.6, 1, 16, shade(IRON, 1));
    for (const z of [10, 19, 32, 39]) slab(m, 27, 12, z, 2.9, 3.2, 1, shade(BRASS, 1.6));
    for (const s of sides) {
      const tip = [27 + s * 23, 15, 25];
      const arc = curve([27, 14, 36], [27 + s * 17, 15, 37], tip, 16);
      tube(m, arc, 2.65, 0.98, t => t > 0.88 || t < 0.18 ? BRASS[2] : IRON[1]);
      tube(m, arc.map(([x, y, z]) => [x, y + 1.55, z]), 1.1, 0.41, pine[3]);
      tube(m, [[27, 13, 32], [27 + s * 15, 13, 30], tip], 1.52, 0.6, BRASS[2]);
      blob(m, ...tip, 2.55, 2, 2.65, shade(BRASS, 2));
      blob(m, tip[0], 15, 27.2, 1.36, 1.46, 0.7, lit(gem));
      line(m, tip, [27, 15, 12], 0.45, FUR[4]);
    }
    line(m, [27, 16, 12], [27, 16, 43], 0.79, IRON[3]);
    tube(m, [[27, 16, 40], [27, 16, 46]], 2.2, 0.22, gem);
  } else {
    slab(m, 27, 10, 12, 4, 3.7, 10, shade(WOOD, 2));
    for (let z = Math.round(7 * K); z < 45 * K; z++) {
      const u = z / K;
      const band = [11, 18, 31, 42].some(v => Math.abs(v - u) < 1.4);
      const radius = band ? 7.6 : u < 18 ? 6.8 : 6.1;
      for (let x = -11; x <= 11; x++) for (let y = -11; y <= 11; y++) {
        const d = Math.hypot(x, y) / K;
        if (d > radius || (u > 27 && d < 4.2)) continue;
        const c = d < 5.15 ? soot : tone(band ? BRASS : IRON, 1.35 + y / 9, x, y, z, 15);
        m.set(Math.round(27 * K) + x, Math.round(14 * K) + y, z, c);
      }
    }
    // Longitudinal ribs and red-hot vents, leaving the bore open.
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const x = 27 + 6.4 * Math.cos(angle), y = 14 + 6.4 * Math.sin(angle);
      line(m, [x, y, 18], [x, y, 43], 0.91, IRON[2]);
      for (const z of [24, 36]) line(m, [x, y, z - 2], [x, y, z + 2], 1, lit(gem));
      blob(m, x, y, 44, 1.21, 1.21, 1.04, BRASS[3]);
    }
    for (const s of sides) for (const z of [11, 18, 31, 42])
      blob(m, 27 + s * 7.5, 14, z, 0.8, 1.1, 1.1, IRON[3]);
    line(m, [27, 20, 12], [27, 24, 9], 0.87, LEATHER[2]);
    blob(m, 27, 24, 9, 1.1, 1.3, 1, lit(gem));
  }
  const gun = new THREE.Group();
  gun.name = 'gun';
  gun.position.set(6 * U, 12 * U, 0.12);
  gun.rotation.x = -0.08;
  gun.add(mesh(m, 27, 14, 0, mat));
  const muzzle = new THREE.Group();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, hunter ? 2 * U : 0, 46 * U);
  gun.add(muzzle);
  upper.add(gun);
}

const arcane = [0x4d2384, 0x8d45ea, 0xcc84ff, 0xffedff];

function moonStaff() {
  const m = newModel(24, 68, 16);
  line(m, [12, 2, 8], [12, 50, 8], 1.35, IRON[1]);
  for (const s of sides) {
    tube(m, [[12, 39, 8], [12 + s * 4, 46, 8], [12 + s * 10, 50, 8], [12 + s * 11, 58, 8]], 1.5, 0.27, silver[3]);
    blob(m, 12 + s * 7, 46, 8, 0.95, 1.8, 0.95, lit(arcane[2]));
  }
  for (const y of [3, 14, 28, 39, 45, 48]) blob(m, 12, y, 8, 2, 1.2, 2, shade(BRASS, 2));
  for (const s of sides) {
    tube(m, [[12, 47, 8], [12 + s * 7, 51, 8], [12 + s * 8, 57, 8], [12 + s * 4, 64, 8]],
      2, 0.3, t => BRASS[t < 0.35 ? 1 : t < 0.74 ? 2 : 3]);
    tube(m, [[12 + s * 2, 49, 9], [12 + s * 6, 53, 9], [12 + s * 6, 58, 9]], 0.95, 0.25, lit(arcane[1]));
  }
  for (const s of sides) tube(m, [[12, 56, 8], [12, 56 + s * 6, 8]], 3.45, 0.25, t => lit(arcane[t < 0.36 ? 2 : 1]));
  line(m, [12, 54, 11], [12, 58, 11], 0.65, lit(arcane[3]));
  return m;
}

function runeHammer() {
  const m = newModel(18, 44, 32);
  line(m, [9, 2, 16], [9, 38, 16], 1.7, WOOD[2]);
  for (const y of [3, 14, 22, 28]) blob(m, 9, y, 16, 2.3, 1.25, 2.3, shade(BRASS, 1.8));
  slab(m, 9, 35, 16, 5, 5.8, 11, shade(IRON, 1.25), 4);
  for (const s of sides) {
    slab(m, 9, 35, 16 + s * 8, 5.65, 6.5, 1.2, shade(BRASS, 1.8));
    slab(m, 9, 35, 16 + s * 11, 6.3, 6.8, 2.2, shade(IRON, 1.8), 4);
    slab(m, 9, 35, 16 + s * 13.3, 5, 5.2, 0.76, shade(IRON, 0.7));
    const z = 16 + s * 14;
    tube(m, [[9, 31, z], [13, 35, z], [9, 39, z], [5, 35, z], [9, 31, z]], 0.87, 0.87, BRASS[2]);
    line(m, [9, 33, z], [9, 37, z], 0.9, lit(0xff8e33));
    const x = 9 + 5 * s;
    tube(m, [[x, 30, 16], [x, 35, 12], [x, 40, 16], [x, 35, 20], [x, 30, 16]], 0.85, 0.85, BRASS[2]);
    line(m, [x, 33, 16], [x, 37, 16], 0.95, lit(0xff6932));
  }
  return m;
}

// Reuse the same hammered metal, fur and strap painters as the orcs.
// Replace only the dye and sleeve colours, preserving voxel flags and shading.
function raider(kind, cloth, gem) {
  const hunter = kind === 'darkdwarfhunter';
  const rogue = kind === 'darkelfrogue';
  const dwarf = kind.startsWith('darkdwarf');
  const mage = kind === 'darkelfmage';
  const warrior = kind === 'darkdwarfwarrior';
  const spec = { dwarf, hunter, rogue, mage, warrior, gem };
  const gear = mage ? warband.caster : hunter || kind === 'darkelfscout' ? warband.light : warband.heavy;
  const dyes = new Map();
  for (const [from, to] of [[RED, cloth], [FUR, dwarf ? FUR : silver]]) {
    from.forEach((c, i) => dyes.set(c, to[Math.min(i, to.length - 1)]));
  }
  if (mage) warband.FEL.forEach((c, i) => dyes.set(c, arcane[i]));
  const fabric = rogue ? [0x12101c, 0x201729, 0x2e2539, 0x413349, 0x61465b, 0x776080]
    : dwarf ? shale : ash;
  function dye(m) {
    for (let i = 0; i < m.data.length; i++) {
      const v = m.data[i];
      const c = dyes.get(v & 0xffffff);
      if (c !== undefined) m.data[i] = (v & ~0xffffff) | c;
    }
    return m;
  }
  const build = warband.create({
    kind, skin: fabric,
    head: () => face(spec), headPivot: dwarf ? 9 : 1,
    torso() {
      const m = dye(gear.torso());
      for (const s of sides) {
        tube(m, [[32 + s * 8, 32, 25], [32 + s * 5, 29, 29], [32, 26, 30]], 1.9, 1.1, cloth[2]);
        if (dwarf) {
          // Leather mantles for the trackers, steel over red enamel for the
          // guard and vented bronze caps for the cannon crew.
          const cap = hunter ? pine : warrior ? IRON : BRASS;
          const cx = 32 + s * 15;
          slab(m, cx, 32, 20, 7.7, 3.5, 9.1, shade(cap, 1.25), 3);
          for (let j = 0; j < 3; j++) {
            const x = cx + s * (j - 1) * 2.5;
            tube(m, [[x, 31, 29], [x, 36, 24], [x, 36, 17], [x, 31, 11]], 1.1, 0.8,
              j === 1 ? BRASS[2] : hunter ? pine[3] : warrior ? RED[2] : IRON[1]);
          }
          blob(m, cx, 31, 29, 2.9, 2.8, 1.1, BRASS[1]);
          blob(m, cx, 31, 30, 2.1, 2, 0.9, IRON[0]);
          blob(m, cx, 31, 30.8, 1.2, 1.35, 0.6, lit(gem));
          for (let i = 0; i < 3; i++) {
            const y = 22 + i * 3;
            const rim = [32 + s * 14, y + 5, 24];
            tube(m, [[32 + s * 4, y - 2, 29], [32 + s * 10, y, 28], rim], 2.2, 1.1, hunter ? pine[1] : IRON[1]);
            tube(m, [[32 + s * 4, y - 3, 30], [32 + s * 10, y - 1, 29], rim], 0.82, 0.55, i === 2 ? BRASS[2] : warrior ? RED[1] : LEATHER[1]);
          }
        }
        if (hunter) for (let i = 0; i < 3; i++) {
          const x = 32 + s * (10 + i * 1.7);
          line(m, [32 + s * 8, 25, 11], [x, 40 + i, 7], 0.7, WOOD[3]);
          blob(m, x, 39 + i, 7, 1, 2.4, 1, pine[3]);
        }
      }
      if (!dwarf) {
        const metal = mage ? BRASS : silver;
        for (const s of sides) {
          // Overlapping gorget leaves close into one plate. Only the top one has a bright rim: a rim on each reads as ribs.
          for (let n = 0; n < 3; n++) {
            const y = 21 + 3 * n;
            const tip = [32 + s * (12 - n), y + 8, 24];
            tube(m, [[32, y - 2, 30], [32 + s * 7, y + 1, 29], tip], 2.3, 1.7, mage ? violet[n === 1 ? 2 : 1] : rogue ? wine[1] : IRON[n === 1 ? 2 : 1]);
            tube(m, [[32, y - 3, 31], [32 + s * 7, y, 30], tip], n === 2 ? 0.8 : 0.5, 0.38, n === 2 ? metal[3] : mage ? BRASS[0] : metal[1]);
          }
          line(m, [32, 25, 32], [32 + s * 5, 29, 31], 0.75, metal[2]);
        }
        blob(m, 32, 19, 32, 0.95, 1.5, 0.8, lit(gem));
      }
      blob(m, 32, 26, 30.5, 2.1, 2.5, 1.1, BRASS[2]);
      blob(m, 32, 26, 31.5, 1.2, 1.5, 0.7, gem);
      return m;
    },
    skirt: [() => dye(gear.skirt[0]()), ...gear.skirt.slice(1)],
    arm(s, seed) {
      const m = dye(gear.arm(s, seed));
      // Gloves and cuffs follow the knuckles of the warband fist.
      for (let z = 0; z < m.sz; z++) for (let y = 0; y < 6 * K; y++)
        for (let x = 0; x < m.sx; x++) {
          const index = fabric.indexOf(m.get(x, y, z) & 0xffffff);
          if (index >= 0) m.set(x, y, z, LEATHER[Math.max(0, index - 2)]);
        }
      return m;
    },
    leg(s, seed) {
      const m = dye(gear.leg(s, seed));
      // Quilted breeches beneath the tassets.
      for (let i = 0; i < m.data.length; i++) {
        const index = fabric.indexOf(m.data[i] & 0xffffff);
        if (index >= 0) m.data[i] = (m.data[i] & ~0xffffff) | LEATHER[Math.max(0, index - 2)];
      }
      slab(m, 16, 2.5, 17, 5.95, 2.55, 9.7, shade(LEATHER, 1.55));
      slab(m, 16, 2.2, 23, 5.9, 2.2, 4.3, shade(IRON, 1.4));
      return m;
    },
    ...(mage ? {
      hand: ['orcHand', moonStaff, { x: 12, y: 22, z: 8 }, GRIP.warlock],
      orb: true, orbPalette: arcane,
    } : warrior ? {
      hand: ['orcHand', runeHammer, { x: 9, y: 9, z: 16 }, { turn: [0, 0, 0], wrist: GRIP.warrior.wrist }],
    } : {
      equip(upper, elbow, side, mat) {
        if (dwarf) {
          if (side > 0) rangedWeapon(spec, upper, mat);
        } else if (rogue || side > 0) blade(spec, elbow, mat);
      },
    }),
  });
  return () => {
    const model = build();
    const p = model.parts;
    const hip = p.body.parent;
    hip.scale.set(dwarf ? 1.04 : 0.76, 1, dwarf ? 1 : 0.84);
    hip.position.y = (dwarf ? 17 : 28) * U;
    p.body.scale.y = dwarf ? 0.87 : 1;
    p.head.scale.y = dwarf ? 1.12 : 1;
    for (const side of ['L', 'R']) {
      p['leg' + side].scale.y = dwarf ? 17 / 28 : 1;
      if (dwarf) continue;
      const arm = p['arm' + side];
      arm.rotation.z = side === 'L' ? -0.13 : 0.13;
      const armed = side === 'R' || rogue;
      arm.rotation.x = armed ? BLADE_GUARD.arm : 0.06;
      p['elbow' + side].rotation.x = armed ? BLADE_GUARD.elbow : -0.35;
    }
    if (mage) p.orb.position.set(0, -15 * U, 8 * U);
    if (mage || warrior) {
      p.armR.rotation.set(warrior ? -0.4 : -0.12, 0, warrior ? 0.29 : 0.1);
      p.elbowR.rotation.x = warrior ? -1 : -0.95;
      p.armL.rotation.z = 0.1;
      p.elbowL.rotation.x = warrior ? -0.28 : -0.5;
    } else if (dwarf) {
      p.armL.rotation.set(dwarfGrip.armL, 0, dwarfGrip.armLZ);
      p.armR.rotation.set(dwarfGrip.chop, 0, dwarfGrip.chopZ);
      p.elbowL.rotation.set(dwarfGrip.flexL, 0, 0.25);
      p.elbowR.rotation.set(dwarfGrip.flex, 0, -0.35);
    }
    return model;
  };
}

export const buildDarkElfScout = raider('darkelfscout', violet, 0x57ffde);
export const buildDarkElfRogue = raider('darkelfrogue', wine, 0xd696ff);
export const buildDarkDwarfCannoneer = raider('darkdwarfcannoneer', rust, 0xff9f23);
export const buildDarkDwarfHunter = raider('darkdwarfhunter', pine, 0x9cfc8a);
export const buildDarkElfMage = raider('darkelfmage', violet, arcane[2]);
export const buildDarkDwarfWarrior = raider('darkdwarfwarrior', RED, 0xff7934);
