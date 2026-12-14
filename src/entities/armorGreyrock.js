import { hash3, jitter } from '../engine/voxel.js';
import { METAL_BY_ID } from '../data/metals.js';

// The two Greyrock sets share their mount points with the higher metal tiers.
// Keep tarnish, leather and cloth local to the armor, away from the ore palette.
const copper = {
  ...METAL_BY_ID.copper.armorPal,
  mid: 0xac502b, edge: 0xffba74, dark: 0x5d271c, recess: 0x2c1918,
  fabric: 0x164846, inlay: 0x398579, light: 0x78bda1, stud: 0xffcf83,
};
const iron = {
  ...METAL_BY_ID.iron.armorPal,
  mid: 0x737f90, edge: 0xe5ebed, dark: 0x39414f, recess: 0x171b24,
  fabric: 0x223854, inlay: 0x365477, light: 0x587796, stud: 0xe1b367,
};
const leather = 0x46261d, leatherEdge = 0x884927, slit = 0x100f14;
const hammer = (c, x, y, z) => jitter(c, 0.034, hash3(x, y, z, 273));
const enamel = (p, d, h) => d + Math.abs(h) < 2 ? p.light : p.inlay;

// Copper has an open nasal helm. Iron closes over the jaw with vented cheek plates.
function helm(H, row, p) {
  const closed = p === iron;
  for (let x = 2; x <= 17; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    for (let z = 2; z <= 16; z++) {
      const r = Math.hypot(d, z - 9);
      if (r > (closed ? 9.4 : 8.6)) continue;
      const top = closed ? 15 - Math.floor(r * r / 25) : 16 - Math.floor(r * r / 14);
      const low = z <= 6 ? 1 : d >= 5 ? 0 : 8;
      for (let y = low; y <= top; y++) {
        const seam = y === 8 || y === 3 || y === low;
        let color = seam ? p.dark : y === 9 ? p.edge : p.plate;
        if (y === top && (d === 0 || z === 9)) color = p.plateHi;
        if (d >= 6 && (z === 10 || z === 11) && (y === 6 || y === 7)) color = p.stud;
        H.set(x, row(y), z, hammer(color, x, y, z));
      }
    }

    // A swept crest on the copper dome and a lower spine on the iron helm.
    if (d <= 1) for (let z = 2; z <= 16; z++) {
      const rise = closed ? 16 : 20 - Math.floor((z - 7) ** 2 / 13);
      for (let y = 12; y <= rise - d; y++) {
        const c = y === rise - d ? p.edge : d === 1 ? p.mid : p.fabric;
        H.set(x, row(y), z, c);
      }
    }
    if (d > 6) continue;
    for (let y = 0; y <= 12; y++) {
      const brow = y - 8 - Math.floor(d / 4);
      let c = p.plate, front = 16;
      if (brow >= 0) {
        front = brow <= 1 ? 18 : 16;
        c = brow === 0 ? p.dark : brow === 1 ? p.edge : p.mid;
        if (d === 4 && brow === 2) c = p.stud;
        if (closed && d === 0) c = p.stud;
        if (!closed && d + Math.abs(y - 11) <= 2) {
          front = 18;
          c = d + Math.abs(y - 11) === 2 ? p.dark : enamel(p, d, y - 11);
        }
      } else if (closed) {
        front = d < 3 ? 19 : 18;
        const visor = brow >= -2 && d < 6;
        const vent = (d === 2 || d === 4) && y >= 2 && y <= 4;
        c = visor || vent ? slit : y === 0 ? p.dark : y === 1 ? p.plateHi : p.plateLo;
        if (visor || vent) front--;
      } else {
        if (d < 4 + Math.floor(y / 5) && !(d === 0 && y >= 4)) continue;
        front = d === 6 ? 16 : 17;
        c = y === 0 || d === 4 ? p.dark : y === 2 && d === 5 ? p.stud : p.plate;
      }
      if (d === 0 && y <= 9) {
        c = closed && y >= 8 ? p.stud : closed ? p.mid : p.plateHi;
        front = closed ? 19 : 18;
      }
      for (let z = 14; z <= front; z++) H.set(x, row(y), z, z === front ? c : p.dark);
    }
  }
}

