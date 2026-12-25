// Capes: a back slot of their own, forged from a monster's hide and membrane like any other piece.
// Each cape is its own piece (not part of a set), so its look is named by its id, like a necklace.
//
// CAPE_LOOK: how a cape is drawn (entities/capes.js).
//   main   cloth/hide colour      trim  edge and collar colour     accent  clasps and emblem
//   style  'fur' (fur collar, ragged hem), 'scale' (scale rows), 'tatter' (torn wing hem),
//          'ember' (glowing veins), 'wave' (rolling wave hem), 'hide' (stitched squares of thick hide, a
//          shaggy collar pinned with tusks), 'throne' (sculpted whole in entities/capesThrone.js)
//   glow   trim/accent glow

import { VALE_CAPE_LOOK } from './valeGear.js';

export const CAPE_LOOK = {
  wolfcape: { main: 0x6e5a48, trim: 0xc9b8a0, accent: 0xe8e0d0, style: 'fur' },
  budgecape: { main: 0x3f8a4a, trim: 0xd9b45a, accent: 0xffe08a, style: 'scale' },
  duskcape: { main: 0x2a2340, trim: 0x6a4aa8, accent: 0xb48cff, style: 'tatter', glow: true },
  yeticape: { main: 0xdfe9f2, trim: 0x9ec8ff, accent: 0x6ab0ff, style: 'fur' },
  volcanumcape: { main: 0x2b1a16, trim: 0xff6a1a, accent: 0xffc24a, style: 'ember', glow: true },
  // Varkarn's rare drop (data/catalog.js): lapped chitin plates banded in gold, a mammoth-fur ruff, a vein of crystal.
  varkarncape: { main: 0x5a1f22, trim: 0xb8923a, accent: 0xffb040, style: 'chitin', glow: true },
  // The Cyclops King's rare drop (data/catalog.js): squares of giant's hide stitched with sinew under a shaggy collar
  // pinned with two tusks, an eye burned into the back.
  urgothmantle: { main: 0x9a6f48, trim: 0x6e4c30, accent: 0xffc83a, style: 'hide', glow: true },
  // The rare capes of the two throne instances (data/throneGear.js).
  dawnspiremantle: { main: 0x2a5ab0, trim: 0xe3b23b, accent: 0x9ad8ff, style: 'throne', glow: true },
  shadowkingshroud: { main: 0x17111f, trim: 0x4a3c6c, accent: 0xa04aff, style: 'throne', glow: true },
  tidecape: { main: 0x123a5a, trim: 0x4ad8e6, accent: 0xbff6ff, style: 'wave', glow: true },
  // The two companies' standards, worn on the back (data/valeGear.js).
  ...VALE_CAPE_LOOK,
};

const cape = (id, name, monster, recipe, def, bonus, req, desc) => ({
  id, type: 'armor', slot: 'cape', name, monster, def, bonus, ...req, desc, recipe,
});

export const CAPE_GEAR = [
  cape('wolfcape', 'Timberwolf Cloak', 'timberwolf', { wolfpelt: 6, wolffang: 2 }, 1, { stamina: 10 }, { reqDefense: 10 },
    'A heavy grey wolf pelt worn over the shoulders, the ruff still thick at the collar and fangs for clasps.'),
  cape('budgecape', 'Budgehide Cape', 'budgedragon', { budgehide: 6, budgemembrane: 3 }, 1, { hp: 40, melee: 0.02 }, { reqDefense: 5 },
    'Green dragonhide in overlapping scale rows, edged in gold thread and pinned with two horn clasps.'),
  cape('duskcape', 'Gloomwing Cape', 'darksycledragon', { duskhide: 6, gloommembrane: 4 }, 2, { crit: 0.03, ranged: 0.03 }, { reqDefense: 25 },
    'Cut from a Darksycle wing. Its torn hem moves like smoke, and the violet veins glow in the dark.'),
  cape('yeticape', 'Rimefur Mantle', 'snowyeti', { rimefur: 8, yetihide: 3 }, 3, { hp: 100, stamina: 15 }, { reqDefense: 30 },
    'A white mantle of yeti fur, frost blue at the edges. Nothing cold gets through it.'),
  cape('volcanumcape', 'Cinderwing Cape', 'volcanum', { cinderhide: 6, ashmembrane: 4 }, 3, { hp: 60, spell: 0.04, melee: 0.04 }, { reqDefense: 40 },
    'Black cinderhide cracked with veins of living fire. The hem smoulders but never burns.'),
  cape('tidecape', 'Abyssal Tide Mantle', 'grandiose', { abyssalhide: 6, finmembrane: 4 }, 3, { mana: 20, spell: 0.06 }, { reqDefense: 40, reqSpirit: 30 },
    'Deep-sea hide that ripples like water, its hem a rolling wave of glowing foam.'),
];
