import * as THREE from 'three';
import { coveWardStep } from '../data/pirateCove.js';
import { roomSpan, tunnelLine } from '../data/casindoraDens.js';
import { noise, vnoise } from '../data/denPlans.js';
import { buildTerrainMeshes } from './terrain.js';
import { archLine, stepAside } from './denSight.js';
import { worldSeconds } from './worldClock.js';
import {
  DEN_LAND, fireField, haloField, lampField, moodBlend, moteField, paintStone, propYard, reachOf, shelvesAt, skinGeometry, skinMesh,
  spacing, wallSpots, wayDist,
} from './denCraft.js';

/** The rock is cut in shelves this high: more than the metre under which the land's mesh rounds a step into a ramp. */
const SHELF = 1.25;
/** How far the lowest rock stands over the floor beside it. */
const LIP = 2.6;

/**
 * A Casindora den of three warded halls and a boss's hall (the layout of the Blackrock Delve): the Titan's Fold
 * (src/world/titanFold.js) and the Emberdeep (src/world/emberdeep.js). The floor plan, the water and lava and the way
 * in and out are src/world/casindoraDens.js's; this raises the rest, the first time a hunter goes in:
 *
 *   the rock    cut in shelves, low on the camera's side of a floor and climbing beyond it
 *   the halls   dressed by the den's own `dress`, their lamps laid into the stone, a skin of markings over it all
 *   the wards   something across the way out of each hall, shut while any of that hall's defenders stands
 *
 * All of it comes from fixed seeds, and what moves runs on World 1's clock: it is the same on every screen.
 *
 * `cfg`:
 *   def, kit            the den (CAS_DENS) and its denKit (src/data/areaBoss.js)
 *   mood, moodBoss      the light in the halls and in the last one
 *   kindMoods           the light of its rooms by what they are `dressed` as, for a den whose rooms are each their own
 *   dress(h)            sets everything out; `h` is made in `raise` below
 *   walls(h, spot)      what stands out of the rock at one wall cell beside the floor, `spot.kind` what that floor is dressed as
 *   paint(cell)         -> { tile, rgb, gain }: the stone of one cell, rgb in linear light. The cell: { x, z, open, foot,
 *                       wet, kind, up, way, n, patch }, and in a den with things built on its floor `block` (which kind
 *                       of thing, or null), `deck` (on a way over a drop) and `brink` (beside one)
 *   skin                { body, uniforms, head }: what the den draws over its stone (see skinMesh)
 *   land(ground)        in place of `paint` and `skin`, for a den whose ground and walls are meshes of its own: gives those
 *                       meshes. `ground`: { H, P, near, time, lampAt }: the heights of the cells, the plan, the floor nearest
 *                       each, World 1's clock, and the light that falls at (x, z)
 *   ward(h, w, y)       -> { eye?, arch?, top?, set(shut 0..1, seconds) }: what shuts one way, `w.mouth` metres down it
 *                       from its hall; `arch`, `top` metres high, hides when it is in the camera's way
 *   seat                { x, z, hw, hd }, local cells: the shared decor keeps off it
 *   words               { opens, again(name), held(name, left) }
 *   color, dust, light  the ward's light, the dust as it opens, the lamp by each ward
 *   fire                { ramp, color, spark }: what colour its fires burn, if not the common orange
 *   rise                (cell, base) -> how high the rock stands there, for a den whose halls are cut and not caves
 *   stood(kind, x, z)   how far something built on the floor raises the ground it stands on (a hedge, a wall), if at all
 *   moods               { room id: mood }: rooms with a light of their own, met as a hunter comes up to them
 *   tick(seconds, at, game)  what turns, swings or drips, every frame the den is on screen, on World 1's clock
 */
