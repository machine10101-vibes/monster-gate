import { hash3, jitter } from '../engine/voxel.js';
import { METAL_BY_ID } from '../data/metals.js';

// Use each ore's existing plate colors. Cloth and enamel belong to the outfit only.
const steel = {
  ...METAL_BY_ID.steel.armorPal, edge: 0xe2ecf3, mail: 0x1b222f, lining: 0x4b1625,
  cloth: 0x902334, enamel: 0xc4383b, glint: 0xff9166, pin: 0xe4b571,
};
const mithril = {
  ...METAL_BY_ID.mithril.armorPal, edge: 0xefffff, mail: 0x142340, lining: 0x1c356f,
  cloth: 0x235eb0, enamel: 0x1cbbda, glint: 0x8bffff, pin: 0xc2fbff,
};
const grain = (c, x, y, z) => jitter(c, 0.035, hash3(x, y, z, 357));
const facet = (p, x, y) => y > 0 && x < 0 ? p.glint : y >= 0 || x < 0 ? p.enamel : p.cloth;
const feathers = [mithril.edge, mithril.plate, mithril.plateLo, mithril.trim];

// Fill behind each raised face. The front of a worn item points along positive Z.
function panel(m, x, y, back, front, rearColor, side, face) {
  m.set(x, y, back, rearColor);
  for (let z = back + 1; z < front; z++) m.set(x, y, z, side);
  m.set(x, y, front, grain(face, x, y, front));
}

function helm(H, row, p) {
  const winged = p === mithril;
  for (let x = 2; x <= 17; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    for (let z = 2; z <= 16; z++) {
      const r2 = d * d + (z - 9) ** 2;
      if (r2 > (winged ? 72 : 80)) continue;
      const crown = 16 - Math.floor(r2 / (winged ? 13 : 16));
      const base = z <= 6 ? 1 : d >= 5 ? 0 : 9;
      for (let y = base; y <= crown; y++) {
        let c = y === base || y === 7 ? p.trim : p.plate;
        if (y === 8 || (d === 0 && y === crown)) c = p.plateHi;
        if (y < 7 && z < 8) c = y % 3 === 0 ? p.plateLo : p.trim;
        if (d === 7 && Math.hypot(y - 7, z - 12) < 1.6) c = p.pin;
        H.set(x, row(y), z, grain(c, x, y, z));
      }
    }

    for (let y = 0; y <= 13; y++) {
      if (winged) {
        // Rising diadem and long cheek guards leave the eyes and mouth exposed.
        const arch = 7 + Math.floor(d / 2);
        if (y < arch && d < 5 - (y < 2 ? 1 : 0)) continue;
        const jewel = d * 2 + Math.abs(y - 11);
        let c = y < arch ? p.plateLo : p.plate;
        if (y === arch || (y < arch && d === 5)) c = p.edge;
        if (y === arch + 1 || (y < arch && d === 6)) c = p.trim;
        if (y === arch + 2 || (y === 2 && d === 5)) c = p.enamel;
        if (jewel <= 3) c = jewel === 3 ? p.edge : facet(p, x - 9.5, y - 11);
        const front = d >= 6 ? 16 : jewel <= 3 || y === arch ? 18 : 17;
        panel(H, x, row(y), 14, front, p.trim, p.plateLo, c);
      } else {
        // A low sallet with a single recessed sight, a folded visor and a fluted chin.
        const brow = 8 + Math.floor(d / 3);
        const slit = y < brow && y >= brow - 2 && d < 6;
        const vent = d >= 2 && d <= 4 && y === 2 + Math.floor(d / 2);
        let front = 19 - Math.floor(d / 2);
        let c = d < 3 ? p.plate : p.plateLo;
        if (y < 3) front = Math.max(16, front + y - 3);
        if (y === 0 || y === brow - 3) c = p.trim;
        if (y === 1 || d === 0) c = p.plateHi;
        if (y >= brow) {
          c = y === brow ? p.edge : y === brow + 1 ? p.trim : p.plate;
          if (d === 0 && y > brow) c = p.plateHi;
          if (d === 5 && y === brow + 1) c = p.pin;
          if (y > brow + 1) front = 16 - Math.floor(d / 5);
        }
        if (slit || vent) { c = 0x0b101a; front--; }
        panel(H, x, row(y), 14, front, p.trim, p.trimDk, c);
      }
    }
  }
  if (winged) {
    // Three swept vanes per temple. Overlap successive rows at the tips.
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      for (let h = 0; h <= 15 - i * 3; h++) {
        const y = 7 + h;
        const outer = h < 5 ? 7 : h < 10 ? 8 : 9;
        const front = 15 - i * 4 - Math.floor(h * 0.55);
        const width = Math.min(3, 16 - i * 3 - h);
        for (let k = 0; k < width; k++) for (let b = 0; b <= 1; b++) {
          const x = (side > 0 ? 10 : 9) + side * (outer - b);
          const c = k === 0 ? p.edge : k === 1 ? p.plate : p.plateLo;
          H.set(x, row(y), front - k, h === 0 ? p.enamel : c);
        }
      }
    }
  } else {
    // Garnet horsehair sweeps back from a brass crest socket.
    for (let z = 0; z <= 13; z++) {
      const high = 22 - Math.floor((z - 6) ** 2 / 10);
      const low = z < 5 ? 12 + z : 15;
      for (let y = low; y <= high; y++) for (let x = 8; x <= 11; x++) {
        const c = y === high ? p.enamel : x === 8 || x === 11 ? p.cloth : p.lining;
        H.set(x, row(y), z, y <= 16 && z >= 5 ? p.pin : grain(c, x, y, z));
      }
    }
  }
}

