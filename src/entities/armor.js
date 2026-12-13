import { hash3, jitter, shade } from '../engine/voxel.js';
import { BUDGE } from '../data/budge.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

export function scaleColor(x, y, z, s = 40) {
  const row = y >> 1;
  const p = (x + z + (row & 1) * 2) % 4;
  let base = BUDGE.scale;
  if (p === 0) base = BUDGE.scaleLo;
  else if (p === 3) base = BUDGE.scaleHi;
  if (p !== 0 && (y & 1) === 0) base = shade(base, 0.88);
  return J(base, x, y, z, s, 0.04);
}

const { scaleLo: fern, scale: jade, scaleHi: spring, claw: bone, belly: gold, bellyDark: brass, ember, eye } = BUDGE;
const pine = 0x10402e, shadow = 0x092720, hide = 0x673622, saddle = 0xad6330;
const silk = 0x086451, flame = 0xed541c, mint = 0x96f9b0;
const half = (x, center) => Math.abs(x - center) - 0.5;
const rows = (m, row) => (x, y, z, c, hot) => m.set(x, row(y), z, c, hot);

// Fill relief from the surface outwards, including the underside of projecting scales.
function relief(set, x, y, start, end, c, hot = false) {
  for (let z = start; z < end; z++) set(x, y, z, pine);
  set(x, y, end, c, hot);
}

// Keep the crown low between the four mounted horns. The wing-silk hood
// rises to a point further back, while the cowl leaves the eyes uncovered.
function head(set, plate, robe) {
  for (let x = 2; x <= 17; x++) {
    const d = half(x, 9.5);
    for (let z = 2; z <= 16; z++) {
      const r = Math.hypot(d, z - 9);
      if (r > 8.7) continue;
      const peak = robe ? Math.max(0, 7 - d - Math.abs(z - 6)) : 0;
      const top = 15 - Math.floor(r * r / 16) + peak;
      for (let y = 1; y <= top; y++) {
        if (!plate && !robe && z >= 13 && d < 5 && y >= 4 && y <= 7) continue;
        const ridge = d === 0 || (d === 4 && z < 12);
        let c = robe ? silk : plate ? scaleColor(x, y, z) : fern;
        if (y === top || z === 2) c = ridge ? gold : d < 3 ? jade : pine;
        if (d >= 6 && (y === 3 || y === 10)) c = brass;
        set(x, y, z, c);
      }
    }
    if (d >= 7) continue;
    for (let y = 0; y <= 12 - Math.floor(d / 3); y++) {
      const brow = y - 7 - Math.floor(d / 2);
      let c = pine, hot = false, depth = 17;
      if (plate) {
        c = brow <= 0 ? shadow : brow === 1 ? gold : jade;
        if (d < 5 && y <= 4) c = y === 5 ? spring : y === 1 ? brass : fern;
        if (d === 2 && y === 3) c = shadow;
        if (d === 4 && y < 5) c = bone;
        depth = y <= 5 && d < 4 ? 19 : brow === 0 || d === 4 ? 18 : 17;
        hot = brow === -1 && d >= 1 && d <= 5;
        if (hot) c = eye;
      } else if (robe) {
        const arch = y + Math.max(0, d - 1);
        c = arch === 10 || d === 5 ? gold : d > 5 ? jade : arch > 10 ? silk : shadow;
        hot = y === 5 && (d === 1 || d === 2);
        if (hot) c = ember;
        depth = d >= 5 || arch >= 10 ? 18 : 16;
      } else {
        if (y >= 4 && y <= 7 && d < 5) continue;
        const edge = y === 8 || y === 3;
        c = edge ? saddle : y < 4 ? pine : d < 2 ? spring : fern;
        if (d === 5) c = y % 4 === 1 ? brass : hide;
        depth = edge ? 18 : 17;
      }
      relief(set, x, y, 14, depth, c, hot);
    }
    // A framed amber teardrop, or the ranger's swept leaf.
    for (let y = 9; y <= 15; y++) {
      const r = d + Math.abs(y - 11);
      if (r > 3) continue;
      const gem = plate || robe;
      relief(set, x, y, 12, 19 - Math.floor(r / 2), r === 3 ? brass : r === 2 ? pine : gem ? ember : mint, gem && r < 2);
    }
  }
}

