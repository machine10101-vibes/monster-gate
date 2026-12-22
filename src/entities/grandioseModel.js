import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto: a long sea-serpent body in ten jointed segments, clad in
 * midnight-blue scales with a broken line of luminous scales, a frill of long swept spines down the back and
 * fanning behind the skull, spined fins along the flanks, glowing eyes and teeth, and a spined tail fluke.
 * +z forward, +y up. Design unit 1 = S world units; the body is carved at K voxels per unit.
 */
export const GRAND_S = 0.06;
const K = 2;
const h = (x, y, z, s = 0) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);

/** The storm-dark hide, kept apart from the shared palette so his gear keeps its own colours. */
const D = {
  navy: 0x174256,
  navyHi: 0x3e7786,
  navyLo: 0x0b2134,
  indigo: 0x1f5765,
  seam: 0x102533,
  belly: 0x507379,
  bellyHi: 0x89a9a4,
  finBase: 0x0d2339,
  finMid: 0x225369,
  finTip: 0x59adae,
  web: 0x302c55,
  webHi: 0x695689,
  mouth: 0x160f28,
  tongue: 0x985583,
  horn: 0x101c30,
  line: 0x49baba,
  tooth: 0xd7e6cf,
};

/** Scales: overlapping midnight-blue rows, each with a dark seam and a faint lit rim; banded plates below. */
function scales(cy, r) {
  return (x, y, z) => {
    const v = (y - cy) / r;
    if (v < -0.5) {
      const f = ((z + 200 - Math.abs(x) * 0.38) / 2.9) % 1;
      return jitter(f < 0.16 ? D.seam : f > 0.7 ? D.bellyHi : D.belly, 0.04, h(x, y, z, 81));
    }
    const u = (Math.atan2(y - cy, x) * r) / 2.45;
    const row = z / 3.1 + (Math.floor(u) & 1) * 0.5 + 200;
    const fz = row % 1;
    const fu = u - Math.floor(u);
    const lip = fz - (fu - 0.5) ** 2 * 1.3;
    if (lip < 0.04) return D.seam;
    if (lip < 0.19) return v > 0.36 ? D.navy : D.navyHi;
    const n = smooth2(x * 0.15 + z * 0.08, y * 0.2, 83);

    const base = v > 0.68 ? D.navyLo : n > 0.64 ? D.indigo : n < 0.3 ? D.navyLo : D.navy;
    return jitter(base, 0.06, h(x, y, z, 84));
  };
}

// Paired rows of little photophores trace the lateral line. Keep the
// emission sparse so that the silhouette survives the windup flash.
function pearls(R) {
  R.paint((x, y, z, col, id, gx, gy, gz) => {
    if (id[0] !== 's' || !R.exposed(gx, gy, gz)) return null;
    const a = Math.atan2(y - CY, Math.abs(x));
    const phase = z + 0.8 * Math.sin(0.43 * z);
    if (Math.abs(a + 0.32 - 0.09 * Math.cos(z * 0.46)) < 0.09 && Math.cos(phase * 1.7) > 0.65)
      R.tintG(gx, gy, gz, D.line, true);
    return null;
  });
}

const spineCol = (x, y, z, t) => jitter(t < 0.4 ? mix(D.finBase, D.finMid, t / 0.4) : mix(D.finMid, D.finTip, (t - 0.4) / 0.6), 0.04, h(x, y, z, 87));

const at = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const norm = (d) => {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};

/** One long fin spine: dark at the root, running to a glowing tip. */
function spine(R, base, dir, len, r = 0.9) {
  const tip = at(base, dir, len);
  R.cap(base, tip, r, 0.3, spineCol);
  const k0 = 0.94;
  R.cap(at(base, dir, len * k0), tip, r + (0.3 - r) * k0, 0.3, (x, y, z, t) => spineCol(x, y, z, k0 + t * (1 - k0)), [1, 1, 1], true);
}

