import { hash3, shade } from '../engine/voxel.js';
import { facesFor, spotOn } from './facetRock.js';
import { cragPlanes } from './rockSculpt.js';
import { addCutLook, cutRock } from './rockLooks.js';

/** The great stones of the mouth of Blacktide Rock: cut like every other rock of the coast, those that hang over it with an underside to be seen. */

const DRY = { lo: 0x46505a, mid: 0x6a7680, hi: 0x929ea6, dust: 0x39433f };
const BEDS = [DRY, { lo: 0x3f4850, mid: 0x5f6a72, hi: 0x848f96, dust: 0x39433f }, { lo: 0x4c5458, mid: 0x747c80, hi: 0x9aa2a4, dust: 0x39433f }];
const GREEN = [0x3f8434, 0x50983e, 0x66ae48, 0x84c456];

/** The brow: dry shore stone in thick beds, moss over its top and hanging in the mouth. */
addCutLook('cove-brow', () => ({
  pal: (row) => BEDS[((row % 3) + 3) % 3], tints: [0x7c7a6e, 0x4e5e70], strong: 1.4, dip: [0.05, 0.03], crack: { n: 5, color: 0x23282c }, foot: 0.7, floor: -3,
  cover: { tones: GREEN, from: 0.3, amount: 0.72, thick: 0.05, spill: 0.2, tufts: 0.35, blades: { len: 0.24, lo: 0x2f8a40, hi: 0x86d060 }, edge: shade(GREEN[0], 0.9) },
}));
/** The stones wedged under it. */
addCutLook('cove-wedge', () => ({ pal: DRY, tints: [0x7c7a6e, 0x4e5e70], strong: 1.3, crack: { n: 2, color: 0x23282c }, foot: 0.7, floor: -3 }));

/** The jambs stand in the tide: black and wet below its line, salt along it, barnacles and weed under that. */
const TIDE = 3.4;
const WET = { lo: 0x262c32, mid: 0x3a4248, hi: 0x525c62, dust: 0x24302a };
addCutLook('cove-jamb', () => ({
  // Row 0 is also what bevels are painted with, at any height; as a course it lies under the sand.
  pal: (row) => (row && row < 6 ? WET : row === 6 ? { lo: 0x7c8280, mid: 0x989c96, hi: 0xb4b6ae } : BEDS[Math.abs(row) % 3]), tints: [0x7c7a6e, 0x4e5e70], strong: 1.4, dip: [0.03, 0.02], bed: 0.56, crack: { n: 5, color: 0x1e2226, len: 0.24 }, foot: 0.8,
  cover: { tones: GREEN, from: 0.5, amount: 0.6, thick: 0.05, spill: 0.16, low: 9, edge: shade(GREEN[0], 0.9) },
  after: (c) => {
    const list = facesFor(c, (f) => f.n[1] < 0.8 && f.n[1] > -0.2);
    for (let k = 0; k < 90 && list.length; k++) {
      const { f, s } = list[k % Math.min(14, list.length)];
      const p = spotOn(f, hash3(k, 1, c.seed, 831), hash3(k, 2, c.seed, 832));
      if (p[1] > TIDE || p[1] < 1 || c.clear(p, s.ci) < 0.02) continue;
      if (k % 3) {
        const r = 0.07 + hash3(k, 3, c.seed, 833) * 0.07;
        c.S.prism(p, f.n, r * 1.3, r * 1.5, k % 2 ? 0xd8d2be : 0xb4ae9c, { sides: 5, shoulder: 0.5, neck: 0.5, tip: 0x6a675c, foot: 0.8 });
      } else {
        const yaw = Math.atan2(f.n[2], f.n[0]);
        for (let b = -1; b <= 1; b++) c.S.leaf({ at: [p[0] + f.n[0] * 0.03, p[1], p[2] + f.n[2] * 0.03], yaw: yaw + b * 0.6, up: -0.5, down: -1.55, len: 0.6 + hash3(k, b, c.seed, 834) * 0.5, w: [0.12, 0.16, 0.06], color: b ? 0x3c7a3a : 0x5a9440, dark: 0.75 });
      }
    }
  },
}));