function body(set, plate, robe) {
  for (let x = 3; x <= 22; x++) {
    const d = half(x, 12.5);
    const hem = robe ? -13 + Math.min(d, 11 - d) : plate ? -3 + Math.floor(d / 3) : -1;
    for (let y = hem; y <= 20; y++) {
      const edge = y - hem, wing = y - Math.floor(d / 2);
      const belt = y >= 1 && y <= 4;
      const fold = d === 3 || d === 7;
      let c = fern, back = pine, depth = 15, hot = false;
      if (plate) {
        const row = (wing + 12) % 4;
        const scute = d < (y > 13 ? 6 : 4);
        c = scute ? row === 0 ? brass : gold : row === 0 ? pine : row === 1 ? spring : jade;
        if (d === 4 && y > 4) c = bone;
        depth = scute ? 16 : 15;
        back = d === 0 ? brass : row === 0 ? pine : fern;
      } else if (robe) {
        c = fold ? pine : silk;
        if (wing >= 11) c = wing === 11 || wing === 14 ? gold : jade;
        if (edge === 0 || edge === 3) c = gold;
        if (edge === 1 || (fold && y === -4)) { c = ember; hot = true; }
        back = c;
        depth = fold && !belt ? 14 : 15;
      } else {
        const strap = Math.abs(y - 6 - Math.floor(d * 1.5));
        c = strap <= 2 ? strap === 2 ? saddle : hide : scaleColor(x, y, 15);
        if (strap === 0 && d % 3 === 1) c = gold;
        if (strap <= 2) depth = 16;
        back = Math.abs(y - 12) === d ? saddle : fern;
      }
      if (belt) {
        c = back = y === 1 || y === 4 ? brass : robe ? pine : hide;
        depth = 15;
      }
      if (wing === 16) c = back = bone;
      if (plate && y < 1) c = edge === 0 ? brass : fern;
      set(x, y, 3, back);
      for (let z = 4; z < depth; z++) set(x, y, z, belt ? hide : pine);
      set(x, y, depth, c, hot);
      if (belt && d <= 2) relief(set, x, y, 15, 17, d === 2 || y === 1 || y === 4 ? brass : robe ? ember : pine);
      if (!plate && !robe && d >= 5 && d <= 8 && y >= 0 && y <= 5)
        relief(set, x, y, 15, 17, y === 3 ? saddle : y === 2 && d === 6 ? gold : hide);
      // The mage's fire curls up one side of the pendant.
      const r = d + Math.abs(y - (robe ? 11 : plate ? 13 : 8));
      const curl = robe && y >= 13 && y <= 17 && x === 12 + Math.floor((y - 13) / 2);
      if (r <= (plate || robe ? 4 : 2) || curl) {
        const gem = plate || robe;
        const face = curl ? flame : r === 4 ? gold : r === 3 ? pine : gem ? r === 2 ? flame : eye : r === 2 ? gold : jade;
        relief(set, x, y, 14, 17, face, gem && (curl || r <= 2));
      }
    }
  }
}

// x increases outwards on both arms. Keep each band on its own rig segment.
function arm(set, plate, robe) {
  for (let y = 3; y <= 28; y++) {
    const shoulder = y >= 21 && y <= 26;
    const cuff = robe && y <= 10;
    const r = shoulder || cuff ? 5 : y === 28 ? 3 : 4;
    for (let x = 6 - r; x <= 6 + r; x++) {
      const d = Math.abs(x - 6);
      const tier = (y - Math.floor(d / 2)) % (plate ? 3 : 4);
      const rim = y === 6 || y === 14 || y === 21 || y === 26;
      let c = robe ? silk : plate ? fern : hide;
      if (shoulder || (!robe && y < 15)) c = tier === 0 ? pine : tier === 1 ? jade : fern;
      if (rim) c = plate || robe ? gold : saddle;
      if (plate && y >= 16 && y <= 20) c = y === 18 ? pine : jade;
      if (!plate && !robe && shoulder && tier === 1) c = spring;
      for (let z = 6 - r; z <= 6 + r; z++) {
        if (d === r && Math.abs(z - 6) === r) continue;
        set(x, y, z, c);
      }
      const mark = d + Math.abs(y - 10);
      const lit = robe && (mark === 2 || (y === 23 && d < 3));
      if (lit) c = ember;
      else if (mark === 3) c = plate ? bone : brass;
      else if (mark < 3) c = robe ? pine : jade;
      else if (y < 6 && x % 2 && plate) c = bone;
      // Keep the band flush so HD arm rounding cannot separate it from its sleeve.
      if (d < r) set(x, y, 6 + r, c, lit);
    }
  }
}

function leg(set, flags, plate, robe) {
  for (let y = 0; y < 24; y++) {
    if (!(y < 12 ? flags.boots : flags.legs)) continue;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const toe = y < 4, guard = y - Math.floor(d / 2);
      const band = guard === 6 || guard === 14 || y === 20;
      const base = robe ? silk : plate ? fern : hide;
      const c = band ? brass : y === 0 ? shadow : base;
      for (let z = 2; z <= 10; z++) set(x, y, z, c);
      let face = band ? gold : d < 3 ? jade : c;
      if (plate && guard % 4 === 0) face = pine;
      if (!plate && !robe && band) face = d === 0 ? brass : saddle;
      if (robe && !band) face = d === 0 ? fern : silk;
      if (toe) face = y === 0 ? shadow : !robe && x % 3 === 0 ? bone : fern;
      const lit = robe && (guard === 7 || y === 2 && d < 2);
      relief(set, x, y, 10, toe ? 13 : band || plate ? 12 : 11, lit ? ember : face, lit);
    }
  }
}

function outfit(plate, robe) {
  return {
    paintHelm: (m, row) => head(rows(m, row), plate, robe),
    paintChest: (m, row) => body(rows(m, row), plate, robe),
    paintArm: (m, set) => arm(set, plate, robe),
    paintLeg: (set, flags) => leg(set, flags, plate, robe),
  };
}

export const { paintHelm, paintChest, paintArm, paintLeg } = outfit(true, false);
export const budgeLeather = () => outfit(false, false);
export const budgeCloth = () => outfit(false, true);

export const budgeSignature = {
  helm(m, row) {
    for (let x = 8; x <= 11; x++) for (let z = 4; z <= 13; z++)
      m.set(x, row(15), z, x === 9 || x === 10 ? gold : jade);
  },
  chest(m, row) {
    for (let x = 6; x <= 19; x++) {
      const d = half(x, 12.5);
      for (let y = 5 + d; y <= 18; y++)
        m.set(x, row(y), 2, y === 5 + d ? gold : d === 0 ? brass : fern);
    }
  },
  arm(m, set) {
    for (let z = 2; z <= 10; z++) for (let y = 21; y <= 26; y++)
      set(12, y, z, y === 21 || y === 26 ? bone : jade);
  },
  leg(set, flags) {
    if (flags.legs) for (let x = 3; x <= 9; x++) set(x, 14 + Math.abs(x - 6), 13, gold);
  },
};
