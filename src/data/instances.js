import { RELIC_DROPS } from './instanceRelics.js';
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
import { isRaid } from './raids.js';

/**
 * Every instance, and the overall level the guild master may set for each (the balance document's `instances`).
 *
 * An instance's overall level is the level of its `boss` (its strongest monster). Each role follows a shared level curve.
 * A guard's overworld level cannot push it past the boss or leave it at starter strength in a high-level den.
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
  cas('undercap', 'bolete', typesOf('undercap')),
  cas('squibworks', 'bangbottle', typesOf('squibworks')),
  cas('carnival', 'ringmaster', typesOf('carnival')),
  cas('storybook', 'unfinished', typesOf('storybook')),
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
  cas('prismvault', 'vaelith', typesOf('prismvault')),
  cas('jadecourt', 'oruyen', typesOf('jadecourt')),
  cas('bonechoir', 'karthoum', typesOf('bonechoir')),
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

// Some encounters share a species with the guards outside their final room.
// The home post decides both stats and loot, even after a pull across the threshold.
export function isBossPost(inst, type, x, z) {
  if (!inst || inst.boss !== type) return false;
  const room = RELIC_DROPS[type]?.find(d => d.instance === inst.id)?.room;
  if (!room) return true;
  const den = CAS_DENS[inst.id];
  const r = den.rooms.find(r => r.id === room);
  return !!r && Math.hypot(x - den.ox - r.x, z - den.oz - r.z) <= r.r;
}

/**
 * Ordinary packs sit around 40–50% of the boss's level. Named lieutenants in the longer
 * instances reach 60–85%. Shared types (e.g. the sewers' wraith) are always ordinary packs.
 * Preserve the designer's relative ranks inside those bounds. At level 1 only stats separate ranks.
 * HP is before monsterHp and damage is before monsterHitDamage. Explicit Balance edits retain
 * their old relative scaling, but inherited world defaults do not override an instance's curve.
 * A raid (src/data/raids.js) has eight bosses and is made for ten: see raidMonster.
 */
export function scaleToInstance(inst, type, level, top, to, edit = {}, boss = type === inst.boss) {
  if (isRaid(inst.id) && AUTHORED[type]) return raidMonster(inst, type, to, edit);
  const rank = Math.max(0.35, Math.min(inst.own.includes(type) ? 0.85 : 0.55, level / top));
  const next = boss ? to : Math.max(1, Math.min(to - 1, Math.round(rank * to + 1e-9)));
  const elite = rank >= 0.6;
  const health = boss ? 1 : elite ? 0.85 : 0.45;
  const attack = boss ? 1 : elite ? 0.9 : 0.75;
  return {
    level: next,
    // Bosses have 2.22 times a pack monster's health at equal level, lieutenants 1.89.
    // Leave some of that premium to their gear drops.
    rewardScale: boss ? 2 : elite ? 1.5 : 1,
    hp: edit.hp == null ? Math.round((100 + 20 * next) * health) : edit.hp * (to / top) ** 0.75,
    dmg: edit.dmg == null ? (2 + 1.1 * Math.sqrt(next)) * attack : edit.dmg * (to / top) ** 0.3,
  };
}

/** What lives in the grand instances, with the numbers it was made with. */
const AUTHORED = { ...GRAND_MOBS, ...GRAND_BOSSES };
/**
 * A raid's monsters keep their ranks and the numbers they were made with, and all of them move with its level as explicit edits do. They take ten
 * hunters as long as so many lesser ones would take each of them alone, and pay for it.
 */
function raidMonster(inst, type, to, edit) {
  const [own, top] = [AUTHORED[type], AUTHORED[inst.boss].level];
  const boss = type === inst.boss;
  return {
    level: boss ? to : Math.max(1, Math.min(to - 1, Math.round(own.level / top * to))),
    rewardScale: boss ? 20 : GRAND_BOSSES[type] ? 12 : 4,
    hp: (edit.hp ?? own.hp) * (to / top) ** 0.75,
    dmg: (edit.dmg ?? own.dmg) * (to / top) ** 0.3,
  };
}

let set = {};
let edits = null;

// With no instance settings, preserve the original Balance-only world (including a
// complete reset). Once configured, the whole ladder uses the same reference.
export const hasInstanceLevels = (levels) => INSTANCES.some((i) => levels?.[i.id]?.level);

export function setInstanceLevels(levels, monsters = null) {
  set = {};
  edits = hasInstanceLevels(levels) ? monsters : null;
  for (const [id, row] of Object.entries(levels || {})) if (BY_ID.has(id) && row?.level) set[id] = row.level;
}

export const savedInstanceLevel = (inst) => set[inst.id] || null;
export const instanceLevel = (inst) => set[inst.id] || monsterLevel(inst.boss);

function tuning(inst, type, boss) {
  if (!inst || !edits) return null;
  return scaleToInstance(inst, type, monsterLevel(type), monsterLevel(inst.boss), instanceLevel(inst), edits[type], boss);
}

export function instanceTuning(type, x, z) {
  const inst = instanceAt(x, z);
  return tuning(inst, type, isBossPost(inst, type, x, z));
}
export const bestiaryTuning = (type) => tuning(OWNER.get(type), type);

// Once tiering is enabled even an unsaved instance uses its boss's effective level.
export const tieredInstances = () => Object.keys(set).length > 0;
export const hunterRecommendation = inst => inst && tieredInstances() ? Math.min(99, instanceLevel(inst)) : null;
export const instanceHint = (hint, spawn) => (hint && spawn && tieredInstances() ? hintOf(instanceAt(spawn.x, spawn.z), hint) : hint);
export function hintOf(inst, hint) {
  const to = hunterRecommendation(inst);
  return to && hint ? hint.replace(/\blevel \d+/, `level ${to}`) : hint;
}
