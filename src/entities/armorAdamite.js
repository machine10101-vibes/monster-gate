import { METAL_BY_ID } from '../data/metals.js';
import { hash3, jitter } from '../engine/voxel.js';

// Deepwell adamite. Keep the ore green and reserve the warm tones for the
// beaten borders, the scarab's wing tips and the amber it carries.
const { plate, plateLo, plateHi, trim, trimDk } = METAL_BY_ID.adamite.armorPal;
const gold = 0xe2ad52, pale = 0xffdf88, bronze = 0x855022;
const jade = 0x13785a, silk = 0x123835, night = 0x0c181c;
const grain = (c, x, y, z) => jitter(c, 0.036, hash3(x, y, z, 602));
const amber = (x, y) => y > 0 && x < 0 ? 0xffdc79 : y >= 0 ? 0xffac27 : x <= 0 ? 0xdf5b11 : 0x993316;

// Both the helm and chest face +Z. Fill up to the relief so that the
// sun, wing feathers and metal edging stay joined to the underlying shell.
function panel(m, x, y, rear, front, backColor, side, face) {
  m.set(x, y, rear, backColor);
  for (let z = rear + 1; z < front; z++) m.set(x, y, z, side);
  m.set(x, y, front, grain(face, x, y, front));
}

export function paintHelm(H, row) {
  for (let x = 2; x <= 17; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    for (let z = 2; z <= 16; z++) {
      const r = d * d + (z - 9) ** 2;
      if (r > 80) continue;
      const top = 16 - Math.floor(r / 14);
      const low = z < 7 || d >= 5 ? 0 : 8;
      for (let y = low; y <= top; y++) {
        const seam = y + Math.floor(d / 3);
        let c = y < 8 ? plateLo : plate;
        if (y < 8 && seam % 3 === 0) c = trimDk;
        if (d === 0 || seam === 9 || y === 0) c = gold;
        if (seam === 8 || (y === top && d === 1)) c = trim;
        if (d >= 6 && Math.hypot(z - 11, y - 6) < 2) c = pale;
        H.set(x, row(y), z, grain(c, x, y, z));
      }
    }
    // Mandible-shaped cheek guards flare out below the recessed eye openings.
    for (let y = 0; y <= 13; y++) {
      const brow = 7 + Math.floor(d / 2);
      let front = 19 - Math.floor(d / 2);
      let face = plate;
      if (y >= brow) {
        const band = y - brow;
        face = band === 0 ? gold : band === 1 ? trimDk : plate;
        if (d === 0) face = band < 2 ? pale : gold;
        if (band >= 2) front = d <= 2 ? 17 : 16;
        if (d === 5 && band === 1) face = pale;
      } else if (d > 0 && d < 6 && y >= brow - 3) {
        front--;
        face = y === brow - 2 && d < 5 ? 0x8dffd2 : night;
      } else {
        const fold = d - Math.floor(y / 3);
        face = fold === 2 ? gold : fold > 2 ? plateLo : trim;
        if (fold === 3 || y === 0) face = trimDk;
        if (d === 0) face = y >= 4 ? gold : jade;
        if (y < 2) front = Math.max(16, front - 1);
      }
      panel(H, x, row(y), 14, front, trim, trimDk, face);
    }

    // An amber disc sits between the two inward-curving prongs of the crown.
    for (let y = 12; y <= 19; y++) {
      const r = Math.hypot(d + 0.5, y - 15.5);
      if (r > 3.7) continue;
      const c = r > 2.8 ? gold : amber(x - 9.5, y - 15.5);
      panel(H, x, row(y), 15, r <= 2.5 ? 18 : 17, bronze, bronze, c);
    }
  }
  for (const side of [-1, 1]) for (let h = 0; h <= 11; h++) {
    const outer = h < 5 ? 6 + Math.floor(h / 2) : 8 - Math.floor((h - 5) * 0.8);
    const width = h < 8 ? 3 : 2;
    for (let i = 0; i < width; i++) {
      const x = (side > 0 ? 10 : 9) + side * (outer - i);
      const c = h >= 10 || i === width - 1 ? pale : i === 0 ? trim : gold;
      panel(H, x, row(11 + h), 9 + Math.floor(h / 3), 15, plateLo, plate, c);
    }
  }
}

