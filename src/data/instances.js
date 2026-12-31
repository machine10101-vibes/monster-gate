import { monsterLevel } from './combatStats.js';
import { inDarksycleDen } from './darksycleDen.js';
import { inVolcanoDen } from './volcanoDen.js';
import { inIceDen } from './iceDen.js';
import { inBudgeNest } from './budgeNest.js';
import { inVarkarnDen } from './varkarnDen.js';
import { inMorrowDen } from './morrowgauntDen.js';
import { inBellwardenDen } from './bellwardenDen.js';
import { inVelthraDen } from './velthraDen.js';
import { inSkyrendDen } from './skyrendDen.js';
import { inQuagmawDen } from './quagmawDen.js';
import { inGrimthreshDen } from './grimthreshDen.js';
import { inSobekarDen } from './sobekarDen.js';
import { inPirateCove } from './pirateCove.js';
import { inSunlessCourt } from './sunlessCourt.js';
import { inTideDen } from './tideDen.js';
import { greatBossesOf } from './greatBosses.js';
import { DAWN_THRONE, HELL_THRONE } from './throneHalls.js';
import { DAWN_GUARDS, HELL_GUARDS } from './throneLords.js';
import { CAS_DENS, inCasDen } from './casindoraDens.js';
import { GRAND_BOSSES, GRAND_MOBS } from './grandBosses.js';

/**
 * Every instance, and the overall level the guild master may set for each (the balance document's `instances`).
 *
 * An instance's overall level is the level of its `boss` (its strongest monster). Set another one and every monster
 * inside moves by the same ratio, so the guards stay as far below the boss as they were. Their health and blows
 * follow the curves the built-in instances already lie on, so an instance moved to a level feels like one made for it.
 * World 1 applies it to each monster by where its home is (server/content.js), not to its type: the same beasts
 * elsewhere in the world, or in another instance, keep their own level. The gear that comes from the instance moves
 * with it too (src/data/instanceGear.js).
 *
 * `own`: the monsters found nowhere else, whose bestiary page therefore shows the instance's level.
 */
const cas = (id, boss, own = []) => ({ id, name: CAS_DENS[id].name, land: CAS_DENS[id].land || 'Casindora', boss, own, contains: (x, z) => inCasDen(CAS_DENS[id], x, z) });
/** Everything that lives in one of the grand instances or Noreldin's two for younger hunters, and nowhere else. */
const typesOf = (den) => Object.entries({ ...GRAND_MOBS, ...GRAND_BOSSES }).filter(([, m]) => m.den === den).map(([type]) => type);
const den = (id, name, boss, own, contains) => ({ id, name, land: 'Noreldin', boss, own, contains });
export const INSTANCES = [
  den('darksycle', 'Darksycle Cave', 'darksycledragon', ['darksycledragon'], inDarksycleDen),
  den('budge', 'The Budge Nest', 'giantbudgedragon', ['giantbudgedragon'], inBudgeNest),
  den('sobekar', 'The Primeval Basin', 'sobekar', ['sickleraptor', 'sobekar'], inSobekarDen),
  den('piratecove', 'Blacktide Cove', 'pirateking', ['corsair', 'gunner', 'drownedpirate', 'firstmate', 'pirateking'], inPirateCove),
  den('sunlesscourt', 'The Sunless Court', 'darkprince', ['darkelfblade', 'darkelfhexer', 'shadowguard', 'darkprince'], inSunlessCourt),
  den('dawnthrone', DAWN_THRONE.name, 'holyjuggernaut', [...DAWN_GUARDS, 'holyjuggernaut'], DAWN_THRONE.inside),
  den('hellthrone', HELL_THRONE.name, 'shadowking', [...HELL_GUARDS, 'shadowking'], HELL_THRONE.inside),
  den('volcano', 'Volcano Den', 'volcanum', ['volcanum'], inVolcanoDen),
  den('ice', 'The Frozen Throne', 'yetiking', ['yetiking'], inIceDen),
  den('tide', 'The Drowned Grotto', 'grandiose', ['grandiose'], inTideDen),
  den('varkarn', 'The Ironhide Hollow', 'varkarn', ['varkarn'], inVarkarnDen),
  den('morrow', 'The Antlered Barrow', 'morrowgaunt', ['gloamhound', 'morrowgaunt'], inMorrowDen),
  den('velthra', 'The Briarheart Hollow', 'velthra', ['thornling', 'velthra'], inVelthraDen),
  den('bellwarden', 'The Sunken Belfry', 'bellwarden', ['bellwarden'], inBellwardenDen),
  den('skyrend', 'The Thunderhold Aerie', 'skyrend', ['stormfledgling', 'skyrend'], inSkyrendDen),
  den('quagmaw', 'The Drowned Fen', 'quagmaw', ['bogling', 'quagmaw'], inQuagmawDen),
  den('grimthresh', 'The Last Sheaf', 'grimthresh', ['strawling', 'grimthresh'], inGrimthreshDen),
  cas('rimewake', 'rimejarl', typesOf('rimewake')),
  cas('drycistern', 'viperqueen', typesOf('drycistern')),
  cas('sewers', 'giantrat', ['giantrat']),
  cas('mine', 'tuskbeetle'),
  cas('deeps', 'tuskbeetle'),
  cas('blackrock', 'blackrockking', ['darkdwarfaxe', 'darkdwarfbolt', 'slagmaster', 'blackrockking']),
  cas('titanfold', 'cyclopsking', ['cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer', 'cyclopsking']),
  cas('emberdeep', 'magmalord', ['cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller', 'magmalord']),
  cas('hellmaw', 'pittyrant', ['hellbrute', 'hellcaller', 'chainwarden', 'pittyrant']),
  cas('riddletomb', 'greatsphinx', ['tombjackal', 'embalmer', 'sunvizier', 'greatsphinx']),
  cas('orrery', 'sunwyrm', typesOf('orrery')),
  cas('sangrave', 'undyinglord', typesOf('sangrave')),
  cas('hollowmere', 'sunlessduke', ['courtthrall', 'bloodacolyte', 'gravehusk', ...greatBossesOf('hollowmere')]),
  cas('loomdeep', 'ysmera', ['silkling', 'hiveguard', 'mothcaller', ...greatBossesOf('loomdeep')]),
];

