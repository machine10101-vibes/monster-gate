import { VARK as P } from '../data/varkarn.js';
import { hash3, jitter } from '../engine/voxel.js';

// Ironhide Plate. The fine horns, fur and outer tusks are joint-mounted
// trophies shared by all Varkarn sets. These plates sit beneath them.
const seam = 0x1c1018, wine = 0x45141e, lacquer = 0xa52e32;
const gold = 0xd19537, gilt = 0xffda79, pale = 0xffefc3, bronze = 0x814328;
const grain = (c, x, y, z) => jitter(c, 0.035, hash3(x, y, z, 301));
const tooth = (edge) => edge === 0 ? P.tuskLo : edge === 1 ? P.tusk : pale;

function gem(x, y, r) {
  if (x < 0 && y > 0 && r < 0.75) return 0xffc4ac;
  if (y < -0.35) return x < 0 ? 0x790f2b : 0xba0b29;
  if (r > 0.82) return y > 0 ? 0xff6854 : 0x630d23;
  return x < y * 0.5 ? 0xff3448 : 0xd70c32;
}

function helm(H, row) {
  for (let x = 1; x <= 18; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    // Crown ridge under the shared horns and articulated neck lames.
    for (let z = 1; z <= 16; z++) {
      const rr = d * d + (z - 9) ** 2;
      if (rr > 82) continue;
      const top = 16 - Math.floor(rr / 16);
      for (let y = z < 6 || d >= 5 ? 0 : 8; y <= top; y++) {
        const band = (y + Math.floor(d / 3)) % 4;
        let c = y < 9 ? [gold, wine, P.plateMid, seam][band] : P.plate;
        if (y === 9 || d === 0 || y === 0) c = gold;
        if (y === top && d === 1) c = gilt;
        if (d >= 6 && z >= 8 && z <= 13 && y >= 5 && y <= 11) c = bronze;
        H.set(x, row(y), z, grain(c, x, y, z));
      }
    }
    // A swept brow casts a shadow over two narrow ruby slits. The raised
    // trunk runs between them, with a pair of ivory cheek guards below.
    for (let y = 0; y <= 17; y++) {
      if (y > 17 - Math.floor(d * 0.82)) continue;
      const brow = 8 + Math.floor(d * 0.55);
      const r = d + Math.abs(y - 13);
      let z = 18 - Math.floor(d / 4), face = P.plateMid, glow = false;
      if (y >= brow) {
        const layer = y - brow;
        face = layer === 0 ? gilt : layer === 1 ? gold : layer === 2 ? wine : lacquer;
        if (layer <= 1) z++;
        if (r <= 4) {
          face = r === 4 ? seam : r === 3 ? gilt : gem((x - 9.5) / 3, (y - 13) / 3, r / 3);
          z = r < 3 ? 19 : 18;
        }
      } else if (d <= 1) {
        z = 19 - Number(d === 1);
        face = d === 1 ? bronze : [gilt, wine, P.plateMid, gold][y % 4];
      } else if (d <= 6 && y >= brow - 3) {
        z--;
        glow = y === brow - 2 && d < 6;
        face = glow ? (d === 2 ? 0xff8f4e : P.eyeHi) : seam;
      } else {
        const curve = d - Math.floor((y + 1) * 0.6);
        face = curve === 0 ? gold : curve < 0 ? wine : P.plate;
        if (curve >= 1 && curve <= 3 && y < 7) {
          z = 19;
          face = tooth(3 - curve);
        }
        if (d === 8 || y === 0) face = bronze;
      }
      for (let k = 13; k < z; k++) H.set(x, row(y), k, wine);
      H.set(x, row(y), z, grain(face, x, y, z), glow);
    }
  }
}

