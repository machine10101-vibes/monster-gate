import { VoxelModel, hash3, jitter, mix } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { SOBEK } from '../data/sobekar.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Sobekar, the River King, and the Sickleclaw Raptors of his
 * gorge: a slab of his banded hide, one tall spine of the sail, a conical river fang, a panel of the sail's membrane
 * with its eyespot, the hooked claw of his thumb, a raptor's sickle claw and a barred quill.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const P = SOBEK;

/** A slab of his hide: keeled slate scales banded in black, going to pale ochre plates where it ran under the belly. */
function riverHide(mat) {
  const M = new VoxelModel(30, 26, 5);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 28; x++) {
      const rag = (Math.abs(x - 13.5) / 14) ** 2.6 + (Math.abs(y - 11.5) / 12) ** 2.6 + (hash3(x >> 1, y >> 1, 0, 6000) - 0.5) * 0.22;
      if (rag > 1) continue;
      const fold = Math.round(Math.sin(x * 0.42 + y * 0.12) * 0.8 + 1);
      const bellyT = y < 7 ? 1 : y < 10 ? (10 - y) / 3 : 0;
      const band = (((x + Math.round(Math.sin(y * 0.6) * 1.5)) % 8) + 8) % 8 < 2 && y >= 8;
      const keel = ((x + (y & 1 ? 1 : 0)) % 3 === 0) && y % 2 === 0;
      let c;
      if (bellyT >= 1) c = y % 3 === 0 ? P.bellyLo : hash3(x >> 2, y, 0, 6001) > 0.6 ? P.bellyHi : P.belly;
      else if (bellyT > 0) c = mix(P.hide, P.belly, bellyT);
      else if (band) c = hash3(x, y, 0, 6002) > 0.7 ? P.bandHi : P.band;
      else c = keel ? P.hideHi : (x + y) % 3 === 0 ? P.hideLo : P.hide;
      M.set(x + 1, y + 1, fold, J(c, x, y, fold, 6003, 0.045));
      M.set(x + 1, y + 1, fold + 1, J(keel && !band && bellyT === 0 ? P.hidePale : c, x, y, fold + 1, 6004, 0.045));
      if (fold > 0) M.set(x + 1, y + 1, fold - 1, J(P.throat, x, y, 0, 6005, 0.04));
    }
  return meshFrom(M, 15, 13, 2, mat, SZ);
}

/** One spine of the sail: a tall flat blade of grey bone, a rag of membrane still clinging down one edge. */
function sailSpine(mat) {
  const M = new VoxelModel(16, 40, 5);
  for (let y = 0; y < 38; y++) {
    const t = y / 37;
    const bend = Math.round(Math.sin(t * 1.3) * 3);
    const w = t < 0.12 ? 2.6 - t * 6 : 1.9 * (1 - t ** 2.2) + 0.5;
    for (let x = -4; x <= 4; x++) {
      if (Math.abs(x) > w) continue;
      const edge = Math.abs(x) > w - 1;
      const g = hash3(x, y >> 2, 0, 6010);
      const c = t > 0.9 ? P.boneHi : edge ? P.boneLo : g > 0.7 ? P.boneHi : P.bone;
      for (let z = 1; z <= (edge ? 2 : 3); z++) M.set(7 + bend + x, y + 1, z, J(c, x, y, z, 6011, 0.035));
    }
    // The torn membrane: longest in the middle of the spine, ragged.
    const rag = Math.round((Math.sin(Math.max(0, (t - 0.12) / 0.75) * Math.PI) * 4.5) * (0.6 + hash3(0, y, 0, 6012) * 0.5));
    if (t > 0.14 && t < 0.86) for (let k = 1; k <= rag; k++) {
      const u = k / 5;
      const c = y % 9 < 2 ? P.sailBar : u > 0.75 ? P.sailRim : mix(P.sailHi, P.sail, u);
      M.set(7 + bend + Math.round(w) + k, y + 1, 2, J(c, k, y, 2, 6013, 0.04));
    }
  }
  // The knuckle where it sat on his backbone.
  for (let y = 0; y < 4; y++) for (let x = -3; x <= 3; x++) for (let z = 0; z <= 4; z++) if (Math.hypot(x, (y - 1.5) * 1.2, (z - 2) * 1.2) < 3.2) M.set(7 + x, y + 1, z, J(P.boneLo, x, y, z, 6014, 0.04));
  return meshFrom(M, 8, 20, 2, mat, SZ);
}

