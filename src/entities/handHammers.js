import { snoutHead } from './weaponsSobek.js';

const SOCKET_Z = 35;

// The smith uses one die for every metal. Four raised ribs alternate with
// four inset panels. All coordinates are measured from the grip centre.
export function metalHandHammer(kit, metal) {
  const c = kit.ctx();
  const { plate: body, plateLo: shadow, plateHi: edge, trim, trimDk: recess } = metal.armorPal;
  const t = metal.weaponTheme;
  const { stone, mount, cut } = SETTINGS[metal.id];
  const luminous = metal.id === 'rune' || metal.id === 'dragonite';

  // A faceted counterweight below the original wrapped hand socket.
  // Cross-laced leather with a fine metal thread down one winding.
  kit.rod(c, -6, 13, 2.65, (x, y, z) => {
    const turn = Math.atan2(y + 0.5, x + 0.5) * 3 / Math.PI;
    const seam = Math.round(z + turn + 12) % 6;
    if (seam === 0) return mount;
    if (Math.round(z - turn + 12) % 6 === 0) return t.wrapHi;
    return seam === 1 ? t.wrapLo : 0x301d22;
  });
  for (let z = -10; z <= -7; z++) {
    kit.rod(c, z, z, z === -10 ? 2.6 : 4, z === -9 ? body : z === -8 ? mount : trim);
  }
  kit.haft(c, t, 14, 28, 2.3);
  for (const z of [-7, 13, 15, 21, 23]) kit.ringAt(c, z, 3, z === 15 || z === 21 ? trim : mount);
  for (let z = 16; z <= 20; z++) {
    kit.rod(c, z, z, 2.8, (x, y) => Math.min(Math.abs(x + 0.5), Math.abs(y + 0.5)) < 1 ? body : recess);
  }
  for (let z = 22; z <= 26; z++) {
    kit.rod(c, z, z, z - 18, [edge, trim, body, mount, recess][z - 22]);
  }

  // Fold each layer into an octant. The diagonal flanges flare near the
  // crown and taper back into the collar, with a bright cutting ridge.
  const flare = [4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 10, 9, 8, 7, 6, 5, 4];
  for (let z = 24; z <= 40; z++) {
    const radius = flare[z - 24];
    const h = z - 32;
    for (let x = -radius; x < radius; x++) for (let y = -radius; y < radius; y++) {
      const a = Math.floor(Math.abs(x + 0.5)), b = Math.floor(Math.abs(y + 0.5));
      const u = Math.min(a, b), v = Math.max(a, b);
      const diagonal = v - u;
      const rib = diagonal <= 1 && v >= 4;
      const bevel = Math.abs(h) + u;
      const barrel = Math.min(radius, 8 - Math.floor(u / 2));
      const boss = bevel <= 5 && u <= 3;
      const depth = boss ? (bevel <= 2 ? 10 : 9) : barrel;
      if (!rib && v >= depth) continue;
      let color = shadow, glow = false;
      if (rib) {
        color = v === radius - 1 ? edge : diagonal === 0 ? body : trim;
        if (v === radius - 2) color = mount;
      } else if (boss) {
        color = bevel === 5 ? recess : bevel === 4 ? mount : trim;
        if (cut(u, h)) {
          color = stone;
          glow = luminous;
        }
      } else if (Math.abs(h) >= 6) {
        color = Math.abs(h) === 6 ? mount : body;
      } else if (u >= 3) {
        color = u === 3 ? body : recess;
      }
      c.set(x, y, z, color, glow && v === depth - 1);
    }
  }
  kit.rod(c, 41, 41, 4, mount);
  kit.rod(c, 42, 42, 2.5, stone, luminous);
  return { ...c.done(), greedy: true };
}

const SETTINGS = {
  copper:    { stone: 0x44bead, mount: 0xffbb68, cut: (u, h) => u + Math.abs(h) <= 1 },
  iron:      { stone: 0xffb044, mount: 0xc18947, cut: (u, h) => u <= 1 && Math.abs(h) <= 1 },
  steel:     { stone: 0x7bb8ff, mount: 0xe0eeff, cut: (u, h) => u === 0 || h === 0 },
  mithril:   { stone: 0x2aeaff, mount: 0xe4faff, cut: (u, h) => Math.abs(h - u) === 1 },
  adamite:   { stone: 0x67ffb1, mount: 0xe3c469, cut: (u, h) => u + Math.abs(h) <= 2 },
  titanium:  { stone: 0x299aff, mount: 0x87b8ed, cut: (u, h) => u === 1 && Math.abs(h) <= 2 },
  platinum:  { stone: 0xd62350, mount: 0xfff4c2, cut: (u, h) => u * 2 + Math.abs(h) <= 3 },
  rune:      { stone: 0x68faff, mount: 0xc5baff, cut: (u, h) => u + Math.abs(h) === 2 || (u === 0 && h < 0) },
  dragonite: { stone: 0xff9528, mount: 0xffce62, cut: (u, h) => u === 0 || (u === 1 && h >= -1 && h <= 0) },
};

/** Sobekar's: the snout of the two-handed maul (snoutHead in weaponsSobek.js) at a hand's scale. */
function snoutHammer(kit) {
  const c = kit.ctx(), theme = kit.THEMES.sobek;
  kit.haft(c, theme, -8, SOCKET_Z, 2.2);
  kit.wrapRod(c, theme, -6, 13, 2.65);
  for (const z of [-7, 14, 25, 27]) kit.ringAt(c, z, 2.9, theme.guardHi);
  kit.ball(c, 0, 0, -8, 3.3, theme.guard, false, 0.65);
  snoutHead(kit, c, SOCKET_Z + 6, 0.72, 4450);
  return c.done();
}

/** The other monsters' one-handed hammers are in forgedHammers.js. */
export function monsterHandHammers(kit) {
  return { sobekhammer: () => snoutHammer(kit) };
}