function cuirass(T, row) {
  for (let x = 3; x <= 22; x++) {
    const d = Math.abs(x - 12.5) - 0.5;
    const hem = d < 2 ? -2 : d < 7 ? -4 : -1;
    for (let y = hem; y <= 21; y++) {
      if (y > 19 && d > 7) continue;
      const rise = Math.floor(d * 0.65);
      let face, rear, glow = false;
      let front = 15, back = 3;
      if (y < 0) {
        // Split hip guards and a dark central leather apron.
        face = y === hem ? gold : d === 2 || d === 6 ? bronze : d < 2 ? seam : P.plateMid;
        rear = wine;
        front = d >= 2 && d < 7 ? 15 : 14;
      } else if (y <= 5) {
        const edge = y === 0 || y === 5;
        face = rear = edge ? gold : d === 5 || d === 8 ? bronze : seam;
        if (d < 4) {
          const r = d + Math.abs(y - 2.5);
          face = r > 3 ? wine : r > 2 ? gold : r > 1.5 ? bronze : gem((x - 12.5) / 2, (y - 2.5) / 2, r / 2);
          front = 16;
        } else if (d === 6 && y === 3) face = gilt;
      } else {
        // Recessed joints separate the overlapping chest and back plates.
        const band = (y - rise + 10) % 5;
        face = [gilt, lacquer, P.plateMid, wine, seam][band];
        front = band === 4 ? 14 : 15;
        rear = d === 0 ? gold : [bronze, lacquer, P.plate, wine, seam][(y + rise) % 5];
        if (d < 4 && y < 18) back = d === 0 ? 1 : 2;
        if (d === 0 && [8, 12, 16].includes(y)) {
          back = 0;
          rear = P.tusk;
        }
        // A faceted amber spearhead held in a pair of sweeping tusks.
        const r = d + Math.floor(Math.abs(y - 12) * 0.75);
        if (r <= 4) {
          front = r <= 3 ? 16 : 15;
          face = r === 4 ? seam : r === 3 ? gold : y < 11 ? P.crystalLo
            : x < 13 ? P.crystalHi : P.crystal;
          glow = r <= 1;
        }
        const hook = y - 7 - Math.floor(d * d / 7);
        if (d >= 3 && d <= 8 && hook >= 0 && hook <= 2) {
          face = tooth(hook);
          front = 16;
        }
        // Fur tapers into tufts along the collar, above a gilded gorget.
        const collar = 16 + Math.floor(d / 4);
        if (y >= collar) {
          const tuft = hash3(x, 0, 0, 302);
          face = y === collar ? gold : y < collar + 1 + tuft ? P.furLo : tuft > 0.45 ? P.furHi : P.fur;
          rear = y === collar ? gold : P.fur;
          front = y === collar ? 15 : 16;
        }
      }
      const bevel = Math.max(0, d - (y > 18 ? 3 : y >= 6 && y <= 8 ? 4 : 5));
      if (bevel) back = 3 + bevel;
      front = Math.min(front, 16 - bevel);
      for (let z = back; z <= front; z++) {
        const c = z === front ? face : z === back ? rear : y <= 5 ? P.hideLo : wine;
        T.set(x, row(y), z, grain(c, x, y, z), glow && z === front);
      }
    }
  }
}

function gauntlets(_, set) {
  for (let y = 1; y <= 28; y++) {
    const cap = y >= 19;
    const radius = cap ? y > 25 ? 4 : 6 : y <= 4 ? 4 : y < 15 ? 5 : 4;
    for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) {
      const dx = Math.abs(x), dz = Math.abs(z);
      if (dx + dz > radius * 2 - 2) continue;
      let c;
      if (cap) {
        const tier = (y + Math.floor((dx + dz) / 3)) % 5;
        c = [gold, lacquer, P.plateMid, P.plate, seam][tier];
        if (y === 19 || y === 25) c = gilt;
        if (y === 20 || y === 26) c = bronze;
        const r = dx + Math.abs(y - 23);
        if (z >= 4 && r <= 3) c = r === 3 ? gold : r === 2 ? seam : P.eye;
      } else if (y > 14) {
        c = (x + z + y) % 2 ? P.hide : seam;
      } else if (y < 5) {
        c = y === 3 && z >= 3 && x % 3 === 0 ? P.tusk : P.hideLo;
      } else if (y <= 6) {
        c = hash3(x, 0, z, 303) < 0.5 ? P.furLo : P.furHi;
      } else {
        const rib = Math.min(dx, dz);
        c = [gold, wine, P.plateMid, lacquer, P.plate, bronze][rib];
        if (y === 7 || y === 14) c = gilt;
        if (y === 8 || y === 13) c = seam;
        if (rib === 0 && (y === 10 || y === 11)) c = P.tuskHi;
      }
      set(6 + x, y, 6 + z, grain(c, x, y, z));
    }
  }
}