// Fan the metallic wing bands away from the central scarab. Keep its body
// inside the middle six columns, which are preserved on the narrower HD torso.
export function paintChest(T, row) {
  for (let x = 3; x <= 22; x++) {
    const d = Math.abs(x - 12.5) - 0.5;
    const hem = d < 2 || d === 6 ? -3 : -2;
    for (let y = hem; y <= 20; y++) {
      if ((d === 9 && y < 10) || (d >= 7 && y >= 19)) continue;
      const rise = Math.floor(d * 0.6);
      const arc = y - rise;
      let face = plate, side = plateLo, back = trim, front = 14, rear = 3;
      if (y >= 5) {
        const seam = (y + Math.floor(d / 2)) % 4;
        back = seam === 0 ? trimDk : seam === 1 ? plate : plateLo;
        if (d < 2) {
          back = d === 0 ? gold : trimDk;
          rear = 2;
        }
        if (arc >= 15) {
          face = back = arc === 15 ? gold : arc === 16 ? trimDk : silk;
          front = arc === 15 ? 15 : 13;
          side = silk;
        } else if (arc >= 8) {
          const feather = (arc - 8) % 3;
          front = feather === 0 ? 13 : 14;
          face = feather === 0 ? trimDk : feather === 1 ? gold : plate;
          if (d < 3) {
            front = 15;
            const r = Math.abs(y - 11) + d;
            face = r >= 4 ? trimDk : r === 3 ? bronze : amber(x - 12.5, y - 11);
          }
        } else {
          face = seam === 0 ? trim : seam === 1 ? plateHi : plate;
          front = seam === 0 ? 13 : 14;
          if (d === 0) face = gold;
        }
      } else if (y >= 1) {
        face = back = side = y === 1 || y === 4 ? bronze : night;
        if (d === 5 || d === 7) face = back = gold;
        if (d < 3) {
          front = 15;
          face = d === 2 || y === 1 || y === 4 ? gold : jade;
        }
      } else {
        face = back = y === hem ? gold : d < 3 ? silk : plateLo;
        if (d === 0) face = jade;
        if (d < 3) front = 15;
      }
      // Inset the flank where the HD torso narrows above the belt.
      const bevel = Math.max(0, d - (y > 18 ? 3 : y >= 5 && y <= 8 ? 4 : 5));
      panel(T, x, row(y), Math.max(rear, 2 + bevel), Math.min(front, 15 - bevel), back, side, face);
    }
  }
}

export function paintArm(_, set) {
  // The limb painter is mirrored by the rig. Positive X is the outside edge.
  for (let y = 3; y <= 29; y++) {
    const cap = y >= 19;
    const radius = cap ? (y >= 27 ? 3 : 5) : y < 5 ? 3 : 4;
    const outer = cap && y <= 26 ? 6 : radius;
    for (let x = -radius; x <= outer; x++) {
      const dx = Math.abs(x);
      const depth = radius - Math.max(0, dx - radius + 1);
      for (let z = -depth; z <= depth; z++) {
        const dz = Math.abs(z);
        const ridge = Math.min(dx, dz);
        let c;
        if (cap) {
          // Three nested shell plates, each with a dark undercut and rolled lip.
          const band = (y + Math.floor((dx + dz) / 3)) % 4;
          c = band === 0 ? trimDk : band === 1 ? plateHi : plate;
          if (y === 19 || y === 27) c = gold;
          if (y === 20 || y === 26) c = trimDk;
          if (x >= 4) {
            const r = dz + Math.abs(y - 23);
            if (r < 4) c = r === 3 ? bronze : r === 2 ? pale : jade;
          }
          if (y >= 28) c = ridge === 0 ? pale : plateLo;
        } else if (y >= 14) {
          c = (dx + dz + (y >> 1)) % 2 ? silk : night;
          if (y === 17 || y === 14) c = trim;
        } else {
          c = ridge === 0 ? plateHi : ridge === 1 ? plate : plateLo;
          if (y < 6) c = (x + z) % 2 ? trim : plateLo;
          if (y === 6 || y === 13) c = gold;
          if (y === 7 || y === 12) c = trimDk;
          const r = ridge * 2 + Math.abs(y - 10);
          if (r <= 2) c = r === 2 ? gold : jade;
        }
        set(6 + x, y, 6 + z, c);
      }
    }
  }
}

