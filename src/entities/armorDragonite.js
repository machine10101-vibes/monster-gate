import { METAL_BY_ID } from '../data/metals.js';
import { hash3, jitter } from '../engine/voxel.js';

// Cinderfall plate. Keep the hammered metal dark around each hot cut.
const { plate, plateHi: gold, plateLo: oxblood, accent } = METAL_BY_ID.dragonite.armorPal;
const black = 0x160f1a, iron = 0x352232, wine = 0x891827, scarlet = 0xf55431;
const bronze = 0x9c5227, brass = 0xe69436, ivory = 0xffe6b5, fire = 0xffec79;
const lit = c => c === accent || c === fire;
const metal = (c, x, y, z) => lit(c) || c === ivory ? c : jitter(c, 0.025, hash3(x, y, z, 901));

function relief(m, x, y, rear, front, back, side, face) {
  m.set(x, y, rear, back, lit(back));
  for (let z = rear + 1; z < front; z++) m.set(x, y, z, side);
  m.set(x, y, front, metal(face, x, y, front), lit(face));
}

export function paintHelm(m, row) {
  for (let x = 2; x < 18; x++) {
    const d = Math.floor(Math.abs(x - 9.5));
    // Domed skull, a toothed dorsal ridge and articulated nape scales.
    for (let z = 1; z <= 16; z++) {
      const q = d * d + (z - 9) ** 2;
      if (q > 74) continue;
      const ridge = d <= 1 && z > 2 && z <= 15;
      const cap = 17 - Math.floor(q / 12) + (ridge ? (z % 5 < 2 ? 4 : 2) - d : 0);
      for (let y = 0; y <= cap; y++) {
        const scale = (y + 8 - Math.floor(d / 2)) % 4;
        let c = y < 11 ? [black, bronze, wine, oxblood][scale] : d < 4 ? plate : wine;
        if (ridge && y > 12) c = d ? oxblood : y === cap ? brass : scarlet;
        if (z < 6 && d === 0 && y < 12) c = scale === 0 ? black : brass;
        m.set(x, row(y), z, metal(c, x, y, z));
      }
    }
    for (let y = 0; y <= 15; y++) {
      const brow = 8 + Math.floor(d / 2);
      const delta = y - brow;
      let front = 19 - Math.floor(d / 3), face;
      if (delta >= 0) {
        face = delta === 0 ? gold : delta === 1 ? scarlet : delta === 2 ? plate : wine;
        if (delta >= 3) front--;
        const crown = 2 * d + Math.abs(y - 13);
        if (crown <= 4) face = crown >= 3 ? bronze : crown === 2 ? black : accent;
      } else if (d >= 1 && d <= 5 && delta >= -3) {
        front--;
        face = delta === -2 ? d <= 3 ? fire : accent : black;
      } else {
        // Chamfered snout, nostrils, and two fangs over the black jaw.
        const jaw = 3 + Math.floor(d / 3);
        face = d === 0 ? scarlet : d < 3 ? plate : d < 5 ? wine : bronze;
        if (y < jaw) {
          front--;
          face = y === 0 ? brass : black;
        }
        if (y === jaw) face = brass;
        if (y === 4 && d === 1) face = black;
        if (d === 3 && y >= 1 && y <= jaw) face = ivory;
        if (d >= 5) face = y === d - 4 ? gold : y < d - 4 ? oxblood : plate;
      }
      relief(m, x, row(y), 12, front, oxblood, oxblood, face);
    }
  }
  // Sweep the banded horns out from the temples and back in at the tips.
  for (const sign of [-1, 1]) for (let y = 9; y <= 22; y++) {
    const outer = y < 12 ? 8 : y < 20 ? 9 : 9 - Math.floor((y - 19) / 2);
    const width = Math.min(4, 24 - y);
    const front = 15 - Math.max(0, y - 12);
    for (let i = 0; i < width; i++) {
      const x = (sign < 0 ? 9 : 10) + sign * (outer - i);
      const shell = y < 13 ? wine : y === 13 || y === 16 ? bronze : y < 18 ? brass : gold;
      const edge = y >= 18 || (i === width - 1 && y > 13) ? ivory : shell;
      relief(m, x, row(y), front - Math.min(6, 24 - y), front, shell, shell, edge);
    }
  }
}

