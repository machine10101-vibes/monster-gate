import { hash3, jitter, mix } from '../engine/voxel.js';
import { DARK } from '../data/darksycle.js';

// The silver scythes and dorsal crystals are separate rig attachments.
// Paint their seats here, on the same grids as the inventory pieces.
const { scaleLo: ink, scale, scaleHi: indigo, blade: silver, bladeDark: steel, eye, glow, glowHi } = DARK;
const voidBlue = 0x100e23, rim = 0x69639d, azure = 0x498cde, ice = 0x9be5ff;
const violet = 0x7242b3, silk = 0x512d86, dusk = 0x302050, pearl = 0xf8eaff;
const grain = (c, x, y, z) => jitter(c, 0.045, hash3(x, y, z, 896));
const canvas = (model, row) => (x, y, z, c, lit) => model.set(x, row(y), z, c, lit);
const sides = [-1, 1];

// The torso's centre is between columns 12 and 13. The slim rig samples
// columns 10..15 intact and skips 9 and 16. Keep gems inside that span.
const chestD = x => Math.abs(x - 12.5) - 0.5;

function scales(x, y, z) {
  const u = (x + z + 2 * ((y >> 1) & 1)) & 3;
  const color = y & 1 ? (u === 0 ? ink : scale) : u === 2 ? indigo : DARK.membrane;
  return grain(color, x, y, z);
}

// A filled column behind each relief keeps the inner faces out of the mesh.
function surface(set, x, y, from, to, color, lit = false) {
  for (let z = from; z < to; z++) set(x, y, z, ink);
  set(x, y, to, color, lit);
}

function chestRow(set, x, y, z, c, lit, back, side) {
  set(x, y, 3, back);
  for (let k = 4; k < z; k++) set(x, y, k, side);
  set(x, y, z, c, lit);
}

// A clipped rectangular profile around the original limb pivot. The same
// local x points outwards on both sides of the hunter.
function ring(set, y, r, paint, toe = 0) {
  for (let x = 6 - r; x <= 6 + r; x++) for (let z = 6 - r; z <= 6 + r + toe; z++) {
    if (Math.abs(x - 6) === r && (z === 6 - r || z === 6 + r + toe)) continue;
    set(x, y, z, paint(x, y, z));
  }
}

// Duskscale Plate. A dragon skull with a swept brow and a narrow split visor.
export function paintHelm(H, rowY) {
  const set = canvas(H, rowY);
  for (let x = 3; x <= 16; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    for (let z = 3; z <= 16; z++) {
      const r = Math.hypot(x - 9.5, z - 9.5);
      if (r > 8.6) continue;
      const top = 16 - Math.floor(r * r / 17);
      for (let y = 0; y <= top; y++) {
        const ridge = y === top || y === 9 + Math.floor(d / 3);
        set(x, y, z, ridge ? rim : scales(x, y, z));
      }
    }
    for (let y = 0; y < 14 - Math.floor(d / 2); y++) {
      const slit = y - 5 - Math.floor(d / 3);
      const lit = d > 0 && d < 6 && (slit === 0 || (slit === -1 && d === 3));
      const fang = y < 4 && d === 3 + (y >> 1);
      let c = slit < 0 ? (d & 1 ? ink : indigo) : voidBlue;
      if (slit > 1) c = slit === 2 ? steel : slit === 3 ? rim : scale;
      if (d === 0) c = y > 7 ? steel : rim;
      if (fang) c = silver;
      if (d + Math.abs(y - 11) <= 2) c = d ? azure : ice;
      if (lit) c = d === 2 ? glowHi : eye;
      const z = d >= 5 ? 16 : slit === 0 || slit === 1 ? 17 : d < 2 || fang ? 19 : 18;
      surface(set, x, y, 15, z, c, lit);
    }
    // A sapphire keel seats the row of blue crystals between the horns.
    if (d < 3) for (let z = 4; z <= 15; z++) {
      const top = 18 - d - Math.floor(Math.abs(z - 9) / 3);
      for (let y = 12; y <= top; y++) set(x, y, z, y === top ? (d ? steel : azure) : indigo);
    }
  }
}

