import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto: a long sea-serpent body in ten jointed segments, clad in
 * midnight-blue scales shot through with glowing lightning veins, a frill of long swept spines down the back and
 * fanning behind the skull, spined fins along the flanks, glowing eyes and teeth, and a spined tail fluke.
 * +z forward, +y up. Design unit 1 = S world units; the body is carved at K voxels per unit.
 */
export const GRAND_S = 0.06;
const K = 2;
const h = (x, y, z, s = 0) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);

/** The storm-dark hide, kept apart from the shared palette so his gear keeps its own colours. */
const D = {
  navy: 0x19236a,
  navyHi: 0x2a3a96,
  navyLo: 0x0c1136,
  indigo: 0x222e88,
  seam: 0x080b24,
  belly: 0x23468e,
  bellyHi: 0x3f7fd0,
  vein: 0x4ff0ff,
  veinHi: 0xd0ffff,
  finBase: 0x1b2f92,
  finMid: 0x2f74e6,
  finTip: 0x74f6ff,
  web: 0x1a2a7a,
  webHi: 0x2b55c4,
  mouth: 0x140c3a,
  tongue: 0x2fb6e6,
  horn: 0x10163c,
  line: 0x38c4f2,
  tooth: 0xb4fbff,
};

/** Scales: overlapping midnight-blue rows, each with a dark seam and a faint lit rim; banded plates below. */
function scales(cy, r) {
  return (x, y, z) => {
    const v = (y - cy) / r;
    if (v < -0.5) {
      const f = (((z + 200) / 2.6) % 1);
      return jitter(f < 0.16 ? D.seam : f > 0.7 ? D.bellyHi : D.belly, 0.04, h(x, y, z, 81));
    }
    const u = (Math.atan2(y - cy, x) * r) / 1.7;
    const row = z / 2.3 + (Math.floor(u) & 1) * 0.5 + 200;
    const fz = row % 1;
    const fu = u - Math.floor(u);
    if (fz < 0.14 + (fu - 0.5) * (fu - 0.5) * 1.1) return jitter(D.navyLo, 0.04, h(x, y, z, 82));
    const n = smooth2(x * 0.15 + z * 0.08, y * 0.2, 83);
    if (fz > 0.84 && fu > 0.3 && fu < 0.7) return jitter(D.navyHi, 0.04, h(x, y, z, 85));
    const base = v > 0.6 ? D.navyLo : n > 0.64 ? D.indigo : n < 0.3 ? D.navyLo : D.navy;
    return jitter(base, 0.06, h(x, y, z, 84));
  };
}

/** Lightning: jagged glowing bolts forking down both flanks from snout to tail, and a lit line low on each side. */
const zig = (z, seed) => {
  const f = z / 3.5 + 100;
  const i = Math.floor(f);
  const a = hash3(i, seed, 7, 96) * 2 - 1;
  const b = hash3(i + 1, seed, 7, 96) * 2 - 1;
  return a + (b - a) * (f - i);
};
const BOLTS = [[0.42, 0.5, 0.4, 0], [-0.2, 0.36, 0.36, 2.6], [1.05, 0.3, 0.3, 4.6]]; // [angle up the flank, wander, half width, least body radius]
function veins(R) {
  const HY = CY + 15;
  R.paint((x, y, z, col, id, gx, gy, gz) => {
    if (id.length === 2 && id !== 's' + id[1]) return null; // not the flippers
    if (col === D.mouth || !R.exposed(gx, gy, gz)) return null;
    const cy = z < 18 ? CY : z < 34 ? CY + (z - 18) * 0.875 : id === 'jaw' ? HY - 4 : HY;
    const side = x < 0 ? 40 : 0;
    const rr = Math.hypot(x, y - cy);
    const phi = Math.atan2(y - cy, Math.abs(x));
    let on = false;
    const head = z > 34;
    const thin = Math.min(1, rr / 5) * (head ? 0.7 : 1);
    BOLTS.forEach(([p0, amp, w0, least], bi) => {
      if (on || rr < least || (head && (bi !== 0 || z > 50))) return;
      const w = Math.max(0.2, w0 * thin);
      const seed = side + bi * 3;
      if (Math.abs(phi - p0 - zig(z, seed) * amp) * rr < w) on = true;
      // Forks: some kinks throw a thinner branch back along the body.
      if (head || rr < 3) return;
      const f = z / 3.5 + 100;
      for (let k = Math.floor(f) + 1; k <= Math.floor(f) + 3 && !on; k++) {
        const hk = hash3(k, seed, 11, 97);
        if (hk < 0.58) continue;
        const zk = (k - 100) * 3.5;
        const len = 4 + hk * 5;
        if (zk - z > len) continue;
        const root = p0 + (hash3(k, seed, 7, 96) * 2 - 1) * amp;
        const dir = hash3(k, seed, 13, 98) > 0.5 ? 1 : -1;
        if (Math.abs(phi - root - dir * (zk - z) * 0.085) * rr < w * 0.62) on = true;
      }
    });
    if (on) R.tintG(gx, gy, gz, h(x, y, z, 94) > 0.7 ? D.veinHi : D.vein, true);
    else if (z < 30 && Math.abs(phi + 0.66) * rr < 0.3 && ((z + 300) / 5) % 1 < 0.72) R.tintG(gx, gy, gz, D.line, true);
    return null;
  });
}

