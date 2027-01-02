import { jettyFloor } from './casindoraJetty.js';
import * as THREE from 'three';
import { W, buildTerrainMeshes } from './terrain.js';
import { casPlan, genCasTile, farGrid, codeAt, underDeck } from './casindoraTerrain.js';
import { buildTileWater, buildTileRivers, buildTileFalls, buildFarSea, tickCasindoraWater } from './casindoraWater.js';
import { dressCasTile } from './casindoraDress.js';
import { CAS_ORIGIN, CAS_TILE as T, CAS_COLS, CAS_ROWS, CAS_REGION, casindoraPlace } from '../data/casindora.js';
import { CONTINENTS, continentAt } from './continents.js';
import { blendIntoDrawn, drawnCell, drawnData } from './landBlend.js';
import { wearGround } from './wearGround.js';
import { relaxLedges } from './relax.js';
import { bodyOf } from './leafRing.js';

/**
 * Casindora beyond Falenstine's country is built around the hunter as they travel: the tiles within reach are made
 * a slice at a time (ground, water, rivers and falls, then their trees, rocks and buildings), added to the world's
 * lands so walking, heights and colliders work as anywhere else, and dropped again once far behind. Every other
 * tile shows as a low, plain far terrain so the mountains stand on the skyline. Nothing of it is made until the
 * hunter comes near the continent, so the rest of the game loads and runs exactly as before.
 *
 * Gidra is made the same way from its own plan (gidraLand.js): what differs between the two is in the `spec` a stream is
 * given.
 */

/** A tile is built when the hunter is this close to it, and kept until this far. */
const LOAD_R = 190;
const KEEP_R = 320;
/** The continent wakes up when the hunter is this close to its edge. */
const WAKE_R = 700;
/** Time to spend building per frame, in milliseconds. */
const BUDGET = 7;

const inRegion = (cx, cz) => cx >= CAS_REGION[0] && cz >= CAS_REGION[1] && cx < CAS_REGION[2] && cz < CAS_REGION[3];

/** Tiles that hold any land, or touch a tile that does: their coasts can reach out into them. */
function candidateTiles({ cols, rows, origin, codeAt: code, loaded, prefix = '' }) {
  const out = [];
  for (let cz = 0; cz < rows; cz++) {
    for (let cx = 0; cx < cols; cx++) {
      if (loaded(cx, cz)) continue;
      let near = false;
      for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1; b++) if (code(cx + a, cz + b) !== 'S' || loaded(cx + a, cz + b)) near = true;
      if (near) out.push({ cx, cz, key: prefix + cx + ',' + cz, x0: origin.x + cx * T, z0: origin.z + cz * T });
    }
  }
  return out;
}

const rectDist = (t, x, z) => Math.hypot(Math.max(t.x0 - x, 0, x - (t.x0 + T)), Math.max(t.z0 - z, 0, z - (t.z0 + T)));

const FAR_COLORS = {
  M: [0.42, 0.62, 0.3],
  F: [0.24, 0.45, 0.24],
  J: [0.27, 0.52, 0.24],
  H: [0.42, 0.48, 0.3],
  P: [0.55, 0.55, 0.56],
  I: [0.88, 0.92, 0.97],
  V: [0.24, 0.22, 0.24],
  W: [0.66, 0.38, 0.24],
  E: [0.86, 0.76, 0.5],
  C: [0.78, 0.72, 0.5],
  L: [0.4, 0.6, 0.32],
  R: [0.4, 0.6, 0.32],
  S: [0.6, 0.56, 0.4],
  w: [0.18, 0.42, 0.62],
  i: [0.72, 0.84, 0.94],
  k: [0.5, 0.46, 0.44],
};

/** Casindora, as its stream takes it. */
const CASINDORA = {
  id: 'casindora',
  name: 'Casindora',
  /** Names its meshes and its tiles' groups. */
  tag: 'cas',
  origin: CAS_ORIGIN,
  cols: CAS_COLS,
  rows: CAS_ROWS,
  wake: WAKE_R,
  codeAt,
  /** Tiles the world makes at load. */
  loaded: inRegion,
  plan: casPlan,
  tile: genCasTile,
  far: farGrid,
  farColor: (c, h) => (h > 26 && c === 'P' ? FAR_COLORS.P.map((v) => v * 1.55) : FAR_COLORS[c] || FAR_COLORS.M),
  under: underDeck,
  place: casindoraPlace,
  dress: dressCasTile,
  /** What the rest of the game asks of a land. */
  land: (code) => ({ arctic: code === 'I', volcanic: code === 'V', jungle: code === 'J', desert: code === 'E', emberAt: () => 0, chillAt: () => (code === 'I' ? 1 : 0) }),
  // Beside Falenstine's country (drawn at load), a tile's ground shades into the country's at the border.
  blend: (world, land) => blendIntoDrawn(land, (x, z) => falenstineLandAt(world, x, z)),
};