export function paintChest(T, ty) {
  const set = canvas(T, ty);
  for (let x = 4; x <= 21; x++) for (let y = 0; y <= 19; y++) {
    const d = chestD(x);
    const wing = y - Math.round(d * d / 12);
    const belt = y < 4;
    const rib = wing === 7 || wing === 11 || wing === 14;
    const lit = !belt && (wing === 10 || wing === 6) && d >= 2 && d <= 6;
    let c = scales(x, y, 14);
    if (rib) c = wing === 14 ? silver : wing === 11 ? steel : rim;
    if (lit) c = glow;
    if (belt) c = y === 0 || y === 3 ? rim : ink;
    if (belt && d <= 2) c = d === 2 || y === 0 || y === 3 ? steel : d ? scale : azure;
    const z = rib && d > 4 ? 16 : belt || rib || wing >= 12 ? 15 : 14;
    if (wing === 13 && d >= 4) c = azure;
    chestRow(set, x, y, z, c, lit, ink, scales(x, y, 5));
  }
  // A faceted, pointed gloom core under a pair of upswept silver collars.
  for (let x = 8; x <= 17; x++) for (let y = 7; y <= 18; y++) {
    const d = chestD(x), r = d + Math.abs(y - 13) * 0.72;
    if (r > 4.25) continue;
    const gem = r < 2.65;
    const c = gem ? (r < 0.9 ? pearl : y > 13 ? glowHi : eye) : r < 3.3 ? voidBlue : y > 13 ? steel : rim;
    surface(set, x, y, 14, gem ? 17 : 16, c, gem);
  }
}

export function paintArm(A, set) {
  for (let y = 3; y <= 27; y++) {
    const shoulder = y >= 20;
    const r = shoulder && y < 27 ? 5 : 4;
    ring(set, y, r, scales);
    for (let x = 6 - r; x <= 6 + r; x++) {
      const d = Math.abs(x - 6);
      const row = y - Math.floor(d * d / 7);
      const seam = shoulder ? row === 20 || row === 24 : row === 6 || row === 15;
      const rune = y >= 7 && y <= 13 && d === Math.min(2, Math.abs(10 - y));
      const c = rune ? (d ? glow : glowHi) : seam ? steel : row % 4 === 1 ? indigo : scale;
      surface(set, x, y, 6 + r, 7 + r + (seam ? 1 : 0), c, rune);
      set(x, y, 6 - r, seam ? rim : scales(x, y, 1));
    }
    if (y <= 5) for (const x of [4, 6, 8]) surface(set, x, y, 10, 12, y === 5 ? rim : silver);
  }
}

export function paintLeg(set, flags) {
  if (flags.legs) for (let y = 12; y <= 23; y++) {
    ring(set, y, 4, scales);
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6), r = d + Math.abs(y - 15);
      const rune = r === 2;
      const edge = r === 3 || y - (d >> 1) === 19;
      const c = rune ? glow : edge ? steel : d === 0 ? rim : scales(x, y, 11);
      surface(set, x, y, 10, r <= 3 ? 12 : 11, c, rune);
    }
  }
  if (flags.boots) for (let y = 0; y <= 11; y++) {
    ring(set, y, 4, scales, y <= 3 ? 3 : 0);
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6), row = y - (d >> 1);
      const talon = y < 4 && d <= 2 && d % 2 === 0;
      const c = talon ? (y === 3 ? steel : silver) : row === 7 ? steel : row === 6 ? glow : d === 0 ? rim : scale;
      surface(set, x, y, 10, y < 4 ? (talon ? 14 : 13) : 11, c, row === 6);
    }
    if (y === 1) for (let z = 3; z <= 12; z++) set(10, y, z, glow, true);
  }
}