const spineCol = (x, y, z, t) => jitter(t < 0.4 ? mix(D.finBase, D.finMid, t / 0.4) : mix(D.finMid, D.finTip, (t - 0.4) / 0.6), 0.04, h(x, y, z, 87));
const webCol = (x, y, z) => jitter(h(x * 0.5, y * 0.5, z * 0.5, 88) > 0.7 ? D.webHi : D.web, 0.05, h(x, y, z, 89));
const at = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const norm = (d) => {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};

/** One long fin spine: dark at the root, running to a glowing tip. */
function spine(R, base, dir, len, r = 0.9) {
  const tip = at(base, dir, len);
  R.cap(base, tip, r, 0.3, spineCol);
  const k0 = 0.68;
  R.cap(at(base, dir, len * k0), tip, r + (0.3 - r) * k0, 0.3, (x, y, z, t) => spineCol(x, y, z, k0 + t * (1 - k0)), [1, 1, 1], true);
}

/** A frill: spines [base, dir, len] joined by webbing over their lower reach. */
function frill(R, list, web = 0.62, r = 0.9) {
  for (let i = 0; i < list.length - 1; i++) {
    const [b0, d0, l0] = list[i];
    const [b1, d1, l1] = list[i + 1];
    for (let t = 0; t <= web; t += 0.07) R.cap(at(b0, d0, l0 * t), at(b1, d1, l1 * t), 0.38, 0.38, webCol);
  }
  for (const [b, d, l] of list) spine(R, b, d, l, r);
}

/** Ten body segments, front to back: [z0, z1, radius0, radius1]. Head and neck rise ahead of them. */
export const SEGS = [];
{
  let z = 18;
  for (let i = 0; i < 10; i++) {
    const len = 14 - i * 0.3;
    const r0 = Math.max(1.6, 7 - Math.max(0, i - 1) * 0.62);
    const r1 = Math.max(1.2, 7 - Math.max(0, i) * 0.62);
    SEGS.push([z, z - len, r0, r1]);
    z -= len;
  }
}
const CY = 8;

