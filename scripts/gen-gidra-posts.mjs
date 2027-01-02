/**
 * Writes Gidra's packs into server/overworld-posts.js: every region whose name begins with `gid-`.
 *
 * World 1 knows nothing of the land, so this builds the game's world in a headless browser (built-world.mjs) and looks
 * for each pack's ground there: dry, level, clear of trees and walls, off the roads, and well outside every town and
 * camp of friendly folk, so that nobody is set upon at the gate. The camps of the hostile peoples are filled from
 * their own middle. Run it again when the land, the towns or this list change, then
 * `node scripts/gen-roam-spots.mjs wild_gid-`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { GID_SETTLEMENTS } from '../src/data/gidraSettlements.js';
import { GID_GRID, gidToWorld } from '../src/data/gidra.js';
import { HERDS } from '../src/data/cows.js';
import { gidRoadLines } from '../src/world/gidraTownPlan.js';
import { ROOT, withBuiltWorld } from './built-world.mjs';

/** What lives where: [region, country code, u, v, reach in tiles, the pack]. A bear and the demons stand last. */
const WILDS = [
  // Vael's crystal country: cold light, and what feeds on it.
  ['vaelcrown', 'X', 1.72, 1.1, 0.36, 'voidslime voidslime wraith wraith wraith'],
  ['vaeljaw', 'X', 2.35, 2.25, 0.36, 'snowyeti snowyeti voidslime voidslime wraith'],
  ['prismfield', 'X', 2.6, 1.34, 0.34, 'snowyeti snowyeti snowyeti timberwolf timberwolf timberwolf'],
  ['hornroad', 'X', 3.75, 1.5, 0.36, 'timberwolf timberwolf timberwolf voidslime voidslime'],
  // Oru's terraces: slow beasts in the warm pools.
  ['oruwest', 'T', 6.4, 2.35, 0.4, 'slime slime slime boar boar budgedragon'],
  ['orueast', 'T', 7.65, 1.45, 0.38, 'slime slime slime oasiscroc oasiscroc'],
  // Nhyx's basalt: the dark dwarves' ground, with worse below it.
  ['nhyxwest', 'K', 10.59, 1.22, 0.36, 'darkdwarfhunter darkdwarfwarrior voidslime voidslime wraith'],
  ['nhyxnorth', 'K', 11.62, 1.2, 0.36, 'darkdwarfcannoneer darkdwarfwarrior voidslime lesserdemon lesserdemon'],
  ['nhyxsouth', 'K', 10.3, 1.97, 0.36, 'tuskbeetle tuskbeetle voidslime voidslime'],
  // The maple woods.
  ['emberleaf', 'N', 4.6, 3.4, 0.45, 'timberwolf timberwolf timberwolf timberwolf boar boar grizzly'],
  ['ambertarn', 'N', 4.35, 4.55, 0.4, 'timberwolf timberwolf timberwolf boar boar grizzly'],
  ['russetdown', 'N', 5.55, 5.35, 0.36, 'boar boar boar slime slime'],
  // The Jade Pillars.
  ['jadewest', 'Z', 6.6, 3.55, 0.4, 'tiger tiger raptor raptor raptor'],
  ['jadeeast', 'Z', 7.8, 3.3, 0.36, 'tiger tiger tiger raptor raptor'],
  ['jadefoot', 'Z', 6.5, 4.5, 0.38, 'tiger raptor raptor budgedragon'],
  // The cap woods: things that like the dark.
  ['glowdeep', 'U', 10.3, 3.35, 0.42, 'voidslime voidslime voidslime wraith wraith'],
  ['capnorth', 'U', 9.55, 2.75, 0.38, 'darkelfscout darkelfrogue voidslime voidslime wraith'],
  ['capeast', 'U', 10.45, 4.35, 0.4, 'tuskbeetle tuskbeetle tuskbeetle voidslime voidslime'],
  // The heartlands, the gentlest country: where a hunter new to Gidra can find their feet.
  ['heartwest', 'A', 7.55, 5.2, 0.42, 'boar boar boar slime slime slime'],
  ['heartnorth', 'A', 8.55, 4.55, 0.42, 'boar boar slime slime budgedragon'],
  ['heartsouth', 'A', 9.3, 6.45, 0.4, 'boar boar boar slime slime budgedragon'],
  // The rose valleys.
  ['rosewest', 'B', 5.6, 6.55, 0.42, 'boar boar slime slime budgedragon'],
  ['rosemid', 'B', 5.5, 7.5, 0.4, 'boar boar boar slime slime'],
  ['rosesouth', 'B', 7.3, 8.25, 0.34, 'boar boar slime slime tiger'],
  // The sun plains: the great hunters of the grass, and one that hunts them.
  ['sungrass', 'Y', 11.45, 4.45, 0.4, 'raptor raptor raptor tiger tiger'],
  ['lionrange', 'Y', 10.35, 6.3, 0.42, 'tiger tiger tiger raptor raptor'],
  ['sunsouth', 'Y', 11.5, 6.75, 0.44, 'raptor raptor raptor raptor trex'],
  // The bone desert.
  ['ribsands', 'D', 13.25, 3.55, 0.36, 'scorpion scorpion scorpion scorpion sandworm'],
  ['farbones', 'D', 14.25, 3.3, 0.34, 'scorpion scorpion scorpion wraith wraith'],
  ['bonegate', 'D', 13.2, 4.25, 0.34, 'scorpion scorpion scorpion sandworm sandworm'],
  // The moors.
  ['highheath', 'H', 13.59, 7.3, 0.34, 'timberwolf timberwolf timberwolf boar boar'],
  ['lowheath', 'H', 13.55, 7.97, 0.32, 'timberwolf timberwolf timberwolf timberwolf gloamhound'],
  ['talonheath', 'H', 14.09, 6.95, 0.3, 'timberwolf timberwolf boar gloamhound gloamhound'],
  // The coral coast.
  ['coilnorth', 'C', 1.75, 5.5, 0.4, 'raptor raptor pirate pirate'],
  ['coilwest', 'C', 1.5, 7.3, 0.34, 'pirate pirate pirate cursedpirate'],
  ['coilmid', 'C', 3.0, 8.5, 0.4, 'oasiscroc oasiscroc raptor raptor raptor'],
  ['coileast', 'C', 5.35, 8.75, 0.36, 'raptor raptor pirate pirate pirate'],
];
/** Who holds each hostile camp. */
const CAMPS = {
  redmaw: 'orcscout orcscout orcscout orcscout orcwarrior orcwarrior orcwarlock',
  skarn: 'orcscout orcscout orcscout orcwarrior orcwarrior orcwarlock',
  duskveil: 'darkelfscout darkelfscout darkelfrogue darkelfrogue darkelfmage',
  slagpit: 'darkdwarfhunter darkdwarfhunter darkdwarfcannoneer darkdwarfwarrior darkdwarfwarrior',
  stonefist: 'cyclopsbrute cyclopsbrute cyclopshurler cyclopsbrute',
  blackwake: 'pirate pirate pirate pirate cursedpirate',
  drownedmast: 'cursedpirate cursedpirate cursedpirate',
  ashcourt: 'lesserdemon lesserdemon greaterdemon',
};

