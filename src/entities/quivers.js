// Voxel quivers, worn on the back (src/entities/humanoid.js). The tube's axis runs along y with the mouth up and the
// origin halfway along it: x runs across the back, and the outer face looks down -z, away from the body.
import { hash3, jitter, shade, mix } from '../engine/voxel.js';
import { SOBEK } from '../data/sobekar.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** How each quiver looks: its leather and stitching, the iron bands, the birch foot and the arrows it holds. */
export const QUIVER_LOOK = {
  quiver: {
    leather: 0x7a4a2a, dark: 0x4f2e19, stitch: 0xe2d2a8, iron: 0x9aa3ab, ironDark: 0x5f676f,
    birch: 0xe4ddcc, bark: 0x34302c, inside: 0x23170e,
    shaft: 0xc89a5c, band: 0x3a2414, feather: 0xe8e1cf, cock: 0xb8402e, nock: 0x2a2a30, strap: 0x5a3820,
  },
  // Sobekar's rare drop, the Riptide Quiver: banded river hide capped in spine bone, brimming with river water.
  sobekarquiver: {
    leather: SOBEK.hide, dark: SOBEK.band, stitch: SOBEK.tooth, iron: SOBEK.boneHi, ironDark: SOBEK.boneLo,
    birch: SOBEK.bone, bark: SOBEK.boneLo, inside: SOBEK.waterLo,
    shaft: SOBEK.claw, band: SOBEK.bone, feather: SOBEK.quillMid, cock: SOBEK.crestHi, nock: SOBEK.tooth, strap: SOBEK.hideLo,
  },
};

