import { CAS_MAP_MARKS, casToWorld } from '../data/casindora.js';
import { FALENSTINE } from '../data/falenstine.js';
import { GID_MAP_MARKS, gidToWorld } from '../data/gidra.js';
import { withFarPlaces } from '../data/farPlaces.js';
import { FALENSTINE_MAP_MARKS } from '../data/falenstineCountry.js';
import { LOW_DENS } from '../data/lowDens.js';
import { OASIS } from '../world/desert.js';
import { chartedAnchor, chartedWeight } from '../world/playmap.js';
import { CAVE_MOUTH } from '../world/southford.js';
import { FARM, GATE, LAKE, MINE, TOWN } from '../world/terrain.js';
import { TILE_SIZE, TILES, originOf } from '../world/tiles.js';

/**
 * The names on the world map: areas, cities, landmarks and continents. Used by the game's map (src/ui/hud.js) and by
 * the guild master's spawn map (src/admin/gameMap.js), so both name the same places in the same spots.
 */
const CITY_NAMES = new Set(['Oakhollow', 'Southford', 'Dawnspire', 'Hellspire', 'Gilantre']);

/** Area and city names for the map the player opens. */
export function landMapLabels(made) {
  const world = withFarPlaces(made);
  const labels = [];
  let gilantre = null;
  for (const land of world.lands || []) {
    if (land.role === 'oak' || land.kind === 'falenstine' || land.kind === 'gidra') continue;
    const tile = TILES.find((t) => t.id === land.tileId || t.kind === land.kind);
    const name = tile?.kind === 'pirateshore' || land.kind === 'pirateshore'
      ? 'Pirate Shore'
      : (land.banner?.[1] || tile?.name);
    if (!name) continue;
    if (name === 'Gilantre') {
      gilantre = gilantre || { name, x: 0, z: 0, n: 0, city: true };
      gilantre.x += land.x0 + TILE_SIZE / 2;
      gilantre.z += land.z0 + TILE_SIZE / 2;
      gilantre.n += 1;
      continue;
    }
    let cx = land.x0 + TILE_SIZE / 2;
    let cz = land.z0 + TILE_SIZE / 2;
    if (name === 'Dawnspire' && world.holyKeep) {
      cx = world.holyKeep.x;
      cz = world.holyKeep.z;
    } else if (name === 'Hellspire' && world.demonKeep) {
      cx = world.demonKeep.x;
      cz = world.demonKeep.z;
    } else if (name === 'Oasis') {
      // The living water itself, on the corner the four desert tiles share.
      cx = OASIS.x;
      cz = OASIS.z;
    }
    const pin = chartedAnchor(cx, cz);
    if (!pin) continue;
    labels.push({
      name,
      x: pin.x,
      z: pin.z,
      city: CITY_NAMES.has(name),
      charted: true,
    });
  }
  if (gilantre) {
    const pin = chartedAnchor(gilantre.x / gilantre.n, gilantre.z / gilantre.n);
    if (pin) labels.push({ name: 'Gilantre', x: pin.x, z: pin.z, city: true, charted: true });
  }
  // Continent identity sits in the western sea beside Noreldin so it remains
  // readable without covering city and region names.
  labels.push({ name: 'Noreldin', x: -500, z: 40, continent: true, charted: true });
  // Each mark sits on the place itself; the layout puts the name beside it,
  // so it stays on its place at every zoom of the map.
  const marks = [
    { name: 'Monster Gate', x: GATE.x, z: GATE.z, landmark: true },
    { name: 'Greyrock Pit', x: MINE.x, z: MINE.z, landmark: true },
    { name: 'Oakhollow', x: TOWN.x, z: TOWN.z, city: true },
    { name: "Tobin's Farm", x: (FARM.x0 + FARM.x1) / 2, z: (FARM.z0 + FARM.z1) / 2, landmark: true },
    { name: 'Mirrormere', x: LAKE.x, z: LAKE.z, landmark: true },
    { name: 'Darksycle Cave', x: CAVE_MOUTH.x, z: CAVE_MOUTH.z, landmark: true },
    ...LOW_DENS.map((den) => ({ name: den.area, x: den.outer.gate.x, z: den.outer.gate.z, landmark: true })),
  ];
  for (const mark of marks) {
    const pin = chartedAnchor(mark.x, mark.z) || { x: mark.x, z: mark.z };
    labels.push({ ...mark, x: pin.x, z: pin.z, charted: chartedWeight(pin.x, pin.z) > 0.45 });
  }
  for (const mark of world.farmMarks || []) labels.push(mark);
  if (world.falenstine || world.raised) {
    const V = FALENSTINE;
    labels.push({ name: 'Falenstine', x: V.ox + 140, z: V.oz + 150, city: true, charted: true });
    for (const [name, lx, lz] of FALENSTINE_MAP_MARKS) labels.push({ name, x: V.ox + lx, z: V.oz + lz, landmark: true, charted: true });
  }
  // Casindora: the continent's name in the sea north of it, and its holds, towns and landmarks.
  const casName = casToWorld(10, 0.55);
  labels.push({ name: 'Casindora', x: casName.x, z: casName.z, continent: true, charted: true });
  const CAS_CITIES = new Set(['Durnhal Hold', 'Sylvaranth', "Gor'Thrak"]);
  for (const [name, u, v, kind] of CAS_MAP_MARKS) {
    const at = casToWorld(u, v);
    const city = CAS_CITIES.has(name);
    labels.push({ name, x: at.x, z: at.z, city, landmark: !city && kind !== 'minor', charted: true });
  }
  // Gidra, north of both: its countries first, then what stands in them, which shows as the map is brought nearer. Its
  // cities stand close together, so one without room gives way instead of lying over its neighbour's name.
  for (const [name, u, v, kind] of GID_MAP_MARKS) labels.push({ name, ...gidToWorld(u, v), continent: kind === 'sea', city: kind === 'city', yields: kind === 'city', landmark: kind === 'country' || kind === 'town', area: kind === 'country', charted: true });
  const named = new Set(labels.map((l) => l.name));
  for (const tile of TILES) {
    if (tile.built || tile.biome === 'sea') continue;
    if (named.has(tile.name)) continue;
    if ((tile.tx + tile.tz * 2) % 4 !== 1) continue;
    const o = originOf(tile);
    labels.push({ name: tile.name, x: o.x + TILE_SIZE / 2, z: o.z + TILE_SIZE / 2, uncharted: true });
  }
  return labels;
}
