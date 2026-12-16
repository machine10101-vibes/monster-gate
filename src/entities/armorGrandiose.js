import { hash3, jitter } from '../engine/voxel.js';

// Shared with the Abyssal and Deepweave outfits.
export const GRAND = {
  scaleLo: 0x0c3a4a,
  scale: 0x14607a,
  scaleHi: 0x2a92a8,
  belly: 0x0a2a4a,
  bellyDark: 0x061a30,
  blade: 0xe8e2f0,
  bladeDark: 0xb0b8cc,
  edge: 0xf4f8ff,
  claw: 0xff8aa8,
  eye: 0x9af6ff,
  glow: 0x6ae8ff,
  glowHi: 0xe6fcff,
  trim: 0xc8d4e0,
  fin: 0x3ec8a0,
  finHi: 0x9af0d0,
  pearl: 0xdff4ff,
};

const abyss = 0x08152e, ink = 0x10254a, ocean = 0x0a4669, teal = 0x007e91;
const jade = 0x15bfad, foam = 0x80ffe1, violet = 0x7067af, shell = 0xa8b5ef;
const rose = 0xc33d64, coral = 0xff7391, blush = 0xffd3c6;
const silver = 0xbbdfed, white = GRAND.edge;
const grain = (c, x, y, z) => jitter(c, 0.028, hash3(x, y, z, 503));

// Rows of scales with a raised, scalloped lip and a shadow under the overlap.
function scales(u, y) {
  const row = Math.floor(y / 4);
  const col = Math.abs(((u + (row & 1) * 3 + 60) % 6) - 2.5);
  const edge = (y + 12) % 4 - Math.floor(col);
  if (edge < 0) return ink;
  if (edge === 0) return col < 1 ? silver : jade;
  return edge === 1 ? teal : ocean;
}

// A cool lower rim and pink reflected light keep the pearl round in unlit previews.
function pearl(x, y, r) {
  if ((x + 0.3) ** 2 + (y - 0.36) ** 2 < 0.13) return white;
  if (r > 0.8) return y < -0.25 ? violet : x > 0 ? shell : foam;
  if (y < -0.28) return x > 0 ? GRAND.claw : shell;
  return x - y > 0.36 ? 0x77d9ff : GRAND.pearl;
}

export function paintHelm(H, row) {
  for (let x = 1; x <= 18; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    // Round the skull under the dorsal sail. The nacre ridges sweep back to the ear fins.
    for (let z = 1; z <= 16; z++) {
      const rr = d * d + (z - 9) ** 2;
      if (rr > 80) continue;
      const top = 16 - Math.floor(rr / 14);
      for (let y = d > 4 || z < 7 ? 1 : 8; y <= top; y++) {
        let c = scales(d, y + Math.floor(z / 3));
        if (y === 1 || y === 9) c = silver;
        if (y > 9 && (d === 0 || d === 5)) c = y === top ? white : shell;
        if (d > 5 && z >= 6 && z <= 13) {
          const ray = y - Math.floor((13 - z) / 2);
          c = ray === 4 || ray === 9 ? silver : ray > 4 && ray < 9 ? jade : ink;
        }
        H.set(x, row(y), z, grain(c, x, y, z));
      }
    }
    // A three-point crown frames the forehead pearl. The two lit eyes sit
    // a voxel back from the bridge and the flared lower cheek plates.
    const tip = Math.max(19 - 2 * d, 16 - Math.abs(d - 6) * 2, 12);
    const brow = 8 + Math.floor(d * 0.55);
    for (let y = Math.floor(d / 3); y <= tip; y++) {
      const ridge = Math.floor(d / 5);
      let z = 18 - ridge, c = ink, glow = false;
      if (y >= brow) {
        const h = y - brow;
        c = h === 0 ? white : h === 1 ? jade : h === 2 ? ocean : teal;
        if (h <= 1) z++;
        if (tip - y <= 1 || d === 0) c = tip === y ? white : silver;
        const r = d + Math.abs(y - 13);
        if (r <= 4) {
          z = r < 3 ? 19 : 18;
          c = r === 4 ? abyss : r === 3 ? shell : r === 2 ? rose : blush;
          if (r < 2) c = pearl((x - 9.5) / 2, (y - 13) / 2, r / 2);
        }
      } else if (d === 0) {
        c = y < 4 ? jade : y < 7 ? shell : white;
        z = 19;
      } else if (y >= brow - 3) {
        z--;
        glow = y === brow - 2 && d >= 2 && d <= 5;
        c = glow ? (d === 2 ? white : GRAND.glow) : abyss;
      } else {
        const slash = y - Math.floor(d * 0.68);
        c = slash === 1 ? silver : slash === 2 ? jade : slash === 3 ? teal : ink;
        if (d > 5) c = d === 6 ? violet : d === 7 ? silver : ocean;
        if (slash === 1 || d === 7) z++;
        if (d <= 3 && y < 5 && y > 0) c = d % 2 ? abyss : teal;
      }
      for (let k = 12; k < z; k++) H.set(x, row(y), k, ink);
      H.set(x, row(y), z, grain(c, x, y, z), glow);
    }
  }
}