export function paintChest(m, row) {
  for (let x = 3; x <= 22; x++) {
    const d = Math.floor(Math.abs(x - 12.5));
    const hem = d < 3 || d >= 6 ? -3 : -2;
    for (let y = hem; y <= 20; y++) {
      if ((d === 9 && y < 10) || (d >= 7 && y >= 19)) continue;
      const rise = y - Math.floor(d * 0.65);
      let face, back, side = oxblood, front = 14, rear = 3;
      if (y >= 5) {
        // Two folded wings wrap around the coals in the sternum.
        const band = (rise + 8) % 4;
        face = [black, scarlet, plate, wine][band];
        front = band || y <= 8 ? 14 : 13;
        if (rise >= 12) {
          face = [brass, gold, black, plate, wine][rise - 12] || iron;
          front = rise === 13 ? 15 : 14;
        }
        if (rise === 9 && d >= 4) face = brass;
        if (d <= 3) {
          // The narrow HD torso retains the six central columns.
          const r = d * 2 + Math.abs(y - 12);
          if (r <= 7) {
            face = r >= 6 ? gold : r >= 4 ? black : r >= 2 ? accent : fire;
            front = r <= 5 ? 15 : 14;
          }
        }
        back = [black, brass, wine, plate][band];
        if (d < 2) {
          rear = 2;
          back = d === 0 ? (band === 1 ? accent : bronze) : black;
        }
        side = band === 0 ? black : wine;
      } else if (y >= 1) {
        side = iron;
        face = back = y === 4 || y === 1 ? bronze : black;
        if (d === 5) face = back = brass;
        if (d < 3) {
          front = 15;
          face = d === 2 || y === 4 || y === 1 ? gold : d === 0 ? accent : wine;
        }
      } else {
        face = back = y === hem ? brass : d === 3 || d === 4 ? black : plate;
        if (d === 0) face = oxblood;
      }
      const taper = Math.max(0, d - (y > 18 ? 3 : y >= 5 && y <= 8 ? 4 : 5));
      relief(m, x, row(y), Math.max(rear, 2 + taper), Math.min(front, 15 - taper), back, side, face);
    }
  }
}

export function paintArm(_, set) {
  // Local +X is the outside of either shoulder. Three gilded spurs grow
  // from the same plate, so the sweep follows the upper arm through a roll.
  for (let y = 3; y <= 29; y++) {
    const shoulder = y >= 19;
    const radius = shoulder ? 5 : y < 7 ? 3 : 4;
    for (let x = -radius; x <= (shoulder ? 6 : radius); x++) {
      const dx = Math.abs(x);
      const depth = radius - Math.max(0, dx - radius + 1);
      for (let z = -depth; z <= depth; z++) {
        const dz = Math.abs(z), edge = Math.min(dx, dz);
        let c;
        if (shoulder) {
          const peak = 26 - Math.floor((dx + dz) / 3);
          const spur = Math.min(6 - x + dz, Math.abs(2 - x) + Math.abs(2 - dz) + 2);
          if (y > peak && y + 2 * spur > 29) continue;
          const fold = y - Math.floor(edge * 0.6);
          c = fold < 19 ? oxblood : fold === 19 ? brass : fold === 20 ? black : plate;
          if (fold >= 22) c = fold === 22 ? scarlet : wine;
          if (y >= peak) c = x >= 1 ? bronze : plate;
          if (y > peak) c = y + 2 * spur >= 28 ? ivory : gold;
          if (y < peak && (x >= 5 || dz >= 4)) {
            const eye = edge + Math.abs(y - 22);
            if (eye <= 3) c = eye === 3 ? brass : eye === 2 ? black : eye ? accent : fire;
          }
        } else if (y >= 14) {
          c = y === 18 ? bronze : (y + edge) % 3 ? iron : black;
        } else if (y < 7) {
          c = y === 6 ? bronze : edge % 2 ? black : y === 3 ? ivory : wine;
        } else {
          const rib = y - Math.floor(edge / 2);
          c = rib <= 7 ? brass : rib === 8 ? black : rib === 9 ? scarlet : plate;
          if (y === 13) c = gold;
          if (edge <= 1 && y >= 9 && y <= 12) c = edge ? oxblood : y === 12 ? brass : accent;
        }
        set(6 + x, y, 6 + z, metal(c, x, y, z), lit(c));
      }
    }
  }
}

