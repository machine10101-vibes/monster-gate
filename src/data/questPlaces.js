/**
 * Every place a quest can send a hunter to ("visit" steps), on both continents and inside the dens.
 * A place is { x, z, r, name }: stand within r of (x, z) and the step is done.
 *
 * Static places come from the same data the world is built from, so a quest can never point at a spot
 * that moved. A few places are only known once the world is built (the smithy, the keeps, Gilantre's
 * arena); `questSpots(world)` adds those on top.
 */
import { TILES, TILE_SIZE, STARTER } from '../world/tiles.js';
import { GATE, GUILD, MINE } from '../world/terrain.js';
import { PLACES as CAS_PLACES, CAS_TILE, casToWorld } from './casindora.js';
import { CAS_DENS } from './casindoraDens.js';
import { GID_LANDING, GID_LANDMARKS, gidToWorld } from './gidra.js';
import { FALENSTINE, FALENSTINE_BUILDINGS, worldOf } from './falenstine.js';
import { BUDGE_NEST } from './budgeNest.js';
import { VARKARN_DEN } from './varkarnDen.js';
import { VOLCANO_DEN } from './volcanoDen.js';
import { ICE_DEN } from './iceDen.js';
import { TIDE_DEN } from './tideDen.js';
import { MORROW_DEN } from './morrowgauntDen.js';
import { BELLWARDEN_DEN } from './bellwardenDen.js';
import { VELTHRA_DEN } from './velthraDen.js';
import { SKYREND_DEN } from './skyrendDen.js';
import { QUAGMAW_DEN } from './quagmawDen.js';
import { GRIMTHRESH_DEN } from './grimthreshDen.js';
import { SOBEKAR_DEN } from './sobekarDen.js';
import { PIRATE_COVE } from './pirateCove.js';
import { SUNLESS_COURT } from './sunlessCourt.js';
import { DAWN_THRONE, HELL_THRONE } from './throneHalls.js';
import { PORTALS } from './portals.js';
import { withFarPlaces } from './farPlaces.js';

export const placeSlug = (name) => String(name).toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const places = {};
const add = (id, x, z, r, name) => {
  if (!places[id]) places[id] = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r, name };
};

/* Noreldin: one place per built tile, at its middle. */
for (const t of TILES) {
  if (!t.built) continue;
  const x0 = (t.tx - STARTER.tx) * TILE_SIZE;
  const z0 = (t.tz - STARTER.tz) * TILE_SIZE;
  add(placeSlug(t.name), x0 + TILE_SIZE / 2, z0 + TILE_SIZE / 2, 46, t.name);
}
/* Gilantre is four tiles; its middle is where they meet. */
places.gilantre = { x: 2 * TILE_SIZE + TILE_SIZE, z: TILE_SIZE, r: 70, name: 'Gilantre' };

/* Oakhollow landmarks. */
add('gate', GATE.x, GATE.z, 14, 'The Monster Gate');
add('guild', GUILD.x, GUILD.z, 10, 'Oakhollow Hunter Guild');
add('pit', MINE.x, MINE.z, 14, 'Greyrock Pit');

/* Waygate arches (the Teleportation Tome's destinations). */
for (const p of PORTALS) add(`portal-${p.id}`, p.x, p.z, 10, p.name);