/** A conical river fang: smooth, no saw edge, yellowed at the hollow root. */
function riverFang(mat) {
  const M = new VoxelModel(16, 32, 12);
  for (let y = 0; y < 30; y++) {
    const t = y / 29;
    const cx = 5 + Math.sin(t * 1.4) * 4;
    const r = 4.6 * (1 - t ** 1.25) + 0.6;
    for (let z = 0; z < 12; z++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - cx, (z + 0.5 - 6) * 1.08);
      if (d > r) continue;
      if (t < 0.1 && d < r - 1.6) continue;
      const c = t < 0.14 ? P.toothLo : t > 0.8 ? P.toothHi : d > r - 1 && x + 0.5 > cx ? P.toothHi : hash3(x >> 1, y >> 2, z, 6020) < 0.12 ? P.bellyHi : P.tooth;
      M.set(x, y + 1, z, J(c, x, y, z, 6021, 0.025));
    }
  }
  // A ring of gum still on the root.
  for (let a = 0; a < 40; a++) {
    const x = 5 + Math.cos((a / 40) * Math.PI * 2) * 5.2;
    const z = 6 + Math.sin((a / 40) * Math.PI * 2) * 4.8;
    for (const y of [1, 2]) M.set(Math.floor(x), y, Math.floor(z), J(y === 1 ? P.gumLo : P.gum, a, y, 0, 6022, 0.04));
  }
  return meshFrom(M, 8, 16, 6, mat, SZ);
}

/** A panel of the sail between two spines: slate at the root, orange to blood red at the rim, barred blue, one eyespot. */
function sailMembrane(mat) {
  const M = new VoxelModel(30, 30, 5);
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 28; x++) {
      const u = y / 27;
      const half = 6.5 + u * 6.5;
      const dx = x + 0.5 - 14;
      const top = 27 - (1 - Math.cos((dx / 13) * 1.2)) * 9 - Math.sin(((dx + 13) / 26) * Math.PI) * -1.5;
      if (Math.abs(dx) > half || y > top) continue;
      const fold = Math.round(Math.sin(x * 0.5 + y * 0.1) * 0.7 + 1.2);
      const spine = Math.abs(Math.abs(dx) - half) < 1.3;
      const uu = y / Math.max(1, top);
      let c;
      if (spine) c = uu > 0.85 ? P.boneHi : (y % 5 === 0 ? P.boneLo : P.bone);
      else if (uu < 0.1) c = P.sailRoot;
      else if (uu > 0.9) c = P.sailRim;
      else if (Math.abs(uu - 0.38) < 0.055 || Math.abs(uu - 0.7) < 0.045) c = hash3(x, y, 0, 6030) > 0.6 ? P.sailBarHi : P.sailBar;
      else c = uu < 0.38 ? mix(P.sailHi, P.sailMid, uu / 0.38) : uu < 0.7 ? mix(P.sailMid, P.sail, (uu - 0.38) / 0.32) : mix(P.sail, P.sailRim, (uu - 0.7) / 0.2);
      const d = Math.hypot(dx, y - 15);
      if (!spine && d < 2) c = P.sailSpot; else if (!spine && d < 3.3) c = P.sailBar;
      const z = spine ? 2 : fold;
      M.set(x + 1, y + 1, z, J(c, x, y, z, 6031, 0.04));
      if (spine) { M.set(x + 1, y + 1, 1, J(P.boneLo, x, y, 1, 6032, 0.04)); M.set(x + 1, y + 1, 3, J(c, x, y, 3, 6033, 0.04)); }
      // Fine veins running up from the root.
      else if ((x + (y >> 2)) % 6 === 0 && uu > 0.12 && uu < 0.88 && d >= 3.3) M.set(x + 1, y + 1, z, J(P.sailLo, x, y, z, 6034, 0.04));
    }
  return meshFrom(M, 15, 14, 2, mat, SZ);
}

/** A hooked claw along an arc: `cols` = [core, back rings, pale edge, root]. */
function hook(M, o) {
  const { cx, cy, R, a0, a1, w0, cols, seed, depth = 3, zc = 3 } = o;
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const a = a0 + (a1 - a0) * t;
    const px = cx + Math.cos(a) * R * (1 - t * (o.tighten || 0));
    const py = cy + Math.sin(a) * R * (1 - t * (o.tighten || 0));
    const w = w0 * (1 - t ** 1.15) + 0.5;
    for (let d = -w; d <= w; d += 0.5) {
      const x = Math.round(px + Math.cos(a) * d);
      const y = Math.round(py + Math.sin(a) * d);
      if (x < 0 || y < 0 || x >= M.sx || y >= M.sy) continue;
      const th = Math.max(1, Math.round(depth * (1 - (Math.abs(d) / (w + 0.01)) ** 2) * (1 - t * 0.6)));
      const inner = d < -w + 1.2;
      const c = t < 0.1 ? cols[3] : t > 0.9 ? cols[2] : inner ? cols[2] : Math.floor(t * 20) % 5 === 0 ? cols[1] : cols[0];
      for (let z = zc - th; z <= zc + th; z++) if (z >= 0 && z < M.sz) M.set(x, y, z, J(c, x, y, z, seed, 0.035));
    }
  }
}