// Plate-only relief. A serrated jaw, fluted shoulder sockets and a divided
// mantle shaped like folded wings, with the trophy spines down the centre.
export const duskSignature = {
  helm(H, rowY) {
    const set = canvas(H, rowY);
    for (const s of sides) for (let y = 1; y <= 10; y++) {
      const x = s < 0 ? 2 : 17;
      const start = 5 + Math.abs(7 - y);
      surface(set, x, y, start, 17 - Math.floor(y / 4), y < 5 ? steel : indigo);
      if (y <= 4) surface(set, x - s, y, 15, 18, y === 1 ? silver : rim);
      if (y <= 2) surface(set, x - 2 * s, y, 16, 19, silver);
    }
  },
  chest(T, ty) {
    const set = canvas(T, ty);
    for (let x = 5; x <= 20; x++) {
      const d = chestD(x), end = -12 + Math.abs(d - 5) + (d < 2 ? 2 : 0);
      for (let y = end; y <= 19; y++) {
        const line = y - Math.floor(d * 0.85);
        const trim = y === end + 1 || line === 9 || line === 13;
        const lit = y === end || (line === 8 && d > 1);
        const color = lit ? glow : trim ? steel : d === 0 || d === 6 ? ink : d % 2 ? scale : indigo;
        set(x, y, 2, color, lit);
        if (d === 0 || d === 4 || trim) set(x, y, 1, color, lit);
      }
    }
  },
  arm(A, set) {
    for (let z = 2; z <= 10; z++) {
      const d = Math.abs(z - 6), top = 29 - Math.floor(d / 2);
      for (let y = 21; y <= top; y++) {
        const c = y === top ? silver : y === top - 1 ? steel : y === 24 ? azure : scale;
        set(11, y, z, c);
        set(12, y, z, c);
        if (y < top - 1) set(13, y, z, c);
      }
    }
  },
  leg() {},
};

// Duskhide. The low cowl has a swept fin above a folded mask. A diagonal
// baldric crosses the laced hide and holds a narrow sash on the right hip.
const hide = (x, y, z) => grain((x + (y >> 1) + z) % 5 ? 0x30294f : 0x403661, x, y, z);
const strap = 0x1e192f, piping = 0x7d689e, sapphire = 0x285784;

export function duskhide({ capShell }) {
  return {
    paintHelm(H, rowY) {
      capShell(H.set.bind(H), rowY, hide, { crown: 2.8, low: 0 });
      const set = canvas(H, rowY);
      for (let x = 3; x <= 16; x++) {
        const d = Math.abs(x - 9.5) - 0.5;
        for (let y = 0; y <= 11; y++) {
          const brow = 6 + Math.floor(d / 4);
          const lit = y === brow && d >= 1 && d <= 4;
          const fold = (y + Math.floor(d / 2)) % 3;
          let c = fold ? scale : rim;
          if (y > brow + 1) c = y === brow + 2 ? piping : hide(x, y, 16);
          else if (y >= brow - 1) c = lit ? (d === 2 ? ice : azure) : voidBlue;
          const z = d > 4 ? 16 : y >= brow && y <= brow + 1 ? 17 : 18;
          surface(set, x, y, 15, z, c, lit);
        }
      }
      for (let z = 3; z <= 15; z++) {
        const tip = 18 - Math.floor(Math.abs(z - 8) * 0.76);
        for (let y = 11; y <= tip; y++) for (const x of [9, 10]) {
          set(x, y, z, y === tip ? azure : y === tip - 1 ? violet : scale);
        }
        for (const x of [2, 17]) {
          const y = 13 - Math.floor((z - 3) * 0.55);
          for (let k = -2; k <= 1; k++) set(x, y + k, z, k === 1 ? steel : k === 0 ? indigo : ink);
        }
      }
    },
    paintChest(T, ty) {
      const set = canvas(T, ty);
      for (let x = 4; x <= 21; x++) {
        const d = chestD(x);
        const tail = x >= 16 && x <= 20 ? -7 + Math.abs(x - 18) : -1;
        for (let y = tail; y <= 20; y++) {
          const mantle = y - Math.floor(d / 2);
          const lace = y >= 6 && y <= 14 && d === Math.abs(2 - (y % 4));
          const diagonal = x + y - 25;
          const belt = y >= 0 && y <= 4;
          let c = hide(x, y, 14), lit = false;
          if (y < 0) c = x === 18 ? sapphire : y === tail ? steel : indigo;
          if (lace) { c = glow; lit = true; }
          if (Math.abs(diagonal) <= 1 && !belt) {
            c = diagonal === 0 ? strap : diagonal < 0 ? rim : steel;
            lit = false;
          }
          if (mantle >= 14) {
            c = mantle === 14 ? steel : mantle === 15 ? sapphire : scales(x, y, 14);
            lit = false;
          }
          if (belt) c = y === 0 || y === 4 ? piping : strap;
          const clasp = Math.abs(x - 7) + Math.abs(y - 17);
          if (clasp <= 2) {
            c = clasp === 2 ? steel : clasp ? azure : ice;
            lit = clasp < 2;
          }
          const z = mantle >= 14 || Math.abs(diagonal) <= 1 ? 16 : 15;
          const back = Math.abs(x - y - 1) < 2 ? piping : mantle === 14 ? steel : hide(x, y, 3);
          chestRow(set, x, y, z, c, lit, back, belt ? strap : scale);
        }
        // Buckle and paired pouches are raised clear of the strap.
        for (let y = 1; y <= 4; y++) {
          if (d < 3) set(x, y, 16, d === 2 || y === 1 || y === 4 ? rim : d ? ink : ice, !d && (y === 2 || y === 3));
          if (d >= 5) surface(set, x, y, 16, 17, y === 3 ? piping : y === 2 && d === 6 ? silver : hide(x, y, 16));
        }
      }
    },
    paintArm(A, set) {
      for (let y = 3; y <= 26; y++) {
        const r = y >= 21 && y <= 25 ? 5 : 4;
        const band = y === 6 || y === 12 || y === 18;
        ring(set, y, r, band ? () => strap : hide);
        for (let x = 6 - r; x <= 6 + r; x++) {
          const d = Math.abs(x - 6);
          const ridge = y - Math.floor((x - 1) * 0.45);
          const talon = y >= 7 && y <= 13 && Math.abs(2 * x + y - 23) <= 1;
          const stud = ridge === 20 && d <= 1;
          const c = stud ? ice : talon ? silver : band || ridge === 19 ? piping : ridge === 21 ? sapphire : hide(x, y, 11);
          surface(set, x, y, 6 + r, 6 + r + (band || talon || r === 5 ? 1 : 0), c, stud);
        }
        if (y >= 6 && y <= 14) for (let z = 4; z <= 8; z++) {
          set(11, y, z, z === 6 ? silver : z === 5 ? steel : ink);
        }
      }
    },
    paintLeg(set, flags) {
      for (let y = 0; y <= 23; y++) {
        if (!(y < 12 ? flags.boots : flags.legs)) continue;
        const band = y === 20 || y === 18 || y === 10 || y === 6;
        ring(set, y, 4, band ? () => strap : hide, y < 4 ? 3 : 0);
        for (let x = 2; x <= 10; x++) {
          const d = Math.abs(x - 6), knee = d + Math.abs(y - 15);
          let c = hide(x, y, 10);
          if (y < 3) c = y === 0 ? ink : d < 3 ? steel : strap;
          if (knee <= 4 && y >= 12) c = knee === 4 ? rim : knee === 2 ? sapphire : ink;
          if (band) c = x === 9 ? silver : x & 1 ? strap : violet;
          surface(set, x, y, 10, y < 4 ? 13 : knee < 4 ? 12 : 11, c);
        }
        if (band || y === 1) for (let z = 3; z <= 9; z++) set(10, y, z, y === 1 ? azure : z === 6 ? steel : strap, y === 1);
      }
    },
  };
}

