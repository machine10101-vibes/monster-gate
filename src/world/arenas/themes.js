import * as floors from './floors.js';
import { crucibleLamp, frostLamp, grandLamp, graveLamp, verdantLamp } from './lamps.js';

/**
 * What makes each coliseum itself: the cloth it hangs out, its crowd and the light it stands in. Layouts are in
 * src/data/arenas.js and the stands are raised by src/world/arenas/shell.js. Beside this file are the stands' stones
 * (stands.js), the towers (towers.js), the floors (floors.js), the wall's face and the cloth on it (walls.js), the gates
 * (gates.js), the braziers (lamps.js), what is on the horizon (skyline.js) and what stands on the sand (pieces.js).
 * `towerTop` is the height the flagstaffs stand at, in metres above the sand.
 */

export const THEMES = {
  grand: {
    id: 'grand',
    cloth: 0xb03026,
    pole: 0x6b4a2a,
    mood: { fog: 0xd9c8a4, bg: 0x8fc4ea, near: 46, far: 150, sky: 0xe4f0ff, ground: 0xc09a5c, hemi: 1.32, sun: 0xffe9bc, sunI: 2.6, dir: [0.46, 0.82, 0.34] },
    dome: { top: 0x3f8edc, low: 0xcfe6f4, clouds: 0xffffff, cloud: 0.75 },
    fire: 'ember', fireHex: 0xffa24a,
    deck: [0xdcc79a, 0x8f7344],
    crowd: {
      full: 0.82,
      looks: [
        [0xc23b30, 0xe0a878, 0x4a3020, 0xe8c050], [0x2f66c4, 0xc98d5e, 0x20160f, 0xf0e6c8], [0xe8dcc0, 0xe8b88a, 0x8a5a30, 0xb8332a],
        [0x5a9a4a, 0x9a6a44, 0xc8a868, null, 'brim'], [0xd89a30, 0xdca27a, 0xf0ead8, null, 'hood'], [0x7a4a8a, 0x7a4c30, 0x1c1410, 0xe8c050], [0x8a8f9a, 0xd89a70, 0xc4ccd6, 0xc23b30, 'helm'],
      ],
    },
    motes: { color: 0xffe2a0, n: 70, rise: 3, size: 0.07, speed: 0.06 },
    floor: floors.grand,
    post: grandLamp,
    towerTop: 14,
  },
  crucible: {
    id: 'crucible',
    cloth: 0x7a1812,
    pole: 0x2c2a30,
    mood: { fog: 0x2a0f0b, bg: 0x180806, near: 34, far: 118, sky: 0xffdcc4, ground: 0xc86a38, hemi: 2.15, sun: 0xffcf9e, sunI: 2.3, dir: [-0.42, 0.84, 0.3] },
    dome: { top: 0x160709, low: 0x8a2a12, clouds: 0x3a1410, cloud: 0.9 },
    fire: 'ember', fireHex: 0xff7a2a,
    deck: [0x56515a, 0x121014],
    lampK: 1.3,
    chimneys: { low: 0x3a2622, high: 0x18100f, k: 0.55 },
    crowd: {
      full: 0.68,
      looks: [
        [0x4a383a, 0xb87850, 0x1e1a1e, 0xd06a1e], [0x7a2a1a, 0x8a5434, 0x2c2226, 0xe8a040, 'hood'], [0x585864, 0xc08a60, 0x7a7e88, 0xe06a20, 'helm'],
        [0x9a5422, 0x7a4a2e, null, 0x2a1e1a], [0x3a4450, 0xd09a70, 0x6a2a14, null], [0x8a7a5a, 0x9a6440, 0x4a3a30, 0x7a2a1a, 'brim'],
      ],
    },
    motes: { color: 0xff8a2a, n: 190, rise: 9, size: 0.08, speed: 0.1 },
    floor: floors.crucible,
    post: crucibleLamp,
    towerTop: 14.5,
  },
  frostfang: {
    id: 'frostfang',
    cloth: 0x2a4f86,
    pole: 0xd8cdb0,
    mood: { fog: 0x21406a, bg: 0x0c1a34, near: 38, far: 130, sky: 0xbfe0ff, ground: 0x6aa0cc, hemi: 1.3, sun: 0xd4e8ff, sunI: 1.7, dir: [0.4, 0.8, -0.44] },
    dome: { top: 0x081430, low: 0x2a5a8a, stars: 1, aurora: 1 },
    // Snow gives back nearly all the light it gets: a full lamp there is only a white glare.
    fire: 'ember', fireHex: 0xffb060, lightHex: 0x38240f,
    deck: [0xb4cbe2, 0x6f98b8],
    crowd: {
      full: 0.74,
      looks: [
        [0x7a5a40, 0xe8b890, 0x9a7a58, 0xe8e0d0, 'hood'], [0xd8dee6, 0xd89a70, 0xf2f6fa, 0x4a6a9a, 'hood'], [0x3a5a8a, 0xe0a880, 0xd8b070, null],
        [0x8a3a30, 0xc8885c, 0x6a4c34, 0xe8e0d0, 'brim'], [0x4a6a5a, 0xf0c0a0, 0xc06a30, 0xe8e0d0], [0x5a5f6e, 0xd8a078, 0x9aa4b4, 0x2a5aa4, 'helm'],
      ],
    },
    motes: { color: 0xbfeaff, n: 60, rise: 5, size: 0.06, speed: 0.05 },
    lampK: 0.1,
    haloK: 0.16,
    snow: true,
    floor: floors.frostfang,
    post: frostLamp,
    towerTop: 14,
  },
  verdant: {
    id: 'verdant',
    cloth: 0x2f7a4a,
    pole: 0x6b4c30,
    mood: { fog: 0x9fc4a0, bg: 0x86c4c0, near: 36, far: 125, sky: 0xe4f2e4, ground: 0x7a9458, hemi: 1.35, sun: 0xfff2b8, sunI: 2.2, dir: [0.5, 0.78, -0.36] },
    dome: { top: 0x4aa4c8, low: 0xdcf0c8, clouds: 0xf8fff0, cloud: 0.6 },
    fire: 'ember', fireHex: 0xffb04a,
    deck: [0x98a388, 0x46582f],
    crowd: {
      full: 0.4,
      looks: [
        [0x3a8a4a, 0x8a5a34, 0xd8a83a, 0xe8dcc0, 'brim'], [0xb87a30, 0xa87048, 0x2f7a4a, null, 'hood'], [0x7a4a9a, 0xc08a60, 0x2a1a14, 0xffc24a],
        [0xe0d8b8, 0x6a4228, 0x1c1410, 0xc8503a], [0x2f8f8a, 0xb07a50, 0xe0b040, 0xf0e8d0, 'helm'],
      ],
    },
    motes: { color: 0xd8ff8a, n: 120, rise: 3.4, size: 0.1, speed: 0.07 },
    shafts: 0xfff0b0,
    floor: floors.verdant,
    post: verdantLamp,
    towerTop: 12,
  },
  gravehollow: {
    id: 'gravehollow',
    cloth: 0x4a2a6a,
    pole: 0x2a2834,
    mood: { fog: 0x1c2436, bg: 0x0c101c, near: 32, far: 112, sky: 0xc4cff4, ground: 0x4f7a78, hemi: 1.45, sun: 0xc8d8ff, sunI: 1.55, dir: [-0.44, 0.8, -0.38] },
    dome: { top: 0x070914, low: 0x27344e, stars: 1, moon: 1, clouds: 0x1a2236, cloud: 0.6 },
    fire: 'grave', fireHex: 0x5affb0,
    deck: [0x6f6b82, 0x211f29],
    crowd: { full: 0.62, ghosts: true, looks: [[0x1c6a58, 0x9af0d0], [0x2a5a7a, 0xa8dcf0], [0x4a4a86, 0xc0c4f4], [0x2f7a4a, 0xc0f4b8]] },
    motes: { color: 0x5affb4, n: 90, rise: 4.4, size: 0.1, speed: 0.06 },
    lampK: 1.2,
    mist: { from: 0x7f9ab0, to: 0x9ad8c0, k: 0.34 },
    floor: floors.gravehollow,
    post: graveLamp,
    towerTop: 16.5,
  },
};