/** Sculpting a quiver carries beyond the plain tube, by id: called with the voxel canvas once the tube and arrows are in. */
const QUIVER_DRESS = {
  sobekarquiver(c) {
    const P = SOBEK;
    const span = QUIVER_TOP - QUIVER_BOTTOM;
    const radii = (y) => { const k = 0.84 + 0.16 * ((y - QUIVER_BOTTOM) / span); return [QUIVER_RX * k, QUIVER_RZ * k]; };
    const bandHi = QUIVER_TOP - 5, bandLo = QUIVER_BOTTOM + 6;
    // Re-skin the tube in his hide: rows of lapped scales, each lit along its upper lip and dark under the one
    // above, with a black band across them every seventh row as on the River King's flanks.
    c.each((x, y, z) => {
      if (y < QUIVER_BOTTOM + 3 || y > QUIVER_TOP - 2 || y === bandHi || y === bandLo) return;
      if (Math.abs(x + 0.5) > QUIVER_RX + 1.2 || Math.abs(z + 0.5) > QUIVER_RZ + 1.2) return;
      const band = (((y + 40) % 7) + 7) % 7;
      if (band < 2) { c.set(x, y, z, J(band === 0 ? P.band : P.bandHi, x, y, z, 80, 0.03)); return; }
      const row = (((y + 41) % 3) + 3) % 3;
      const turn = (Math.atan2(z + 0.5, x + 0.5) / (Math.PI * 2)) * 16 + (Math.floor((y + 41) / 3) & 1 ? 0.5 : 0);
      const seam = turn - Math.floor(turn) < 0.2;
      const col = row === 2 ? (seam ? P.hideMid : P.hideHi) : row === 1 ? (seam ? P.hideLo : P.hideMid) : seam ? P.band : P.hideLo;
      c.set(x, y, z, J(col, x, y, z, 80, 0.03));
    });
    // The bands and the rim are spine bone; a collar of black scutes laps down from each, standing proud of the hide.
    c.each((x, y, z) => {
      if (y >= QUIVER_TOP - 1 && y <= QUIVER_TOP && Math.abs(x + 0.5) <= QUIVER_RX + 1.5 && c.get(x, y, z) !== P.waterLo) {
        const [rx, rz] = radii(y);
        if (!inside(x, z, rx, rz, -0.6)) c.set(x, y, z, J(y === QUIVER_TOP ? P.boneHi : P.bone, x, y, z, 83, 0.03));
      }
    });
    for (const [y0, dir] of [[bandHi - 1, -1], [bandLo + 1, 1], [QUIVER_TOP - 2, -1]]) {
      for (let r = 0; r < 2; r++) {
        const y = y0 + dir * r;
        const [rx, rz] = radii(y);
        for (let i = 0; i < 20; i++) {
          const a = ((i + (r ? 0.5 : 0)) / 20) * Math.PI * 2;
          // Flat against the hunter's back: no scutes on the body side.
          if (Math.sin(a) > 0.45) continue;
          const lit = dir < 0 ? r === 0 : r === 1;
          c.set(Math.cos(a) * (rx + 0.95) - 0.5 + 0.5, y, Math.sin(a) * (rz + 0.95), J(lit ? P.scuteHi : r ? P.scuteLo : P.scute, i, y, r, 84, 0.03));
        }
      }
    }
    // River water standing in the mouth to the brim, lit from within.
    for (let x = -5; x <= 4; x++) for (let z = -4; z <= 3; z++) {
      if (!inside(x, z, QUIVER_RX, QUIVER_RZ, -0.6)) continue;
      const lit = hash3(x, 0, z, 81);
      c.set(x, QUIVER_TOP, z, lit > 0.75 ? P.foam : lit > 0.4 ? P.waterHi : P.water, true);
    }
    // Drops of it hang in the air over the mouth, and it spills over the rim in a thread down each side.
    for (const [x, y, z] of [[-1, QUIVER_TOP + 3, -2], [2, QUIVER_TOP + 5, 0], [-3, QUIVER_TOP + 2, 1], [1, QUIVER_TOP + 7, -2], [-2, QUIVER_TOP + 9, -1], [3, QUIVER_TOP + 2, -2]]) c.set(x, y, z, P.waterHi, true);
    for (const s of [-1, 1]) {
      for (let k = 0; k <= 15; k++) {
        const y = QUIVER_TOP - k;
        const [rx] = radii(y);
        const z = -1.5 + Math.sin(k * 0.55 + s) * 1.3;
        c.set(s > 0 ? rx + 0.9 : -rx - 1.9, y, z, k % 5 === 0 ? P.foam : k % 2 ? P.waterHi : P.water, true);
        if (k === 15) for (const dy of [1, 2]) c.set(s > 0 ? rx + 0.9 : -rx - 1.9, y - dy, z, dy === 2 ? P.foam : P.waterHi, true);
      }
    }
    // A ring of fangs round the mouth, long and short by turns, leaning out; none against the back.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      if (Math.sin(a) > 0.55) continue;
      const len = i % 2 ? 2 : 4;
      for (let k = 0; k < len; k++) {
        const r = 1 + k * 0.1;
        c.set(Math.cos(a) * (QUIVER_RX + 0.5) * r, QUIVER_TOP + 1 + k, Math.sin(a) * (QUIVER_RZ + 0.5) * r, k === len - 1 ? P.toothHi : k ? P.tooth : P.toothLo);
      }
    }
    // The sail down the outer face: five bone spines, the membrane between them flushed orange to red, barred in
    // blue and lit, a pale eyespot in every panel.
    const y0 = QUIVER_BOTTOM + 8, y1 = QUIVER_TOP - 8;
    const N = 4;
    const panel = (y1 - y0) / N;
    const full = (s) => 3.5 + 6 * Math.sin(Math.PI * (0.08 + s * 0.84)) ** 0.8;
    for (let y = y0; y <= y1; y++) {
      const s = (y - y0) / (y1 - y0);
      const fr = (s * N) % 1;
      const F = full(s);
      const H = F * (1 - 0.2 * Math.sin(fr * Math.PI));
      const [, rz] = radii(y);
      for (let k = 0; k <= H; k++) {
        const u = k / F;
        let col;
        let lit = false;
        const spot = Math.hypot((fr - 0.5) * panel, k - 0.55 * F);
        if (F >= 7 && spot < 1.1) { col = P.sailSpot; lit = true; }
        else if (F >= 7 && spot < 2.2) col = P.sailBar;
        else if (u < 0.1) col = P.sailRoot;
        else if (u > 0.88) col = P.sailRim;
        else if (Math.abs(u - 0.4) < 0.07 || Math.abs(u - 0.7) < 0.06) col = P.sailBar;
        else { col = u < 0.4 ? mix(P.sailHi, P.sailMid, u / 0.4) : mix(P.sailMid, P.sail, (u - 0.4) / 0.48); lit = true; }
        for (const x of [-1, 0]) c.set(x, y, -Math.floor(rz) - 1 - k, J(x ? shade(col, 0.92) : col, x, y, k, 82, 0.03), lit);
      }
    }
    for (let j = 0; j <= N; j++) {
      const y = Math.round(y0 + ((y1 - y0) * j) / N);
      const L = full(j / N) + 1.6;
      const [, rz] = radii(y);
      for (let k = 0; k <= L; k++) for (const x of [-1, 0]) c.set(x, y, -Math.floor(rz) - 1 - k, k > L - 2 ? P.boneHi : k < 2 ? P.boneLo : P.bone);
    }
    // A hooked thumb claw for a hanger at the foot, an amber eye each side of the upper band and one over the sail.
    for (let k = 0; k < 10; k++) {
      const a = k * 0.3;
      for (const x of [-1, 0]) c.set(x, QUIVER_BOTTOM - 1 - Math.sin(a) * 4.5, -3 - (1 - Math.cos(a)) * 4.5, k > 7 ? P.clawHi : k % 3 === 0 ? P.clawLo : P.claw);
    }
    for (const x of [-6, 5]) for (const y of [bandHi - 1, bandHi, bandHi + 1]) for (const z of [-2, -1, 0]) {
      c.set(x, y, z, z === -1 && y !== bandHi + 1 && y !== bandHi - 1 ? P.eyeHi : z === -1 ? P.pupil : P.eye, !(z === -1 && y !== bandHi));
    }
    for (const x of [-1, 0]) for (const y of [bandHi + 1, bandHi + 2]) c.set(x, y, -5, y === bandHi + 2 ? P.eyeHi : P.eye, true);
  },
};

