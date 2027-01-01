import { DARKSYCLE_SPAWN } from './darksycleDen.js';
import { VOLCANO_DEN } from './volcanoDen.js';
import { ICE_DEN } from './iceDen.js';
import { BUDGE_NEST } from './budgeNest.js';
import { VARKARN_DEN } from './varkarnDen.js';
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
import { TIDE_DEN } from './tideDen.js';
import { FALENSTINE_LANDINGS, SHORE_LANDING } from './falenstine.js';
import { CAS_DENS } from './casindoraDens.js';
import { GID_FERRY } from './gidraFerry.js';

/** Destinations the Teleportation Tome can open. The town is always known. */

export const TOWN_RETURN = {
  id: 'town',
  name: 'Oakhollow',
  place: 'The starter town',
  x: 72,
  z: 73,
  banner: ['Village', 'Oakhollow'],
};

/**
 * Towns the Teleportation Tome can be bound to. A hunter's tome carries them to one of these only, Oakhollow
 * until they ask another town's guild master (`npc`, the townsfolk id) to bind it there. Each spot is a landing
 * World 1 accepts (isPortalLanding below), so the jump is never refused as too far.
 */
export const TOME_TOWNS = [
  { ...TOWN_RETURN, npc: 'guild' },
  { id: 'gilantre-city', name: 'Gilantre', place: 'The walled city, beside the guild master', x: 428, z: 144, banner: ['City', 'Gilantre'], npc: 'gtr_guild' },
];
export const DEFAULT_TOME_TOWN = TOWN_RETURN.id;

/** The tome town with this id, or undefined. */
export function tomeTownById(id) {
  return TOME_TOWNS.find((t) => t.id === id);
}

/** The tome town whose guild master is this townsfolk id, or undefined. */
export function tomeTownOfNpc(npcId) {
  return TOME_TOWNS.find((t) => t.npc === npcId);
}

export const PORTALS = [
  {
    id: 'glimmerfrost',
    name: 'Glimmerfrost Portal',
    place: 'Crystal Glacier, beside the snowy road',
    x: 482,
    z: -230,
    yaw: 0,
    banner: ['Crystal Glacier', 'Glimmerfrost'],
  },
  {
    id: 'oasis',
    name: 'Oasis Portal',
    place: 'Greenbowl, beside the living waters',
    x: 47,
    z: 458,
    yaw: Math.PI / 2,
    banner: ['The Living Water', 'Oasis'],
  },
  {
    id: 'oakhollow',
    name: 'Oakhollow Portal',
    place: 'Just outside the village',
    x: 52,
    z: 90,
    yaw: Math.PI,
    banner: ['Village', 'Outside Oakhollow'],
  },
  {
    id: 'pirates',
    name: 'Pirate Shore Portal',
    place: 'Pirate Shore, by the pirate docks',
    x: -244,
    z: 384,
    yaw: 0,
    banner: ['The pirate docks', 'Pirate Shore'],
  },
  {
    id: 'gilantre',
    name: 'Gilantre City Portal',
    place: 'Outside Gilantre, west of the drawbridge',
    x: 380,
    z: 136,
    yaw: -Math.PI / 2,
    banner: ['City', 'Outside Gilantre'],
  },
  {
    id: 'warfield',
    name: 'Warfield Portal',
    place: 'Between Dawnspire and Hellspire',
    x: -144,
    z: -435,
    yaw: 0,
    banner: ['The Endless Field', 'Between the keeps'],
  },
  {
    id: 'windward',
    name: 'Windward Haven Portal',
    place: 'Coldridge, in the fishing village by the docks',
    x: 660,
    z: -490,
    yaw: 0,
    banner: ['The Cold Headland', 'Windward Haven'],
  },
  {
    id: 'gidra',
    name: 'Gidra Portal',
    place: 'Gidra, above Hydra\'s Landing',
    ...GID_FERRY.portal,
    banner: ['The Hydra in the Sea', 'Gidra'],
  },
];