// The real rig narrows this grid by two columns on each side. Center the
// emblems on the six columns that survive intact and keep the original hem.
function cuirass(T, row, p) {
  const winged = p === mithril;
  for (let x = 3; x <= 22; x++) {
    const d = Math.abs(x - 12.5) - 0.5;
    const hem = winged ? -3 + Math.floor(d / 3) : d < 3 || d > 6 ? -2 : -3;
    for (let y = hem; y <= 20; y++) {
      if ((d === 9 && (y < 11 || winged)) || (y > 18 && d > 6)) continue;
      let front = 14, rear = 3;
      let c = p.plate, side = p.trim, back = p.plateLo;
      const arc = y - Math.floor(d * 0.65);
      if (y >= 5) {
        // Back plate with a raised spine and two lateral seams.
        const rib = winged ? (y + Math.floor(d / 2)) % 4 : d % 4;
        back = rib === 0 ? p.trim : rib === 1 ? p.plateHi : p.plateLo;
        if (d <= 1) {
          rear = 2;
          back = d === 1 ? p.plateHi : p.cloth;
        }
        if (arc >= 14) {
          c = back = arc === 14 ? p.edge : arc === 15 ? p.lining : p.cloth;
          if (arc === 17) c = p.lining;
          front = arc === 14 ? 15 : 13;
        } else if (winged) {
          // Successive courses of embossed, upward-sweeping leaves.
          const feather = (arc + 12) % 4;
          c = feathers[feather];
          front = feather <= 1 ? 14 : 13;
          if (d === 6 && feather === 1) c = p.enamel;
          const r = 2 * d + Math.abs(y - 11);
          if (r <= 5) {
            front = 15;
            c = r >= 5 ? p.trim : r >= 3 ? p.edge : facet(p, x - 12.5, y - 11);
          }
        } else {
          // Fan fluting on the breastplate around a silver cross on red enamel.
          const fold = d - Math.floor((y - 5) / 4);
          c = fold === 2 || fold === 5 ? p.plateHi : fold === 3 || fold === 6 ? p.plateLo : p.plate;
          if (fold === 3 || fold === 6) front = 13;
          if (d < 3 && y >= 7 && y <= 13) {
            front = 15;
            c = d === 0 || y === 11 ? p.edge : p.cloth;
            if (y === 7 && d > 0) c = p.trim;
          }
          if (d === 6 && y === 14) c = p.pin;
          if (y === 5 || y === 6) c = y === 5 ? p.plateHi : p.trim;
        }
        side = arc >= 15 ? p.lining : p.plateLo;
      } else if (y >= 1) {
        c = back = side = y === 1 || y === 4 ? p.trim : p.mail;
        if (d === 5 || d === 8) c = back = y === 2 ? p.pin : p.plateLo;
        if (d <= 2) {
          front = 15;
          c = d === 2 || y === 1 || y === 4 ? p.pin : p.cloth;
          if (d === 0) c = p.enamel;
        }
      } else {
        const sash = winged ? d <= 2 : d >= 3 && d <= 5;
        c = back = y === hem ? p.plateHi : sash ? p.cloth : p.plateLo;
        if (sash) front = 15;
      }
      // Bevel the sides before the HD silhouette pass cuts the corners.
      const bevel = Math.max(0, d - (y > 18 ? 3 : 5));
      panel(T, x, row(y), Math.max(rear, 2 + bevel), Math.min(front, 15 - bevel), back, side, c);
    }
  }
}