export class CasindoraStream {
  constructor(world, spec = CASINDORA) {
    this.world = world;
    this.spec = spec;
    this.group = new THREE.Group();
    this.group.name = spec.id;
    world.group.add(this.group);
    this.candidates = candidateTiles(spec);
    this.byKey = new Map(this.candidates.map((t) => [t.key, t]));
    this.tiles = new Map();
    this.job = null;
    this.failed = new Set();
    this.awake = false;
    this.farMeshes = new Map();
    this.farQueue = null;
    this.placeT = 0;
    this.lastPlace = null;
    this.lastZone = null;
    this.bridgeList = [];
    /** The jetties of the tiles that are in (casindoraJetty.js): walkable planks over the water. */
    this.jetties = [];
  }

  /** Continent bounds in world units. */
  get bounds() {
    const { origin, cols, rows } = this.spec;
    return { x0: origin.x, z0: origin.z, x1: origin.x + cols * T, z1: origin.z + rows * T };
  }

  near(x, z, r) {
    const b = this.bounds;
    return x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r;
  }

  /** The deck of a bridge or a jetty under (x, z), or null. */
  floorAt(x, z) {
    if (!this.awake) return null;
    if (this.jetties.length) {
      const planks = jettyFloor(this.jetties, x, z);
      if (planks != null) return planks;
    }
    const X = x - this.spec.origin.x;
    const Z = z - this.spec.origin.z;
    for (const b of this.bridgeList) {
      const ox = X - b.x;
      const oz = Z - b.z;
      if (Math.abs(ox) > b.reach || Math.abs(oz) > b.reach) continue;
      const along = ox * b.dx + oz * b.dz;
      const across = -ox * b.dz + oz * b.dx;
      if (Math.abs(along) <= b.span / 2 && Math.abs(across) <= b.width) return b.deck;
    }
    return null;
  }

  /** Called every frame with the hunter's position. */
  update(game, dt, t) {
    const P = game.player?.pos;
    if (!P) return;
    this.game = game;
    tickCasindoraWater(t, game.world.waterMat?.uniforms?.uLight?.value ?? 1);
    // Folk waiting to be made (see casindoraDress.js): one a frame, so a town full of people does not hitch.
    const folk = game.world.casFolkQueue;
    if (folk?.length) {
      const job = folk.shift();
      try {
        job(game);
      } catch (e) {
        console.error('casindora folk', e);
      }
    }
    for (const tile of this.tiles.values()) tile.falls?.userData.tick?.(t);
    if (this.world.realm !== 'over') return;
    // Gidra and the two southern continents are out of sight of each other: each side's far country is hidden from the other.
    const home = continentAt(P.x, P.z);
    const sight = (home === 'gidra') === (this.spec.id === 'gidra');
    this.group.visible = sight;
    // Its tiles shade into the country made at load at the border, so they wait until that is there.
    if (!sight || !this.near(P.x, P.z, this.spec.wake) || (this.world.raised && !this.world.raised.has(this.spec.id))) {
      if (this.awake) this.sleep();
      return;
    }
    if (!this.awake) {
      this.wake();
      return;
    }
    const start = performance.now();
    // Drop what is far behind.
    for (const [key, tile] of this.tiles) if (rectDist(tile.info, P.x, P.z) > KEEP_R) this.unload(key);
    // Build: the tile underfoot first, then the nearest wanted. A hunter who has just arrived stands on nothing until it is
    // there, so it is given most of a frame.
    const here = this.spec.hurry ? this.spec.prefix + Math.floor((P.x - this.spec.origin.x) / T) + ',' + Math.floor((P.z - this.spec.origin.z) / T) : null;
    const budget = here && this.byKey.has(here) && !this.tiles.has(here) && !this.failed.has(here) ? 60 : BUDGET;
    while (performance.now() - start < budget) {
      if (!this.job) {
        let best = null;
        let bestD = LOAD_R;
        for (const info of this.candidates) {
          if (this.tiles.has(info.key) || this.failed.has(info.key)) continue;
          const d = rectDist(info, P.x, P.z);
          if (d < bestD || (d === 0 && !best)) {
            best = info;
            bestD = d;
          }
        }
        if (!best) break;
        this.job = { info: best, it: this.startJob(best) };
      }
      let r;
      try {
        r = this.job.it.next();
      } catch (e) {
        // A tile that fails to build is skipped, never retried in a loop.
        console.error(this.spec.id + ' tile', this.job.info.key, e);
        this.failed.add(this.job.info.key);
        r = { done: true };
      }
      if (r.done) this.job = null;
    }
    // The far view, a few tiles a frame once the near ground is in hand.
    if (!this.job && this.farQueue?.length) {
      const t0 = performance.now();
      while (this.farQueue.length && performance.now() - t0 < 3) this.buildFar(this.farQueue.shift());
    }
    // Place names on the HUD.
    this.placeT -= dt;
    if (this.placeT <= 0) {
      this.placeT = 0.5;
      const land = this.world.landAt(P.x, P.z);
      const name = land?.kind === this.spec.id ? this.spec.place(P.x, P.z, land.banner?.[1]) : null;
      if (name && name !== this.lastPlace) {
        const was = this.lastPlace;
        this.lastPlace = name;
        game.hud?.setArea?.(name);
        if (was && name !== land.banner?.[1]) game.hud?.banner?.(this.spec.name, name, 2200);
      } else if (!name) this.lastPlace = null;
      // Crossing onto another tile puts that tile's own name up (main.js updateZone); inside a place, its name comes back.
      else if (game.zone !== this.lastZone) game.hud?.setArea?.(name);
      this.lastZone = game.zone;
    }
  }

