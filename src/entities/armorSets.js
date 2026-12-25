import * as budgeMetal from './armor.js';
import { makeMetalArmor } from './armorIron.js';
import { greyrockArmor } from './armorGreyrock.js';
import * as darkMetal from './armorDark.js';
import * as volcanumMetal from './armorVolcanum.js';
import * as grandioseMetal from './armorGrandiose.js';
import * as frostMetal from './armorFrost.js';
import * as adamite from './armorAdamite.js';
import * as rune from './armorRune.js';
import * as dragonite from './armorDragonite.js';
import * as titanium from './armorTitanium.js';
import { makeSoftArmor } from './armorSoft.js';
import { withDetail } from './armorDetail.js';
import { demonPlate, holyPlate } from './armorKnights.js';
import { noctyrPlate } from './armorNoctyr.js';
import { blackrockPlate } from './armorBlackrock.js';
import { JUNGLE_SETS, makeJungleArmor } from './armorJungle.js';
import { STARTER_SETS, makeStarterArmor } from './armorStarter.js';
import { BEAST_SETS, makeBeastArmor, withSignature } from './armorBeasts.js';
import { WOVEN_ARMOR } from './armorWoven.js';
import { alloyArmor } from './armorAlloys.js';
import { METALS } from '../data/metals.js';
import { VALE_PLATE } from '../data/valeGear.js';
import { STALKERS } from '../data/rogueSets.js';
import { makeStalkerArmor } from './armorStalker.js';

// These sculpted plates already contain their own relief and trim.
const CACHE = { adamite, rune, dragonite, titanium };
const BUILD = {
  ...Object.fromEntries(METALS.map((m) => [m.setId, () => makeMetalArmor(m.armorPal)])),
  budgeset: () => budgeMetal,
  darksyceset: () => darkMetal,
  volcanumset: () => volcanumMetal,
  grandioseset: () => grandioseMetal,
  yetiset: () => frostMetal,
  // Tyrant Rex plate: olive-green scale, fang-cream trim, red stripe shadow, amber studs.
  rexset: () => makeMetalArmor({ plate: 0x56702e, plateLo: 0x3d5222, plateHi: 0x6f8a3a, trim: 0xe8dcbc, trimDk: 0x8a2a24, accent: 0xffa818 }),
  // The Cinderguard's and the Stormwake's plate, sold by their quartermasters in Glassfall Vale.
  ...Object.fromEntries(Object.entries(VALE_PLATE).map(([id, pal]) => [id, () => makeMetalArmor(pal)])),
  demonset: () => demonPlate,
  holyset: () => holyPlate,
  noctyrset: () => noctyrPlate,
  blackrockset: () => blackrockPlate,
  budgeleather: () => makeSoftArmor('budgeleather'),
  budgecloth: () => makeSoftArmor('budgecloth'),
  darkleather: () => makeSoftArmor('darkleather'),
  darkcloth: () => makeSoftArmor('darkcloth'),
  volcanumleather: () => makeSoftArmor('volcanumleather'),
  volcanumcloth: () => makeSoftArmor('volcanumcloth'),
  grandioseleather: () => makeSoftArmor('grandioseleather'),
  grandiosecloth: () => makeSoftArmor('grandiosecloth'),
  yetileather: () => makeSoftArmor('yetileather'),
  yeticloth: () => makeSoftArmor('yeticloth'),
  ...Object.fromEntries(JUNGLE_SETS.map((id) => [id, () => makeJungleArmor(id)])),
  ...Object.fromEntries(STARTER_SETS.map((id) => [id, () => makeStarterArmor(id)])),
  // What a weaver makes: mage robes by breed, fur hats and gloves by beast.
  ...WOVEN_ARMOR,
  // Bespoke monster sets last, so they replace the shared leather, cloth and metal templates.
  ...Object.fromEntries(BEAST_SETS.map((id) => [id, () => makeBeastArmor(id)])),
};

/** The Stalker sets: each is its monster's own set, painted by that set's painter and then cut close for a rogue. */
const STALKER_BUILD = Object.fromEntries(STALKERS.map((s, i) => [s.id, () => makeStalkerArmor(() => painterFor(s.base), i)]));

/** Painter module {paintHelm, paintChest, paintArm, paintLeg} for a set id. */
export function painterFor(setId) {
  if (STALKER_BUILD[setId]) return (CACHE[setId] ||= STALKER_BUILD[setId]());
  if (Object.prototype.hasOwnProperty.call(alloyArmor, setId)) return alloyArmor[setId];
  if (!BUILD[setId]) return null;
  if (Object.prototype.hasOwnProperty.call(greyrockArmor, setId)) return greyrockArmor[setId];
  // Bespoke sets carry their own detail; the others get the shared detail pass and any plate signature.
  return (CACHE[setId] ||= BEAST_SETS.includes(setId) ? BUILD[setId]() : withSignature(setId, withDetail(setId, BUILD[setId]())));
}

export const PAINTER_SETS = [...Object.keys(BUILD), ...Object.keys(STALKER_BUILD)];