/** A frill: spines [base, dir, len] joined by webbing over their lower reach. */
function frill(R, list, web = 0.62, r = 0.9) {
  for (let i = 0; i < list.length - 1; i++) {
    const [b0, d0, l0] = list[i];
    const [b1, d1, l1] = list[i + 1];
    // A concave trailing edge between each pair of fin rays.
    const steps = Math.ceil(Math.max(l0, l1) * 2.6);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const a = at(b0, d0, l0 * t), b = at(b1, d1, l1 * t);
      R.cap(a, b, 0.36, 0.36, (x, y, z, u) => {
        const rim = web - 0.17 * Math.sin(Math.PI * u);
        if (t > rim) return null;
        if (t > rim - 0.05) return D.finBase;
        if (u < 0.12 || u > 0.88) return D.finMid;
        return mix(D.web, D.webHi, t * (0.72 + 0.2 * Math.cos(u * 17)));
      });
    }
  }
  for (const [b, d, l] of list) spine(R, b, d, l, r);
}

/** Ten body segments, front to back: [z0, z1, radius0, radius1]. Head and neck rise ahead of them. */
export const SEGS = [];
{
  let z = 18;
  for (let i = 0; i < 10; i++) {
    const len = 14 - i * 0.3;
    const r0 = Math.max(1.6, 7 - Math.max(0, i - 1) * 0.70);
    const r1 = Math.max(1.2, 7 - Math.max(0, i) * 0.70);
    SEGS.push([z, z - len, r0, r1]);
    z -= len;
  }
}
const CY = 8;
// Joint angles of the resting coil, also used for stationary previews.
// The first segment stays level and points down the attack lane.
export const REST_YAW = [0, 0, -0.19, -0.19, -0.19, 0.34, 0.34, 0.34, 0.26, 0.26];
export const REST_PITCH = [0, 0, -0.5, -0.5, 0, 0.57, 0.57, 0.57, 0.57, 0.31];
export const REST_ARCH = 0.64;