function stompers(set, { legs, boots }) {
  if (!legs && !boots) return;
  // The shared Varkarn underlayer splits at row 12.
  for (let y = boots ? 0 : 12; y < (legs ? 24 : 12); y++) {
    const foot = y < 4;
    const radius = foot ? 6 : y === 11 || y === 17 ? 4 : 5;
    for (let x = -radius; x <= radius; x++) {
      const d = Math.abs(x), bevel = Math.max(0, d - 3);
      const end = (foot ? 14 : y >= 12 && y < 17 ? 13 : 11) - bevel;
      for (let z = 1 + bevel; z <= end; z++) {
        let c;
        if (foot) {
          c = y === 0 ? seam : y === 3 ? gold : P.plate;
          const nail = Math.abs(x - Math.round(x / 4) * 4);
          if (d < 6 && z >= end - 2 && nail < 2 && y <= 2) c = tooth(y);
        } else {
          const band = (y + Math.floor(d / 2)) % 5;
          c = [bronze, P.plateMid, lacquer, wine, seam][band];
          if (z < 4) c = y < 17 ? P.hide : P.plate;
          if (d === 4 && z === 6) c = y % 3 ? bronze : gilt;
          if (d === 0 && z > 8) c = gold;
          if (y === 4 || y === 10 || y === 16 || y === 22) c = gilt;
          if (y === 11 || y === 17) c = seam;
          if (y >= 12 && y < 18 && z > 8) {
            const knee = d + Math.abs(y - 14);
            c = knee > 4 ? P.plate : knee === 4 ? gold : knee === 3 ? seam : P.eye;
            if (d <= 1 && y >= 14) c = d === 0 ? pale : P.tuskLo;
          }
        }
        set(6 + x, y, z, grain(c, x, y, z));
      }
    }
  }
}

export const ironhidePlate = { paintHelm: helm, paintChest: cuirass, paintArm: gauntlets, paintLeg: stompers };

// Ironhide Bulwark. Sculpt the relief in the same local frame as the old
// wing case. Negative Z points to the crown on the wrist and in the forge.
export function ironhideBulwark(c) {
  for (let x = -24; x < 24; x++) for (let z = -31; z < 26; z++) {
    const u = Math.abs(x + 0.5), v = z + 0.5;
    const crown = Math.min(-22 + 0.015 * u * u, -31.25 + u * 1.15, -23 + Math.abs(u - 14) * 1.8);
    const edge = Math.min(v - crown, 26 - u * 0.7 - u * u * 0.033 - v, 24 - u, 32 + v - u * 0.91);
    if (edge < 0) continue;
    const band = (z + 48 + Math.floor(u * 0.68)) % 7;
    let face = [gold, lacquer, P.plateMid, P.plateMid, P.plate, wine, seam][band];
    let depth = band === 6 ? 2 : 3, glow = false;
    if (edge < 4) {
      face = edge < 1 ? gilt : edge < 2 ? gold : edge < 3 ? bronze : seam;
      depth = edge < 3 ? 4 : 3;
      if (edge > 1 && edge < 3 && (u < 1 || Math.abs(v) < 1 || Math.abs(u - 13) < 1)) {
        face = pale;
        depth = 5;
      }
    } else {
      // Gold brows, eye sockets and a flared, segmented trunk.
      const brow = v + 3 + Math.floor(0.45 * u);
      if (u < 13 && brow >= -1 && brow <= 7) {
        face = brow === -1 ? gilt : brow < 2 ? gold : seam;
        depth = brow < 2 ? 6 : 4;
        if (u > 4 && u < 11 && (brow === 3 || brow === 4)) {
          face = u < 7 ? P.crystalHi : P.crystal;
          glow = true;
        }
      }
      if (v > -6 && v < 20) {
        const width = v < 2 ? 5 : v < 10 ? 4 : v < 16 ? 3 : 4;
        if (u < width + 1) {
          const fold = (z + 8) % 4;
          face = u > width ? seam : u > width - 1 ? gold : [bronze, P.plate, wine, gilt][fold];
          depth = u > width ? 4 : fold === 0 ? 6 : 7;
        }
      }
      // The tusks start beneath the cheeks and curl up to a fine point.
      const t = (u - 5) / 15;
      if (t > 0 && t < 1) {
        const arc = v - (6 + 12 * t - 24 * t * t);
        const thick = 3.8 - 2.8 * t;
        if (Math.abs(arc) < thick + 1) {
          depth = 7 + Number(Math.abs(arc) < thick * 0.65);
          face = Math.abs(arc) > thick ? bronze : arc > 0.6 ? P.tuskLo : arc < -0.6 ? pale : P.tusk;
          if (u < 7) face = u < 6 ? gilt : gold;
        }
      }
      // A ruby in a double bezel. Only the specular glint is emissive so
      // the light and dark facets survive the inventory's unlit pass.
      const r = Math.max(u, Math.abs(v + 12), (u + Math.abs(v + 12)) * 0.74);
      if (r < 9) {
        depth = r > 8 ? 5 : r > 6 ? 7 : r > 4 ? 8 : 10;
        face = r > 8 ? seam : r > 7 ? gilt : r > 6 ? gold : r > 5 ? wine
          : gem((x + 0.5) / 5, -(v + 12) / 5, r / 5);
        glow = x === -3 && z === -15;
      }
    }
    // The rim and relief are supported all the way back to the hide liner.
    for (let y = 0; y < depth; y++) c.set(x, y, z, y === 0 ? P.hideLo : wine);
    c.set(x, depth, z, grain(face, x, depth, z), glow);
  }
}
