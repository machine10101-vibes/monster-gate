/**
 * Who stands guard in the two great instances (src/data/greatDens.js), and the colours each court is painted and lit
 * in. Shared by the client (models, windups, the solo brain) and the World 1 server, which runs them.
 *
 *   Court Thrall     a man-at-arms the Duke has not let die: rusted plate, a halberd
 *   Blood Acolyte    a red-robed chaplain who throws what the rest are made to give
 *   Gravehusk        what Mortimer Vane digs up: long arms, no lips, quick
 *   Silkling         a spider the size of a pony, one of Ysmera's lesser daughters
 *   Hive Guard       a man once, in chitin that grew on him, with a barbed spear
 *   Moth-Caller      a grey sister of the silk, a moth's wings on her back and a cold lamp in her hand
 */
import { GREAT_GUARD_RESPAWN } from './greatDens.js';

export const GRAND_MOBS = {
  courtthrall: { den: 'hollowmere', name: 'Court Thrall', kind: 'melee', level: 110, hp: 980, dmg: 12, speed: 3.4, aggro: 16, scale: 2.0, radius: 1.1, gold: [205, 280], plateY: 4.9 },
  bloodacolyte: { den: 'hollowmere', name: 'Blood Acolyte', kind: 'caster', level: 112, hp: 760, dmg: 13, speed: 3.0, aggro: 17, scale: 1.9, radius: 0.95, gold: [215, 295], plateY: 4.7 },
  gravehusk: { den: 'hollowmere', name: 'Gravehusk', kind: 'melee', level: 108, hp: 900, dmg: 12, speed: 4.1, aggro: 16, scale: 1.95, radius: 1.0, gold: [200, 275], plateY: 4.4 },
  silkling: { den: 'loomdeep', name: 'Silkling', kind: 'crawler', level: 114, hp: 940, dmg: 12, speed: 4.4, aggro: 15, scale: 1.15, radius: 1.2, gold: [215, 290], plateY: 2.9 },
  hiveguard: { den: 'loomdeep', name: 'Hive Guard', kind: 'melee', level: 116, hp: 1060, dmg: 13, speed: 3.6, aggro: 16, scale: 2.05, radius: 1.1, gold: [220, 300], plateY: 5.0 },
  mothcaller: { den: 'loomdeep', name: 'Moth-Caller', kind: 'caster', level: 118, hp: 800, dmg: 13, speed: 3.1, aggro: 17, scale: 1.9, radius: 0.95, gold: [230, 310], plateY: 4.8 },
};
export const GRAND_MOB_TYPES = Object.keys(GRAND_MOBS);
/** Those who stand off and throw down a marked line, as the Orc Warlock does (server/world.js). */
export const GRAND_CASTERS = GRAND_MOB_TYPES.filter((t) => GRAND_MOBS[t].kind === 'caster');
export const GRAND_MOB_RESPAWN = GREAT_GUARD_RESPAWN;
/** The line a caster's bolt is thrown down, as a screen marks it. World 1 runs it on the fel bolt's clock. */
export const COURT_BOLT = { markWidth: 1.5, markLength: 10 };

/** Hollowmere: black iron and bruise purple under old blood, and the cold blue of the lake. */
export const COURT = {
  blood: 0xd8142e, bloodHi: 0xff6a72, bloodDeep: 0x6a0616, white: 0xffe8ea,
  soul: 0x3ae0c8, soulHi: 0xb8fff0, soulDeep: 0x0c6a62,
  plate: 0x2c2a34, plateHi: 0x6c6a7c, plateDeep: 0x14131a, trim: 0xb08a4a,
  cloth: 0x3c1026, clothHi: 0x6e1c3c, bone: 0xd4c8ac, boneDeep: 0x887a5e,
  flesh: 0x9a9a8a, fleshDeep: 0x56584e, stone: 0x6a6c78, stoneHi: 0x9a9cac, stoneDeep: 0x34353e,
  water: 0x4aa6d8, waterHi: 0xc4ecff, gas: 0x9ad83a, gasHi: 0xe2ff9a, spark: 0x8ac8ff, earth: 0x4a3a2a, night: 0x5a2a9a,
};
/** The Loomdeep: silk and silver over dark chitin, honey, venom, and the light moths come to. */
export const BROOD = {
  silk: 0xe6e2f2, silver: 0xc8d4ff, silkDeep: 0x8a86a8, white: 0xffffff,
  chitin: 0x2a2230, chitinHi: 0x5c4a70, chitinDeep: 0x120e18, violet: 0xa45aff, violetHi: 0xe0c0ff,
  venom: 0x7ae03a, venomHi: 0xd8ff8a, venomDeep: 0x2c6a10, amber: 0xffa82a, amberHi: 0xffe08a, amberDeep: 0x8a4a08,
  honey: 0xf0a020, petal: 0xf4b0c8, petalDeep: 0xb05a80, jade: 0x8ad0a0, moon: 0xb0d0ff, moonHi: 0xf0f8ff,
  spore: 0xc06ad0, vine: 0x4a8a3a, earth: 0x4e4034, acid: 0xc0e83a, paper: 0xc8a878,
};
