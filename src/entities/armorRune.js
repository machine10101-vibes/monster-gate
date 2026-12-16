import { METAL_BY_ID } from '../data/metals.js';
import { hash3, jitter } from '../engine/voxel.js';

// Silverleaf rune metal. Only the cuts in the dark enamel emit light.
const { plate, plateLo, plateHi, trim, trimDk, accent } = METAL_BY_ID.rune.armorPal;
const ink = 0x100f29, lining = 0x242044, steel = 0x7165ac, bevel = 0x9d87ee;
const violet = 0x5235a8, silver = 0xe4deff, ice = 0xd7ffff, blue = 0x299bef;
const lit = c => c === accent || c === ice || c === blue;
const metal = (c, x, y, z) => lit(c) ? c : jitter(c, 0.026, hash3(x, y, z, 714));

// Extrude the relief from its backing so the two sides stay connected after rounding.
function column(m, x, y, from, to, rear, core, face) {
  m.set(x, y, from, rear, lit(rear));
  for (let z = from + 1; z < to; z++) m.set(x, y, z, core);
  m.set(x, y, to, metal(face, x, y, to), lit(face));
}

// An elongated diamond with a split tail. Coordinates are distances from
// the centre line, measured on the finished plate, with positive Y up.
function sigil(d, y) {
  if (Math.abs(d + Math.abs(y) - 2) <= 0.62) return y > 1 ? ice : accent;
  if (d < 0.5 && ((y > 2 && y <= 3) || (y <= -2 && y >= -5))) return accent;
  if (d >= 1 && d <= 2.5 && Math.abs(y - d + 4) < 0.56) return blue;
  return null;
}

export function paintHelm(m, row) {
  for (let x = 2; x <= 17; x++) {
    const d = Math.floor(Math.abs(x - 9.5));
    for (let z = 2; z <= 16; z++) {
      const q = d * d + (z - 9) ** 2;
      if (q > 77) continue;
      const top = 17 - Math.floor(q / 12);
      for (let y = 0; y <= top; y++) {
        const band = y + Math.floor(d / 2);
        let c = y < 9 ? (band % 4 === 0 ? trimDk : plateLo) : d < 3 ? plate : violet;
        if (y === 0 || band === 10) c = steel;
        if (band === 11 || (z === 8 && d >= 6)) c = trimDk;
        if (d === 0) c = y > 11 ? bevel : trim;
        if (d === 1 && y > 11) c = trim;
        if (z < 7 && d + Math.abs(y - 6) === 2) c = accent;
        m.set(x, row(y), z, metal(c, x, y, z), lit(c));
      }
    }
    // Deep V brow, a pair of slanted eye slits, then three swept cheek plates.
    for (let y = 0; y <= 14; y++) {
      const brow = 7 + Math.floor(d / 2);
      let end = 19 - Math.floor(d / 2);
      let c;
      if (y >= brow) {
        const rise = y - brow;
        c = rise === 0 ? plateHi : rise === 1 ? trimDk : rise === 2 ? bevel : plate;
        if (rise >= 2) end--;
        if (d >= 6) c = violet;
      } else if (d && d <= 5 && y >= brow - 3) {
        end--;
        c = y === brow - 2 ? (d === 5 ? blue : d === 1 ? ice : accent) : ink;
      } else {
        const fold = d - Math.floor(y / 2);
        c = fold <= 0 ? ink : fold === 1 ? steel : fold === 2 ? plate : fold === 3 ? trimDk : violet;
        if (y === 0) c = trim;
        if (d === 0) c = y > 3 ? plateHi : violet;
        if (d === 2 && y < 3) c = ink;
        if (y < 2 || d >= 5) end--;
      }
      column(m, x, row(y), 13, end, plateLo, trim, c);
    }
    // Stepped crystal set into the brow, with a high, narrow central fin.
    for (let y = 8; y <= 20; y++) {
      const edge = d * 2 + Math.abs(y - 13);
      if (edge > 6 && !(d === 0 && y === 20)) continue;
      const c = edge >= 5 ? plateHi : edge >= 4 ? trimDk : y > 13 ? ice : x < 10 ? accent : blue;
      column(m, x, row(y), 11, 19 - Math.floor(edge / 3), violet, steel, c);
    }
  }
  // A pair of swept amethyst vanes. Their silver leading edges frame the face.
  for (const side of [-1, 1]) for (let y = 5; y <= 22; y++) {
    const rise = y - 5;
    const out = Math.min(9, 7 + Math.floor(rise / 4));
    const span = y < 12 ? 3 : Math.min(5, 23 - y);
    const tip = 15 - Math.max(0, y - 11);
    for (let k = 0; k < span; k++) {
      const x = (side === 1 ? 10 : 9) + side * (out - k);
      const edge = k === span - 1;
      const c = edge ? silver : k === 0 ? plateLo : k === 1 ? bevel : plate;
      const front = tip + Math.min(k, 2);
      const rear = Math.max(1, front - Math.min(9, 24 - y));
      const back = edge ? plateHi : k === 0 ? violet : k === 1 && y > 11 ? blue : trim;
      column(m, x, row(y), rear, front, back, k === 0 ? violet : plateLo, c);
      if (k === 0 && y > 7 && y < 17) m.set(x, row(y), front - 2, accent, true);
    }
  }
}

