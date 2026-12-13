import { hash3, jitter, mix } from '../engine/voxel.js';
import { VOLC } from '../data/volcanum.js';

// The horns and dorsal spines are separate trophy meshes. Keep their sockets
// clear and carry the same hot centre and purple glass into all three outfits.
const { scaleLo: coal, scale: basalt, membrane: plum, glow: lava, glowHi: hot, claw } = VOLC;
const slate = 0x373446, facet = 0x605b79, glint = 0x9485af;
const iron = 0x4a251f, bronze = 0xb45c2d, gold = 0xf4ae54, spark = 0xfff6c9;
const purple = 0x7943b5, prism = 0xc48bff;
const grain = (c, x, y, z) => jitter(c, 0.045, hash3(x, y, z, 637));
const panel = (M, row) => (x, y, z, c, g) => M.set(x, row(y), z, c, g);
const sides = [-1, 1];
const shoulderBands = [bronze, coal, facet, basalt, lava, iron, gold];

// Step out from a solid surface so even the raised corners have backing.
function relief(set, x, y, z, depth, color, glow = false) {
  for (let k = 0; k < depth; k++) set(x, y, z + k, k ? basalt : coal);
  set(x, y, z + depth, color, glow);
}

// Offset rows of bevelled scales. x grows towards the outside on either arm.
function scutes(x, y, z) {
  const row = Math.floor(y / 3);
  const col = (x + z + (row & 1) * 2) & 3;
  const c = y % 3 === 0 ? (col === 0 ? coal : slate) : col === 0 ? VOLC.bladeDark : VOLC.blade;
  return grain(c, x, y, z);
}

// Paint through the torso to avoid hidden faces between the shell and the body.
// The real rig drops columns 9 and 16 as it narrows the torso. Keep the fire
// inside the centre six columns and the sloping edges outside them.
function hearth(set, cy, radius) {
  for (let x = 12 - radius; x <= 13 + radius; x++) {
    const dx = Math.abs(x - 12.5) - 0.5;
    for (let dy = -radius; dy <= radius; dy++) {
      const d = Math.max(dx, Math.abs(dy)) + Math.min(dx, Math.abs(dy)) * 0.6;
      if (d > radius + 0.2) continue;
      const r = radius - d;
      const c = r < 0.6 ? (dy >= 0 ? gold : bronze) : r < 1.2 ? iron : r < 2.6 ? lava : r < 3.8 ? hot : spark;
      relief(set, x, cy + dy, 14, r < 1.2 ? 2 : 3, c, r >= 1.2);
    }
  }
}

// Cinderscale. The slit and the cheek plates sit in front of the face on
// both head styles. The two serrated ridges end at the big trophy horns.
export function paintHelm(H, rowY) {
  const set = panel(H, rowY);
  for (let y = 0; y <= 15; y++) for (let x = 3; x <= 16; x++) {
    const d = Math.abs(x - 9.5) - 0.5;
    for (let z = 3; z <= 16; z++) {
      const r = Math.hypot(d + 0.5, z - 9.5);
      if (r > 8.5 || y > 15.5 - r * r / 21) continue;
      set(x, y, z, y === 2 || y === 9 ? bronze : scutes(x, y, z));
    }
    if (y > 12 - Math.floor(d / 3)) continue;
    const eye = 5 + Math.floor(d / 3);
    const slit = d > 0 && d < 6 && (y === eye || (d === 3 && y === eye - 1));
    const brow = y - eye;
    let c = y <= 1 ? slate : basalt;
    if (brow === 1) c = coal;
    else if (brow === 2 || y === 10) c = d < 4 ? bronze : facet;
    else if (d === 0) c = y >= 9 ? bronze : slate;
    else if (brow <= -2) c = y === d - 1 ? glint : (d & 1) ? coal : facet;
    if (slit) c = d === 2 ? hot : lava;
    const depth = d >= 5 ? 1 : slit ? 2 : d === 0 || brow === 1 || y === d - 1 ? 4 : 3;
    relief(set, x, y, 15, depth, c, slit);
  }
  for (const x of [2, 17]) for (let y = 2; y <= 11; y++) {
    for (let z = 6; z <= 14; z++) {
      if (z < 11 - y || y > 14 - (z >> 1)) continue;
      set(x === 2 ? 3 : 16, y, z, basalt);
      const line = y + Math.floor(z / 3);
      set(x, y, z, line === 8 ? lava : line === 9 ? iron : line === 11 ? facet : basalt, line === 8);
    }
  }
}