// Center emblems between columns 12 and 13. Keep the middle six columns
// intact on the narrower player torso, which drops columns 9 and 16.
function cuirass(T, row, p) {
  const heavy = p === iron;
  for (let x = 3; x <= 22; x++) {
    const d = Math.abs(x - 12.5) - 0.5;
    // Use the original waist and chest limits so the draw animation clears the plate.
    const hem = heavy && d === 0 ? -2 : -3 + Math.floor(d / 5);
    for (let y = hem; y <= 20; y++) {
      if ((y >= 19 && d > 6) || (d === 9 && y < 12)) continue;
      const v = y - Math.floor(d / 2);
      let front = 14, rear = heavy && d <= 1 ? 2 : 3;
      let c = p.plate, back = p.mid, side = p.dark;
      if (y >= 5) {
        const band = (v + 4) % (heavy ? 5 : 3);
        const collar = v >= 15;
        const rivet = d === 6 && band === 1;
        back = d === 0 ? p.dark : band === 0 ? p.plateLo : p.mid;
        if (d === 1 || d === 6) back = rivet ? p.stud : p.plate;
        if (collar) {
          c = back = v === 15 ? p.edge : v === 16 ? p.dark : p.fabric;
          front = v === 15 ? 15 : 14;
        } else if (heavy) {
          front = d < 4 && y >= 10 ? 15 : d < 7 ? 14 : 13;
          c = d === 0 ? p.edge : d < 6 ? p.plate : p.mid;
          if (v === 12 || v === 9) c = p.dark;
          if (v === 13 || v === 10) c = v === 13 ? p.edge : p.stud;
          if (v < 8) c = v === 7 ? p.plateHi : p.mid;
          if (d === 7 && y % 4 === 1) c = p.stud;
          if (d < 3 && y >= 10 && y <= 15) {
            const r = d + Math.abs(y - 13);
            if (r <= 2) c = r === 2 ? p.dark : p.stud;
          }
        } else {
          front = band === 1 ? 14 : 13;
          c = rivet ? p.stud : band === 0 ? p.plateLo : p.plate;
          const strap = Math.abs(y - 12 - (x - 13));
          if (strap <= 1) {
            c = back = strap === 0 ? leather : leatherEdge;
            front = 14;
            rear = 2;
          }
          const r = Math.hypot(d + 0.5, y - 12);
          if ((d === 0 && r < 6) || (d <= 6 && y === 12) ||
              (d === 4 && Math.abs(y - 12) === 4)) c = p.edge;
          if (r < 4.5) {
            front = 15;
            c = r > 3.6 ? p.dark : r > 2.5 ? p.edge : enamel(p, d, y - 12);
            if (d === 0 && y === 12) c = p.stud;
          }
        }
        side = band === 0 ? p.dark : p.mid;
      } else if (y >= 1) {
        const clasp = d < 3;
        front = clasp ? 15 : 14;
        c = back = side = y === 1 || y === 4 ? leatherEdge : leather;
        if (clasp) c = d === 2 || y === 1 || y === 4 ? p.stud : p.recess;
        if (y === 3 && (d === 5 || d === 7)) c = p.stud;
      } else {
        const tabard = heavy && d < 4;
        const trim = y === hem || tabard && d === 3;
        c = back = trim ? (tabard ? p.stud : p.edge) : tabard ? (d === 0 ? p.inlay : p.fabric) : p.mid;
        side = y === hem ? p.edge : p.mid;
        if (tabard && d > 0) front++;
      }
      // Close the space behind the relief to avoid hidden interior faces.
      T.set(x, row(y), rear, back);
      for (let z = rear + 1; z < front; z++) T.set(x, row(y), z, side);
      T.set(x, row(y), front, hammer(c, x, y, front));
    }
  }
}

function gauntlets(set, p) {
  const heavy = p === iron;
  for (let y = 3; y <= 28; y++) {
    const cap = y >= 20;
    const radius = cap ? (y >= 27 ? 3 : y >= 25 && !heavy ? 4 : 5) : y < 5 ? 3 : 4;
    const outer = heavy && cap && y < 26 ? 6 : radius;
    for (let x = 6 - radius; x <= 6 + outer; x++) {
      const dx = Math.abs(x - 6);
      const seam = y - Math.floor(dx / (heavy ? 2 : 3));
      const round = dx >= radius;
      const depth = radius - (round ? 1 : 0);
      for (let z = 6 - depth; z <= 6 + depth; z++) {
        const dz = Math.abs(z - 6);
        let c = p.mid;
        if (cap) {
          const lip = (seam + 3) % (heavy ? 4 : 3);
          c = lip === 0 ? p.dark : lip === 1 ? p.edge : p.plate;
          if (y === 20) c = p.dark;
          if (y === 21 || y === 27) c = heavy ? p.plateHi : p.inlay;
          if (heavy && seam === 21) c = p.stud;
          if (x === 6 + outer && dz === 0 && (y === 23 || y === 25)) c = p.stud;
        } else if (y >= 14) {
          c = (x + z + (y >> 1)) % 3 === 0 ? p.dark : p.recess;
          if (y === 16 || y === 19) c = heavy ? p.mid : leatherEdge;
          if (!heavy && dx < 2) c = y === 17 ? p.stud : leather;
        } else if (y >= 6) {
          const rim = y === 6 || y === 13;
          c = rim ? p.edge : y === 7 || y === 12 ? p.dark : p.plate;
          if (!rim && (dx === 0 || dz === 0)) c = heavy ? p.plateHi : p.inlay;
          if (heavy && seam === 9) c = p.mid;
          if (y === 10 && (dx === 0 || dz === 0)) c = p.stud;
        } else {
          c = y === 5 ? p.dark : x % 2 ? p.plate : p.mid;
        }
        // Inlaid bands survive the HD arm rounding at the joints.
        set(x, y, z, c);
      }
    }
  }
}