export function paintChest(m, row) {
  for (let x = 3; x <= 22; x++) {
    const d = Math.floor(Math.abs(x - 12.5));
    const hem = d <= 2 || d === 6 ? -3 : -2;
    for (let y = hem; y <= 20; y++) {
      if ((d === 9 && y < 10) || (d >= 7 && y >= 19)) continue;
      const sweep = y - Math.floor(d * 0.6);
      let front = 14, rear = 3, side = trim, back = violet, face;
      if (y >= 5) {
        // Fan the collar and the ribs away from the dark stone tablet.
        const band = (sweep + 9) % 4;
        face = [trimDk, steel, plate, violet][band];
        front = band === 0 ? 13 : 14;
        side = band === 0 ? trimDk : plateLo;
        if (sweep >= 14) {
          face = sweep === 14 ? plateHi : sweep === 15 ? trimDk : sweep === 16 ? plate : lining;
          front = sweep === 14 ? 15 : 13;
        }
        if (d >= 4 && sweep === 11) face = bevel;
        const spine = d + Math.abs(y - 12);
        back = d === 0 ? steel : d === 1 ? trimDk : [plateLo, violet, bevel, trim][band];
        if (spine <= 4) {
          rear = 2;
          back = spine === 4 ? plateHi : sigil(d, y - 12) || ink;
        }
        // Keep the cuts in the central six columns that survive the hunter torso squeeze.
        const edge = d * 2 + Math.abs(y - 11);
        if (edge <= 8 && d <= 3) {
          front = edge <= 6 ? 15 : 14;
          face = edge >= 7 ? bevel : trimDk;
          if (edge <= 5) face = ink;
          face = sigil(d, y - 11) || face;
        }
      } else if (y >= 1) {
        side = y === 4 ? steel : trimDk;
        face = back = y === 1 || y === 4 ? steel : ink;
        if (d === 5) face = back = plateHi;
        if (d < 3) {
          front = 15;
          face = d === 2 || y === 1 || y === 4 ? plateHi : d === 0 ? accent : violet;
        }
      } else {
        face = back = y === hem ? bevel : d <= 2 ? violet : plateLo;
        if (d === 4) face = trimDk;
        if (d === 0) face = y === hem ? plateHi : trim;
      }
      const inset = Math.max(0, d - (y > 18 ? 3 : y >= 5 && y <= 8 ? 4 : 5));
      column(m, x, row(y), Math.max(rear, 2 + inset), Math.min(front, 15 - inset), back, side, face);
    }
  }
}