export function paintChest(T, row) {
  for (let x = 3; x <= 22; x++) {
    const d = Math.abs(x - 12.5) - 0.5;
    const hem = d < 2 ? -2 : d < 7 ? -3 : -1;
    for (let y = hem; y <= 21; y++) {
      const rise = Math.floor(d / 2);
      const collar = 16 + rise;
      if (y > 19 && (d < 3 || d > 7 || y > 21 - Math.abs(d - 5))) continue;
      let z = 15, back = 3, glow = false;
      let c = scales(d, y), rear = scales(d, y);
      if (y < 0) {
        c = y === hem ? silver : d <= 1 ? abyss : d === 6 ? jade : ocean;
        rear = ink;
      } else if (y <= 4) {
        c = rear = y === 0 || y === 4 ? silver : d % 4 === 1 ? ocean : abyss;
        const clasp = d + Math.abs(y - 2);
        if (clasp <= 3) {
          z = 16;
          c = [foam, jade, violet, silver][clasp];
        } else if (d === 5 && y === 2) c = coral;
      } else {
        const rib = (y - rise + 8) % 5;
        if (rib < 2) {
          c = rib === 0 ? ink : silver;
        }
        if (d < 3 && y < 18) {
          back = d === 0 ? 1 : 2;
          rear = d === 0 ? (y % 4 ? silver : jade) : ink;
        }
        // Paired nacre scrolls curl around a pearl held by four coral prongs.
        const arc = y - 6 - Math.floor(d * d / 7);
        if (d < 8 && arc >= 0 && arc <= 3) {
          z = 16;
          c = [violet, white, jade, ink][arc];
        }
        const r = Math.hypot((d + 0.5) * 0.92, y - 12);
        if (r < 5.2) {
          z = r < 4.2 ? 16 : 15;
          c = r > 4.2 ? abyss : r > 3.5 ? silver : pearl((x - 12.5) / 3.5, (y - 12) / 3.5, r / 3.5);
          glow = r < 1.6;
        }
        if ((d === 3 || d === 4) && Math.abs(y - 12) === 6 - d) {
          c = d === 3 ? blush : coral;
          z = 16;
        }
        if (y >= collar) {
          z = 16;
          c = rear = [ink, jade, silver, shell, white][Math.min(4, y - collar)];
        }
      }
      const bevel = Math.max(0, d - (y >= 18 ? 4 : y < 9 ? 5 : 6));
      z = Math.min(z, 16 - bevel);
      back += bevel;
      for (let k = back; k <= z; k++) {
        const color = k === z ? c : k === back ? rear : y <= 4 ? ink : scales(k, y);
        T.set(x, row(y), k, grain(color, x, y, k), glow && k === z);
      }
    }
  }
}

export function paintArm(_, set) {
  for (let y = 1; y <= 28; y++) {
    const cap = y >= 19;
    const radius = cap ? (y < 26 ? 6 : 4) : y >= 6 && y <= 14 ? 5 : 4;
    for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) {
      const u = Math.abs(x), v = Math.abs(z);
      if (u + v > radius * 2 - 2) continue;
      const edge = Math.min(u, v);
      let c = ink;
      if (cap) {
        // Follow the shoulder curve so the silver lips read at a distance.
        const band = y - Math.floor((u + v) / 3);
        c = [abyss, silver, teal, ocean, ink][band % 5];
        if (y === 19) c = white;
        if (y >= 26) c = y === 28 ? silver : jade;
        if (z >= 4) {
          const r = u + Math.abs(y - 23);
          if (r <= 3) c = [white, foam, ocean, ink][r];
        }
      } else if (y > 14) {
        c = (u + v + y) % 2 ? abyss : ink;
      } else if (y >= 6) {
        c = scales(u + v, y + 1);
        const flute = y - edge;
        if (flute >= 7 && edge <= 3) c = [silver, jade, ocean, ink][edge];
        if (y === 6 || y === 14) c = silver;
        if (y === 7 || y === 13) c = violet;
      } else {
        c = y === 5 ? teal : abyss;
        if (z >= 3 && x % 3 === 0 && y >= 2 && y <= 4) c = [rose, coral, blush][y - 2];
      }
      set(x + 6, y, z + 6, grain(c, x, y, z));
    }
  }
}