/* Den doors in the open world, and the heart of each den. */
add('budgenest', BUDGE_NEST.summit.x, BUDGE_NEST.summit.z, BUDGE_NEST.summit.r || 20, 'The Budge Nest summit');
add('ironhidehollow', VARKARN_DEN.hall.x, VARKARN_DEN.hall.z, VARKARN_DEN.hall.r || 25, 'The Ironhide Hollow vault');
add('volcano-door', VOLCANO_DEN.outer.landing.x, VOLCANO_DEN.outer.landing.z, 12, 'The Volcano Den door');
add('volcano-lair', VOLCANO_DEN.nest.x, VOLCANO_DEN.nest.z, 26, "Volcanum's lair");
add('ice-door', ICE_DEN.outer.landing.x, ICE_DEN.outer.landing.z, 12, 'The Frozen Throne door');
add('frozen-throne', ICE_DEN.hall.x, ICE_DEN.hall.z, ICE_DEN.hall.r || 23, 'The Frozen Throne');
add('tide-door', TIDE_DEN.outer.landing.x, TIDE_DEN.outer.landing.z, 12, 'The Drowned Grotto door');
add('drowned-grotto', TIDE_DEN.lair.x, TIDE_DEN.lair.z, 26, "Grandiose's pool");
add('ironhide-door', VARKARN_DEN.outer.landing.x, VARKARN_DEN.outer.landing.z, 12, 'The Ironhide Hollow door');
add('primevalbasin', SOBEKAR_DEN.hall.x, SOBEKAR_DEN.hall.z, SOBEKAR_DEN.hall.r, 'The Primeval Basin');
add('basin-door', SOBEKAR_DEN.outer.landing.x, SOBEKAR_DEN.outer.landing.z, 12, 'The Primeval Basin door');
add('blacktidecove', PIRATE_COVE.hall.x, PIRATE_COVE.hall.z, PIRATE_COVE.hall.r, 'Blacktide Cove');
add('cove-door', PIRATE_COVE.outer.landing.x, PIRATE_COVE.outer.landing.z, 12, 'The Blacktide Cove door');
add('sunlesscourt', SUNLESS_COURT.hall.x, SUNLESS_COURT.hall.z, SUNLESS_COURT.hall.r, 'The Sunless Court');
add('court-door', SUNLESS_COURT.outer.landing.x, SUNLESS_COURT.outer.landing.z, 12, 'The Drowned Stair');
add('dawnthrone', DAWN_THRONE.hall.x, DAWN_THRONE.hall.z, DAWN_THRONE.hall.r, 'The Dawn Throne');
add('dawnthrone-door', DAWN_THRONE.outer.landing.x, DAWN_THRONE.outer.landing.z, 12, "The gate in Dawnspire's courtyard");
add('hellthrone', HELL_THRONE.hall.x, HELL_THRONE.hall.z, HELL_THRONE.hall.r, 'The Shadow Throne');
add('hellthrone-door', HELL_THRONE.outer.landing.x, HELL_THRONE.outer.landing.z, 12, "The gate in Hellspire's courtyard");
add('darksycle-door', 96, 188, 12, 'The Darksycle cave mouth');
/* The six Monster Gate barrows of the Falenstine Marches: each quest's visit is the boss hall. */
for (const [id, den, name] of [
  ['antleredbarrow', MORROW_DEN, 'The Antlered Barrow'],
  ['sunkenbelfry', BELLWARDEN_DEN, 'The Sunken Belfry'],
  ['briarhearthollow', VELTHRA_DEN, 'The Briarheart Hollow'],
  ['thunderholdaerie', SKYREND_DEN, 'The Thunderhold Aerie'],
  ['drownedfen', QUAGMAW_DEN, 'The Drowned Fen'],
  ['lastsheaf', GRIMTHRESH_DEN, 'The Last Sheaf'],
]) add(id, den.hall.x, den.hall.z, den.hall.r || 30, name);
add('budge-door', BUDGE_NEST.outer.landing.x, BUDGE_NEST.outer.landing.z, 12, 'The Budge Nest door');

/* Casindora: every named place on the continent plan. */
for (const [name, u, v, r] of CAS_PLACES) {
  const w = casToWorld(u, v);
  add(placeSlug(name), w.x, w.z, Math.max(18, Math.round(r * CAS_TILE * 0.9)), name);
}

/* Falenstine: the city, its quay, the castle doors, and its named buildings. */
add('falenstine', FALENSTINE.ox + FALENSTINE.w / 2, FALENSTINE.oz + FALENSTINE.d / 2, 110, 'Falenstine');
{
  const quay = worldOf(FALENSTINE.spawn.x, FALENSTINE.spawn.z);
  add('falenstine-quay', quay.x, quay.z, 16, 'Falenstine quay');
  const castle = worldOf(130, 108);
  add('falenstine-castle', castle.x, castle.z, 12, 'Falenstine castle forecourt');
  for (const bd of FALENSTINE_BUILDINGS) {
    const w = worldOf(bd.x, bd.z);
    add(`falenstine-${bd.id}`, w.x, w.z, Math.max(10, Math.max(bd.w, bd.d) / 2 + 6), `Falenstine ${bd.id}`);
  }
}

