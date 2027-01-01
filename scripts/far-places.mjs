import { continentAt } from '../src/world/continents.js';

/** What farPlaces.data.js holds, read off a world with both continents made. */
export function listFarPlaces(world, folkDefs) {
  const r = (v) => Math.round(v * 100) / 100;
  const at = (p) => p && { x: r(p.x), z: r(p.z), ...(Number.isFinite(p.r) && { r: r(p.r) }) };
  const { smithy, gilantre } = world;
  const everyone = [...folkDefs, ...(world.farms || []).map((f) => ({ id: f.id, spot: f.id })), ...(world.townsfolk || []), ...(world.tribe?.folk || []), ...(world.exchange?.folk || []), ...(world.extraFolk || [])];
  const folk = { noreldin: [], casindora: [], gidra: [] };
  for (const { id, spot } of everyone) {
    const p = world.npcSpots[spot];
    if (p && id) folk[continentAt(p.x, p.z)].push({ id, x: r(p.x), z: r(p.z) });
  }
  return {
    noreldin: {
      folk: folk.noreldin,
      world: {
        waygate: at(world.waygate),
        smithy: { ...at(smithy), forge: at(smithy.forge) },
        deepwellCamp: at(world.deepwellCamp),
        holyKeep: at(world.holyKeep),
        demonKeep: at(world.demonKeep),
        warfield: at(world.warfield),
        gilantre: { arena: at(gilantre.arena), grove: at(gilantre.grove), oak: at(gilantre.oak), reed: at(gilantre.reed) },
        farmMarks: world.farmMarks,
        lands: world.lands.filter((l) => l.kind !== 'falenstine').map(({ x0, z0, tileId, kind, role, banner }) => ({ x0, z0, tileId, kind, role, banner })),
      },
    },
    casindora: { folk: folk.casindora },
    gidra: { folk: folk.gidra },
  };
}