/** The look of a quiver id, or null: ids arrive from other hunters, so only the table's own entries count. */
export function quiverLook(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(QUIVER_LOOK, id) ? QUIVER_LOOK[id] : null;
}

/** The mouth's rim and the foot of the birch base, in voxels from the middle of the tube. */
export const QUIVER_TOP = 18;
export const QUIVER_BOTTOM = -19;
/** Half the tube's width across the back and half its depth, at the mouth. It narrows a little to the foot. */
export const QUIVER_RX = 4.6;
export const QUIVER_RZ = 3.6;

/**
 * The arrows standing in the mouth: where each leaves it (x, z), how far its nock stands above the rim, and
 * how far it leans per row as the bundle fans out.
 */
const ARROWS = [
  [0, 0, 15, 0, 0],
  [-2, -1, 13, -0.1, -0.05],
  [2, -1, 14, 0.09, -0.04],
  [-2, 1, 12, -0.09, 0.04],
  [2, 1, 13, 0.1, 0.03],
  [-3, 0, 11, -0.14, 0],
  [0, -2, 12, 0.02, -0.09],
  [3, 0, 11, 0.14, 0.01],
];

/** Inside the tube's oval at this row, grown by `grow` voxels? Voxel centres keep it even about the axis. */
function inside(x, z, rx, rz, grow = 0) {
  const u = (x + 0.5) / (rx + grow);
  const v = (z + 0.5) / (rz + grow);
  return u * u + v * v <= 1;
}