function arms(set, p) {
  const winged = p === mithril;
  for (let y = 3; y <= (winged ? 29 : 28); y++) {
    const cap = y >= 20;
    const shoulder = y >= 27 ? 3 : winged && y <= 22 ? 4 : 5;
    const radius = cap ? shoulder : y < 5 || (winged && y >= 8 && y < 10) ? 3 : 4;
    const outer = cap && y < 27 ? (winged && y < 23 ? 4 : 6) : radius;
    for (let dx = -radius; dx <= outer; dx++) {
      const ax = Math.abs(dx);
      const depth = radius - Math.max(0, ax - radius + 1);
      for (let dz = -depth; dz <= depth; dz++) {
        const az = Math.abs(dz);
        let c;
        if (cap) {
          if (winged) {
            // Vanes rise toward the outside edge of each shoulder.
            const layer = (y - Math.floor(dx * 0.6) + 12) % 4;
            c = feathers[layer];
            if (y === 21 || (y === 25 && az < 2)) c = p.enamel;
            if (y >= 27) c = y === 27 ? p.trim : p.plateHi;
          } else {
            const lip = y + Math.floor((ax + az) / 4);
            c = lip % 4 === 0 ? p.plateHi : lip % 4 === 1 ? p.trim : p.plate;
            if (y === 21 || y === 22) c = p.cloth;
            if (y === 20 || y === 28) c = p.edge;
            if (y === 22 && (ax === 2 || az === 2)) c = p.pin;
          }
        } else if (y >= 14) {
          c = (dx + dz + (y >> 1)) % 2 ? p.mail : p.trimDk;
          if (y === 14 || y === 18) c = p.plateLo;
          if (y === 15) c = p.cloth;
        } else {
          const ridge = Math.min(ax, az);
          c = ridge === 0 ? p.plateHi : ridge === 1 ? p.plateLo : p.plate;
          if (y === 5 || y === 12) c = p.trim;
          if (y === 6 || y === 13) c = p.edge;
          if (ridge + Math.abs(9 - y) <= 1) c = y === 9 && ridge === 0 ? p.pin : p.enamel;
        }
        set(6 + dx, y, 6 + dz, c);
      }
    }
  }
  // Sweep the upper edges of the mithril pauldrons up and out from their base.
  if (winged) for (let h = 0; h <= 4; h++) {
    const outer = 11 + Math.floor(h / 2);
    const breadth = Math.max(1, 4 - h);
    for (let x = 8; x <= outer; x++) for (let z = 6 - breadth; z <= 6 + breadth; z++) {
      const c = Math.abs(z - 6) === breadth ? p.edge : x === outer ? p.plateLo : p.plate;
      set(x, 25 + h, z, h === 1 ? p.enamel : c);
    }
  }
}

function legs(set, flags, p) {
  if (!flags.legs && !flags.boots) return;
  const winged = p === mithril;
  // The seam at row 10 is shared by every smithable metal.
  for (let y = flags.boots ? 0 : 10; y < (flags.legs ? 24 : 10); y++) {
    const toe = y < 4, knee = y >= 11 && y <= 16;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const bevel = d === 4 ? 1 : 0;
      let front = 10;
      if (toe) front = winged ? 14 - Math.floor(d / 2) : 13;
      if (knee) front = (winged ? 13 : 12) - Math.floor(d / 2);
      for (let z = 2 + bevel; z <= front - bevel; z++) {
        let c = p.plate;
        if (toe) {
          c = y === 0 ? p.mail : z < 9 ? p.plateLo : z % 3 === 0 ? p.trim : p.plate;
          if (y > 0 && z === front - bevel) c = p.plateHi;
          if (winged && y === 2 && d === 0 && z >= 10) c = p.enamel;
        } else if (knee) {
          const r = d + Math.abs(y - 14);
          c = r >= 4 ? p.trim : r === 3 ? p.edge : p.plateLo;
          if (z > 8 && r <= 2) c = winged ? facet(p, x - 6, y - 14) : d === 0 || y === 14 ? p.edge : p.cloth;
          if (z === 6 && (y === 13 || y === 14)) c = p.pin;
        } else {
          const fold = winged ? (y - Math.floor(d / 2)) % 4 : d;
          c = fold === 0 ? p.plateHi : fold === 1 ? p.plateLo : p.plate;
          if (z <= 4) c = p.trimDk;
          if (y === 4 || y === 9 || y === 18 || y === 22) c = p.trim;
          if (y === 5 || y === 19) c = z === 6 ? p.pin : p.cloth;
          if (y === 10 || y === 17) c = p.edge;
        }
        set(x, y, z, c);
      }
    }
  }
}