/** A thick bed: nine sides struck to different depths, a level top and underside, broken away beneath if it `hangs`. */
function bed(cx, cy, cz, rx, ry, rz, seed, { hangs = false, lean = 0.42 } = {}) {
  const r = (k, q) => hash3(k, q, seed, 830);
  const planes = [[(r(0, 1) - 0.5) * 0.12, 1, (r(0, 2) - 0.5) * 0.12, ry * 0.96], [(r(1, 1) - 0.5) * 0.1, -1, (r(1, 2) - 0.5) * 0.1, ry * 0.96]];
  for (let k = 0; k < 9; k++) {
    const a = ((k + (r(k, 3) - 0.5) * 0.6) / 9) * Math.PI * 2;
    const up = hangs ? (r(k, 4) - 0.35) * 0.5 : r(k, 4) * lean;
    const n = [Math.cos(a), up, Math.sin(a)];
    planes.push([...n, Math.hypot(n[0] * rx, up * ry, n[2] * rz) * (0.92 + r(k, 5) * 0.14)]);
  }
  if (hangs) for (let k = 0; k < 4; k++) {
    const a = ((k + r(k, 6)) / 4) * Math.PI * 2;
    const n = [Math.cos(a) * 0.72, -0.7, Math.sin(a) * 0.72];
    planes.push([...n, Math.hypot(n[0] * rx, 0.7 * ry, n[2] * rz) * (0.86 + r(k, 7) * 0.1)]);
  }
  return { cx, cy, cz, planes: planes.map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d / l]; }) };
}

/** A stone `w` × `d` × `h` hung so that its underside lies at the origin: the brow laid across the mouth, or a wedge under it. */
export function hungStone({ seed, w, d, h, brow = false }) {
  const lay = (u, v, H) => {
    if (brow) return [
      bed(0, H * 0.27, 0, u, H * 0.27, v * 0.94, seed + 1, { hangs: true }),
      bed(-u * 0.05, H * 0.6, -v * 0.08, u * 0.86, H * 0.2, v * 0.86, seed + 2),
      bed(u * 0.12, H * 0.86, -v * 0.14, u * 0.58, H * 0.15, v * 0.66, seed + 3),
      bed(-u * 0.56, H * 0.36, v * 0.24, u * 0.36, H * 0.26, v * 0.7, seed + 4, { hangs: true }),
      bed(u * 0.52, H * 0.3, v * 0.3, u * 0.4, H * 0.24, v * 0.66, seed + 5, { hangs: true }),
    ];
    const lump = (x, y, z, a, b, c, k) => {
      const C = cragPlanes(u * x, H * y, v * z, u * a, H * b, v * c, seed * 7 + k, 12);
      return { ...C, planes: [...C.planes, [0.1, -0.99, 0.08, H * b * 0.9], [-0.6, -0.75, 0.28, H * b * 0.95], [0.5, -0.7, -0.5, H * b * 0.95]] };
    };
    return [lump(0, 0.5, 0, 0.92, 0.55, 0.92, 1), lump(-0.3, 0.32, 0.36, 0.5, 0.34, 0.5, 2), lump(0.4, 0.66, -0.2, 0.5, 0.36, 0.5, 3)];
  };
  return cutRock({ seed, shape: brow ? 'slab' : 'boulder', w, d, h, vox: 0.25, look: brow ? 'cove-brow' : 'cove-wedge' }, lay);
}

/** One of the two that stand either side of it: a pillar of bedded rock between buttresses, blocks fallen at its foot. */
export function jambStone({ seed, w, d, h }) {
  const lay = (u, v, H) => {
    const r = (k) => hash3(k, 5, seed, 835) - 0.5;
    // One stone the whole way up, courses standing out of it, a buttress to each side ending at its own height.
    const out = [bed(0, H * 0.5, 0, u * 0.74, H * 0.5, v * 0.76, seed + 1, { lean: 0.06 })];
    [[0.1, 0.13, 0.94], [0.37, 0.11, 0.86], [0.62, 0.1, 0.84], [0.85, 0.09, 0.8]].forEach(([y, t, s], k) => out.push(bed(r(k) * u * 0.16, H * y, r(k + 9) * v * 0.16, u * s, H * t, v * s, seed + 11 + k, { lean: 0.1 })));
    out.push(bed(u * 0.42, H * 0.24, v * 0.44, u * 0.46, H * 0.26, v * 0.46, seed + 40, { lean: 0.12 }), bed(-u * 0.46, H * 0.36, -v * 0.1, u * 0.42, H * 0.38, v * 0.52, seed + 41, { lean: 0.1 }));
    for (let k = 0; k < 3; k++) out.push(cragPlanes(Math.cos(k * 2.3 + seed) * u * 0.76, H * 0.05, Math.sin(k * 2.3 + seed) * v * 0.76, u * 0.34, H * 0.07, v * 0.34, seed * 3 + k, 11));
    return out;
  };
  return cutRock({ seed, shape: 'standing', w, d, h, vox: 0.25, look: 'cove-jamb' }, lay);
}