export function paintArm(_, set) {
  // The rig mirrors X on the opposite arm. The high outer point is part
  // of the pauldron, so it travels with the shoulder through a roll.
  for (let y = 3; y <= 29; y++) {
    const shoulder = y >= 19;
    const radius = shoulder ? (y >= 27 ? 4 : 5) : y < 7 ? 3 : 4;
    const outer = shoulder ? 6 : radius;
    for (let x = -radius; x <= outer; x++) {
      const dx = Math.abs(x);
      const depth = radius - Math.max(0, dx - radius + 1);
      for (let z = -depth; z <= depth; z++) {
        const dz = Math.abs(z);
        const flute = Math.min(dx, dz);
        let c;
        if (shoulder) {
          const ridge = y - Math.floor(flute * 0.66);
          const peak = 27 - Math.floor(dx / 2) + Math.max(0, x - 2) - Math.floor(dz / 2);
          if (y > peak) continue;
          c = ridge < 20 ? steel : ridge === 20 ? plateHi : ridge === 21 ? trimDk : violet;
          if (ridge === 23) c = plate;
          if (ridge === 24) c = trim;
          if (y === peak) c = x > 2 ? bevel : plate;
          if (x >= 4) {
            const r = dz + Math.abs(y - 23);
            if (r <= 3) c = r === 3 ? plateHi : r === 2 ? ink : r === 1 ? accent : ice;
          }
          if (dz >= 4 && dx < 3) {
            const r = dx + Math.abs(y - 23);
            if (r <= 2) c = r === 2 ? bevel : r === 1 ? trimDk : accent;
          }
        } else if (y >= 14) {
          c = (dx + dz + y) % 2 ? lining : ink;
          if (y === 14 || y === 18) c = steel;
        } else if (y < 7) {
          c = y === 6 ? steel : y === 5 && flute % 2 === 0 ? plate : ink;
        } else {
          // Fluted cuffs with a two-prong inscription on the front and outside.
          c = flute === 0 ? trimDk : flute === 1 ? plateLo : flute === 2 ? plate : bevel;
          if (y === 7 || y === 13) c = plateHi;
          if (y === 8) c = trim;
          if ((x === 4 || z === 4) && ((flute === 0 && y >= 9 && y <= 11) ||
              (flute === 1 && y === 11) || (flute === 2 && y === 12))) c = accent;
        }
        set(6 + x, y, 6 + z, metal(c, x, y, z), lit(c));
      }
    }
  }
}

export function paintLeg(set, { legs, boots }) {
  if (!legs && !boots) return;
  // Keep the ten-row boot socket shared by the smithable metals.
  for (let y = boots ? 0 : 10; y < (legs ? 24 : 10); y++) {
    const knee = y >= 11 && y <= 16;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const corner = d === 4 ? 1 : 0;
      const toe = y < 4;
      const end = (toe ? 14 : knee ? 13 : 11) - corner - (d >= 3 ? 1 : 0);
      for (let z = 2 + corner; z <= end; z++) {
        const face = z === end;
        const band = (y + Math.floor(d / 2)) % 4;
        let c = [trimDk, steel, violet, plateLo][band];
        if (toe) {
          const rib = z + Math.floor(d / 2);
          c = y === 0 ? ink : y === 1 ? steel : rib < 10 ? trim : rib === 11 ? plateHi : plate;
          if (face && y >= 2) c = d === 0 ? accent : d <= 2 ? violet : steel;
        } else if (knee) {
          const r = d + Math.abs(y - 14);
          c = z < 5 ? lining : r > 4 ? plateLo : r === 4 ? bevel : r === 3 ? plateHi : trimDk;
          if (face && r < 2) c = d === 0 && y === 14 ? ice : accent;
          if (d === 4 && Math.abs(z - 6) + Math.abs(y - 14) < 2) c = bevel;
        } else {
          if (z <= 4) c = lining;
          if (d === 4 && z === 6) c = y % 3 === 0 ? plateHi : steel;
          if (y < 11 && z > 7) {
            c = d === 0 ? trimDk : d === 1 ? bevel : d === 2 ? plate : violet;
            if (face && d === 0 && y >= 5 && y <= 8) c = blue;
          }
          if (z === 2 + corner && d <= 2) {
            const k = y - d;
            c = k % 4 === 0 ? trimDk : k % 4 === 1 ? steel : violet;
            if (d === 0 && (y === 7 || y === 21)) c = accent;
          }
          if (y === 9 || y === 17) c = plateHi;
          if (y === 10 || y === 18) c = trimDk;
          if (y >= 19 && face && d === 0) c = bevel;
        }
        set(x, y, z, metal(c, x, y, z), lit(c));
      }
    }
  }
}