function outfit(p) {
  return {
    paintHelm: (H, row) => helm(H, row, p),
    paintChest: (T, row) => cuirass(T, row, p),
    paintArm: (_, set) => arms(set, p),
    paintLeg: (set, flags) => legs(set, flags, p),
  };
}

export const alloyArmor = { steel: outfit(steel), mithril: outfit(mithril) };

// Both emblems read upright on the wrist and back after a half turn.
// The shield grid is centered between cells, with +Y facing out.
export function alloyShield(grid, id) {
  const p = id === 'steel' ? steel : mithril;
  for (let x = -22; x < 22; x++) for (let z = -23; z < 23; z++) {
    const u = Math.abs(x + 0.5), v = Math.abs(z + 0.5);
    const r = Math.hypot(u, v);
    let face, height = 2;
    if (p === steel) {
      // Rounded corners, a double rim and rivets around a quartered field.
      const corner = Math.hypot(Math.max(0, u - 10), Math.max(0, v - 11));
      const edge = Math.min(22 - u, 23 - v, 12 - corner);
      if (edge < 0) continue;
      const cross = Math.min(u, v);
      face = (x < 0) === (z < 0) ? p.cloth : p.trim;
      if (Math.abs(u + v - 24) <= 1) face = face === p.cloth ? p.enamel : p.plateLo;
      if (Math.abs(u - 13) + Math.abs(v - 14) <= 2) face = p.pin;
      if (cross < 5) {
        height = 3;
        face = cross < 2 ? p.plateHi : cross < 3 ? p.plateLo : p.mail;
      }
      if (edge < 4) {
        height = 4;
        face = edge < 1 ? p.edge : edge < 3 ? p.plate : p.mail;
        if (edge > 1 && edge < 3 && cross % 7 === 0.5) {
          height = 5;
          face = p.pin;
        }
      }
      if (r < 9) {
        height = r < 5 ? 7 : r < 7 ? 5 : 4;
        face = r < 4 ? facet(p, x, -z) : r < 5 ? p.trim : r < 7 ? p.pin : p.mail;
      }
    } else {
      // A faceted rim wraps an eight-point star and a cut aquamarine.
      const edge = Math.min(22 - u - 0.32 * v, 23 - v - 0.48 * u, 32 - u - v);
      if (edge < 0) continue;
      const ray = Math.min(u + 0.28 * v, v + 0.28 * u);
      const diagonal = Math.abs(u - v) + 0.48 * (u + v);
      face = r < 14 ? p.trim : p.lining;
      if (ray < 5.5 || diagonal < 10) {
        height = 4;
        face = (x < 0) === (z < 0) ? p.plateHi : p.plateLo;
        if (diagonal < 10 && ray > 5) face = p.plate;
      }
      if (edge < 4) {
        height = 4;
        face = edge < 1 ? p.edge : edge < 3 ? p.plateLo : p.enamel;
        if (Math.abs(u - v) < 2 || u < 2 || v < 2) face = p.pin;
      }
      if (u + 0.75 * v < 7) {
        height = u + v < 5 ? 7 : 5;
        face = u + 0.75 * v < 5 ? facet(p, x, -z) : p.edge;
      }
    }
    for (let y = 0; y < height; y++) grid.set(x, y, z, y ? p.trimDk : p.mail);
    grid.set(x, height, z, grain(face, x, height, z));
  }
  const model = grid.done();
  model.oy += 2;
  return model;
}
