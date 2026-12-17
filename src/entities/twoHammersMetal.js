import { shade } from '../engine/voxel.js';

// Cross sections of each forged head. The haft runs along +Z. The two
// anvils strike along X, with the heraldry repeated on both cheeks.
export function forgedMaul(K, metal) {
  const c = K.ctx(), t = metal.weaponTheme;
  const { plate, plateLo: low, plateHi: edge, trim, trimDk: dark, accent } = metal.armorPal;
  const { id, rank } = metal;
  const jewel = [0x46b2a4, 0xd89c45, 0x6693bc, 0x45dbff, 0x52faac,
    0x309fff, 0xca2948, accent, accent][rank];
  const luminous = rank >= 7;

  // Preserve the hand sockets. A flared counterweight, bound second grip
  // and tapered langets carry the metal down the haft.
  K.haft(c, t, -6, 63, 2, t.wood);
  K.wrapRod(c, t, -6, 18, 2.2);
  K.wrapRod(c, t, 26, 37, 2.2, trim, dark);
  for (const z of [-3, 18, 25, 38, 42]) K.ringAt(c, z, 2.5, z === 25 ? plate : edge);
  for (let z = -6; z < -3; z++) K.rod(c, z, z, z === -5 ? 3.8 : 3, z === -5 ? plate : trim);
  for (let z = 39; z <= 58; z++) {
    const r = 2.6 + Math.max(0, z - 45) * 0.25;
    K.rod(c, z, z, r, (x, y) => {
      if (z === 47 || z === 51) return edge;
      if (z === 48 || z === 52) return dark;
      return Math.abs(x + 0.5) < 1 ? (z > 43 ? jewel : low) : Math.abs(y + 0.5) < 1 ? edge : trim;
    });
  }

  // A solid backing behind every bevel keeps the stepped details attached.
  function slab(x, h, depth, color, glow = false, side = low) {
    for (let y = -depth; y < depth; y++) {
      const face = y === -depth || y === depth - 1;
      c.set(x, y, 63 + h, face ? color : side, face && glow);
    }
  }

  for (let x = -23; x < 23; x++) {
    const d = Math.floor(Math.abs(x + 0.5));
    for (let h = -13; h <= 13; h++) {
      const v = Math.abs(h);
      let span = 17, height = 7, depth = 6;
      let face = plate, glow = false;
      switch (id) {
        case 'copper': // Swaged copper drums, verdigris rivets.
          span = 15;
          height = d < 6 ? 6 : d < 10 ? 5 : 7;
          depth = Math.ceil(Math.sqrt((height + 0.5) ** 2 - Math.min(v, height) ** 2));
          face = d === 5 || d === 11 ? trim : v === 0 ? edge : plate;
          if (d === 8 && v === 2) face = jewel;
          break;
        case 'iron': // Recessed necks and heavy square shoes.
          height = d < 6 ? 8 : d < 11 ? 5 : 8;
          depth = height - 1;
          face = d < 11 ? trim : d === 12 ? dark : plate;
          if (d === 14 && v === 5) face = accent;
          break;
        case 'steel': // Straight anvil opposite a swept steel beak.
          if (x > 4) {
            const width = 7 - Math.floor((d - 4) / 3);
            const offset = h + Math.floor((d - 4) ** 2 / 48);
            if (Math.abs(offset) <= width) slab(x, h, Math.max(1, width - Math.floor(Math.abs(offset) / 2)),
              Math.abs(offset) === width ? edge : offset === 0 ? dark : plate);
            continue;
          }
          height = d > 12 ? 9 : 7;
          face = v === 3 ? dark : plate;
          break;
        case 'mithril': // Feathered wings rising from a narrow bridge.
          span = 19;
          height = d > 14 ? 6 : 4;
          if (d <= 14 && h > 3) {
            const tip = 6 + Math.floor(d / 2) - (d % 5 === 0 ? 3 : 0);
            if (h <= tip) slab(x, h, 4, h === tip ? edge : d % 5 === 1 ? trim : plate);
            continue;
          }
          face = v === 1 ? jewel : low;
          break;
        case 'adamite': // Clusters of clipped emerald prisms.
          span = 18;
          height = [8, 11, 7, 10, 8][Math.floor(d / 4)] - (d % 4 === 0 ? 1 : 0);
          depth = 7 - (d % 4 === 0 ? 2 : 0);
          face = v >= height - 2 ? edge : [dark, low, plate, jewel][d % 4];
          break;
        case 'titanium': // Split vented housings with heat-blued channels.
          span = 20;
          height = d >= 14 ? 9 : 6;
          if (d >= 7 && d <= 12 && v <= 2) continue;
          face = d === 14 || d === 16 ? dark : v === 4 ? jewel : plate;
          break;
        case 'platinum': // A solar crown and garnet cabochons.
          span = 19;
          height = d <= 9 ? 12 - Math.floor(d / 2) - (d % 3 ? 2 : 0) : d < 14 ? 6 : 9;
          face = d === 11 ? trim : v === 0 ? edge : plate;
          if (d > 13 && Math.abs(d - 16) + v <= 2) face = jewel;
          break;
        case 'rune': // Twin obelisks, each bearing a luminous fork.
          span = 19;
          height = d < 10 ? 6 : 11 - Math.floor(Math.abs(d - 14) / 2);
          face = d < 10 ? low : dark;
          glow = d < 10 ? v === 0 : v <= 6 && (d === 14 || Math.abs(d - 14) === v - 2);
          if (glow) face = jewel;
          break;
        case 'dragonite': // Raised horns, scalloped wings and molten veins.
          span = 21;
          height = d > 16 ? 9 : 7;
          if (d <= 16 && h > 5) {
            const horn = Math.abs(d - 5 - Math.floor((h - 5) * 0.8));
            if (horn <= 4 - Math.floor((h - 5) / 2)) slab(x, h, 5 - horn, h > 10 ? 0xffebbb : edge, false, edge);
            continue;
          }
          if (d < 16 && h < 0) height += d % 5;
          glow = d < 17 && h === Math.floor(d / 3) - 3;
          face = glow ? jewel : d % 5 === 0 ? trim : plate;
          break;
      }
      if (d > span || v > height) continue;
      const rim = d === span || v === height;
      const band = d === span - 2;
      if (rim) depth = Math.max(2, depth - 1);
      if (band) depth++;
      const color = rim ? edge : band ? trim : glow ? jewel : shade(face, h > 0 ? 1.08 : 0.93);
      slab(x, h, depth, color, glow && !rim && !band, rim ? plate : band ? trim : low);
    }
  }

  // Riveted socket. The higher tiers use a cut stone with a bright upper facet.
  const radius = rank < 3 ? 5 : rank === 6 ? 9 : 7;
  for (let x = -radius; x < radius; x++) for (let h = -radius; h <= radius; h++) {
    const d = Math.floor(Math.abs(x + 0.5));
    const r = id === 'iron' ? Math.max(d, Math.abs(h)) : id === 'platinum' || id === 'copper'
      ? Math.round(Math.hypot(d, h)) : d + Math.abs(h);
    if (r > radius) continue;
    const inset = radius - r;
    const gem = inset >= 4;
    const color = gem ? (h > 0 && x < 0 ? edge : jewel) : [dark, edge, plate, trim][inset];
    slab(x, h, gem ? 10 : inset === 0 ? 8 : 9, color, luminous && gem, trim);
  }
  return { ...c.done(), greedy: true };
}