export const PORTAL_IDS = new Set(PORTALS.map((p) => p.id));

/**
 * Portals the guild master placed from the dashboard (the balance document's `portals`, cleaned by cleanPortals in
 * supabase/functions/_shared/statBounds.js). World 1 sets them when the document changes and sends them to every
 * hunter, whose game sets them here too; so the server accepts arrivals at them and every screen builds the same arches.
 */
export const PLACED_PORTAL_ID = /^tp_[a-z0-9]{4,24}$/;
let placed = [];

/** Replace the placed portals. Returns the list as kept (each with a banner and `placed: true`). */
export function setPlacedPortals(list) {
  placed = (Array.isArray(list) ? list : [])
    .filter((p) => p && PLACED_PORTAL_ID.test(p.id) && Number.isFinite(p.x) && Number.isFinite(p.z) && !PORTAL_IDS.has(p.id))
    .map((p) => ({ id: p.id, name: String(p.name || 'Teleport Portal'), place: String(p.place || ''), x: p.x, z: p.z, yaw: Number(p.yaw) || 0, banner: ['Portal', String(p.name || 'Teleport Portal')], placed: true }));
  return placed;
}

export function placedPortals() {
  return placed;
}

/** Every portal in the world: the built-in ones, then the guild's. */
export function allPortals() {
  return placed.length ? [...PORTALS, ...placed] : PORTALS;
}

/** True for an id a hunter may have attuned: a built-in portal, or one the guild placed (even before its list arrives). */
export function isPortalId(id) {
  return typeof id === 'string' && (PORTAL_IDS.has(id) || PLACED_PORTAL_ID.test(id));
}

export function portalById(id) {
  return allPortals().find((p) => p.id === id) || null;
}

/** A step in front of the arch, on the side the opening faces. */
export function arrivalOf(portal) {
  const yaw = portal.yaw || 0;
  return {
    x: portal.x + Math.sin(yaw) * 2.8,
    z: portal.z + Math.cos(yaw) * 2.8,
  };
}

/**
 * Where a hunter lands when a monster gate takes them into a den, or out of it. Each is a fixed spot, so
 * the server can accept the jump without trusting the client's position. `tests/dens.test.js` keeps these
 * equal to the spots the world builds.
 */