function sculpt() {
  const R = new Rig(-26, -6, -134, 26, 48, 66, K);
  const HY = CY + 15;
  const X0 = 0.25; // the midline voxel column, so thin fins keep a clean edge

  // ---- Flesh first, so the lightning can be laid over one continuous hide. ----
  R.own('neck');
  R.cap([0, CY, 18], [0, CY + 14, 34], 6.4, 5, scales(CY + 7, 6));

  R.own('head');
  R.ell([0, HY + 0.8, 37], [5, 4.3, 6.4], scales(HY, 5));
  R.cap([0, HY, 40], [0, HY - 0.8, 56], 4.1, 2.1, scales(HY - 1, 4), [1.05, 0.7, 1]);
  R.cap([0, HY + 2.2, 38], [0, HY + 0.6, 54], 1.5, 0.8, scales(HY - 1, 4)); // the ridge down the snout
  const gum = (z) => (4.1 - (z - 40) * 0.125) * 0.82;
  for (let z = 42; z < 55.5; z += 0.5) R.box(-gum(z), HY - 3.2, z, gum(z), HY - 2.5, z + 0.5, () => D.mouth);
  for (const s of [1, -1]) {
    R.cap([s * 1.6, HY + 3.4, 37], [s * 3.2, HY + 3.6, 45], 1.1, 0.6, () => D.navyLo); // brow
    R.ell([s * 1.1, HY + 0.4, 55.6], [0.7, 0.6, 0.7], () => D.seam); // nostril
    R.cap([s * 4, HY - 0.6, 36], [s * 4.6, HY - 1.6, 31], 1.6, 0.8, scales(HY, 5)); // cheek
  }

  R.own('jaw');
  R.cap([0, HY - 3.6, 37], [0, HY - 4.2, 54], 3.7, 1.9, scales(HY - 6, 3), [1.1, 0.6, 1]);
  R.box(-2.6, HY - 3.6, 42, 2.6, HY - 3, 53, () => D.mouth);
  R.cap([0, HY - 3.2, 42], [0, HY - 3.2, 50], 1.3, 0.7, () => D.tongue, [1, 0.3, 1], true);

  SEGS.forEach(([z0, z1, r0, r1], i) => {
    R.own(`s${i}`);
    R.cap([0, CY, z0], [0, CY, z1], r0, r1, scales(CY, (r0 + r1) / 2), [1.02, 0.94, 1]);
  });

  const limbAt = { FL: [1, SEGS[0][1] + 4], FR: [-1, SEGS[0][1] + 4], BL: [1, SEGS[4][1] + 4], BR: [-1, SEGS[4][1] + 4] };
  for (const [id, [s, z]] of Object.entries(limbAt)) {
    R.own(id);
    R.cap([s * 5, CY - 2, z], [s * 9, CY - 5, z + 1.5], 2, 1.5, scales(CY - 3, 2));
    R.ell([s * 9.8, CY - 5.8, z + 3], [2.2, 1, 2.6], scales(CY - 5, 2));
  }

  veins(R);

  // ---- Spines, fins, eyes and teeth over the top. ----
  R.own('neck');
  frill(R, [0.1, 0.4, 0.7].map((t) => [[X0, CY + 5.4 + t * 14, 17 + t * 16], norm([0, 0.55, -0.85]), 10 - t * 2]), 0.6);

  R.own('head');
  for (const s of [1, -1]) {
    R.ell([s * 3.5, HY + 2.1, 42], [1.3, 1.1, 1.9], () => D.vein, true);
    R.ell([s * 4.3, HY + 2.3, 42.4], [0.6, 0.7, 1], () => D.veinHi, true);
    R.cap([s * 4.4, HY + 3, 42.2], [s * 4.4, HY + 1.4, 42.2], 0.36, 0.36, () => D.seam); // slit pupil
    for (let z = 43.5; z <= 55; z += 2.25) {
      const x = s * (gum(z) - 0.3);
      const long = Math.round((z - 43.5) / 2.25) % 2 === 0;
      R.cap([x, HY - 2.9, z], [x, HY - (long ? 5.6 : 4.4), z + 0.4], 0.5, 0.25, () => D.tooth, [1, 1, 1], true);
    }
    // Horns sweep back over the mane.
    R.cap([s * 2.4, HY + 4, 36], [s * 4.2, HY + 8.5, 29], 1.3, 0.8, () => D.horn);
    R.cap([s * 4.2, HY + 8.5, 29], [s * 4.8, HY + 11, 21], 0.8, 0.3, (x, y, z, t) => mix(D.horn, D.finTip, t));
    R.cap([s * 4.6, HY + 10.2, 23.6], [s * 4.8, HY + 11, 21], 0.5, 0.3, () => D.finTip, [1, 1, 1], true);
    // Chin barbels.
    R.cap([s * 2.2, HY - 5, 48], [s * 3, HY - 8.5, 44], 0.5, 0.3, spineCol);
  }
  // The mane: a fan of long spines right round the back of the skull.
  const mane = [];
  for (let a = -2.15; a <= 2.151; a += 0.43) {
    const up = Math.cos(a);
    const out = Math.sin(a);
    mane.push([[out * 3.9 + (Math.abs(out) < 0.05 ? X0 : 0), HY + 0.6 + up * 3.4, 33.5], norm([out * 0.62, up * 0.62, -0.78]), 11.5 + up * 3 + (Math.round(a / 0.43) & 1) * 2.2]);
  }
  frill(R, mane, 0.55, 1);
  // A short crest between the brows.
  frill(R, [[41, 3.2], [44.5, 2.6], [48, 2]].map(([z, l]) => [[X0, HY + 3.2 - (z - 41) * 0.12, z], norm([0, 0.8, -0.6]), l]), 0.7, 0.6);

  R.own('jaw');
  for (const s of [1, -1]) for (let z = 44.6; z <= 52.5; z += 2.25) R.cap([s * (2.6 - (z - 42) * 0.08), HY - 3.4, z], [s * (2.6 - (z - 42) * 0.08), HY - 1.5, z + 0.2], 0.5, 0.25, () => D.tooth, [1, 1, 1], true);
  frill(R, [[50, 2.4], [46, 3.4], [42, 4.4], [38.5, 5]].map(([z, l]) => [[X0, HY - 6 - (50 - z) * 0.05, z], norm([0, -0.75, -0.66]), l]), 0.6, 0.6);

  SEGS.forEach(([z0, z1, r0, r1], i) => {
    R.own(`s${i}`);
    const zm = (z0 + z1) / 2;
    const rm = (r0 + r1) / 2;
    const rAt = (z) => (r0 + ((r1 - r0) * (z0 - z)) / (z0 - z1)) * 0.94;
    // Dorsal frill: three swept spines a segment, tall over the shoulders and dwindling to the tail.
    const L = Math.max(3.2, 12.5 - i * 1.02);
    const n = i < 8 ? 3 : 2;
    const dorsal = [];
    for (let j = 0; j < n; j++) {
      const z = z0 - ((j + 0.35) / n) * (z0 - z1);
      dorsal.push([[X0, CY + rAt(z) * 0.86, z], norm([0, 0.72, -0.7]), L * (0.8 + 0.4 * hash3(i, j, 3, 95))]);
    }
    frill(R, dorsal, 0.6, Math.max(0.6, 0.95 - i * 0.04));
    // A lesser frill under the tail.
    if (i >= 5) frill(R, [0.25, 0.75].map((t) => [[X0, CY - rAt(z0 - t * (z0 - z1)) * 0.8, z0 - t * (z0 - z1)], norm([0, -0.6, -0.8]), L * 0.55]), 0.6, 0.6);
    if (i >= 1 && i <= 4) {
      for (const s of [1, -1]) {
        R.own(`w${i}${s > 0 ? 'L' : 'R'}`);
        const b = [s * rm * 0.86, CY + rm * 0.3 + 0.25, zm + 2];
        const len = 11.5 - i * 1.2;
        frill(R, [[s, 0.5, 0.15], [s, 0.32, -0.3], [s, 0.14, -0.7], [s * 0.7, -0.02, -1]].map((d, j) => [b, norm(d), len * (1 - Math.abs(j - 1.2) * 0.13)]), 0.66, 0.75);
      }
    }
    if (i === 9) {
      R.own('fluke');
      frill(R, [[0, 1, -0.5], [0, 0.55, -0.9], [0, 0.12, -1], [0, -0.3, -0.95], [0, -0.8, -0.6]].map((d, j) => [[X0, CY, z1 + 1], norm(d), [10, 13, 15, 12, 8][j]]), 0.7, 0.7);
    }
  });

  // Flippers: three webbed spines off each stubby arm.
  for (const [id, [s, z]] of Object.entries(limbAt)) {
    R.own(id);
    frill(R, [-1, 0, 1].map((d) => [[s * 9.8, CY - 5.75, z + 4.4], norm([s * (0.25 + d * 0.5), -0.12, 1 - Math.abs(d) * 0.2]), 5 - Math.abs(d)]), 0.7, 0.6);
  }
  return R;
}

