import * as THREE from 'three';
import { buildBlackrockDelve } from './blackrockDelve.js';
import { buildCastleSangrave } from './castleSangrave.js';
import { buildEmberdeep } from './emberdeep.js';
import { buildHellmaw } from './hellmaw.js';
import { buildHollowmere } from './hollowmere.js';
import { buildLoomdeep } from './loomdeep.js';
import { buildRimewake } from './rimewake.js';
import { buildDryCistern } from './dryCistern.js';
import { buildCarnival } from './carnival.js';
import { buildBoneChoir } from './boneChoir.js';
import { buildJadeCourt } from './jadeCourt.js';
import { buildPrismVault } from './prismVault.js';
import { buildSquibworks } from './squibworks.js';
import { buildStorybook } from './storybook.js';
import { buildUndercap } from './undercap.js';
import { buildRiddleTomb } from './riddleTomb.js';
import { buildStarfallOrrery } from './starfallOrrery.js';
import { buildTitanFold } from './titanFold.js';
import { hash3 } from '../engine/voxel.js';
import { placeRuneGate } from './runeGate.js';
import { buildOreRock } from './oreRocks.js';
import { CAS_DENS, planDen, denNoise, denPosts, deepMineOres } from '../data/casindoraDens.js';
import { poolSheet } from './denCraft.js';
import { CAVERNS } from './cavernLand.js';
import { dressCavern } from './cavernDen.js';
import { worldSeconds } from './worldClock.js';

/**
 * The client side of Casindora's three underground instances (src/data/casindoraDens.js): the Durnhal Deeps, the
 * Falenstine Sewers and the Copperhold Deep Mine. Each is a den like the others (see src/world/cave.js for how a
 * hunter walks in and out): its own small map far off the open world. The ground plan is worked out the first
 * time something asks about the den's ground; the meshes, props and lights are built the first time a hunter goes
 * in, so the dens cost nothing at load. The Deep Mine's ore rocks are real gathering nodes, the same ids as the
 * World 1 server's.
 */

const WATER = { 1: 'lake', 2: 'lava', 3: 'channel', 4: 'pool' };
/** How far under the floor what fills a hole in it lies, its bed and its face, where that is not lava. */
const DEPTHS = { stars: [3.4, 2.4], prism: [3.4, 2.4], clouds: [3.4, 2.2], blood: [1.8, 0.6] };
/** What lies under a den at one height, whatever the floor over it does. */
const LEVEL = { prism: true, clouds: true };
/** ... and its colour on the map. */
const ON_MAP = { stars: [24, 30, 84], prism: [40, 28, 84], clouds: [170, 186, 196], blood: [132, 14, 30], tide: [44, 150, 156], gore: [170, 24, 36], ichor: [226, 158, 40], ink: [34, 40, 96], midnight: [92, 30, 78] };
/** How far down the rock goes where a floor has none: past the light, so that its bottom is never seen. */
const DROP = 20;

/**
 * Build the den object for one of CAS_DENS. The three open caverns are dressed by src/world/cavernDen.js.
 *
 * `extra` lets a den dress itself beyond the kinds of cavern known there (src/world/blackrockDelve.js):
 *   room(room, tools)                          dresses a cavern whose `dressed` is not one of those kinds
 *   tunnel({ cx, cz, ux, uz, hw, s, rot }, tools)  dresses one station along a tunnel
 *   hewn                                       true where the caverns are cut halls: no stalagmites at the walls
 *
 * or builds all of it itself, water and way out aside (src/world/wardedDen.js):
 *   rise({ x, z, base, cavern })               how high the rock stands at a wall cell, `base` the floor nearest it
 *   stood(kind, x, z)                          how far something built on the floor (`def.blocks`) raises the ground there
 *   build(ground)                              the land and everything on it
 */