const BY_ID = new Map(INSTANCES.map((i) => [i.id, i]));
const OWNER = new Map(INSTANCES.flatMap((i) => i.own.map((type) => [type, i])));
export const instanceById = (id) => BY_ID.get(id) || null;
/** The one instance a monster type lives in, or null when it lives in several places or in the open world. */
export const instanceOfMonster = (type) => OWNER.get(type) || null;
/** The instance a world position is inside, or null. */
export const instanceAt = (x, z) => INSTANCES.find((i) => i.contains(x, z)) || null;

/**
 * How health and a blow's base damage grow with level across the built-in instances (a fit over all their monsters,
 * bosses and guards alike). A blow's own level scale (combatStats.js monsterDamageScale) comes on top.
 */
export const INSTANCE_HP_POWER = 0.75;
export const INSTANCE_BLOW_POWER = 0.3;
const MAX_LEVEL = 999;

/** What an instance whose boss is level `top` does to a monster of `level` when its overall level is `to`. */
export function scaleToInstance(level, top, to) {
  const next = Math.min(MAX_LEVEL, Math.max(1, Math.round((level * to) / top)));
  const ratio = to / top;
  return { level: next, hpMul: ratio ** INSTANCE_HP_POWER, blowMul: ratio ** INSTANCE_BLOW_POWER };
}

let set = {};

/** The guild master's overall levels now in force, by instance id (src/data/statOverrides.js sets them). */
export function setInstanceLevels(levels) {
  set = {};
  for (const [id, row] of Object.entries(levels || {})) if (BY_ID.has(id) && row?.level) set[id] = row.level;
}

/** The overall level the guild master saved for an instance, or null. */
export const savedInstanceLevel = (inst) => set[inst.id] || null;
/** An instance's overall level: the guild master's, else its boss's own. */
export const instanceLevel = (inst) => set[inst.id] || monsterLevel(inst.boss);

/** How far the guild master moved an instance: its level over its boss's own. 1 when it was not moved. */
export const instanceRatio = (inst) => instanceLevel(inst) / monsterLevel(inst.boss);

function tuning(inst, type) {
  const to = inst && set[inst.id];
  const top = to ? monsterLevel(inst.boss) : 0;
  return to && to !== top ? scaleToInstance(monsterLevel(type), top, to) : null;
}

/** { level, hpMul, blowMul } for a monster whose home is at (x, z), or null when nothing changes there. */
export const instanceTuning = (type, x, z) => (Object.keys(set).length ? tuning(instanceAt(x, z), type) : null);

/** The same for a monster's bestiary page: only one that lives in a single instance follows that instance's level. */
export const bestiaryTuning = (type) => tuning(OWNER.get(type), type);

/** A gate's hint with its "level N" saying the level the guild master set for the instance behind it (a hunter's highest is 99). */
export const instanceHint = (hint, spawn) => (hint && spawn && Object.keys(set).length ? hintOf(instanceAt(spawn.x, spawn.z), hint) : hint);
export function hintOf(inst, hint) {
  const to = inst && set[inst.id];
  return to && hint ? hint.replace(/\blevel \d+/, `level ${Math.min(99, to)}`) : hint;
}