export function paintLeg(set, { legs, boots }) {
  if (!legs && !boots) return;
  for (let y = boots ? 0 : 10; y < (legs ? 24 : 10); y++) {
    const knee = y >= 11 && y <= 16;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6), corner = d === 4 ? 1 : 0;
      const claw = y >= 1 && y <= 3 && (d === 0 || d === 3);
      const end = (y < 4 ? (claw ? 14 : 13) : knee ? 13 : 11) - corner - (d >= 3 ? 1 : 0);
      for (let z = 2 + corner; z <= end; z++) {
        const band = (y + 4 - Math.floor(d / 2)) % 4;
        let c = z < 5 ? iron : [black, bronze, plate, wine][band];
        if (y < 4) {
          c = y === 0 ? black : z < 9 ? oxblood : z === 10 ? brass : plate;
          if (claw && z >= end - 1) c = y === 3 ? gold : ivory;
        } else if (knee) {
          const r = d + Math.abs(y - 14);
          c = z < 5 ? black : r > 4 ? wine : r === 4 ? brass : r === 3 ? plate : oxblood;
          if (z === end && r <= 2) c = d > 0 ? black : y === 14 ? fire : accent;
          if (d === 4 && Math.abs(z - 6) + Math.abs(y - 14) < 2) c = gold;
        } else {
          if (y < 10 && z >= 8) c = d === 0 ? brass : d === 1 ? black : plate;
          if (d === 4 && z === 6) c = y % 4 === 0 ? gold : bronze;
          if (y === 9 || y === 17) c = brass;
          if (y === 10 || y === 18) c = black;
        }
        set(x, y, z, metal(c, x, y, z), lit(c));
      }
    }
  }
}

// Carve one half of the dragon mask in relief. Positive v runs down
// the shield. The horns and cheek fins overlap the wing plates beneath.
function mask(d, v) {
  const horn = Math.abs(d - (6 - (v + 8) * 0.64));
  if (v <= -8 && v >= -19 && horn < (v + 20) * 0.29 + 0.6) {
    return [horn < 1 ? ivory : v < -12 ? gold : bronze, 6];
  }
  if (v < -12 || v > 12) return null;
  const cut = v + Math.floor(d / 2);
  if (d > 8 && d <= 14 && cut >= 3 && cut <= 9) {
    return [cut === 3 || cut === 7 ? brass : wine, 5];
  }
  if (d > Math.min(10, 3 + (v + 12) * 2, 3 + (12 - v) * 0.67)) return null;
  if (d >= 2 && cut <= 2) {
    if (cut <= -2) return [cut === -2 ? gold : cut === -3 ? scarlet : plate, 7];
    if (cut === 0 && d <= 8) return [d > 5 ? accent : fire, 6];
    return [black, 5];
  }
  if (d >= 5) {
    if (v > 5) return [d === 5 ? wine : bronze, 5];
    return [cut === 4 ? gold : cut <= 6 ? plate : oxblood, 6];
  }
  if (v >= 7) {
    if (d === 4 && v <= 10 || d === 2 && v === 7) return [ivory, 7];
    if (d <= 1 && v === 10) return [accent, 5];
    return [v >= 11 ? (d < 2 ? plate : brass) : black, 5];
  }
  if (v === 6) return [d === 0 ? plate : brass, 7];
  if (v >= 3 && v <= 4 && d >= 2 && d <= 3) return [black, 6];
  if (v <= -4 && d * 2 + Math.abs(v + 8) <= 3) return [d === 0 ? accent : black, 7];
  return [d === 0 ? scarlet : d <= 2 ? plate : wine, 7];
}

export function dragoniteShield(grid) {
  for (let x = -22; x <= 21; x++) for (let z = -23; z <= 22; z++) {
    const d = Math.floor(Math.abs(x + 0.5)), v = z;
    const edge = Math.floor(Math.min(21 - d, 22 - v - 0.72 * d, 24 - d - 0.73 * v,
      23 + v - Math.min(d, Math.abs(14 - d) + 1) * 0.86, 36 + v - d));
    if (edge < 0) continue;
    const wing = (v + d + 30) % 6;
    let c = [black, bronze, wine, oxblood, oxblood, iron][wing];
    let height = wing <= 1 ? 3 : 4;
    if (edge <= 2) {
      c = [gold, bronze, black][edge];
      height = edge === 2 ? 3 : 5;
    } else {
      const dragon = mask(d, v);
      if (dragon) [c, height] = dragon;
      else if (d + Math.abs(v - 16) <= 2) {
        c = d + Math.abs(v - 16) === 2 ? brass : d === 0 ? fire : accent;
        height = 6;
      }
    }
    for (let y = 0; y < height; y++) grid.set(x, y, z, y === 0 ? iron : y < 4 ? black : oxblood);
    grid.set(x, height, z, metal(c, x, height, z), lit(c));
  }
  const shield = grid.done();
  shield.oy += 2;
  shield.greedy = true;
  return shield;
}