export function paintLeg(set, { legs, boots }) {
  if (!legs && !boots) return;
  // Match all nine smithable tiers at the top of the boot.
  for (let y = boots ? 0 : 10; y < (legs ? 24 : 10); y++) {
    const knee = y >= 11 && y <= 16;
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const corner = d === 4 ? 1 : 0;
      const reach = y < 4 ? 14 : knee ? 13 : 10;
      const front = reach - corner - (reach > 10 ? Math.floor(d / 3) : 0);
      for (let z = 2 + corner; z <= front; z++) {
        const band = (y + Math.floor(d / 2)) % 4;
        let c = band === 0 ? trim : band === 1 ? plateLo : plate;
        if (y < 4) {
          c = y === 0 ? night : z < 10 ? trim : z === 11 ? bronze : plate;
          if (y > 0 && z === front) c = d < 2 ? pale : gold;
        } else if (knee) {
          const r = d + Math.abs(y - 14);
          c = r >= 4 ? trim : r === 3 ? gold : plateLo;
          if (z > 8 && r < 3) c = r === 2 ? trimDk : jade;
          if (z > 8 && r === 0) c = pale;
          if (z === 6 && y === 14) c = gold;
        } else {
          if (z <= 4) c = silk;
          if (d === 0 && z > 8) c = plateHi;
          if (y === 4 || y === 9 || y === 17 || y === 22) c = gold;
          if (y === 5 || y === 10 || y === 18) c = trimDk;
          if (d === 4 && z === 6) c = y % 3 === 0 ? pale : bronze;
        }
        set(x, y, z, c);
      }
    }
  }
}

// Carve the shield in the shared local frame. Negative Z is the upper rim
// on the wrist. All relief stays within the original eight occupied layers.
export function adamiteShield(grid) {
  for (let x = -22; x < 22; x++) for (let z = -23; z < 23; z++) {
    const u = Math.abs(x + 0.5), v = z + 0.5;
    const edge = Math.min(22 - u, 23 - Math.abs(v), 22 - Math.hypot(u, v * 0.95), 30 - u - 0.95 * v);
    if (edge < 0) continue;
    const r = Math.hypot(u, v + 12);
    let face = trimDk, height = 2;
    if (edge < 4) {
      height = 3;
      face = edge < 1 ? pale : edge < 3 ? jade : bronze;
      const stud = u < 1 || Math.abs(v) < 1 || Math.abs(u - Math.abs(v)) < 1;
      if (edge >= 1 && edge < 3 && stud) { face = gold; height = 4; }
    } else {
      // Overlapping primary feathers fan out from the two wing cases.
      const swept = v + Math.floor((u - 6) * 0.72);
      if (u >= 5 && swept > -3 && swept < 13 && v < 14) {
        const layer = Math.floor(swept + 3) % 4;
        face = layer === 0 ? trim : layer === 1 ? pale : layer === 2 ? gold : bronze;
        height = layer === 0 ? 2 : 3;
        if (swept >= 9) face = layer === 0 ? night : plate;
      }
      if (u <= 7 && Math.abs(v + 7) < 4 && Math.abs(u + 0.55 * v - 2) < 1.2) {
        face = gold;
        height = 4;
      }
      // Raised head, split green carapace and tapered abdomen.
      const shell = Math.hypot(u, (v - 5) * 0.66);
      if (shell < 7) {
        height = shell < 5 ? 5 : 4;
        face = shell > 5.7 ? gold : u < 1 || v < 1 ? trimDk : u < 3 ? plate : jade;
        if (shell < 5 && v > 8) face = (Math.floor(v) % 3 === 0) ? plateHi : plateLo;
        if (v < 0 && u < 3) face = gold;
      }
      if (r < 6) {
        height = r < 4 ? 7 : 5;
        face = r < 4 ? amber(x, -v - 12) : r < 5 ? bronze : pale;
      }
    }
    for (let y = 0; y < height; y++) grid.set(x, y, z, y ? trim : night);
    grid.set(x, height, z, grain(face, x, height, z));
  }
  const shield = grid.done();
  shield.oy += 2;
  return shield;
}