export function paintChest(T, ty) {
  const set = panel(T, ty);
  for (let y = 0; y <= 19; y++) {
    for (let x = 4; x <= 21; x++) {
      const d = Math.abs(x - 12.5) - 0.5;
      const rise = Math.floor(d * 0.65);
      const row = y - rise;
      const belt = y === 1 || y === 4;
      const seam = row === 10 || row === 5;
      const edge = row === 11 || row === 6 || row === 14;
      const c = y < 5 ? (belt ? bronze : coal) : seam ? lava : edge ? facet : row === 9 || row === 13 ? coal : scutes(x, y, 14);
      const depth = y < 5 ? 1 : edge || (row >= 12 && row <= 16) ? 2 : 1;
      relief(set, x, y, 13, depth, c, y >= 5 && seam);
      for (let z = 4; z <= 12; z++) set(x, y, z, basalt);
      set(x, y, 3, y < 5 ? (belt ? bronze : basalt) : edge ? facet : seam ? lava : scutes(x, y, 3), y >= 5 && seam);
      if (d < 1 || (d === 1 && y % 4 === 0)) set(x, y, 2, y % 4 === 0 ? gold : slate);
      if (y === 19 && d > 4) for (let z = 5; z <= 12; z++) set(x, y, z, facet);
    }
    for (const x of [4, 21]) for (let z = 5; z <= 12; z++) set(x, y, z, scutes(x, y, z));
  }
  for (const s of sides) for (let k = 0; k < 7; k++) {
    const x = s < 0 ? 5 + k : 20 - k;
    const y = 19 - Math.floor(k * 0.65);
    relief(set, x, y, 14, 2, k % 3 ? gold : bronze);
    if (k < 3) relief(set, x, y - 1, 14, 2, slate);
  }
  hearth(set, 2, 2);
}

// An octagonal section leaves room for a grip, the elbow and the ankle.
function wrap(set, bottom, top, radius, paint) {
  for (let y = bottom; y <= top; y++) for (let x = 6 - radius; x <= 6 + radius; x++) {
    for (let z = 6 - radius; z <= 6 + radius; z++) {
      if (Math.abs(x - 6) + Math.abs(z - 6) === 2 * radius) continue;
      set(x, y, z, paint(x, y, z));
    }
  }
}

export function paintArm(A, set) {
  wrap(set, 3, 19, 4, scutes);
  wrap(set, 20, 26, 5, scutes);
  wrap(set, 27, 27, 4, scutes);
  for (let y = 4; y <= 20; y++) for (let x = 2; x <= 10; x++) {
    const d = Math.abs(x - 6);
    const line = y - d;
    const fire = y <= 12 && (d === 0 || (line === 8 && d < 3));
    const c = fire ? (line === 8 && !d ? hot : lava) : line === 5 || line === 11 || line === 17 ? bronze : d === 1 ? facet : basalt;
    relief(set, x, y, 10, d < 3 && y <= 12 ? 2 : 1, c, fire);
  }
  for (const x of [4, 6, 8]) for (let y = 2; y <= 4; y++) relief(set, x, y, 10, 2, y === 4 ? gold : claw);
  for (let z = 3; z <= 9; z++) for (let y = 5; y < 19; y++) {
    set(10, y, z, basalt);
    set(11, y, z, y === 6 || y === 12 ? bronze : scutes(11, y, z));
  }
}