// Gloomweave. A pointed hood, a dark face framed by a silver arch, and a
// crescent of light enclosing the gloom stone on a fluted velvet robe.
const velvet = (x, y, z) => grain(mix(voidBlue, silk, Math.max(0, Math.min(1, (y + 13) / 30))), x, y, z);
const moon = 0xbab5f0, iris = 0x9961ed;

export function gloomweave({ hoodShell }) {
  return {
    paintHelm(H, rowY) {
      hoodShell(H.set.bind(H), rowY, velvet);
      const set = canvas(H, rowY);
      for (let x = 2; x <= 17; x++) {
        const d = Math.abs(x - 9.5) - 0.5;
        for (let y = 0; y <= 14; y++) {
          const arch = Math.max(d, y - 6 + Math.floor(d * d / 7));
          const slit = (d === 1 || d === 2 || d === 3) && y === 6;
          let c = voidBlue;
          if (arch === 5) c = moon;
          else if (arch === 6) c = violet;
          else if (arch > 6) c = velvet(x, y, 16);
          if (slit) c = d === 2 ? pearl : glow;
          surface(set, x, y, 15, arch < 5 ? 16 : d === 7 ? 17 : 18, c, slit);
        }
        const tip = 21 - d;
        for (let y = 12; y <= tip; y++) {
          const front = 18 - (y - 12);
          const back = 2 + Math.max(0, y - 18);
          for (let z = back; z <= front; z++) {
            const edge = z === front || z === back;
            set(x, y, z, edge && y === tip ? moon : edge || d === 0 ? violet : dusk);
          }
        }
        for (let y = 10; y <= 16; y++) {
          const r = d + Math.abs(y - 13);
          if (r > 3) continue;
          surface(set, x, y, 14, 19, r === 3 ? steel : r === 2 ? ink : y >= 13 ? glowHi : eye, r < 2);
        }
      }
    },
    paintChest(T, ty) {
      const set = canvas(T, ty);
      for (let x = 3; x <= 22; x++) {
        const d = chestD(x), fold = d === 0 || d === 4 || d === 7;
        const hem = -13 + Math.min(d, Math.abs(5 - d) + 2);
        for (let y = hem; y <= 20; y++) {
          if (d > 8 && y > -4) continue;
          const collar = y - Math.floor(d * 0.6);
          const braid = y - hem, belt = y === 1 || y === 4;
          const star = (d === 5 && y === -5) || (d === 1 && y === -7);
          const lit = braid === 1 || star || (d === 0 && y % 4 === 0 && y < 1);
          let c = fold ? dusk : velvet(x, y, 14);
          if (d === 2 || braid === 3) c = violet;
          if (belt || braid === 0 || collar === 12 || collar === 15) c = moon;
          else if (y > 1 && y < 4) c = ink;
          else if (collar > 12) c = collar === 13 ? iris : scale;
          if (lit) c = star ? pearl : glow;
          const z = collar > 11 || belt ? 16 : fold ? 14 : 15;
          chestRow(set, x, y, z, c, lit, c, fold ? dusk : silk);
          if (fold && y < 2) set(x, y, 2, c, lit);
        }
        if (d < 3) for (let y = 1; y <= 4; y++) {
          const r = d + Math.abs(y - 2.5);
          surface(set, x, y, 15, 16, r < 1 ? ice : r < 2 ? azure : moon, r < 1);
        }
        // The crescent has two raised tips, with a pearl suspended inside.
        for (let y = 8; y <= 17; y++) {
          const r = Math.hypot(d, y - 13);
          const crescent = r <= 4.3 && Math.hypot(d, y - 15) > 3.75;
          const gem = d + Math.abs(y - 14) <= 1;
          if (!crescent && !gem) continue;
          surface(set, x, y, 14, 17, gem ? (y === 14 ? pearl : glowHi) : r < 3.6 ? glow : silver, gem || r < 3.6);
        }
      }
    },
    paintArm(A, set) {
      for (let y = 3; y <= 28; y++) {
        const flared = y >= 5 && y <= 9;
        const r = flared || (y >= 20 && y <= 26) ? 5 : y === 28 ? 3 : 4;
        ring(set, y, r, velvet);
        for (let x = 6 - r; x <= 6 + r; x++) {
          const d = Math.abs(x - 6);
          const dip = y - Math.floor(d * 0.65);
          const hem = y === 6 || y === 10 || dip === 19 || dip === 23;
          const lit = dip === 21 && d < 4;
          const thread = y === 8 ? (d % 2 ? iris : moon) : d === 1 ? violet : velvet(x, y, 11);
          const c = lit ? (!d ? glowHi : glow) : hem ? moon : thread;
          surface(set, x, y, 6 + r, 6 + r + (hem ? 1 : 0), c, lit);
          set(x, y, 6 - r, c, lit);
        }
        for (let z = 3; z <= 9; z++) {
          set(6 + r, y, z, y === 8 ? iris : y === 6 || y === 10 || y === 24 ? moon : velvet(11, y, z));
        }
      }
    },
    paintLeg(set, flags) {
      for (let y = 0; y <= 23; y++) {
        if (!(y < 12 ? flags.boots : flags.legs)) continue;
        ring(set, y, 4, velvet, y < 4 ? 3 : 0);
        for (let x = 2; x <= 10; x++) {
          const d = Math.abs(x - 6), row = y - Math.floor(d / 2);
          const sash = row === 6 || row === 14;
          const c = sash ? iris : row === 7 || row === 15 ? moon : !d || d === 4 ? violet : velvet(x, y, 11);
          surface(set, x, y, 10, y < 4 ? 13 : 11, c);
          if (y === 1 || y === 2) set(x, y, 2, y === 1 ? glow : steel, y === 1);
        }
      }
    },
  };
}