// Use a separate high-density grid around the face and gill fans.
// The rest of the long swimming rig never allocates that extra volume.
function sculpt(face) {
  const R = face ? new Rig(-20, -1, 6, 20, 45, 60, 3) : new Rig(-22, -7, -142, 22, 35, 26, K);
  const HY = CY + 15;
  const X0 = 0.5 / R.k; // the midline voxel column, so thin fins keep a clean edge

  if (face) {
    // The throat plates turn with the neck.
    R.own('neck');
    for (let j = 0; j < 12; j++) {
      const point = t => [0, CY + 15 * t, 18 + 16 * t + 2.8 * Math.sin(Math.PI * t)];
      const t = j / 12, radius = 6.55 - 2.7 * t;
      R.cap(point(t), point(t + 1 / 12), radius, radius - 0.17, (x, y, z) => {
        const along = (y - CY) * 0.72 + (z - 18) * 0.68;
        const band = (along + 50 - Math.abs(x) * 0.44) % 2.8;
        if (z - 18 > y - CY + 3.2) return band < 0.42 ? D.seam : band < 1 ? D.bellyHi : D.belly;
        return band < 0.43 ? D.navyLo : band < 0.98 ? D.navyHi : D.navy;
      });
    }

    R.own('head');
    R.ell([0, HY + 0.8, 37], [5, 4.3, 6.4], scales(HY, 5));
    R.cap([0, HY, 40], [0, HY - 0.8, 56], 4.1, 2.1, scales(HY - 1, 4), [1.05, 0.7, 1]);
    R.cap([0, HY + 2.2, 38], [0, HY + 0.6, 54], 1.5, 0.8, scales(HY - 1, 4)); // the ridge down the snout
    // A smooth dark nasal shield over the finer cheek scales.
    R.cap([0, HY + 0.45, 41], [0, HY - 0.5, 56.5], 4.14, 2.2, (x, y, z) => {
      if (y < HY - 1.4) return D.navyLo;
      if (Math.abs(x) < 0.8) return D.navyHi;
      return y > HY + 0.6 ? D.navy : 0x214554;
    }, [1.06, 0.68, 1]);
    const gum = (z) => (4.1 - (z - 40) * 0.125) * 0.82;
    for (let z = 42; z < 55.5; z += 0.5) R.box(-gum(z), HY - 3.2, z, gum(z), HY - 2.5, z + 0.5, () => D.mouth);
    for (const s of [1, -1]) {
      R.cap([s * 1.6, HY + 3.4, 37], [s * 3.2, HY + 3.6, 45], 1.1, 0.6, () => D.navyLo); // brow
      R.ell([s * 1.1, HY + 0.86, 55.6], [0.7, 0.6, 0.7], () => D.seam); // nostril
      R.cap([s * 4, HY - 0.6, 36], [s * 4.6, HY - 1.6, 31], 1.6, 0.8, scales(HY, 5)); // cheek
    }

    R.own('jaw');
    R.cap([0, HY - 3.6, 37], [0, HY - 4.2, 54], 3.7, 1.9, (x, y, z) => y < HY - 4.3 ? D.belly : D.navyLo, [1.1, 0.6, 1]);
    R.box(-2.1, HY - 3.6, 42, 2.1, HY - 3, 53, () => D.mouth);
    R.cap([0, HY - 3.2, 42], [0, HY - 3.2, 50], 1.3, 0.7, () => D.tongue, [1, 0.3, 1], true);

    // ---- Spines, fins, eyes and teeth over the top. ----
    R.own('neck');
    frill(R, [0.12, 0.36, 0.61, 0.84].map(t => [[X0, CY + 4 + t * 15, 17 + t * 16], norm([0, 0.48, -1]), 8 - t * 3]), 0.78);

    R.own('head');
    for (const s of [1, -1]) {
      R.ell([s * 3.5, HY + 2.1, 42], [1.48, 1.46, 2.36], () => D.seam);
      R.cap([s * 3.9, HY + 3.4, 43.9], [s * 5.7, HY + 4.7, 33], 0.72, 0.26, () => D.navyHi);
      for (let j = 0; j < 3; j++) {
        R.cap([s * 4.3, HY + 0.9 - j, 40], [s * (6.4 + j), HY - j * 2, 30 - j],
          0.85, 0.27, (x, y, z, t) => mix(D.navy, D.finTip, t * 0.7));
      }
      R.ell([s * 4.57, HY + 2.1, 42.1], [0.69, 0.86, 1.46], () => 0xefffa2, true);
      R.cap([s * 5.1, HY + 2.96, 42.2], [s * 5.1, HY + 1.46, 42.2], 0.23, 0.23, () => D.seam); // slit pupil
      for (let z = 43.5; z <= 55; z += 2.25) {
        const x = s * (gum(z) - 0.3);
        const long = Math.round((z - 43.5) / 2.25) % 2 === 0;
        R.cap([x, HY - 2.9, z], [x, HY - (long ? 5.6 : 4.4), z + 0.4], 0.47, 0.18, () => D.tooth);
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
      mane.push([[out * 3.9 + (Math.abs(out) < 0.05 ? X0 : 0), HY + 0.6 + up * 3.4, 33.5], norm([out * 0.62, up * 0.62, -0.78]), 18.2 + up * 2.1 + (Math.round(a / 0.43) & 1) * 3.3]);
    }
    frill(R, mane, 0.86, 0.86);
    for (const s of [-1, 1]) {
      // Long trailing feelers beyond the webbed cheek fans.
      R.cap([s * 4, HY, 35], [s * 12, HY + 1, 21], 0.66, 0.41, () => D.navyLo);
      R.cap([s * 12, HY + 1, 21], [s * 16, HY - 1, 8], 0.43, 0.24, () => D.finMid);
    }
    // A short crest between the brows.
    frill(R, [[41, 3.2], [44.5, 2.6], [48, 2]].map(([z, l]) => [[X0, HY + 3.2 - (z - 41) * 0.12, z], norm([0, 0.8, -0.6]), l]), 0.7, 0.6);

    R.own('jaw');
    for (const s of [1, -1]) for (let z = 44.6; z <= 52.5; z += 2.25) R.cap([s * (2.6 - (z - 42) * 0.08), HY - 3.4, z], [s * (2.6 - (z - 42) * 0.08), HY - 1.5, z + 0.2], 0.47, 0.18, () => D.tooth);
    frill(R, [[50, 2.4], [46, 3.4], [42, 4.4], [38.5, 5]].map(([z, l]) => [[X0, HY - 6 - (50 - z) * 0.05, z], norm([0, -0.75, -0.66]), l]), 0.6, 0.6);

    return R;
  }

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

  pearls(R);

  SEGS.forEach(([z0, z1, r0, r1], i) => {
    R.own(`s${i}`);
    const zm = (z0 + z1) / 2;
    const rm = (r0 + r1) / 2;
    const rAt = (z) => (r0 + ((r1 - r0) * (z0 - z)) / (z0 - z1)) * 0.94;
    // Dorsal frill: three swept spines a segment, tall over the shoulders and dwindling to the tail.
    const L = [24, 15, 11, 8, 6, 4, 3, 3, 4, 6][i];
    const n = 3;
    const dorsal = [];
    for (let j = 0; j < n; j++) {
      const z = z0 - ((j + 0.35) / n) * (z0 - z1);
      dorsal.push([[X0, CY + rAt(z) * 0.86, z], norm([0, 0.72 - j * 0.19, -1]), L * (1.15 - j * 0.2)]);
    }
    frill(R, dorsal, 0.9, Math.max(0.6, 0.95 - i * 0.04));
    // A lesser frill under the tail.
    if (i >= 5) frill(R, [0.25, 0.75].map((t) => [[X0, CY - rAt(z0 - t * (z0 - z1)) * 0.8, z0 - t * (z0 - z1)], norm([0, -0.6, -0.8]), L * 0.55]), 0.6, 0.6);
    if (i >= 1 && i <= 4) {
      for (const s of [1, -1]) {
        R.own(`w${i}${s > 0 ? 'L' : 'R'}`);
        const b = [s * rm * 0.86, CY + rm * 0.3 + 0.25, zm + 2];
        const len = [0, 13, 8, 5, 4][i];
        frill(R, [[s, 0.5, -0.75], [s, 0.32, -1.2], [s, 0.14, -1.7], [s * 0.7, -0.02, -2]].map((d, j) => [b, norm(d), len * (1 - Math.abs(j - 1.2) * 0.13)]), 0.87, 0.75);
      }
    }
    if (i === 9) {
      R.own('fluke');
      frill(R, [[0, 1, -0.5], [0, 0.55, -0.9], [0, 0.12, -1], [0, -0.3, -0.95], [0, -0.8, -0.6]].map((d, j) => [[X0, CY, z1 + 1], norm(d), [12, 19, 30, 18, 9][j]]), 0.87, 0.7);
    }
  });

  // Curled swimming claws and trailing wrist fins.
  for (const [id, [s, z]] of Object.entries(limbAt)) {
    R.own(id);
    for (const d of [-1, 0, 1]) {
      const a = [s * (9.8 + d * 1.2), CY - 5.75, z + 4.4];
      const bend = [a[0] + d * s * 0.6, CY - 6.8, z + 7.4 - Math.abs(d)];
      R.cap(a, bend, 0.85, 0.65, () => D.navy);
      R.cap(bend, [bend[0], CY - 8.5, bend[2] - 0.55], 0.63, 0.24, () => D.bellyHi);
    }
    frill(R, [0, 1, 2].map(j => [[s * (7 + j), CY - 3 - j, z + 1], norm([s * 0.52, -0.13 * j, -1]), 10 - j]), 0.78, 0.65);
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
  if (!kind) {
    const face = p => ['neck', 'head', 'jaw'].includes(p.id);
    const options = { greedy: true, ao: 0.78 };
    const body = makeKind(sculpt(false), SPEC.filter(p => !face(p)), GRAND_S, options);
    const head = makeKind(sculpt(true), SPEC.filter(face), GRAND_S, options);
    kind = { spec: SPEC, size: GRAND_S, geos: { ...body.geos, ...head.geos }, tris: body.tris + head.tris };
  }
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
  parts.segs.forEach((segment, i) => segment.rotation.set(REST_PITCH[i], REST_YAW[i], 0));
  parts.neck.rotation.x = -REST_ARCH;
  parts.head.rotation.x = REST_ARCH * 0.42;
  return { root, mat, parts, tris: kind.tris };
}