export function paintLeg(set, flags) {
  if (flags.legs) {
    wrap(set, 12, 23, 4, scutes);
    for (let y = 12; y <= 23; y++) for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const edge = (y - (d >> 1)) % 4;
      relief(set, x, y, 10, edge === 1 ? 2 : 1, edge === 0 ? coal : edge === 1 ? facet : scutes(x, y, 10));
      if (d === 4) for (let z = 3; z <= 9; z++) {
        set(x, y, z, z === 7 ? lava : edge === 1 ? bronze : slate, z === 7);
      }
    }
  }
  if (flags.boots) {
    wrap(set, 0, 11, 4, scutes);
    for (let y = 0; y < 12; y++) for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const band = y + (d >> 1);
      const c = band === 10 ? gold : band === 9 ? lava : band === 8 ? iron : d === 0 ? facet : basalt;
      relief(set, x, y, 10, y <= 3 ? 3 : d < 3 ? 2 : 1, c, band === 9);
      if (d === 4) for (let z = 3; z <= 12; z++) {
        set(x, y, z, y === 1 ? lava : y === 8 ? bronze : scutes(x, y, z), y === 1);
      }
    }
    for (const x of [4, 6, 8]) for (let y = 0; y <= 3; y++) {
      relief(set, x, y, 13, y === 3 ? 0 : 1, y === 3 ? bronze : y === 0 ? facet : claw);
    }
  }
}

// Final layer over the plate. Gilded rims, amethyst knees and open vents
// repeat the shape of the Volcanum greatsword's hearth and winged guard.
export const volcanumSignature = {
  helm(H, rowY) {
    const set = panel(H, rowY);
    for (let x = 4; x <= 15; x++) {
      const d = Math.abs(x - 9.5) - 0.5;
      const top = [18, 16, 14, 16, 18, 15][d];
      for (let y = 9 + Math.min(d, 3); y <= top; y++) {
        const z = 18 - Math.floor((y - 9) / 2) - Math.floor(d / 2);
        const jewel = d === 0 && y <= 13;
        const edge = y === top || y === 9 + d;
        const c = jewel ? (y === 11 ? spark : lava) : edge ? gold : y > top - 3 ? prism : d & 1 ? plum : purple;
        relief(set, x, y, z - 2, 2, c, jewel);
      }
    }
  },
  chest(T, ty) {
    hearth(panel(T, ty), 13, 4);
  },
  arm(A, set) {
    for (let x = 1; x <= 12; x++) {
      const lift = Math.floor(Math.abs(x - 6) * 0.6);
      for (let z = 2; z <= 11; z++) {
        const r = Math.hypot(x - 6.5, z - 6.5);
        if (r > 5.7) continue;
        set(x, 27, z, r < 2.5 ? lava : slate, r < 2.5);
        if (r < 4.5) set(x, 28, z, r < 1.5 ? hot : r < 2.5 ? lava : r < 3.5 ? bronze : facet, r < 2.5);
      }
      for (let k = 0; k <= 6; k++) {
        const y = 19 + lift + k;
        const c = shoulderBands[k];
        if (y > 25 || y < 21) for (let z = 2; z < 10; z++) set(x, y, z, basalt);
        relief(set, x, y, 10, k === 4 || k < 2 ? 2 : 3, c, k === 4);
        set(x, y, 1, c, k === 4);
      }
    }
    for (let z = 2; z <= 11; z++) for (let y = 21; y <= 28; y++) {
      const edge = y - Math.floor(Math.abs(z - 6.5) / 2);
      set(11, y, z, slate);
      set(12, y, z, edge === 24 ? lava : edge === 25 ? gold : slate, edge === 24);
      if (edge > 25) set(13, y, z, edge === 28 ? glint : plum);
    }
  },
  leg(set, flags) {
    if (!flags.legs) return;
    for (let x = 2; x <= 10; x++) for (let y = 12; y <= 19; y++) {
      const r = Math.abs(x - 6) + Math.abs(y - 15);
      if (r > 4) continue;
      const c = r === 4 ? bronze : r === 3 ? coal : x === 6 ? prism : x < 6 ? purple : plum;
      relief(set, x, y, 11, r > 2 ? 2 : 3, c);
    }
  },
};