/** The claw of his thumb: black, hooked like a gaff, the knuckle of bone it grew from still on its root. */
function thumbClaw(mat) {
  const M = new VoxelModel(34, 32, 8);
  hook(M, { cx: 20, cy: 6, R: 15, a0: Math.PI * 1.02, a1: Math.PI * 0.08, w0: 5, cols: [P.claw, P.clawLo, P.clawHi, P.boneLo], seed: 6040, depth: 3, zc: 4, tighten: 0.12 });
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) for (let z = 0; z < 8; z++) {
    if (Math.hypot(x - 5.5, (y - 4) * 1.1, (z - 4) * 1.3) > 5) continue;
    M.set(x, y, z, J(hash3(x >> 1, y >> 1, z, 6041) > 0.7 ? P.boneHi : hash3(x, y, z, 6042) < 0.2 ? P.boneLo : P.bone, x, y, z, 6043, 0.035));
  }
  for (let x = 2; x <= 9; x++) for (const z of [1, 6]) if (M.has(x, 8, z) || M.has(x, 7, z)) M.set(x, 8, z, J(P.band, x, 8, z, 6044, 0.04));
  return meshFrom(M, 16, 14, 4, mat, SZ);
}

/** A Sickleclaw's raised killing claw: a dark crescent with a pale edge, a scrap of feathered skin at its root. */
function raptorSickle(mat) {
  const M = new VoxelModel(26, 24, 6);
  hook(M, { cx: 15, cy: 4, R: 11, a0: Math.PI * 1.0, a1: Math.PI * 0.12, w0: 3.4, cols: [P.sickle, P.clawLo, P.sickleHi, P.rapSkinLo], seed: 6050, depth: 2, zc: 3, tighten: 0.1 });
  for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) for (let z = 1; z < 5; z++) {
    if (Math.hypot(x - 4, (y - 2.5) * 1.2, (z - 3) * 1.5) > 3.6) continue;
    M.set(x, y, z, J(y < 2 ? P.rapSkinLo : (x + y) & 1 ? P.rapSkin : P.rapBelly, x, y, z, 6051, 0.04));
  }
  for (const [x, y, c] of [[1, 6, P.quill], [2, 7, P.quillBar], [3, 6, P.quillMid], [6, 6, P.quill], [7, 7, P.quillTip]]) M.set(x, y, 3, c);
  return meshFrom(M, 13, 11, 3, mat, SZ);
}

/** A barred quill from a Sickleclaw's arm, russet and black with a cream tip, and a teal crest feather beside it. */
function barredQuill(mat) {
  const M = new VoxelModel(22, 38, 4);
  const feather = (x0, y0, len, w, lean, teal, seed) => {
    for (let y = 0; y < len; y++) {
      const t = y / (len - 1);
      const bend = Math.round(Math.sin(t * 1.5) * lean);
      const ww = t < 0.14 ? 0 : Math.round(Math.sin(Math.min(1, (t - 0.14) * 1.5) * Math.PI * 0.5) * w * (1 - Math.max(0, t - 0.6) * 1.6));
      for (let x = -ww; x <= ww; x++) {
        const gap = Math.abs(x) > 1 && hash3(x, y >> 1, 0, seed) < 0.06;
        if (gap) continue;
        let c;
        if (x === 0) c = teal ? P.crestHi : P.quillTip;
        else if (teal) c = t > 0.8 ? P.crestHi : Math.abs(x) === ww ? P.crestLo : P.crest;
        else c = t > 0.88 ? P.quillTip : Math.floor((y + Math.abs(x) * 0.6) / 3.2) % 2 === 1 ? P.quillBar : Math.abs(x) === ww ? P.quillHi : t < 0.4 ? P.quillLo : (x + y) & 1 ? P.quill : P.quillMid;
        M.set(x0 + bend + x, y0 + y, x === 0 ? 2 : 1, J(c, x, y, 1, seed + 1, 0.04));
      }
    }
  };
  feather(8, 1, 36, 5, 3, false, 6060);
  feather(16, 3, 20, 2, -2, true, 6062);
  return meshFrom(M, 11, 19, 2, mat, SZ);
}

export const SOBEK_MATERIALS = {
  sobekhide: riverHide,
  sobekspine: sailSpine,
  sobekfang: riverFang,
  sobeksail: sailMembrane,
  sobekclaw: thumbClaw,
  sickleclaw: raptorSickle,
  sicklequill: barredQuill,
};