const at = (u, v) => { const p = gidToWorld(u, v); return Array.isArray(p) ? { x: p[0], z: p[1] } : p; };
const jobs = WILDS.map(([id, code, u, v, reach, pack]) => {
  const got = GID_GRID[Math.floor(v)][Math.floor(u)];
  if (got !== code) console.log(`gid-${id}: stands in ${got}, not ${code}`);
  return { id, ...at(u, v), r0: 0, r1: reach * 144, types: pack.split(' ') };
});
for (const [id, pack] of Object.entries(CAMPS)) {
  const s = GID_SETTLEMENTS.find((q) => q.id === id);
  jobs.push({ id, ...at(s.u, s.v), r0: 3, r1: s.r + 3, camp: true, types: pack.split(' ') });
}
const homes = [
  ...GID_SETTLEMENTS.map((s) => ({ ...at(s.u, s.v), r: s.r + (s.kind === 'hostile' ? 12 : 22) })),
  ...HERDS.map((h) => ({ x: h.pen.cx, z: h.pen.cz, r: 24 })),
];
const origin = at(0, 0);
const roads = gidRoadLines().flatMap((r) => (r.line?.pts || r.pts).map(([x, z]) => [origin.x + x, origin.z + z]));

await withBuiltWorld(4208, async (page) => {
  const found = await page.evaluate(async ({ jobs, homes, roads }) => {
    const { builtWorld } = await import('/scripts/built-world.page.js');
    const { hash2 } = await import('/src/engine/voxel.js');
    const { sampleRoamSpots } = await import('/src/world/roamSpots.js');
    const { world, loadAround, ground } = await builtWorld();
    const all = [];
    /** How far apart two of them stand: packs keep together, bears and demons keep everything at a distance. */
    const LONER = { grizzly: 30, lesserdemon: 18, greaterdemon: 18, trex: 24, sandworm: 18, gloamhound: 14 };
    const BIG = new Set(['trex', 'sandworm', 'gloamhound', 'tuskbeetle', 'oasiscroc', 'greaterdemon', 'cyclopsbrute', 'cyclopshurler']);
    const out = {};
    for (const [j, job] of jobs.entries()) {
      const posts = [];
      let pack = null;
      const kinds = job.types.map((type, i) => ({ type, i })).sort((a, b) => (LONER[b.type] || 0) - (LONER[a.type] || 0) || a.i - b.i);
      for (const { type, i } of kinds) {
        let best = null;
        for (let k = 0; k < 420 && !(best && k > 260); k++) {
          const a = hash2(j * 31 + i, k, 611) * Math.PI * 2;
          const near = pack?.type === type && !LONER[type] && k < 160;
          const d = near ? 7 + hash2(j * 31 + i, k, 617) * 13 : job.r0 + Math.sqrt(hash2(j * 31 + i, k, 613)) * (job.r1 - job.r0);
          const x = Math.round(((near ? pack.x : job.x) + Math.sin(a) * d) * 10) / 10;
          const z = Math.round(((near ? pack.z : job.z) + Math.cos(a) * d) * 10) / 10;
          if (Math.hypot(x - job.x, z - job.z) > job.r1) continue;
          const gap = (o) => Math.max(job.camp ? 4.5 : 7, LONER[type] || 0, LONER[o[0]] || 0);
          if (all.some((o) => Math.hypot(o[1] - x, o[2] - z) < (job.camp && !LONER[type] ? 4.5 : gap(o)))) continue;
          if (!job.camp && (homes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r) || roads.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < 13))) continue;
          loadAround(x, z);
          const g = ground.at(x, z);
          if (!g.ok || g.y < 1.4 || !ground.clear(x, z, BIG.has(type) ? 2.4 : 1.3)) continue;
          if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => { const n = ground.at(x + dx, z + dz); return !n.ok || Math.abs(n.y - g.y) > 0.6; })) continue;
          const roam = sampleRoamSpots({ x, z, y: g.y }, ground).length;
          if (!best || roam > best.roam) best = { x, z, y: Math.round(g.y * 10) / 10, roam };
          if (roam >= 5) break;
        }
        if (!best || best.roam < 3) { console.log(`post: no ground for the ${type} of gid-${job.id}${best ? ` (roams ${best.roam})` : ''}`); if (!best) continue; }
        const post = [type, best.x, best.z, best.y];
        posts[i] = post;
        all.push(post);
        pack = { type, x: best.x, z: best.z };
      }
      out[`gid-${job.id}`] = posts.filter(Boolean);
      console.log(`post: gid-${job.id} ${posts.filter(Boolean).length}/${job.types.length}`);
    }
    return out;
  }, { jobs, homes, roads });
  const file = `${ROOT}/server/overworld-posts.js`;
  const kept = readFileSync(file, 'utf8').split('\n').filter((l) => !l.startsWith('  "gid-'));
  const end = kept.lastIndexOf('};');
  if (!kept[end - 1].endsWith(',')) kept[end - 1] += ',';
  kept.splice(end, 0, ...Object.entries(found).map(([id, posts]) => `  ${JSON.stringify(id)}: ${JSON.stringify(posts)},`));
  writeFileSync(file, kept.join('\n'));
  console.log(`server/overworld-posts.js: ${Object.keys(found).length} regions of Gidra, ${Object.values(found).flat().length} posts`);
});
