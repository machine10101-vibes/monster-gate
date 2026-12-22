import * as THREE from 'three';
import { coveWardStep } from '../data/pirateCove.js';
import { hash3 } from '../engine/voxel.js';

/** Flat-faced stone: a boulder, and a five-sided spike for stalagmites, crystals and tusks. */
const facet = (g) => {
  const out = g.index ? g.toNonIndexed() : g;
  out.computeVertexNormals();
  return out;
};
export const ROCK_GEO = facet(new THREE.DodecahedronGeometry(0.7, 0));
export const SPIKE_GEO = facet(new THREE.ConeGeometry(0.7, 1, 5));
/** A tongue of flame standing on y = 0, one unit tall: swollen low down and drawn to a point. */
export const FLAME_GEO = (() => {
  const pts = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.5) * (1 - t) ** 0.8 * 0.92), t));
  }
  return facet(new THREE.LatheGeometry(pts, 6));
})();

/**
 * A Casindora den of three warded halls and a boss's hall (the layout of the Blackrock Delve): the Titan's Fold
 * (src/world/titanFold.js) and the Emberdeep (src/world/emberdeep.js). The ground, the water and lava and the way
 * in and out are built by src/world/casindoraDens.js; this adds what such a den has of its own:
 *
 *   the halls   dressed by the den's own `dressHall`
 *   the wards   something across the way out of each hall, shut while any of that hall's defenders stands
 *   the seat    what stands at the head of the last hall, raised the first time a hunter goes in
 *
 * `cfg`:
 *   def, kit            the den (CAS_DENS) and its denKit (src/data/areaBoss.js)
 *   tile, stuff         the den's stone, and its materials (made once, when the den is first dressed)
 *   dressHall(room, h)  h is what casindoraDens hands a den that dresses itself, plus S (the materials), `at`,
 *                       `claim` (a free spot that is not in a doorway) and `facing`
 *   tunnel(seg, t, S)   what lines the tunnels
 *   buildSeat(den, t, S)
 *   buildWard(group, w, y, S) -> { eye?, set(shut 0..1, dt) }
 *   seat                { x, z, hw, hd }, local cells: nothing else is put there
 *   words               { opens, again(name), held(name, left) }
 *   color, dust, light  the ward's light, the dust as it opens, the lamp by each ward
 */