export function buildCasDen(world, def, extra = null) {
  const W = def.w;
  const D = def.d;
  const OX = def.ox;
  const OZ = def.oz;
  const group = new THREE.Group();
  group.name = `cas-den-${def.kind}`;
  group.visible = false;
  const lights = [];
  let H = null;
  let P = null;
  let near = null;
  let minimap = null;
  /** The floor that the depth of a hole at cell i is measured from. */
  let lowest = null;
  const over = (i) => (LEVEL[def.fluid] ? (lowest ??= P.floor.reduce((m, f, k) => (P.wet[k] === 2 ? Math.min(m, f) : m), Infinity)) : P.floor[i]);

  /** Heights of every cell: floors, sunk water and lava beds, and the cave walls rising round them. */
  function ensureGround() {
    if (H) return;
    P = planDen(def);
    H = new Float32Array(W * D);
    // Nearest floor level and distance to it, for every wall cell (two-pass chamfer).
    near = new Float32Array(W * D).fill(-1);
    const dist = new Float32Array(W * D).fill(1e9);
    for (let i = 0; i < W * D; i++) {
      if (P.floor[i] >= 0) {
        near[i] = P.floor[i];
        dist[i] = 0;
      }
    }
    const relax = (i, j, step) => {
      if (dist[j] + step < dist[i]) {
        dist[i] = dist[j] + step;
        near[i] = near[j];
      }
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const i = z * W + x;
        if (x > 0) relax(i, i - 1, 1);
        if (z > 0) relax(i, i - W, 1);
        if (x > 0 && z > 0) relax(i, i - W - 1, 1.41);
        if (x < W - 1 && z > 0) relax(i, i - W + 1, 1.41);
      }
      for (let z = D - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) {
        const i = z * W + x;
        if (x < W - 1) relax(i, i + 1, 1);
        if (z < D - 1) relax(i, i + W, 1);
        if (x < W - 1 && z < D - 1) relax(i, i + W + 1, 1.41);
        if (x > 0 && z < D - 1) relax(i, i + W - 1, 1.41);
      }
    }
    const sewer = def.theme === 'sewer';
    const cavern = (x, z) => x >= 0 && z >= 0 && x < W && z < D && P.floor[z * W + x] >= 0;
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const f = P.floor[i];
        const n = denNoise(x * 0.3, z * 0.3, 21);
        const wet = P.wet[i];
        if (f >= 0 && P.open[i]) H[i] = wet === 3 ? f - 0.4 : f + (sewer ? 0 : (n - 0.5) * 0.08);
        else if (f >= 0 && wet === 1) H[i] = f - 1.4 - n * 0.6;
        else if (f >= 0 && wet === 2) H[i] = over(i) - (DEPTHS[def.fluid]?.[0] ?? 0.9);
        else if (f >= 0 && wet === 4) H[i] = f - 1.6;
        else if (f >= 0 && wet === 5) H[i] = f - DROP;
        // Something built stands here, on the floor.
        else if (P.block?.[i]) H[i] = f + (extra?.stood?.(def.blockKinds[P.block[i] - 1], x, z) ?? 0);
        else {
          const base = near[i] < 0 ? 2 : near[i];
          H[i] = (extra?.rise ?? CAVERNS[def.kind].rise)({ x, z, base, cavern });
        }
      }
    }
  }

  function sample(x, z) {
    ensureGround();
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 2 + def.wall;
    return H[lz * W + lx];
  }

  /* ------------------------------------------------------------ the meshes, built on first entry ------------------------------------------------------------ */

  const time = { value: 0 };
  let built = false;
  let dressed = null;
  function build() {
    if (built) return;
    built = true;
    ensureGround();
    for (const set of standing) set();
    if (extra?.build) {
      buildFluids();
      extra.build({ group, lights, sample, P, H, near });
      wayOut();
      return;
    }
    buildFluids();
    dressed = dressCavern({ world, def, group, lights, P, H, near, sample, taken, extra, time });
    dressed.finish();
    wayOut();
  }

  /** The way out is a rune gate across the end of the first tunnel. Walk into its opening to leave. */
  function wayOut() {
    const g = def.gate;
    placeRuneGate(world, { name: `${def.kind}-den-gate`, parent: group, x: OX + g.x, z: OZ + g.z, y: sample(OX + g.x, OZ + g.z - 2), yaw: Math.PI, collide: false });
    for (const lx of [-3.3, 3.3]) world.circle(OX + g.x + lx, OZ + g.z, 0.9);
  }

  /** Lake and cistern water, lava, and the sewer's sludge: a sheet over each kind of wet cell, moving on World 1's clock. */
  function buildFluids() {
    const cells = {};
    // Where the banks are eased, what fills a pool runs on under them.
    const eased = !extra?.build;
    const shoreOf = (i) => (P.floor[i] < 0 ? 0 : [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W].reduce((k, o) => k || P.wet[i + o] || 0, 0));
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const wet = P.wet[i] || (eased ? shoreOf(i) : 0);
        if (!wet || wet === 5) continue;
        const f = P.floor[i];
        (cells[WATER[wet]] ||= []).push({ under: !P.wet[i], x: OX + x, y: wet === 2 ? over(i) - (DEPTHS[def.fluid]?.[1] ?? 0.45) : wet === 3 ? f - 0.12 : f - 0.35, z: OZ + z });
      }
    }
    for (const [k, list] of Object.entries(cells)) {
      const hub = def.hub ? [OX + def.hub.x, OZ + def.hub.z] : undefined;
      const sheet = poolSheet(list, k === 'lava' ? def.fluid ?? 'lava' : k === 'pool' ? def.pool ?? 'water' : k === 'channel' ? 'sludge' : def.lake ?? 'water', time, `${def.kind}-${k}`, hub);
      sheet.onBeforeRender = () => {
        time.value = worldSeconds() % 4096;
      };
      group.add(sheet);
    }
  }

  /* ------------------------------------------------------------ the Deep Mine's ore ------------------------------------------------------------ */

  const nodes = [];
  /** Sets each ore rock in its place: done when the mine is built, so only its whereabouts are known before that. */
  const standing = [];
  /** What stands on the floor already, in cells: { x, z, r }. */
  const taken = [];
  function buildOres() {
    if (def.kind !== CAS_DENS.mine.kind || nodes.length) return;
    const solidMat = (p) => (p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window);
    const toGroup = (g, parts) => {
      for (const p of parts) g.add(new THREE.Mesh(p.geo, solidMat(p)));
    };
    for (const o of deepMineOres()) {
      const full = new THREE.Group();
      const dead = new THREE.Group();
      const root = new THREE.Group();
      root.position.set(o.x, 0, o.z);
      root.rotation.y = hash3(o.i, 1, 2, 77) * Math.PI * 2;
      dead.visible = false;
      root.add(full, dead);
      group.add(root);
      standing.push(() => {
        toGroup(full, buildOreRock(o.type, 3 + o.i * 2, false));
        toGroup(dead, buildOreRock(o.type, 3 + o.i * 2, true));
        root.position.y = sample(o.x, o.z);
        world.circle(o.x, o.z, 0.78);
      });
      const inward = Math.atan2(o.cz - o.z, o.cx - o.x);
      nodes.push({
        id: `${o.type}${o.i}`,
        serverId: `ore_${o.type}_${o.i}`,
        type: o.type,
        home: o.type,
        seed: 3 + o.i * 2,
        shadow: false,
        x: o.x,
        z: o.z,
        get y() {
          return sample(o.x, o.z);
        },
        standX: o.x + Math.cos(inward) * 1.45,
        standZ: o.z + Math.sin(inward) * 1.45,
        root,
        full,
        dead,
        ready: true,
        respawnT: 0,
        pop: 0,
        den: def.kind,
      });
      taken.push({ x: o.x - OX, z: o.z - OZ, r: 1.6 });
    }
    world.rockNodes = [...(world.rockNodes || []), ...nodes];
  }

  function paintMap() {
    if (typeof document === 'undefined') return null;
    ensureGround();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = D;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, D);
    for (let i = 0; i < W * D; i++) {
      const wet = P.wet[i];
      let rgb = [34, 32, 40];
      if (wet === 1 || wet === 4) rgb = ON_MAP[wet === 1 ? def.lake ?? def.pool : def.pool] ?? [40, 90, 130];
      else if (wet === 2) rgb = ON_MAP[def.fluid] ?? [230, 100, 30];
      else if (wet === 5) rgb = [8, 6, 12];
      else if (wet === 3) rgb = [90, 110, 60];
      else if (def.theme === 'sewer' && def.rooms[P.room[i] - 1]?.id === 'sump') rgb = [151, 111, 64];
      else if (P.block?.[i]) rgb = [74, 72, 82];
      else if (P.deck?.[i]) rgb = [158, 146, 124];
      else if (P.open[i]) rgb = def.theme === 'mine' ? [150, 126, 100] : def.theme === 'sewer' ? [140, 136, 128] : [120, 124, 136];
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (def.kind === CAS_DENS.mine.kind) {
      ctx.fillStyle = '#ffd04a';
      for (const o of deepMineOres()) ctx.fillRect(o.x - OX - 1, o.z - OZ - 1, 2, 2);
    }
    return c;
  }

  const outer = def.outer;
  return {
    kind: def.kind,
    name: def.name,
    banner: def.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintMap());
    },
    lights,
    spawn: { x: OX + def.spawn.x, z: OZ + def.spawn.z },
    exitZ: OZ + def.gate.z,
    gateX: OX + def.gate.x,
    outside: { x: outer.landing.x, y: 0, z: outer.landing.z },
    outerGate: outer.gate,
    area: def.area,
    areaBanner: def.areaBanner,
    hint: def.hint,
    enterNote: def.enterNote,
    posts: denPosts(def),
    rooms: def.rooms.map((r) => ({ name: r.name, x: OX + r.x, z: OZ + r.z, r: r.r })),
    oreNodes: nodes,
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    /** Build the meshes and props: the first time a hunter goes in. */
    prepare() {
      build();
    },
    /** The mine's ore nodes are registered at once, without their rocks, so World 1's node states reach them before anyone goes down. */
    registerNodes() {
      buildOres();
    },
    /** The light of the cavern a hunter is in, and only what is in sight of them drawn. A den that builds itself has its own. */
    update(dt, at, game) {
      dressed?.update(dt, at, game);
    },
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      ensureGround();
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return P.open[lz * W + lx] === 1;
    },
    /** The cavern a position is in, for the HUD. */
    roomAt(x, z) {
      ensureGround();
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return null;
      const k = P.room[lz * W + lx];
      return k ? def.rooms[k - 1].name : null;
    },
  };
}