/** The voxel sculpt of a worn quiver, or null for an unknown id. `ctx` is weaponModels.js's voxel context. */
export function quiverVoxels(ctx, id) {
  const L = quiverLook(id);
  if (!L) return null;
  const c = ctx();
  const span = QUIVER_TOP - QUIVER_BOTTOM;
  const bandHi = QUIVER_TOP - 5;
  const bandLo = QUIVER_BOTTOM + 6;
  for (let y = QUIVER_BOTTOM; y <= QUIVER_TOP; y++) {
    // Wider at the mouth than at the foot.
    const k = 0.84 + 0.16 * ((y - QUIVER_BOTTOM) / span);
    const rx = QUIVER_RX * k;
    const rz = QUIVER_RZ * k;
    const foot = y <= QUIVER_BOTTOM + 2;
    const rim = y >= QUIVER_TOP - 1;
    const band = y === bandHi || y === bandLo;
    const grow = rim ? 0.7 : band ? 0.55 : foot ? 0.45 : 0;
    const n = Math.ceil(QUIVER_RX + 1);
    for (let x = -n - 1; x <= n; x++) {
      for (let z = -n - 1; z <= n; z++) {
        if (!inside(x, z, rx, rz, grow)) continue;
        const edge = !inside(x, z, rx, rz, grow - 1.2);
        let col;
        if (foot) {
          // Birch: pale bark with dark lenticel dashes, and a darker sole.
          const mark = hash3(x >> 1, y, z >> 1, 61) < 0.18;
          col = y === QUIVER_BOTTOM ? J(shade(L.birch, 0.82), x, y, z, 62, 0.04) : J(mark ? L.bark : L.birch, x, y, z, 63, 0.04);
        } else if (rim) {
          // A rolled leather rim; the mouth is open, dark inside, for the arrows to stand in.
          if (!edge && y === QUIVER_TOP) continue;
          col = edge ? J(L.dark, x, y, z, 64, 0.05) : J(L.inside, x, y, z, 65, 0.04);
        } else if (band) {
          // Iron bands, catching the light along their upper edge, with a rivet at the front.
          col = x === -1 && z < 0 ? J(shade(L.iron, 1.25), x, y, z, 66, 0.03) : J(z < 0 ? L.iron : L.ironDark, x, y, z, 67, 0.04);
        } else {
          // Leather, with a darker panel sewn down the outer face and the stitches showing either side of it.
          const panel = z < 0 && x >= -2 && x <= 1;
          const seam = z < 0 && (x === -3 || x === 2) && (y & 1) === 0;
          const tone = 0.93 + 0.1 * Math.sin(y * 0.55 + x * 0.3);
          col = seam ? J(L.stitch, x, y, z, 68, 0.04) : J(shade(panel ? L.dark : L.leather, tone), x, y, z, 69, 0.06);
        }
        c.set(x, y, z, col);
      }
    }
  }
  // The arrows: wooden shafts out of the mouth, a dark cresting band, then three white feathers and a red
  // cock feather facing out, and the nock.
  for (const [ax, az, rise, lx, lz] of ARROWS) {
    const top = QUIVER_TOP + rise;
    for (let y = QUIVER_TOP - 1; y <= top; y++) {
      const h = y - QUIVER_TOP;
      const x = Math.round(ax + lx * h);
      const z = Math.round(az + lz * h);
      const f = y - (top - 6);
      if (y === top) c.set(x, y, z, J(L.nock, x, y, z, 70, 0.03));
      else if (f === 0) c.set(x, y, z, J(L.band, x, y, z, 71, 0.04));
      else if (f > 0) {
        c.set(x, y, z, J(L.feather, x, y, z, 72, 0.03));
        c.set(x - 1, y, z, J(L.feather, x, y, z, 73, 0.04));
        c.set(x + 1, y, z, J(shade(L.feather, 0.9), x, y, z, 74, 0.04));
        c.set(x, y, z + 1, J(shade(L.feather, 0.86), x, y, z, 75, 0.04));
        c.set(x, y, z - 1, J(L.cock, x, y, z, 76, 0.05));
      } else c.set(x, y, z, J(L.shaft, x, y, z, 77, 0.05));
    }
  }
  if (QUIVER_DRESS[id]) QUIVER_DRESS[id](c);
  return c.done();
}