// Four cut marks from the Silverleaf alphabet, inscribed around the boss.
// Project into each sector in turn so the tops point to the outer rim.
function engraving(x, z) {
  const step = Math.PI / 6;
  const sector = Math.round(Math.atan2(x, -z) / step);
  const angle = sector * step;
  const across = Math.abs(x * Math.cos(angle) + z * Math.sin(angle));
  const up = x * Math.sin(angle) - z * Math.cos(angle) - 15;
  if (across > 2.4 || Math.abs(up) > 2.4) return false;
  switch ((sector + 12) % 4) {
    case 0: return across < 0.8 || Math.abs(up + across - 1.7) < 0.7;
    case 1: return Math.abs(across - Math.abs(up)) < 0.72;
    case 2: return Math.abs(across + Math.abs(up) - 1.9) < 0.75;
    default: return across < 0.7 || (up > 0 && Math.abs(up - across) < 0.7);
  }
}

export function runeShield(grid) {
  for (let x = -22; x < 22; x++) for (let z = -23; z < 23; z++) {
    const u = Math.abs(x + 0.5), v = z + 0.5, r = Math.hypot(u, v);
    // Two high corners, a central peak and a tapered foot, in the metal shield socket.
    const edge = Math.min(22 - u, 23 - v - 0.66 * u, 27 - 0.98 * u - 0.58 * v,
      23 + v - 0.54 * Math.min(u, 2 + Math.abs(u - 15)), 31 + v - 0.65 * u);
    if (edge < 0) continue;
    let face = plate, height = 3;
    if (r < 11) {
      const rune = sigil(u / 2.6, (-2 - v) / 2.1);
      const facet = u + Math.abs(v + 2);
      face = rune || (facet < 1.8 ? bevel : facet < 7 ? ink : facet < 8 ? violet : trim);
      height = rune ? 7 : r < 9 ? 5 : 4;
    } else if (r < 13) {
      face = r < 12 ? plateHi : violet;
      height = 6;
    } else if (r < 17.5 && edge > 1) {
      face = engraving(x + 0.5, v) ? accent : ink;
    } else {
      face = edge < 1 ? silver : edge < 2 ? steel : edge < 3 ? trim : u + Math.abs(v) < 24 ? bevel : violet;
      height = edge < 2 ? 5 : edge < 3 ? 3 : 4;
      if (r < 18.5 && edge > 1) face = bevel;
      if (u >= 11 && v < -10 && edge > 2) {
        const cut = Math.abs(u - 15) + Math.abs(v + 15);
        face = cut < 1.5 ? plateHi : cut < 3 ? plateLo : cut < 4 ? bevel : violet;
      }
      const jewel = Math.min(u + Math.abs(Math.abs(v) - 20), Math.abs(u - 19) + Math.abs(v));
      if (jewel < 3) {
        face = jewel < 1 ? ice : jewel < 2 ? blue : plateHi;
        height = jewel < 2 ? 7 : 6;
      }
    }
    for (let y = 0; y < height; y++) grid.set(x, y, z, y === 0 ? lining : y <= 2 ? trim : plateLo);
    grid.set(x, height, z, metal(face, x, height, z), lit(face));
  }
  const shield = grid.done();
  shield.oy += 2;
  // Merge coplanar cuts and omit the faces hidden below opaque inscriptions.
  shield.greedy = true;
  return shield;
}