export const DEN_LANDINGS = [
  { id: 'darksycle-in', x: DARKSYCLE_SPAWN.x, z: DARKSYCLE_SPAWN.z },
  { id: 'darksycle-out', x: 96, z: 188 },
  { id: 'volcano-in', x: VOLCANO_DEN.spawn.x, z: VOLCANO_DEN.spawn.z },
  { id: 'volcano-out', x: VOLCANO_DEN.outer.landing.x, z: VOLCANO_DEN.outer.landing.z },
  { id: 'ice-in', x: ICE_DEN.spawn.x, z: ICE_DEN.spawn.z },
  { id: 'ice-out', x: ICE_DEN.outer.landing.x, z: ICE_DEN.outer.landing.z },
  { id: 'budge-in', x: BUDGE_NEST.spawn.x, z: BUDGE_NEST.spawn.z },
  { id: 'budge-out', x: BUDGE_NEST.outer.landing.x, z: BUDGE_NEST.outer.landing.z },
  { id: 'varkarn-in', x: VARKARN_DEN.spawn.x, z: VARKARN_DEN.spawn.z },
  { id: 'varkarn-out', x: VARKARN_DEN.outer.landing.x, z: VARKARN_DEN.outer.landing.z },
  { id: 'morrowgaunt-in', x: MORROW_DEN.spawn.x, z: MORROW_DEN.spawn.z },
  { id: 'morrowgaunt-out', x: MORROW_DEN.outer.landing.x, z: MORROW_DEN.outer.landing.z },
  { id: 'belfry-in', x: BELLWARDEN_DEN.spawn.x, z: BELLWARDEN_DEN.spawn.z },
  { id: 'belfry-out', x: BELLWARDEN_DEN.outer.landing.x, z: BELLWARDEN_DEN.outer.landing.z },
  { id: 'velthra-in', x: VELTHRA_DEN.spawn.x, z: VELTHRA_DEN.spawn.z },
  { id: 'velthra-out', x: VELTHRA_DEN.outer.landing.x, z: VELTHRA_DEN.outer.landing.z },
  { id: 'skyrend-in', x: SKYREND_DEN.spawn.x, z: SKYREND_DEN.spawn.z },
  { id: 'skyrend-out', x: SKYREND_DEN.outer.landing.x, z: SKYREND_DEN.outer.landing.z },
  { id: 'quagmaw-in', x: QUAGMAW_DEN.spawn.x, z: QUAGMAW_DEN.spawn.z },
  { id: 'quagmaw-out', x: QUAGMAW_DEN.outer.landing.x, z: QUAGMAW_DEN.outer.landing.z },
  { id: 'sheaf-in', x: GRIMTHRESH_DEN.spawn.x, z: GRIMTHRESH_DEN.spawn.z },
  { id: 'sheaf-out', x: GRIMTHRESH_DEN.outer.landing.x, z: GRIMTHRESH_DEN.outer.landing.z },
  { id: 'basin-in', x: SOBEKAR_DEN.spawn.x, z: SOBEKAR_DEN.spawn.z },
  { id: 'basin-out', x: SOBEKAR_DEN.outer.landing.x, z: SOBEKAR_DEN.outer.landing.z },
  { id: 'cove-in', x: PIRATE_COVE.spawn.x, z: PIRATE_COVE.spawn.z },
  { id: 'cove-out', x: PIRATE_COVE.outer.landing.x, z: PIRATE_COVE.outer.landing.z },
  { id: 'court-in', x: SUNLESS_COURT.spawn.x, z: SUNLESS_COURT.spawn.z },
  { id: 'court-out', x: SUNLESS_COURT.outer.landing.x, z: SUNLESS_COURT.outer.landing.z },
  { id: 'dawnthrone-in', x: DAWN_THRONE.spawn.x, z: DAWN_THRONE.spawn.z },
  { id: 'dawnthrone-out', x: DAWN_THRONE.outer.landing.x, z: DAWN_THRONE.outer.landing.z },
  { id: 'hellthrone-in', x: HELL_THRONE.spawn.x, z: HELL_THRONE.spawn.z },
  { id: 'hellthrone-out', x: HELL_THRONE.outer.landing.x, z: HELL_THRONE.outer.landing.z },
  { id: 'tide-in', x: TIDE_DEN.spawn.x, z: TIDE_DEN.spawn.z },
  { id: 'tide-out', x: TIDE_DEN.outer.landing.x, z: TIDE_DEN.outer.landing.z },
  // The royal galleon: the Pirate Shore pier, Falenstine's quay, and the castle doors and stairs.
  { id: 'ship-out', x: SHORE_LANDING.x, z: SHORE_LANDING.z },
  ...FALENSTINE_LANDINGS,
  // The Ninth Wave: the pier on Gidra, and the south pier of Windward Haven.
  { id: 'gidra-in', ...GID_FERRY.landing },
  { id: 'gidra-out', ...GID_FERRY.haven },
  // Casindora's instances: the Durnhal Deeps, the Falenstine Sewers and the Deep Mine.
  ...Object.values(CAS_DENS).flatMap((d) => [
    { id: `${d.kind}-in`, x: d.ox + d.spawn.x, z: d.oz + d.spawn.z },
    { id: `${d.kind}-out`, x: d.outer.landing.x, z: d.outer.landing.z },
  ]),
];

/** True when a pose is standing on a tome destination (town return or a portal arch) or at a den gate. */
export function isPortalLanding(x, z, radius = 8) {
  const spots = [TOWN_RETURN, ...TOME_TOWNS, ...allPortals().flatMap((p) => [p, arrivalOf(p)]), ...DEN_LANDINGS];
  return spots.some((p) => Math.hypot(p.x - x, p.z - z) <= radius);
}