export function buildWardedDen(world, buildCasDen, cfg) {
  const V = cfg.def;
  const K = cfg.kit;
  let S = null;
  let tools = null;
  const flames = [];
  const embers = [];
  let fireMats = null;
  let hot = null;
  /**
   * What the den's dressers draw with: `mesh` as casindoraDens gives it, except that a cone is never left a plain
   * cone. One in a fire's colour becomes a standing fire of several tongues that flicker and throw embers; a squat
   * one becomes a boulder; a tall one a faceted spike.
   */
  const upgrade = (t) => {
    if (t.upgraded) return t;
    fireMats ||= new Set([S.fire, S.fireHi, S.fireDeep, S.white].filter(Boolean));
    hot ||= { deep: S.fireDeep || new THREE.MeshBasicMaterial({ color: cfg.fireDeep ?? 0xd8380a, toneMapped: false }), mid: S.fire, hi: S.fireHi, white: S.white || new THREE.MeshBasicMaterial({ color: 0xfff4c8, toneMapped: false }) };
    const plain = t.mesh;
    const tongue = (mat, x, y, z, r, tall, k) => {
      const m = plain(FLAME_GEO, mat, x, y, z, r, tall, r, k * 1.3);
      flames.push({ m, tall, r, ph: hash3(Math.round(x * 3), Math.round(z * 3), k, 71) * 6.28, sp: 5 + hash3(k, Math.round(x), Math.round(z), 72) * 5 });
      return m;
    };
    /** A fire standing on (x, y, z): `r` across at its foot and `tall` high. */
    const flame = (x, y, z, r, tall, core = false) => {
      if (core) return tongue(hot.white, x, y, z, r, tall, 5);
      tongue(hot.deep, x, y, z, r * 1.25, tall * 0.8, 0);
      const m = tongue(hot.mid, x, y, z, r, tall, 1);
      tongue(hot.hi, x, y + tall * 0.04, z, r * 0.6, tall * 0.7, 2);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + x;
        tongue(k % 2 ? hot.mid : hot.deep, x + Math.cos(a) * r * 0.7, y, z + Math.sin(a) * r * 0.7, r * 0.5, tall * (0.42 + k * 0.1), 3 + k);
      }
      if (r > 0.5) for (let k = 0; k < Math.min(10, Math.ceil(r * 5)); k++) embers.push({ x, y: y + tall * 0.4, z, r, tall, ph: hash3(k, Math.round(x * 2), Math.round(z * 2), 73) });
      return m;
    };
    const mesh = (geo, mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => {
      if (geo !== t.geo.cone) return plain(geo, mat, x, y, z, sx, sy, sz, ry, rx, rz);
      const w = Math.max(sx, sz);
      if (fireMats.has(mat)) return flame(x, y - sy / 2, z, w * 0.62, sy * 1.15, mat === S.fireHi || mat === S.white);
      if (sy <= w * 0.9) {
        const q = hash3(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5), 74);
        return plain(ROCK_GEO, mat, x, y - sy * 0.12, z, sx * 0.96, sy * 0.86, sz * 0.96, ry + q * 6, rx + (q - 0.5) * 0.7, rz + (hash3(Math.round(x * 7), 1, Math.round(z * 7), 75) - 0.5) * 0.7);
      }
      return plain(SPIKE_GEO, mat, x, y, z, sx, sy, sz, ry, rx, rz);
    };
    return { ...t, mesh, flame, plain, upgraded: true, geo: { ...t.geo, rock: ROCK_GEO, spike: SPIKE_GEO, flame: FLAME_GEO } };
  };
  const den = buildCasDen(world, V, {
    hewn: cfg.hewn !== false,
    tile: cfg.tile,
    room(room, t) {
      S ||= cfg.stuff();
      t = upgrade(t);
      tools ||= t;
      const inHall = (lx, lz) => den.roomAt(V.ox + lx, V.oz + lz) === room.name;
      // The halls on the den's long axis are walked through from south to north: nothing stands in a doorway.
      const onAxis = Math.abs(room.x - V.spawn.x) < 1;
      const claim = (lx, lz, r, collide = r * 0.8) => {
        if (!inHall(lx, lz) || !t.free(lx, lz, r)) return false;
        if (onAxis && Math.abs(lx - room.x) < 3.6 + r && Math.abs(lz - room.z) > room.r * 0.55) return false;
        t.taken.push({ x: lx, z: lz, r });
        if (collide > 0) world.circle(t.OX + lx, t.OZ + lz, collide);
        return true;
      };
      cfg.dressHall(room, {
        ...t,
        S,
        room,
        inHall,
        claim,
        at: (lx, lz) => [t.OX + lx, t.sample(t.OX + lx, t.OZ + lz), t.OZ + lz],
        facing: (lx, lz) => Math.atan2(room.x - lx, room.z - lz),
      });
      // The cavern's own stalagmites come after this: none in a doorway, where a ward stands.
      if (onAxis) for (const side of [-1, 1]) t.taken.push({ x: room.x, z: room.z + side * room.r, r: 6 });
    },
    tunnel(seg, t) {
      S ||= cfg.stuff();
      cfg.tunnel?.(seg, upgrade(t), S);
    },
  });

  const sample = den.heightAt;
  let wards = [];
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: den.spawn.x, z: den.spawn.z };
  const basePrepare = den.prepare;
  let dressed = false;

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
      w.set(w.t, dt);
      if (w.eye) w.eye.rotation.y += dt * 1.2;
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

  /** The wards and the seat are raised with the rest, the first time a hunter goes in. */
  den.prepare = () => {
    basePrepare();
    if (dressed || !tools) return;
    dressed = true;
    cfg.buildSeat(den, tools, S);
    if (embers.length && !den.embers) {
      // Sparks rising off every fire of any size: one cloud of points for the whole den.
      const pos = new Float32Array(embers.length * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      den.embers = new THREE.Points(g, new THREE.PointsMaterial({ color: cfg.ember ?? 0xffb04a, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
      den.embers.frustumCulled = false;
      den.group.add(den.embers);
    }
    wards = K.gates.map((w) => {
      const y = sample(w.x, w.z);
      const built = cfg.buildWard(den.group, w, y, S, { ROCK_GEO, SPIKE_GEO, FLAME_GEO });
      // Its posts stand in the tunnel's walls; nobody squeezes past them.
      for (const side of [-1, 1]) {
        const reach = w.half - 0.2;
        world.circle(w.x - w.nz * side * reach, w.z + w.nx * side * reach, 1.1);
      }
      den.lights.push({ x: w.x - w.nx * 2.2, y: y + 4.4, z: w.z - w.nz * 2.2, color: cfg.light });
      built.set(1, 0);
      return { ...w, y, ...built, ids: K.crew(w.crew).map(K.guardId), posts: K.crew(w.crew), shut: true, left: null, t: 1 };
    });
  };

  const seat = cfg.seat;
  den.nest = { x: K.ring.x, z: K.ring.z };
  Object.defineProperty(den, 'wards', { get: () => wards });
  /** Nothing the instance's own dressing puts down may stand on the seat, in the boss's ground or in a gateway. */
  den.noDecor = (x, z) => Math.hypot(x - K.ring.x, z - K.ring.z) < K.ring.r + 1
    || (Math.abs(x - (V.ox + seat.x)) < seat.hw && Math.abs(z - (V.oz + seat.z)) < seat.hd)
    || K.gates.some((w) => Math.hypot(x - w.x, z - w.z) < w.half + 1.5);
  let clock = 0;
  den.update = (dt, at, game) => {
    clock += dt;
    // Fires near the hunter flicker; the rest stand still, unseen.
    const px = at?.x ?? game?.player?.pos?.x;
    const pz = at?.z ?? game?.player?.pos?.z;
    for (const f of flames) {
      const p = f.m.position;
      if (px !== undefined && Math.abs(p.x - px) + Math.abs(p.z - pz) > 70) continue;
      const k = 1 + Math.sin(clock * f.sp + f.ph) * 0.16 + Math.sin(clock * f.sp * 2.3 + f.ph * 2) * 0.07;
      f.m.scale.y = f.tall * k;
      f.m.scale.x = f.m.scale.z = f.r * (1.06 - (k - 1) * 0.5);
      f.m.rotation.y += dt * 1.6;
    }
    if (den.embers) {
      const pos = den.embers.geometry.attributes.position;
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const u = (clock * (0.22 + e.ph * 0.2) + e.ph * 7) % 1;
        const a = e.ph * 40 + u * 3;
        pos.setXYZ(i, e.x + Math.cos(a) * e.r * (0.4 + u * 0.9), e.y + u * (e.tall * 1.3 + 2.4), e.z + Math.sin(a) * e.r * (0.4 + u * 0.9));
      }
      pos.needsUpdate = true;
    }
    if (!wards.length) return;
    tendWards(game, dt, at);
  };
  return den;
}