export function buildWardedDen(world, buildCasDen, cfg) {
  const V = cfg.def;
  const K = cfg.kit;
  const { w: W, d: D, ox: OX, oz: OZ } = V;
  const time = { value: 0 };
  const roomOf = Object.fromEntries(V.rooms.map((r) => [r.id, r]));
  const boss = roomOf[V.posts[V.posts.length - 1][1]];
  const behind = V.rooms[V.rooms.length - 1];
  /** The lines hunters walk: down every tunnel, from the middle of one room to the middle of the next by its bends, and over every bridge. */
  const ways = V.tunnels.map((t) => tunnelLine(V, t)).concat((V.bridges || []).map(([, ...pts]) => pts));
  /** How far across a room is, its corners and all. */
  const breadth = (r) => (r.box ? Math.hypot(...r.box) : r.r);
  const way = (x, z) => ways.reduce((d, line) => Math.min(d, wayDist(line, x, z)), Infinity);
  let sights = [];
  let wards = [];
  let yard = null;

  /** Round the last hall and the water behind it the rock climbs to the roof; elsewhere it keeps low on the camera's side. */
  const rise = ({ x, z, base, cavern }) => {
    if (cfg.rise) return cfg.rise({ x, z, cavern, base }, base + LIP, SHELF);
    const out = Math.min(Math.hypot(x + 0.5 - boss.x, z + 0.5 - boss.z) - boss.r, Math.hypot(x + 0.5 - behind.x, z + 0.5 - behind.z) - behind.r);
    let up;
    if (out < 14 && z < boss.z + 8) {
      const back = Math.max(0, Math.min(1, (boss.z + 8 - z) / 26));
      up = Math.max(0, Math.round(1.6 + back * (out < 2 ? 3 : out < 4.4 ? 5.4 : 8) + vnoise(x * 0.24, z * 0.24, 61) * 2.2) + (noise(x, z, 62) > 0.88 ? 1 : 0));
    } else up = shelvesAt(cavern, x, z, { seed: 61 });
    return base + LIP + SHELF * up;
  };

  const den = buildCasDen(world, V, { rise, build: raise, stood: cfg.stood });

  function raise({ group, lights, sample, P, H, near }) {
    const isOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && P.open[z * W + x] === 1;
    const wetAt = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? P.wet[z * W + x] : 0);
    /** A den with things built on its floor: a cell a hunter cannot stand on is then not always rock. */
    const grand = !!P.block;
    const rock = (i) => !P.open[i] && !(grand && (P.block[i] || P.wet[i]));
    yard = propYard(world, group, { ox: OX, oz: OZ, name: V.kind });
    const lamps = [];
    const fires = {};
    const halos = [];
    const motes = [];
    const floorAt = (lx, lz) => sample(OX + lx, OZ + lz);
    // Kept clear: the way in and out, the wards, and where every defender stands.
    const taken = [[V.gate.x, V.gate.z, 4], [V.spawn.x, V.spawn.z, 2.4], ...K.gates.map((g) => [g.x - OX, g.z - OZ, g.half + 0.6])];
    for (const p of den.posts) taken.push([p.x - OX, p.z - OZ, 1.7]);
    const h = {
      world, group, time, room: roomOf, OX, OZ, sample: floorAt, sights,
      put: yard.put,
      one: yard.one,
      model: yard.model,
      /** A thing `r` across at (lx, lz), if nothing else is there, on the floor and out of the way: true, and nobody walks through it. */
      claim(lx, lz, r, { solid = r, gap = 2 } = {}) {
        for (let k = 0; k < 8; k++) if (!isOpen(Math.floor(lx + Math.cos(k * 0.785) * r * 0.7), Math.floor(lz + Math.sin(k * 0.785) * r * 0.7))) return false;
        if (!isOpen(Math.floor(lx), Math.floor(lz)) || way(lx, lz) < r + gap || taken.some(([tx, tz, tr]) => Math.hypot(tx - lx, tz - lz) < tr + r)) return false;
        taken.push([lx, lz, r]);
        if (solid > 0) world.circle(OX + lx, OZ + lz, solid);
        return true;
      },
      /** Takes a place that is decided already. */
      hold(lx, lz, r, solid = 0) {
        taken.push([lx, lz, r]);
        if (solid > 0) world.circle(OX + lx, OZ + lz, solid);
      },
      solid: (lx, lz, r) => world.circle(OX + lx, OZ + lz, r),
      /** Stands something `r` across `inset` metres in from a room's wall, at `turn` or as near it as there is room. */
      stand(room, turn, inset, r, fn, more) {
        for (const nudge of [0, 0.08, -0.08, 0.16, -0.16, 0.25, -0.25, 0.36, -0.36]) {
          const c = Math.cos(turn + nudge);
          const s = Math.sin(turn + nudge);
          let far = 2;
          while (far < breadth(room) + 5 && isOpen(Math.floor(room.x + c * far), Math.floor(room.z + s * far))) far += 0.25;
          const lx = room.x + c * (far - inset);
          const lz = room.z + s * (far - inset);
          if (!h.claim(lx, lz, r, more)) continue;
          fn(lx, floorAt(lx, lz), lz, Math.atan2(room.x - lx, room.z - lz));
          return true;
        }
        return false;
      },
      /** Stands something `r` across at (lx, lz) turned to `yaw`, if there is room for it there. */
      set(lx, lz, r, yaw, fn, more) {
        if (!h.claim(lx, lz, r, more)) return false;
        fn(lx, floorAt(lx, lz), lz, yaw);
        return true;
      },
      /** The same against one side of a `box` room ('n', 'e', 's' or 'w'), `u` metres along it from its middle, facing in. */
      side(room, side, u, inset, r, fn, more) {
        const [hw, hd] = room.box;
        const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
        return h.set(room.x + dx * (hw - inset) + (dx ? 0 : u), room.z + dz * (hd - inset) + (dz ? 0 : u), r, Math.atan2(-dx, -dz), fn, more);
      },
      /** Something long and narrow with its middle at (lx, lz): `half` its half length along its own `yaw`, `r` its half breadth. */
      long(lx, lz, half, r, yaw, fn, { gap = 1 } = {}) {
        const n = Math.max(1, Math.ceil(half / r));
        const at = Array.from({ length: n * 2 + 1 }, (_, k) => [lx + (Math.sin(yaw) * half * (k - n)) / (n + 0.6), lz + (Math.cos(yaw) * half * (k - n)) / (n + 0.6)]);
        if (at.some(([x, z]) => !isOpen(Math.floor(x), Math.floor(z)) || way(x, z) < r + gap || taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r))) return false;
        for (const [x, z] of at) h.hold(x, z, r, r);
        fn(lx, floorAt(lx, lz), lz, yaw);
        return true;
      },
      /** A lamp: seen as a light when it is one of the nearest, and always laid into the stone round it. */
      lamp(lx, up, lz, color, r = 8, k = 1) {
        lights.push({ x: OX + lx, y: floorAt(lx, lz) + up, z: OZ + lz, color });
        lamps.push({ x: lx, z: lz, r, k, color });
      },
      /** Light laid into the stone alone: what all the fires of a room come to in the middle of it. */
      shed: (lx, lz, color, r, k) => lamps.push({ x: lx, z: lz, r, k, color }),
      /** A standing flame `w` wide and `tall` high on (lx, y, lz), its sparks and the light round it. */
      fire(lx, y, lz, w, tall, { r = 7 + tall * 2.4, k = 1.3, sparks = Math.round(4 + w * tall * 2.4), color = cfg.fire?.color ?? 0xff8a34, ramp = cfg.fire?.ramp ?? 'ember' } = {}) {
        (fires[ramp] ||= []).push({ x: OX + lx, y, z: OZ + lz, w, h: tall });
        halos.push({ x: OX + lx, y: y + tall * 0.4, z: OZ + lz, r: 1.2 + tall * 1.25, color, k: 0.3, flicker: 0.35 });
        motes.push({ x: OX + lx, y: y + tall * 0.4, z: OZ + lz, r: w * 0.4, rise: 1.6 + tall * 1.7, n: sparks, color: ramp === 'grave' ? 0x7affb0 : cfg.fire?.spark ?? 0xffa040, size: 0.08, speed: 0.34, sway: 0.35 });
        if (r) h.lamp(lx, y - floorAt(lx, lz) + tall * 0.6, lz, color, r, k);
      },
      halo: (lx, y, lz, r, color, k = 0.3, flicker = 0) => halos.push({ x: OX + lx, y, z: OZ + lz, r, color, k, flicker }),
      motes: (lx, y, lz, more) => motes.push({ x: OX + lx, y, z: OZ + lz, ...more }),
      isOpen,
      wetAt,
      way,
      /** What was built on the floor, by its kind (`den.blocks`). */
      blocks: (kind) => (V.blocks || []).filter((b) => b.k === kind),
      /** Every floor cell beside a hole or a pool, once for each side it is on: { x, z, nx, nz, yaw, wet, deck, n }, turned out over it. */
      brinks() {
        const out = [];
        for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) if (isOpen(x, z)) for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
          const wet = wetAt(x + nx, z + nz);
          if (wet === 2 || wet === 4) out.push({ x: x + 0.5, z: z + 0.5, nx, nz, yaw: Math.atan2(nx, nz), wet, deck: P.deck?.[z * W + x] === 1, n: noise(x * 3 + nx, z * 3 + nz, 67) });
        }
        return out;
      },
    };

    /** The land in cells of the world's own stone, painted with the light of every lamp in it, under a skin of markings. */
    function layStone(shedAt) {
      const flat = new Float32Array(W * D);
      const land = { H, zone: new Uint8Array(W * D), top: new Uint8Array(W * D), tint: new Float32Array(W * D * 3), pathMask: flat, slope: flat, forest: flat };
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const open = P.open[i] === 1;
        const foot = open && !(isOpen(x - 1, z) && isOpen(x + 1, z) && isOpen(x, z - 1) && isOpen(x, z + 1));
        const cell = cfg.paint({
          x, z, open, foot, wet: P.wet[i], hedge: P.hedge[i] === 1, kind: P.room[i] ? V.rooms[P.room[i] - 1].dressed : 'way', up: H[i] - near[i],
          way: open ? way(x + 0.5, z + 0.5) : 99, n: noise(x, z, 64), patch: vnoise(x * 0.17, z * 0.17, 65) * 0.7 + vnoise(x * 0.45, z * 0.45, 66) * 0.3,
          ...(grand && {
            block: P.block[i] ? V.blockKinds[P.block[i] - 1] : null,
            deck: P.deck[i] === 1,
            brink: open && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => wetAt(x + dx, z + dz) === 2),
          }),
        });
        if (P.wet[i] === 1 || P.wet[i] === 2) land.zone[i] = 4;
        paintStone(land, i, cell.tile, cell.rgb, shedAt(x + 0.5, z + 0.5), cell.gain ?? 1);
      }
      group.add(buildTerrainMeshes(land, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ, ...DEN_LAND }));
      const memo = new Map();
      const heat = (x, z) => {
        const key = z * (W + 1) + x;
        if (!memo.has(key)) {
          const s = shedAt(x, z);
          memo.set(key, Math.min(1.6, s[0] * 0.8 + s[1] * 0.4));
        }
        return memo.get(key);
      };
      // Laid in tiles, so that what is off the picture costs nothing.
      const skin = {
        open: P.open, reach: reachOf(P.open, W, D), H, W, D, ox: OX, oz: OZ, heat, way: (x, z) => Math.min(9, way(x, z)), deep: 6, baseOf: (i) => near[i],
        drop: P.wet.includes(5) ? (i) => P.wet[i] === 5 : null,
        ...(grand && { skip: (i) => P.wet[i] === 2 || P.wet[i] === 4, floor: (i) => P.block[i] > 0 && H[i] - near[i] < 0.5 }),
      };
      const cut = grand ? 60 : W * D > 40000 ? 72 : Math.max(W, D);
      let first = null;
      for (let z = 0; z < D; z += cut) for (let x = 0; x < W; x += cut) {
        const geo = skinGeometry({ ...skin, part: [x, z, x + cut, z + cut] });
        if (!geo.index.count) continue;
        if (!first) group.add((first = skinMesh(geo, cfg.skin.body, { uTime: time, ...cfg.skin.uniforms }, `${V.kind}-skin`, 84, cfg.skin.head)));
        else {
          const more = new THREE.Mesh(geo, first.material);
          more.name = first.name;
          more.renderOrder = first.renderOrder;
          group.add(more);
        }
      }
    }

    /** How far before a ward the way opens out into its hall, wide enough for a post either side of its mouth. */
    const mouthOf = (w) => {
      const open = (d, side) => isOpen(Math.floor(w.x - OX - w.nx * d - w.nz * side * 5.8), Math.floor(w.z - OZ - w.nz * d + w.nx * side * 5.8));
      let d = 3;
      while (d < 11 && !(open(d, 1) && open(d, -1))) d += 0.25;
      return d + 0.7;
    };
    // The wards first: the dressing keeps clear of their posts.
    wards = K.gates.map((gate) => {
      const w = { ...gate, mouth: mouthOf(gate) };
      const y = sample(w.x, w.z);
      // Its posts stand in the tunnel's walls; nobody squeezes past them.
      for (const side of [-1, 1]) world.circle(w.x - w.nz * side * (w.half - 0.2), w.z + w.nx * side * (w.half - 0.2), 1.1);
      h.lamp(w.x - OX - w.nx * 2.2, 4.4, w.z - OZ - w.nz * 2.2, cfg.light, 8, 0.8);
      const built = cfg.ward(h, w, y);
      if (built.arch) sights.push({ g: built.arch, line: archLine(built.arch, w.half, built.top) });
      built.set(1, 0);
      return { ...w, y, ...built, ids: K.crew(w.crew).map(K.guardId), posts: K.crew(w.crew), shut: true, left: null, t: 1 };
    });
    cfg.dress(h);
    const room = spacing();
    for (const s of wallSpots(isOpen, W, D, 63)) {
      // On the camera's side of a floor only its back would show; and nothing grows in a gateway.
      if (s.nz < 0 || s.z > V.gate.z - 3 || K.gates.some((g) => Math.hypot(OX + s.x - g.x, OZ + s.z - g.z) < g.half + 2)) continue;
      if (grand && !rock(s.z * W + s.x)) continue;
      const front = P.room[Math.floor(s.z + s.nz) * W + Math.floor(s.x + s.nx)];
      cfg.walls(h, { ...s, kind: front ? V.rooms[front - 1].dressed : 'way', x: s.x + 0.5, z: s.z + 0.5, h: H[s.z * W + s.x], base: near[s.z * W + s.x], v: (s.n * 997) % 1, room });
    }
    yard.flush();

    /* the land, painted with the light of every lamp in it */
    const shedAt = lampField(lamps, W, D);
    if (cfg.land) group.add(...cfg.land({ H, P, near, time, lampAt: shedAt }));
    else layStone(shedAt);
    for (const [ramp, list] of Object.entries(fires)) group.add(fireField(list, time, `${V.kind}-fires`, ramp));
    if (halos.length) group.add(haloField(halos, time, `${V.kind}-halos`));
    if (motes.length) group.add(moteField(motes, time, `${V.kind}-sparks`));
  }

  const sample = den.heightAt;
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: den.spawn.x, z: den.spawn.z };

  /** How many of a ward's defenders still stand, by World 1's word where it runs the den, else by the den's own posts. */
  const crewStanding = (game, ward) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A defender this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `${V.kind}:${i}` && !mm.dead && !mm.remove)).length;
  };

  /** Keep the wards: who stands, which are shut, and the hunter held at one that is. */
  const tendWards = (game, dt, at) => {
    wardCheck -= dt;
    if (wardCheck <= 0) {
      wardCheck = 0.25;
      for (const w of wards) {
        const left = crewStanding(game, w);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, cfg.words.opens, 2600);
            game.audio?.tone?.(70, 1.1, 'sawtooth', 0.12, 40);
            game.audio?.tone?.(520, 0.2, 'square', 0.05, -200);
            game.fx?.dust?.(w.x, w.y, w.z, 8, 2, cfg.dust);
          } else game.hud?.toast?.(cfg.words.again(w.name), 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eye?.material.color.setHex(shut ? cfg.color : 0x3a3038);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 1.8);
      w.set(w.t, time.value);
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, wardFrom.x, wardFrom.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      wardSaid -= dt;
      if (wardSaid <= 0) {
        wardSaid = 3.5;
        game.hud?.toast?.(cfg.words.held(w.name, w.left), 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, cfg.color, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  const lit = V.rooms.filter((r) => cfg.moods?.[r.id]);
  /** The light where a hunter stands: the halls', a room's own as one comes up to it, and the last hall's. */
  const moodAt = (at) => {
    const [x, z] = [at.x - OX, at.z - OZ];
    let mood = cfg.mood;
    let most = 0;
    for (const r of lit) {
      const k = (roomSpan(r) + 8 - Math.hypot(x - r.x, z - r.z)) / 11;
      if (k <= most) continue;
      most = k;
      mood = moodBlend(cfg.mood, cfg.moods[r.id], k);
    }
    return moodBlend(mood, cfg.moodBoss, (boss.r + 11 - Math.hypot(x - boss.x, z - boss.z)) / 14);
  };
  const seat = cfg.seat;
  den.nest = { x: K.ring.x, z: K.ring.z };
  Object.defineProperty(den, 'wards', { get: () => wards });
  /** Nothing the instance's own dressing puts down may stand on the seat, in the boss's ground, in a gateway or on the way. */
  den.noDecor = (x, z) => Math.hypot(x - K.ring.x, z - K.ring.z) < K.ring.r + 1
    || (Math.abs(x - (V.ox + seat.x)) < seat.hw && Math.abs(z - (V.oz + seat.z)) < seat.hd)
    || K.gates.some((w) => Math.hypot(x - w.x, z - w.z) < w.half + 1.5)
    || way(x - OX, z - OZ) < 1.6;
  /** The same for a den with `kindMoods`: the boss's hall's own light near it, else that of the room they are in, come to slowly. */
  const light = { from: null, to: null, now: cfg.mood, t: 1 };
  const moodByKind = (dt, at) => {
    const near1 = (boss.r + 11 - Math.hypot(at.x - OX - boss.x, at.z - OZ - boss.z)) / 14;
    if (near1 > 0) return (light.now = moodBlend(light.to ?? cfg.mood, cfg.moodBoss, near1));
    const room = V.rooms.find((r) => (r.box ? Math.abs(at.x - OX - r.x) < r.box[0] && Math.abs(at.z - OZ - r.z) < r.box[1] : Math.hypot(at.x - OX - r.x, at.z - OZ - r.z) < r.r));
    // In the ways between it stays as it was in the last room, until the next.
    const to = room ? cfg.kindMoods[room.dressed] ?? cfg.mood : light.to ?? cfg.mood;
    if (to !== light.to) Object.assign(light, { from: light.to ? light.now : to, to, t: 0 });
    light.t = Math.min(1, light.t + dt * 0.7);
    return (light.now = moodBlend(light.from, to, light.t));
  };
  /** The fires, the light and the wards. Called every frame while the den is on screen. */
  den.update = (dt, at, game) => {
    time.value = worldSeconds() % 4096;
    if (game?.sky) game.sky.denMood = !at ? cfg.mood : cfg.kindMoods ? moodByKind(dt, at) : moodAt(at);
    if (!wards.length) return;
    cfg.tick?.(time.value, at, game);
    if (game) yard.thin(game);
    tendWards(game, dt, at);
    for (const { g } of sights) g.visible = true;
    if (at && game?.camera) stepAside(sights, game.camera.position, at, 3.4);
  };
  return den;
}