/** All of them, in the order the world lists them. */
export function buildCasindoraDens(world) {
  return {
    deeps: buildCasDen(world, CAS_DENS.deeps),
    sewers: buildCasDen(world, CAS_DENS.sewers),
    mine: buildCasDen(world, CAS_DENS.mine),
    blackrock: buildBlackrockDelve(world, buildCasDen),
    titanfold: buildTitanFold(world, buildCasDen),
    emberdeep: buildEmberdeep(world, buildCasDen),
    hellmaw: buildHellmaw(world, buildCasDen),
    riddletomb: buildRiddleTomb(world, buildCasDen),
    orrery: buildStarfallOrrery(world, buildCasDen),
    sangrave: buildCastleSangrave(world, buildCasDen),
    hollowmere: buildHollowmere(world, buildCasDen),
    loomdeep: buildLoomdeep(world, buildCasDen),
    rimewake: buildRimewake(world, buildCasDen),
    drycistern: buildDryCistern(world, buildCasDen),
    undercap: buildUndercap(world, buildCasDen),
    squibworks: buildSquibworks(world, buildCasDen),
    carnival: buildCarnival(world, buildCasDen),
    storybook: buildStorybook(world, buildCasDen),
    // And Gidra's three raids (src/data/gidraDens.js).
    prismvault: buildPrismVault(world, buildCasDen),
    jadecourt: buildJadeCourt(world, buildCasDen),
    bonechoir: buildBoneChoir(world, buildCasDen),
  };
}