// Ashhide. Ember lenses below a swept fin, overlapping hide panels, and
// paired copper laces in place of a flat apron.
const hide = (x, y, z) => grain(((x + z + (y >> 1)) & 3) ? 0x302634 : 0x483343, x, y, z);
const saddle = 0x74391f, leather = 0x462420;

export function ashhide({ capShell }) {
  return {
    paintHelm(H, rowY) {
      capShell(H.set.bind(H), rowY, hide, { crown: 3, low: 1 });
      const set = panel(H, rowY);
      for (let z = 2; z <= 16; z++) {
        const h = 19 - Math.floor(Math.abs(z - 7) * 0.72);
        for (let y = 11; y <= h; y++) for (const x of [9, 10]) {
          set(x, y, z, y === h ? prism : y > h - 3 ? purple : plum);
        }
      }
      for (let x = 3; x <= 16; x++) {
        const d = Math.abs(x - 9.5) - 0.5;
        const brow = 9 + (d >> 2);
        for (let y = 0; y <= brow; y++) {
          const lens = (y === 5 || y === 6) && d > 0 && d < 5;
          const band = y >= 4 && y <= 7;
          const c = lens ? (y === 6 ? (d === 2 ? spark : hot) : lava)
            : band ? (y === 7 || d === 5 ? bronze : coal)
            : y === brow ? gold : y === brow - 1 ? iron : y < 3 ? hide(x, y, 16) : basalt;
          relief(set, x, y, 15, d === 6 ? 1 : band ? 3 : 2, c, lens);
        }
        if (d < 3) set(x, 3 - d, 18, d === 0 ? bronze : facet);
      }
      for (const x of [2, 17]) for (let z = 5; z <= 14; z++) for (let y = 4; y <= 7; y++) {
        set(x, y, z, z === 10 ? gold : y === 6 ? saddle : leather);
      }
    },
    paintChest(T, ty) {
      const set = panel(T, ty);
      for (let x = 4; x <= 21; x++) {
        const d = Math.abs(x - 12.5) - 0.5;
        const slope = Math.floor(d * 0.65);
        for (let y = -5 + Math.floor(d / 2); y <= 19; y++) {
          const chevron = y - slope;
          const hem = y === -5 + Math.floor(d / 2);
          const collar = chevron >= 13;
          const lace = y >= 6 && y <= 14 && d === Math.abs((y % 4) - 2);
          const trim = chevron === 12 || (y < 0 && d === 2);
          const c = lace ? lava : trim || hem ? bronze : collar ? scutes(x, y, 15)
            : y >= 1 && y <= 4 ? leather : d === 2 ? saddle : d < 2 ? coal : hide(x, y, 15);
          relief(set, x, y, 14, collar || d === 2 || lace ? 2 : 1, c, lace);
          for (let z = 4; z <= 13; z++) set(x, y, z, leather);
          set(x, y, 3, trim || hem ? bronze : collar ? slate : hide(x, y, 3));
          if (d === 5 && y >= 5 && y < 16) set(x, y, 16, y % 4 ? saddle : gold);
        }
        if (d < 3) for (let y = 1; y <= 4; y++) {
          set(x, y, 16, d === 2 || y === 1 || y === 4 ? bronze : d ? basalt : hot, !d && (y === 2 || y === 3));
        }
        if (d >= 5) for (let y = 0; y <= 4; y++) relief(set, x, y, 15, 2, y === 3 ? bronze : y === 2 && d === 6 ? gold : saddle);
      }
    },
    paintArm(A, set) {
      wrap(set, 2, 13, 4, hide);
      for (let y = 3; y <= 26; y++) for (let x = 2; x <= 11; x++) {
        const d = Math.abs(x - 6);
        const line = y - (d >> 1);
        const cuff = y === 6 || y === 12 || y === 18;
        const hotSeam = (line === 22 || line === 9) && d <= 3;
        const scale = y > 19 || y < 12;
        const c = hotSeam ? lava : cuff ? bronze : scale ? (line % 3 === 0 ? facet : basalt) : hide(x, y, 11);
        relief(set, x, y, y > 20 ? 12 : y > 13 ? 11 : 10, scale ? 1 : 0, c, hotSeam);
        if (x === 11) for (let z = 3; z <= 10; z++) {
          set(y > 20 ? 12 : 11, y, z, cuff || y === 21 ? bronze : scale ? scutes(x, y, z) : saddle);
        }
      }
      for (const x of [4, 6, 8]) for (let y = 2; y <= 5; y++) relief(set, x, y, 10, 2, y < 4 ? claw : slate);
    },
    paintLeg(set, flags) {
      if (flags.legs) for (let y = 12; y <= 23; y++) for (let x = 2; x <= 10; x++) {
        const d = Math.abs(x - 6);
        const knee = y + (d >> 1) <= 17;
        const stitch = d === 3 && (y & 1);
        const c = stitch ? VOLC.trim : y === 20 ? saddle : knee ? ((y + d) % 3 ? basalt : facet) : hide(x, y, 10);
        relief(set, x, y, 10, knee ? 2 : 1, c);
        if (x === 10) for (let z = 3; z <= 9; z++) set(11, y, z, y === 20 ? bronze : hide(11, y, z));
      }
      if (flags.boots) for (let y = 0; y <= 11; y++) for (let x = 2; x <= 10; x++) {
        const d = Math.abs(x - 6);
        const strap = y === 6 || y === 10;
        const toe = y < 3 && d <= 3;
        const c = !y ? coal : toe ? (d % 2 ? facet : claw) : strap ? saddle : d === 1 ? bronze : hide(x, y, 10);
        relief(set, x, y, 10, y < 4 ? 3 : 1, c);
        if (x === 10) for (let z = 3; z <= 9; z++) set(11, y, z, strap ? (z === 7 ? gold : saddle) : y === 1 ? lava : basalt, y === 1);
      }
    },
  };
}