const SPEC = (() => {
  const HY = CY + 15;
  const s = [
    { id: 's0', parent: null, pivot: [0, CY, SEGS[0][0]] },
    { id: 'neck', parent: 's0', pivot: [0, CY, 18] },
    { id: 'head', parent: 'neck', pivot: [0, HY, 34] },
    { id: 'jaw', parent: 'head', pivot: [0, HY - 3.4, 38] },
  ];
  for (let i = 1; i < SEGS.length; i++) s.push({ id: `s${i}`, parent: `s${i - 1}`, pivot: [0, CY, SEGS[i][0]] });
  for (let i = 1; i <= 4; i++) for (const side of ['L', 'R']) s.push({ id: `w${i}${side}`, parent: `s${i}`, pivot: [(side === 'L' ? 1 : -1) * 5, CY + 2, (SEGS[i][0] + SEGS[i][1]) / 2 + 2] });
  s.push({ id: 'fluke', parent: 's9', pivot: [0, CY, SEGS[9][1] + 1] });
  s.push({ id: 'FL', parent: 's0', pivot: [5, CY - 2, SEGS[0][1] + 4] });
  s.push({ id: 'FR', parent: 's0', pivot: [-5, CY - 2, SEGS[0][1] + 4] });
  s.push({ id: 'BL', parent: 's4', pivot: [5, CY - 2, SEGS[4][1] + 4] });
  s.push({ id: 'BR', parent: 's4', pivot: [-5, CY - 2, SEGS[4][1] + 4] });
  return s;
})();

let kind = null;
export function buildGrandiose() {
  if (!kind) kind = makeKind(sculpt(), SPEC, GRAND_S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat);
  const parts = {
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    body: g.s0,
    segs: SEGS.map((_, i) => g[`s${i}`]),
    wings: [1, 2, 3, 4].map((i) => [g[`w${i}L`], g[`w${i}R`]]),
    fluke: g.fluke,
    legs: [g.FL, g.FR, g.BL, g.BR],
  };
  return { root, mat, parts, tris: kind.tris };
}
