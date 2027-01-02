import { underlay } from '../armorPit.js';
import { lantern } from './wear/lantern.js';
import { bull } from './wear/bull.js';
import { farshot } from './wear/farshot.js';
import { twain } from './wear/twain.js';
import { tide } from './wear/tide.js';
import { weigher } from './wear/weigher.js';
import { sting } from './wear/sting.js';
import { ninth } from './wear/ninth.js';
import { starwright } from './wear/starwright.js';
import { wyrm } from './wear/wyrm.js';
import { vane } from './wear/vane.js';
import { moon } from './wear/moon.js';
import { larder } from './wear/larder.js';
import { thorne } from './wear/thorne.js';
import { marrow } from './wear/marrow.js';
import { headsman } from './wear/headsman.js';
import { vey } from './wear/vey.js';
import { widow } from './wear/widow.js';
import { belfry } from './wear/belfry.js';
import { sangrave } from './wear/sangrave.js';
import { parts } from './wear/parts.js';
import { rime } from './wear/rime.js';
import { viper } from './wear/viper.js';
import { spore } from './wear/spore.js';
import { squib } from './wear/squib.js';
import { tale } from './wear/tale.js';
import { carnival } from './wear/carnival.js';
import { prismWear } from './wear/prism.js';
import { jadeWear } from './wear/jade.js';
import { boneWear } from './wear/bone.js';

/**
 * Everything worn and wielded out of the Starfall Orrery, Castle Sangrave and the low and middle instances (src/data/orreryGear.js,
 * sangraveGear.js, lowGear.js, lowCasGear.js and midCasGear.js) and of Gidra's raids (gidraGear.js), gathered from the files in wear/, one for each boss or family. Each file gives any of:
 *
 *   regalia   { set: { slot: [[joint, sculpt], ...] } }   armour hung on the joints (../regalia.js)
 *   under     { set: underlay(K)'s colours }              the body beneath it (../armorPit.js)
 *   cover     { set: { skin, belt } }                     and its belt (../armorBeasts.js)
 *   weapons   { held kind: sculpt }                       along +z from the grip
 *   offhand   { held kind: held kind }                   the other blade of a pair that is not two of the same
 *   shields   { set: sculpt }                             flat, its face up on +y, its top toward -z
 *   capes     { id: sculpt }                              hung from the collar, down -y, behind on -z
 *   necks     { id: (worn) => sculpt }                    a pendant
 *   rings     { id: sculpt }                              a band in the x-y plane, the finger along z (trinkets.js)
 *   trails    { held kind: { b, t, col, hot } }           the light behind its swing: from b, up the edge, to t, its tip,
 *                                                         in metres from the grip, its colour and its heart
 *   materials { id: () => sculpt }                        what lies in a bag
 */
const WEAR = [
  lantern, bull, farshot, twain, tide, weigher, sting, ninth, starwright, wyrm,
  vane, moon, larder, thorne, marrow, headsman, vey, widow, belfry, sangrave, parts, rime, viper, spore, squib, tale, carnival,
  prismWear, jadeWear, boneWear,
];
const all = (key) => Object.assign({}, ...WEAR.map((w) => w[key] || {}));

export const GRAND_REGALIA = all('regalia');
export const GRAND_WEAPON_MODELS = all('weapons');
export const GRAND_OFFHAND = all('offhand');
export const GRAND_SHIELD_MODELS = all('shields');
export const GRAND_CAPE_MODELS = all('capes');
export const GRAND_NECK_MODELS = all('necks');
export const GRAND_RING_MODELS = all('rings');
export const GRAND_MATERIAL_MODELS = all('materials');
export const GRAND_TRAILS = all('trails');
/** The same light, as the arc of a slash (src/systems/skillfx.js). */
export const GRAND_SLASHES = Object.fromEntries(Object.entries(GRAND_TRAILS).map(([id, t]) => [id, { c: t.col, h: t.hot }]));
export const GRAND_COVER = all('cover');
const UNDER = all('under');
export const grandArmor = (K) => Object.fromEntries(Object.entries(UNDER).map(([set, look]) => [set, () => underlay(K, look)]));