// Magmaweave. A cool violet hood and deep pleats frame a three-point crown,
// a pendant and split panels with an embroidered flame along each hem.
const silk = (x, y, z) => grain(mix(0x1b1235, plum, Math.min(1, (y + 12) / 24)), x, y, z);
const fold = 0x56318b, shadow = 0x211339;

export function magmaweave({ hoodShell }) {
  return {
    paintHelm(H, rowY) {
      hoodShell(H.set.bind(H), rowY, (x, y, z) => silk(x, y + 6, z));
      const set = panel(H, rowY);
      for (let x = 2; x <= 17; x++) {
        const d = Math.abs(x - 9.5) - 0.5;
        const edge = 10 - Math.max(0, d - 2);
        for (let y = d < 5 ? edge - 1 : 0; y <= 13; y++) {
          const c = y === edge ? gold : y === edge - 1 ? shadow : d === 5 ? purple : d === 6 ? fold : plum;
          relief(set, x, y, 15, d > 5 ? 2 : 3, c);
        }
        const h = [19, 16, 14, 13, 16, 17, 13, 11][d];
        for (let y = 11; y <= h; y++) {
          const z = 18 - Math.floor((y - 11) / 3);
          const fire = y >= h - 1 || (d === 0 && y >= 13);
          const c = fire ? (y === h ? hot : lava) : y === 11 ? bronze : d % 2 ? purple : plum;
          relief(set, x, y, z - 2, 2, c, fire);
        }
        if (d < 2) for (let y = 9 + d; y <= 13 - d; y++) {
          set(x, y, 19, d ? gold : y === 11 ? spark : lava, d === 0);
        }
      }
      for (const x of [2, 17]) for (let z = 3; z <= 15; z++) {
        const y = 4 + Math.floor(z / 3);
        set(x, y, z, bronze);
        set(x, y + 1, z, fold);
      }
    },
    paintChest(T, ty) {
      const set = panel(T, ty);
      for (let x = 3; x <= 22; x++) {
        const d = Math.abs(x - 12.5) - 0.5;
        const drape = Math.floor(d * 0.7);
        const hem = -11 + Math.abs(d - 5);
        for (let y = hem; y <= 19; y++) {
          if (d === 9 && y > -3) continue;
          const mantle = y - drape;
          const trim = mantle === 12 || mantle === 15 || y === 4 || y === hem + 1;
          const flame = y < -3 && (y === hem + 2 || (d === 5 && y < -5) || (d === 2 && y < -6));
          const stitch = d === 1 && y > -6 && y < 11 && (y & 1);
          const c = flame || stitch ? (y === hem + 2 ? hot : lava) : trim ? gold
            : y >= 1 && y < 4 ? plum : d === 0 || d === 6 ? shadow : d === 1 || mantle === 13 ? purple : d === 4 ? fold : silk(x, y, 14);
          relief(set, x, y, 14, d === 0 ? 0 : d === 1 || d === 4 || mantle >= 12 ? 2 : 1, c, flame || stitch);
          set(x, y, 3, c, flame);
          for (let z = 4; z <= 13; z++) set(x, y, z, shadow);
        }
      }
      hearth(set, 14, 3);
      hearth(set, 2, 2);
      for (const x of [4, 21]) for (let y = 19; y <= 23; y++) {
        for (let z = 6; z <= 12; z++) set(x, y, z, y === 23 ? gold : y === 22 ? fold : shadow);
      }
    },
    paintArm(A, set) {
      wrap(set, 3, 13, 4, silk);
      wrap(set, 6, 9, 5, silk);
      for (let y = 4; y <= 26; y++) for (let x = 1; x <= 12; x++) {
        const d = Math.abs(x - 6.5) - 0.5;
        const line = y - Math.floor(d * 0.7);
        if (d === 5 && y < 20 && (y < 6 || y > 9)) continue;
        const trim = line === 19 || line === 23 || y === 6 || y === 10;
        const fire = (line === 21 || y === 8) && d <= 3;
        const c = fire ? (!d ? hot : lava) : trim ? gold : y === 7 || line === 20 ? shadow : d % 3 === 1 ? fold : plum;
        const front = y >= 21 ? 12 : y >= 14 || (y >= 6 && y <= 9) ? 11 : 10;
        set(x, y, front, c, fire);
        if (d === 5) for (let z = 2; z <= 11; z++) set(x, y, z, c, fire);
      }
      for (let y = 27; y <= 29; y++) for (let x = 3; x <= 10; x++) for (let z = 3; z <= 10; z++) {
        const r = Math.hypot(x - 6.5, z - 6.5);
        if (r <= 31 - y) set(x, y, z, r < 2 ? prism : y === 27 ? bronze : purple, r < 1);
      }
    },
    paintLeg(set, flags) {
      if (flags.legs) wrap(set, 12, 23, 4, silk);
      if (flags.boots) wrap(set, 0, 11, 4, silk);
      for (let y = 0; y < 24; y++) {
        if (!(y < 12 ? flags.boots : flags.legs)) continue;
        for (let x = 2; x <= 10; x++) {
          const d = Math.abs(x - 6);
          const band = y - (d >> 1);
          const fire = band === 13 || (y === 2 && d < 2);
          const c = fire ? lava : band === 14 || band === 7 ? gold : d === 0 || d === 3 ? fold : y < 5 ? shadow : plum;
          relief(set, x, y, 10, y <= 3 ? 3 : 1, c, fire);
          if (y === 1) for (let z = 2; z < 4; z++) set(x, y, z, lava, true);
          if (x === 10) for (let z = 3; z <= 9; z++) set(x, y, z, y === 1 ? lava : c, fire || y === 1);
        }
      }
    },
  };
}