add('blackrock-door', CAS_DENS.blackrock.outer.landing.x, CAS_DENS.blackrock.outer.landing.z, 12, 'The Sundered Door');
add('titanfold-gate', CAS_DENS.titanfold.outer.landing.x, CAS_DENS.titanfold.outer.landing.z, 12, 'The Rolled Stone');
add('emberdeep-gate', CAS_DENS.emberdeep.outer.landing.x, CAS_DENS.emberdeep.outer.landing.z, 12, 'The Scorched Stair');
add('hellmaw-gate', CAS_DENS.hellmaw.outer.landing.x, CAS_DENS.hellmaw.outer.landing.z, 12, 'The Broken Seal');
add('riddletomb-gate', CAS_DENS.riddletomb.outer.landing.x, CAS_DENS.riddletomb.outer.landing.z, 12, 'The Buried Sphinx');
add('orrery-gate', CAS_DENS.orrery.outer.landing.x, CAS_DENS.orrery.outer.landing.z, 12, 'The Fallen Sphere');
add('sangrave-gate', CAS_DENS.sangrave.outer.landing.x, CAS_DENS.sangrave.outer.landing.z, 12, 'The Sable Gatehouse');
add('hollowmere-gate', CAS_DENS.hollowmere.outer.landing.x, CAS_DENS.hollowmere.outer.landing.z, 12, 'The Drowned Road');
add('loomdeep-gate', CAS_DENS.loomdeep.outer.landing.x, CAS_DENS.loomdeep.outer.landing.z, 12, 'The Silent Well');
add('rimewake-gate', CAS_DENS.rimewake.outer.landing.x, CAS_DENS.rimewake.outer.landing.z, 12, 'The Frozen Prow');
add('drycistern-gate', CAS_DENS.drycistern.outer.landing.x, CAS_DENS.drycistern.outer.landing.z, 12, 'The Broken Wellhead');
add('undercap-gate', CAS_DENS.undercap.outer.landing.x, CAS_DENS.undercap.outer.landing.z, 12, 'The Hollow Stump');
add('squibworks-gate', CAS_DENS.squibworks.outer.landing.x, CAS_DENS.squibworks.outer.landing.z, 12, 'The Powder Door');
add('carnival-gate', CAS_DENS.carnival.outer.landing.x, CAS_DENS.carnival.outer.landing.z, 12, 'The Torn Tent');
add('storybook-gate', CAS_DENS.storybook.outer.landing.x, CAS_DENS.storybook.outer.landing.z, 12, 'The Open Book');
/* Gidra: the landing, its landmarks, and the gates of the three raids. */
{
  const w = gidToWorld(GID_LANDING.u, GID_LANDING.v);
  add('hydras-landing', w.x, w.z, 30, "Hydra's Landing");
  for (const m of GID_LANDMARKS) {
    const at = gidToWorld(m.u, m.v);
    add(m.id, at.x, at.z, Math.max(20, m.r + 8), m.name);
  }
}
for (const [id, name] of [['prismvault', 'The Cracked Brow'], ['jadecourt', 'The Cloud Stair'], ['bonechoir', 'The Open Throat']])
  add(`${id}-gate`, CAS_DENS[id].outer.landing.x, CAS_DENS[id].outer.landing.z, 12, name);

/* Casindora's instances: every chamber of the Deeps, the Sewers and the Deep Mine. */
for (const den of Object.values(CAS_DENS)) {
  for (const room of den.rooms) add(`${den.kind}-${room.id}`, den.ox + room.x, den.oz + room.z, Math.max(8, room.r), `${den.name}: ${room.name}`);
}

export const QUEST_PLACES = Object.freeze(places);

/** Names of the places that only exist once the world is built. */
export const WORLD_PLACE_IDS = ['smithy', 'forge', 'hellspire', 'dawnspire', 'warfield', 'coliseum', 'westwood', 'markoak', 'reed'];

/** Every visit spot for the journal: the static places plus the ones the built world knows. */
export function questSpots(made) {
  const world = withFarPlaces(made);
  const gilan = world?.gilantre;
  return {
    ...QUEST_PLACES,
    smithy: world?.smithy,
    forge: world?.smithy?.forge,
    hellspire: world?.demonKeep,
    dawnspire: world?.holyKeep,
    warfield: world?.warfield,
    coliseum: gilan?.arena,
    westwood: gilan?.grove,
    markoak: gilan?.oak,
    reed: gilan?.reed,
  };
}

export const questPlace = (id) => QUEST_PLACES[id] || null;
export const isQuestPlace = (id) => !!QUEST_PLACES[id] || WORLD_PLACE_IDS.includes(id);