  wake() {
    this.awake = true;
    const plan = this.spec.plan();
    this.plan = plan;
    this.bridgeList = plan.bridges.map((b) => ({ ...b, reach: b.span / 2 + b.width + 1 }));
    if (this.world.waterMat && !this.farSea) {
      this.farSea = buildFarSea(this.world.waterMat, this.spec);
      this.group.add(this.farSea);
    }
    this.farQueue = this.candidates.filter((c) => !this.farMeshes.has(c.key));
  }

  /** Far from the continent: give every built tile back, keep only the far view. */
  sleep() {
    for (const key of [...this.tiles.keys()]) this.unload(key);
    this.job = null;
    this.awake = false;
  }

  buildFar(info) {
    const g = this.spec.far(info.cx, info.cz, 8);
    const n = g.n;
    const pos = [];
    const col = [];
    const idx = [];
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        const h = g.H[z * n + x];
        pos.push(info.x0 + x * g.step, Math.max(h, -1.5) - 0.15, info.z0 + z * g.step);
        const c = this.spec.farColor(g.code[z * n + x], h);
        const shade = Math.min(1.25, 0.82 + h * 0.012);
        col.push(Math.min(1, c[0] * shade), Math.min(1, c[1] * shade), Math.min(1, c[2] * shade));
      }
    }
    for (let z = 0; z < n - 1; z++)
      for (let x = 0; x < n - 1; x++) {
        const a = z * n + x;
        idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, (this.farMat ||= new THREE.MeshLambertMaterial({ vertexColors: true })));
    mesh.name = `${this.spec.tag}-far`;
    mesh.visible = !this.tiles.has(info.key);
    this.farMeshes.set(info.key, mesh);
    this.group.add(mesh);
  }

  *startJob(info) {
    const world = this.world;
    const { spec } = this;
    const tileDef = CONTINENTS.find((c) => c.id === spec.id).at(info.cx, info.cz);
    // 1. The ground, a few rows a frame.
    const gen = spec.tile(info.cx, info.cz, 16);
    let r = gen.next();
    while (!r.done) {
      yield;
      r = gen.next();
    }
    const data = r.value;
    yield;
    const code = spec.codeAt(info.cx, info.cz);
    const land = {
      role: 'ring',
      kind: spec.id,
      x0: info.x0,
      z0: info.z0,
      data,
      tileId: tileDef.id,
      banner: [spec.name, tileDef.name],
      shade: 0,
      rim: {},
      silverrun: false,
      ...spec.land(code, info),
      detailBiome: null,
      cas: info,
    };
    spec.blend?.(world, land);
    // 2. The terrain mesh, reading the next tile's ground at the edges where it is built.
    const group = new THREE.Group();
    group.name = `${spec.tag}-${info.key}`;
    land.shift = relaxLedges(data, { ox: info.x0, oz: info.z0, smooth: data.smooth });
    yield;
    const terrain = buildTerrainMeshes(drawnData(land), world.mats.terrain, {
      ox: info.x0,
      oz: info.z0,
      smooth: data.smooth,
      shift: land.shift,
      beyond: (x, z) => drawnCell(world.lands, info.x0 + x, info.z0 + z) || data.beyond(x, z),
      under: (x, z) => spec.under(info.cx * T + x, info.cz * T + z),
      outside: (x, z) => {
        const k = x + ',' + z;
        if (data.ring.has(k)) return data.ring.get(k);
        const other = world.landAt(info.x0 + x, info.z0 + z);
        if (other?.data) return other.data.H[(Math.floor(info.z0 + z) - other.z0) * W + (Math.floor(info.x0 + x) - other.x0)];
        return null;
      },
    });
    land.shoreAt = terrain.userData.shoreAt;
    group.add(terrain);
    yield;
    // 3. Water: the sea and lakes, the rivers and the falls.
    const water = buildTileWater(data, info.cx, info.cz, world.waterMat, land.shift, spec);
    if (water) group.add(water);
    const rivers = buildTileRivers(this.plan, info.cx, info.cz, spec);
    if (rivers) group.add(rivers);
    const falls = buildTileFalls(this.plan, info.cx, info.cz, spec);
    if (falls) group.add(falls);
    yield;
    // 4. Dressing: trees, rocks, plants, buildings. Props go through the world's own placer into this tile's buckets.
    const tile = { info, land, group, falls, colliders: [], trees: [], buckets: new Map(), def: tileDef, code };
    const ctx = this.dressContext(tile);
    const dress = spec.dress(world, tile, data, ctx, this.plan);
    if (dress && typeof dress.next === 'function') {
      let d = dress.next();
      while (!d.done) {
        yield;
        d = dress.next();
      }
    }
    this.flush(tile);
    yield;
    // 5. Into the world.
    world.lands.push(land);
    this.group.add(group);
    this.tiles.set(info.key, tile);
    this.farSea?.userData.under(info.cx, info.cz, true);
    const far = this.farMeshes.get(info.key);
    if (far) far.visible = false;
    this.paintMap(tile);
    // What needs the tile in the world first (folk standing on it).
    for (const fn of tile.after || []) {
      try {
        fn(this.game);
      } catch (e) {
        console.error(spec.id + ' tile after', info.key, e);
      }
    }
  }

  /** Placing props and colliders for one tile, so they can all be taken back out when it goes. */
  dressContext(tile) {
    const world = this.world;
    return {
      place: (parts, x, y, z, rot = 0, scale = 1, opts = {}) => {
        const keep = world.instances;
        world.instances = tile.buckets;
        const before = world.worldTrees?.list.length ?? 0;
        try {
          // Fire meshes must leave with the tile, just like its instanced props.
          world.place(parts, x, y, z, rot, scale, parts.woodFireScale ? { ...opts, fireParent: tile.group } : opts);
        } finally {
          world.instances = keep;
        }
        const trees = world.worldTrees;
        if (trees && trees.list.length > before) for (let i = before; i < trees.list.length; i++) tile.trees.push(trees.list[i]);
      },
      circle: (x, z, r) => {
        const c = { type: 'c', x, z, r };
        world.addCollider(c);
        tile.colliders.push(c);
      },
      box: (x, z, hw, hd) => {
        const c = { type: 'b', x, z, hw, hd };
        world.addCollider(c);
        tile.colliders.push(c);
      },
      add: (obj) => tile.group.add(obj),
      deck: (jetty) => {
        this.jetties.push(jetty);
        (tile.jetties ||= []).push(jetty);
        world.lightSpots?.push(...jetty.lights);
      },
    };
  }

  /** The tile's prop buckets become instanced meshes in its own group. */
  flush(tile) {
    const world = this.world;
    for (const b of tile.buckets.values()) {
      const mat = b.kind === 'solid' ? world.mats.solid : b.kind === 'cover' ? world.mats.cover : world.mats[b.kind];
      if (!mat || !b.matrices.length) continue;
      const mesh = new THREE.InstancedMesh(bodyOf(b.geo), mat, b.matrices.length);
      for (let i = 0; i < b.matrices.length; i++) mesh.setMatrixAt(i, b.matrices[i]);
      wearGround(mesh, b.geo, world.lands);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = b.kind === 'solid';
      mesh.receiveShadow = b.kind === 'solid' || b.kind === 'cover';
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      mesh.userData.casProps = true;
      b.mesh = mesh;
      tile.group.add(mesh);
      world.copies?.add(mesh);
      world.leafRing?.add(mesh, b.geo);
    }
  }

  unload(key) {
    const tile = this.tiles.get(key);
    if (!tile) return;
    const world = this.world;
    this.tiles.delete(key);
    this.farSea?.userData.under(tile.info.cx, tile.info.cz, false);
    const i = world.lands.indexOf(tile.land);
    if (i >= 0) world.lands.splice(i, 1);
    if (tile.jetties) {
      this.jetties = this.jetties.filter((j) => !tile.jetties.includes(j));
      const out = new Set(tile.jetties.flatMap((j) => j.lights));
      if (world.lightSpots) world.lightSpots = world.lightSpots.filter((l) => !out.has(l));
    }
    // Colliders out of their buckets.
    if (tile.colliders.length) {
      const dead = new Set(tile.colliders);
      for (const c of tile.colliders) {
        const x0 = c.type === 'c' ? c.x - c.r : c.x - c.hw;
        const x1 = c.type === 'c' ? c.x + c.r : c.x + c.hw;
        const z0 = c.type === 'c' ? c.z - c.r : c.z - c.hd;
        const z1 = c.type === 'c' ? c.z + c.r : c.z + c.hd;
        for (let bz = Math.floor(z0 / 4); bz <= Math.floor(z1 / 4); bz++)
          for (let bx = Math.floor(x0 / 4); bx <= Math.floor(x1 / 4); bx++) {
            const k = bx + ',' + bz;
            const list = world.buckets.get(k);
            if (list) world.buckets.set(k, list.filter((o) => !dead.has(o)));
          }
      }
    }
    // Its trees can no longer be felled.
    const trees = world.worldTrees;
    if (trees && tile.trees.length) {
      const gone = new Set(tile.trees);
      trees.list = trees.list.filter((n) => !gone.has(n));
      for (const n of tile.trees) {
        trees.byId.delete(n.id);
        trees.active?.delete?.(n);
      }
      for (const [k, cell] of trees.grid) if (cell.some((n) => gone.has(n))) trees.grid.set(k, cell.filter((n) => !gone.has(n)));
    }
    const own = new Set(tile.group.children);
    // The leaves of a mesh hang under it.
    world.copies?.drop((m) => own.has(m) || own.has(m.parent));
    world.leafRing?.drop((m) => own.has(m));
    tile.group.removeFromParent();
    tile.group.traverse((o) => {
      // The plan of this tile's ground goes with it; the ground sheets are shared and stay.
      o.userData.ground?.dispose();
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh || o.isPoints) {
        if (!o.userData.sharedGeo) o.geometry?.dispose();
      }
    });
    const far = this.farMeshes.get(key);
    if (far) far.visible = true;
  }

  /** Paint a built tile onto the minimap and the world map. */
  paintMap(tile) {
    const world = this.world;
    if (!world.paintLandCanvas) return;
    const canvas = world.paintLandCanvas(drawnData(tile.land));
    if (world.tileCanvas) world.tileCanvas[tile.land.tileId] = canvas;
    (world.casMapTiles ||= new Map()).set(tile.land.tileId, { x0: tile.info.x0, z0: tile.info.z0 });
    const map = world.minimapCanvas;
    const o = world.minimapOrigin;
    const px = world.minimapScale;
    if (!map || !o || !px) return;
    const ctx = map.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, (tile.info.x0 - o.x) * px, (tile.info.z0 - o.z) * px, W * px, W * px);
  }

  /** Where on the continent (tile units), for debugging and tests. */
  where(x, z) {
    return { u: (x - this.spec.origin.x) / T, v: (z - this.spec.origin.z) / T };
  }
}

/** Falenstine's country land with its corner at (x, z), if there is one: the lands Casindora tiles blend into. */
export function falenstineLandAt(world, x, z) {
  return world.lands?.find((l) => l.kind === 'falenstine' && l.x0 === x && l.z0 === z) || null;
}
