import { CAS_DENS } from '../src/data/casindoraDens.js';
import { DELVE_GATES } from '../src/data/blackRock.js';
import { FOLD } from '../src/data/cyclopsKing.js';
import { BONECHOIR, CARNIVAL_KIT, CISTERN, JADECOURT, ORRERY, PRISMVAULT, RIMEWAKE, SANGRAVE, SQUIBWORKS, STORYBOOK_KIT, UNDERCAP } from '../src/data/grandBosses.js';
import { HOLLOWMERE_KIT, LOOMDEEP_KIT } from '../src/data/greatKits.js';
import { TOMB } from '../src/data/greatSphinx.js';
import { DEEP } from '../src/data/magmaLord.js';
import { PIRATE_COVE, coveWardDepth, coveWardSide } from '../src/data/pirateCove.js';
import { PIT } from '../src/data/pitTyrant.js';
import { SUNLESS_COURT } from '../src/data/sunlessCourt.js';
import { THRONE_HALLS } from '../src/data/throneHalls.js';

/**
 * The wards of the instances that have them: what stands across the way on until the guards it answers to have fallen.
 * Each hunter's own screen holds its hunter at one; World 1's champions keep to them here. A ward is
 * { x, z, nx, nz, half } as in src/data/pirateCove.js, with `crews`: what World 1 calls its guards (server/content.js).
 */
const named = (prefix, wards) => wards.map((w) => ({ ...w, crews: [w.crew].flat().map((n) => `${prefix}${n}`) }));
export const DEN_WARDS = {
  piratecove: named('cove', PIRATE_COVE.wards),
  sunlesscourt: named('court', SUNLESS_COURT.wards),
  ...Object.fromEntries(THRONE_HALLS.map((h) => [h.kind, named(h.kind, h.wards)])),
  blackrock: named(CAS_DENS.blackrock.kind, DELVE_GATES),
  ...Object.fromEntries([FOLD, DEEP, PIT, TOMB, ORRERY, SANGRAVE, HOLLOWMERE_KIT, LOOMDEEP_KIT, RIMEWAKE, CISTERN, UNDERCAP, SQUIBWORKS, CARNIVAL_KIT, STORYBOOK_KIT, PRISMVAULT, JADECOURT, BONECHOIR].map((k) => [k.den.kind, named(k.den.kind, k.gates)])),
};

/** Whether a step goes in through a ward. Out again, and along it, anybody may walk. */
export function throughWard(ward, ax, az, bx, bz) {
  const from = coveWardDepth(ward, ax, az);
  const to = coveWardDepth(ward, bx, bz);
  if (from >= 0 || to < 0) return false;
  const u = from / (from - to);
  return Math.abs(coveWardSide(ward, ax + (bx - ax) * u, az + (bz - az) * u)) <= ward.half;
}