function lower(set, flags, p) {
  const heavy = p === iron;
  // Match the other smithable metals so mixed boots and legs meet below the knee.
  for (let y = 0; y <= 23; y++) {
    if (!(y < 10 ? flags.boots : flags.legs)) continue;
    const knee = y >= 12 && y <= 16;
    const toe = y < 4;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const corner = d === 4 ? 1 : 0;
      const front = toe ? (heavy ? 14 : 13) : knee ? (heavy ? 12 : 11) : 10;
      const band = y === 5 || y === 10 || y === 18 || y === 22;
      for (let z = 2 + corner; z <= front - corner; z++) {
        let c = band ? p.dark : p.plate;
        if (toe) {
          c = y === 0 ? p.recess : z >= 11 ? p.plateHi : z === 10 ? p.dark : p.mid;
          if (d === 4 && y === 2) c = p.stud;
          if (heavy && y === 1) c = p.mid;
        } else if (knee) {
          const r = d + Math.abs(y - 14);
          c = r >= 4 ? p.dark : r === 3 ? p.edge : heavy ? p.mid : p.inlay;
          if (heavy && y === 13 + Math.floor(d / 2)) c = p.stud;
          if (d === 0 && y === 14) c = p.stud;
        } else if (band) {
          if (d === 3 || z === 6) c = p.stud;
        } else if (z >= 9) {
          c = d === 0 ? p.edge : d === 1 ? p.mid : p.plate;
          if (y === 11 || y === 17) c = p.plateHi;
        } else if (z < 5) c = heavy ? p.dark : leather;
        set(x, y, z, c);
      }
    }
  }
}

function outfit(p) {
  return {
    paintHelm: (H, row) => helm(H, row, p),
    paintChest: (T, row) => cuirass(T, row, p),
    paintArm: (A, set) => gauntlets(set, p),
    paintLeg: (set, flags) => lower(set, flags, p),
  };
}

export const greyrockArmor = { copper: outfit(copper), iron: outfit(iron) };

// Both shields use the same origin and thickness as the smithing catalog.
// Local -z is up on the shield face. Keep the raised center inside the rim.
export function greyrockShield(grid, id) {
  const heavy = id === 'iron';
  const p = heavy ? iron : copper;
  for (let x = -22; x < 22; x++) for (let z = -23; z < 23; z++) {
    const u = Math.abs(x + 0.5), v = z + 0.5;
    const corner = heavy ? Math.max(u - v - 38, (u + 1.5 * v - 35) * 0.7) : u + Math.abs(v) - 35;
    const border = Math.min(22 - u, 23 - Math.abs(v), -corner);
    if (border < 0) continue;
    const radius = Math.hypot(u, v);
    const diamond = u + Math.abs(v);
    let face = p.mid, height = 2;
    if (border < 4) {
      height = 3;
      face = border < 1 ? p.edge : border < 3 ? p.mid : p.recess;
      const stud = (u === 19.5 && Math.abs(v) % 8 === 0.5) ||
        (Math.abs(v) === 20.5 && u % 8 === 0.5) ||
        (border < 2.5 && border >= 1 && (heavy ? u === 11.5 && v > 10 : u === 16.5));
      if (stud) { face = p.stud; height = 4; }
    } else if (heavy) {
      // Two folded chevrons carry the cuirass pattern across the blue field.
      const fold = v + u * 0.75;
      face = u < 2 ? p.dark : p.fabric;
      if (fold < -6 || fold > 12) face = u % 5 < 1 ? p.mid : p.plateLo;
      if (Math.abs(fold - 8) < 2 || Math.abs(fold + 3) < 2) {
        height = 3;
        face = fold > 6 && fold < 8 ? p.stud : p.plateHi;
      }
      if (diamond <= 12) {
        height = diamond <= 8 ? 5 : 4;
        face = diamond > 10 ? p.edge : diamond > 8 ? p.dark : p.mid;
      }
    } else {
      // A hammered sun disc with eight tapered rays and a patinated surround.
      const ray = Math.min(u, Math.abs(v), Math.abs(u - Math.abs(v)) * 0.71);
      face = radius < 15 ? p.fabric : p.mid;
      if (ray < 5 - radius / 4 && radius < 18) {
        height = 3;
        face = ray < 1 ? p.edge : p.plate;
      } else if (radius > 14 && radius < 16) {
        height = 3;
        face = p.inlay;
      }
      if (radius < 9) {
        height = 4;
        face = radius < 7 ? p.dark : p.edge;
      }
    }
    if (radius < 6) {
      height = 7 - Math.floor(radius * radius / 14);
      face = heavy ? (radius < 4 ? p.stud : p.recess) : radius < 3 ? p.light : p.inlay;
    }
    for (let y = 0; y < height; y++) grid.set(x, y, z, y ? p.dark : leather);
    grid.set(x, height, z, hammer(face, x, height, z));
  }
  const model = grid.done();
  model.oy += 2;
  return model;
}