export function paintLeg(set, { legs, boots }) {
  if (!legs && !boots) return;
  // Grandiose greaves begin at 10. Keep the original boot seam for mixed outfits.
  for (let y = boots ? 0 : 10; y < (legs ? 24 : 10); y++) {
    const foot = y < 4;
    const width = foot ? 6 : y === 10 || y === 17 ? 4 : 5;
    for (let x = -width; x <= width; x++) {
      const u = Math.abs(x), bevel = Math.max(0, u - 3);
      const front = (foot ? 14 : y >= 11 && y <= 16 ? 13 : 11) - bevel;
      for (let z = 1 + bevel; z <= front; z++) {
        let c = scales(z < 5 ? z : u, y);
        if (foot) {
          const nail = Math.abs(x - 4 * Math.round(x / 4));
          c = [abyss, violet, teal, silver][y];
          if (u < 6 && nail <= Number(y === 2) && z >= front - 2 && y < 3) {
            c = nail ? rose : y === 2 ? blush : coral;
          }
        } else if (y >= 10 && y < 18 && z > 8) {
          const r = u + Math.abs(y - 14);
          c = r > 5 ? ocean : [foam, jade, ink, white, shell, violet][r];
        } else {
          if (y === 4 || y === 9 || y === 18 || y === 22) c = silver;
          if (y === 10 || y === 17) c = abyss;
          if (z > 8 && u <= 1) c = u ? teal : jade;
          if (z < 4 && y < 18) {
            // Sweep the back plates into the sockets for the calf and heel fins.
            const band = (y + Math.floor(u / 2)) % 5;
            c = u === 0 ? silver : [ink, teal, ocean, ocean, ink][band];
          }
        }
        set(x + 6, y, z, grain(c, x, y, z));
      }
    }
  }
}

// Winding currents turn around a pearl in the centre of a round shield.
// The three points above the disk repeat the crown on the helm.
export function tidescaleShield(c) {
  for (let x = -20; x <= 19; x++) for (let z = -34; z <= 22; z++) {
    const u = x + 0.5, v = z - 2.5, d = Math.abs(u);
    const r = Math.hypot(u, v);
    const angle = Math.atan2(v, u);
    const crown = Math.min(-35 + 1.5 * d, -28 + 0.7 * d, -28 + Math.abs(d - 12) * 1.9);
    const fan = z >= crown && z < -9 && d < 16;
    if (r > 20 && !fan) continue;
    let color, depth, glow = false;
    if (r > 19 && fan) {
      const offset = z - crown;
      const ray = Math.abs(d - Math.floor((-z - 10) * 0.42));
      color = offset < 1 ? white : offset < 3 ? shell : ray < 1 ? silver : ray < 3 ? jade : teal;
      depth = offset < 3 ? 4 : 2;
      if (d < 1 || d > 14) {
        color = white;
        depth = 5;
      }
    } else if (r > 16) {
      const notch = Math.abs(Math.sin(angle * 8));
      depth = r > 18 ? 4 : 5;
      color = r > 19 ? silver : r > 18 ? shell : r > 17 ? ink : jade;
      if (notch < 0.27 && r < 19) {
        color = notch < 0.16 ? blush : coral;
        depth = 6;
      }
    } else {
      // Three waves. Deepen each trough and lift a thin, curling lip of sea foam.
      const wave = (3 * angle + 0.32 * r + 4 * Math.PI) % (2 * Math.PI);
      const band = Math.floor(wave * 12 / (2 * Math.PI));
      color = [white, foam, jade, teal, ocean, ink, abyss, ink, ocean, teal, jade, foam][band];
      depth = band <= 1 || band === 11 ? 6 : band >= 4 && band <= 8 ? 2 : 4;
      if (r < 9) {
        color = r > 8 ? abyss : r > 7 ? silver : r > 5.8 ? violet : pearl(u / 6, -v / 6, r / 6);
        depth = r > 8 ? 4 : r > 4 ? 6 : 8;
        glow = (u + 1.5) ** 2 + (v + 2.5) ** 2 <= 2;
      }
    }
    for (let y = 0; y < depth; y++) c.set(x, y, z, y ? ocean : ink);
    c.set(x, depth, z, grain(color, x, depth, z), glow);
  }
}
