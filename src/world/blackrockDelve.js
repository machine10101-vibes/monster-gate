import * as THREE from 'three';
import { coveWardStep } from '../data/pirateCove.js';
import { BLACK_DELVE, BLACK_ROCK_RING, BLACK_THRONE, DELVE_GATES, EMBER, delveCrew, delveGuardId } from '../data/blackRock.js';
import { dressFoundry } from './delveFoundry.js';
import * as P from './delveProps.js';
import { buildCoinHeap } from './denLifeProps.js';
import { buildBrazier } from './emberProps.js';

/**
 * The Blackrock Delve, the dark dwarfs' halls under the south face of Mount Durnhal (src/data/blackRock.js and
 * CAS_DENS.blackrock in src/data/casindoraDens.js). It is one of Casindora's rooms-and-tunnels dens, so the ground,
 * the lava and the way in and out are built by src/world/casindoraDens.js; this file dresses it as a hold cut out
 * of black stone (its models: src/world/delveProps.js) and adds what is the delve's own:
 *
 *   the halls       cut pillars and forge-fire braziers, war banners, the thrall pens' cages, slag heaps and
 *                   crucibles, the Underforge's hearths and anvils, the armoury's racks
 *   the iron gates  a portcullis across the way out of each hall, down while any of that hall's garrison stands
 *   the throne      the Black Throne on its dais at the head of the last hall, a lake of fire behind it
 */
const V = BLACK_DELVE;
const FIRE = EMBER.fire;
const GLOW = 0xff8a3a;
/** How high the grille of a gate stands. */
const GATE_TOP = 6.2;

/**
 * Dresses one hall. `t` is what src/world/cavernDen.js hands a den that dresses itself: `yard` places a model in the den,
 * `prop` one on free floor, `ring` walks the foot of the hall's wall. `inHall` says whether a spot lies in this hall.
 */
function dressHall(room, t, inHall) {
  const { OX, OZ, C, ring, scatter, prop, light, halo, air, sample, free, taken, world, yard, model } = t;
  const floor = (lx, lz) => sample(OX + lx, OZ + lz);
  // The halls on the delve's long axis are walked through from south to north: nothing stands in a doorway.
  const onAxis = Math.abs(room.x - V.spawn.x) < 1;
  const claim = (lx, lz, r, collide = r * 0.8) => {
    if (!inHall(lx, lz) || !free(lx, lz, r)) return false;
    if (onAxis && Math.abs(lx - room.x) < 3.4 + r && Math.abs(lz - room.z) > room.r * 0.55) return false;
    taken.push({ x: lx, z: lz, r });
    if (collide > 0) world.circle(OX + lx, OZ + lz, collide);
    return true;
  };
  /** Stands `make()`, known by `key`, at (lx, lz). */
  const stand = (key, make, lx, lz, yaw = 0, scale = 1) => {
    yard.put(model(key, make), lx, floor(lx, lz), lz, yaw, scale);
    return true;
  };
  const pillar = (lx, lz, h, w = 1.5) => claim(lx, lz, w * 0.75, w * 0.62) && stand(`pillar${h}`, () => P.buildDelvePillar(Math.round(h * 2), h, w), lx, lz);
  const brazier = (lx, lz, big = 1) => {
    if (!claim(lx, lz, 0.6 * big, 0.45 * big)) return false;
    burn(t, lx, lz, floor(lx, lz), big, lx * 1.7);
    light(lx, lz, 2.4 * big, GLOW);
    return true;
  };
  const banner = (lx, lz, yaw, h = 5.2) => claim(lx, lz, 0.4, 0.2) && stand(`banner${h}`, () => P.buildWarBanner(Math.round(h), h), lx, lz, yaw);
  const facing = (lx, lz) => Math.atan2(room.x - lx, room.z - lz);
  const cage = (lx, lz, q) => claim(lx, lz, 1.5, 1.25) && stand(`cage${q % 4}`, () => P.buildPenCage(q % 4), lx, lz, facing(lx, lz));
  const anvil = (lx, lz, yaw) => claim(lx, lz, 0.9, 0.7) && stand('anvil', () => P.buildDelveAnvil(1), lx, lz, yaw);
  const crucible = (lx, lz, s = 1) => {
    if (!claim(lx, lz, 1.0 * s, 0.85 * s)) return false;
    stand('crucible', () => P.buildCrucible(1), lx, lz, facing(lx, lz), s);
    light(lx, lz, 2, 0xff7a2a);
    halo(lx, lz, 1.5 * s, 2.2 * s, 0xff7a2a, 0.22, 0.12);
    return true;
  };
  const slagHeap = (lx, lz, s, q) => claim(lx, lz, 0.9 * s, 0.7 * s) && stand(`slag${q % 3}`, () => P.buildDelveSlag((q % 3) + 1), lx, lz, q, s * 0.92);
  const rack = (lx, lz) => claim(lx, lz, 1.4, 1.0) && stand(`rack${taken.length % 2}`, () => P.buildDelveRack(1 + (taken.length % 2)), lx, lz, facing(lx, lz));
  const embers = (n = 60) => air(room, { color: 0xff7a24, n, rise: 5, speed: 0.13, size: 0.06 });

  switch (room.dressed) {
    case 'blackhall':
      ring(room.r > 8 ? 8 : 4, 2.4, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 6.5) : brazier(lx, lz)), 0.3);
      if (room.r > 8) {
        ring(4, 1.2, (lx, lz) => banner(lx, lz, facing(lx, lz)), 1.1);
        // A barricade of iron-shod timbers across the hall, with a gap to walk through.
        for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
          const lx = room.x + side * (3.4 + k * 1.7);
          const lz = room.z + 3 + (k % 2) * 0.5;
          if (claim(lx, lz, 0.8, 0.7)) stand(`trestle${k}`, () => P.buildBarricade(k + 1), lx, lz, side * 0.06 * k, 0.94);
        }
        scatter(3, (lx, lz, a, q) => prop([C.blocks, C.timber, C.orePiles[0]][q], lx, lz, a, 0.9, 1.2));
      }
      embers(26);
      break;
    case 'pens':
      ring(7, 2.6, (lx, lz, a, q) => cage(lx, lz, q), 0.2);
      ring(3, 1.0, (lx, lz) => brazier(lx, lz, 0.8), 1.3);
      cage(room.x - 1.5, room.z + 1, 4);
      light(room.x, room.z, 3, 0xff6a2a);
      break;
    case 'slag':
      ring(10, 1.6, (lx, lz, a, q) => slagHeap(lx, lz, 1 + (q % 3) * 0.4, q), 0.2);
      scatter(5, (lx, lz, a, q) => (q % 2 ? crucible(lx, lz, 1 + (q % 3) * 0.2) : prop(C.carts[q % C.carts.length], lx, lz, a, 1, 1.3)));
      ring(4, 3.4, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 7) : brazier(lx, lz, 1.2)), 0.9);
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * Math.PI * 2 + 0.6;
        light(room.x + Math.cos(a) * room.r * 0.5, room.z + Math.sin(a) * room.r * 0.5, 2.2, 0xff6a1a);
      }
      embers();
      break;
    case 'forge': {
      // The furnaces in its walls are built by dressFoundry.
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * Math.PI * 2 + 0.8;
        anvil(room.x + Math.cos(a) * 6.5, room.z + Math.sin(a) * 6.5, a);
      }
      ring(6, 2.0, (lx, lz, a, q) => (q % 2 ? pillar(lx, lz, 8) : rack(lx, lz)), 1.25);
      scatter(4, (lx, lz, a, q) => (q % 2 ? crucible(lx, lz, 0.9) : prop(C.orePiles[q % C.orePiles.length], lx, lz, a, 1, 1.2)));
      light(room.x, room.z, 4, 0xff7a2a);
      embers();
      break;
    }
    case 'armoury':
      ring(8, 2.0, (lx, lz) => rack(lx, lz), 0.2);
      ring(3, 1.0, (lx, lz) => brazier(lx, lz, 0.8), 1.5);
      scatter(3, (lx, lz, a, q) => prop([C.blocks, C.timber, C.orePiles[1 % C.orePiles.length]][q], lx, lz, a, 0.9, 1.2));
      light(room.x, room.z, 3, 0xffa050);
      break;
    case 'throne': {
      // Pillars and great braziers round the east, west and north walls (never across the way in), banners
      // between them.
      for (let q = 0; q < 12; q++) {
        // Angles run from the west wall, over the north (the far end), to the east wall.
        const a = -Math.PI / 2 + ((q + 0.5) / 12 - 0.5) * Math.PI * 1.25;
        const p = t.nearWall(room, a, q % 2 ? 2.4 : 3.6);
        if (!p) continue;
        if (q % 2) pillar(p.lx, p.lz, 10, 1.9);
        else brazier(p.lx, p.lz, 1.5);
      }
      for (const side of [-1, 1]) {
        banner(BLACK_THRONE.x + side * 7.5, BLACK_THRONE.z + 0.5, 0, 7);
        banner(BLACK_THRONE.x + side * 11.5, BLACK_THRONE.z + 3.5, 0, 6);
      }
      light(room.x, room.z + 4, 5, 0xff7a2a);
      light(room.x - 9, room.z + 4, 4, GLOW);
      light(room.x + 9, room.z + 4, 4, GLOW);
      embers(110);
      break;
    }
    default:
      break;
  }
}

/** A brazier alight, its foot at height `y`; `big` 1 is as high as a dwarf's chin. */
function burn({ yard, model, fires, halos, OX, OZ }, lx, lz, y, big, yaw = 0) {
  yard.put(model('brazier', () => buildBrazier(7)), lx, y, lz, yaw, 0.66 * big);
  fires.push({ x: OX + lx, y: y + 1.24 * big, z: OZ + lz, w: 1.35 * big, h: 1.7 * big });
  halos.push({ x: OX + lx, y: y + 1.9 * big, z: OZ + lz, r: 2.8 * big, color: GLOW, k: 0.26, flicker: 0.3 });
}

/** The Black Throne on its dais, gold heaped beside it, a fire at either corner. */
function placeThrone(den, t) {
  const { OX, OZ, light, sample, world, taken, yard, model } = t;
  const { x: lx, z: lz } = BLACK_THRONE;
  const [tx, tz] = [OX + lx, OZ + lz];
  const y = sample(tx, tz + 4);
  yard.one('blackdelve-throne', P.buildBlackThrone(), lx, y, lz);
  for (const side of [-1, 1]) {
    for (const [k, [px, py, pz, s]] of [[4.62, 0.79, 0.5, 1.5], [3.25, 1.19, 0.5, 1.05], [4.5, 0.79, -0.9, 1.3]].entries()) yard.put(model(`gold${k}`, () => buildCoinHeap(k + 1)), lx + side * px, y + py, lz + pz, side * k + k, s);
    burn(t, lx + side * 5.4, lz + 2.4, y + 1, 1.25, side);
    den.lights.push({ x: tx + side * 5.4, y: y + 4, z: tz + 2.4, color: GLOW });
    world.circle(tx + side * 5.4, tz + 2.4, 0.8);
  }
  light(lx, lz + 1, 5, 0xff6a1a);
  // Nobody walks through the dais or the seat.
  for (let dx = -5.5; dx <= 5.51; dx += 1.1) for (let dz = -3; dz <= 2.01; dz += 1.25) world.circle(tx + dx, tz + dz, 0.85);
  taken.push({ x: lx, z: lz, r: 8 });
}

/** One portcullis: two piers and a lintel of black stone, and the grille that hangs between them. */
function buildGate(group, w, y, { yard, model }, k) {
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = Math.atan2(w.nx, w.nz);
  frame.name = `blackdelve-gate-${w.crew}`;
  const span = w.half * 2 - 2.2;
  frame.add(yard.model(P.buildDelveGate(k + 1, span)));
  const grille = yard.model(model(`grille${span}`, () => P.buildDelveGrille(span)));
  frame.add(grille);
  // The ward-stone in the lintel: burning while the gate is down, dark once it is up.
  const eye = new THREE.Mesh(model('ward', () => P.buildWardStone())[0].geo, new THREE.MeshBasicMaterial({ color: FIRE, fog: false, vertexColors: true }));
  eye.position.set(0, GATE_TOP + 1.2, -1.15);
  frame.add(eye);
  group.add(frame);
  return { frame, grille, eye, lift: GATE_TOP + 0.3 };
}
/** The delve as the world's fourth Casindora den. `buildCasDen` is passed in (it imports this file). */
export function buildBlackrockDelve(world, buildCasDen) {
  let wards = [];
  let flow;
  const den = buildCasDen(world, V, {
    hewn: true,
    room(room, t) {
      dressHall(room, t, (lx, lz) => den.roomAt(V.ox + lx, V.oz + lz) === room.name);
    },
    tunnel({ cx, cz, ux, uz, hw, s }, t) {
      // Iron sconces down both walls, turn about.
      const side = Math.floor(s / 14) % 2 ? 1 : -1;
      const px = cx - uz * side * (hw - 0.5);
      const pz = cz + ux * side * (hw - 0.5);
      t.torch(t.torches.warm, px, pz, 0, 1.1, 0.4, 2.2, GLOW);
    },
    /** The throne, the furnaces and the gates are raised after all the halls are dressed. */
    furnish(t) {
      placeThrone(den, t);
      flow = dressFoundry(den, V, world.mats);
      flow(0);
      wards = DELVE_GATES.map((w, k) => {
        const y = sample(w.x, w.z);
        const built = buildGate(den.group, w, y, t, k);
        // The piers stand in the tunnel's walls; nobody squeezes past them.
        for (const side of [-1, 1]) {
          const reach = w.half - 0.2;
          world.circle(w.x - w.nz * side * reach, w.z + w.nx * side * reach, 1.1);
        }
        den.lights.push({ x: w.x - w.nx * 2.2, y: y + 4.4, z: w.z - w.nz * 2.2, color: GLOW });
        return { ...w, y, ...built, ids: delveCrew(w.crew).map(delveGuardId), posts: delveCrew(w.crew), shut: true, left: null, t: 1 };
      });
    },
  });

  const sample = den.heightAt;
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: den.spawn.x, z: den.spawn.z };

  /** How many of a gate's garrison still stand, by World 1's word where it runs the delve, else by the den's own posts. */
  const crewStanding = (game, ward) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A guard this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `${V.kind}:${i}` && !mm.dead && !mm.remove)).length;
  };

  /** Keep the gates: who stands, which are down, and the hunter held at one that is. */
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
            game.hud?.banner?.(w.name, 'The iron gate lifts', 2600);
            game.audio?.tone?.(70, 1.1, 'sawtooth', 0.12, 40);
            game.audio?.tone?.(520, 0.2, 'square', 0.05, -200);
            game.fx?.dust?.(w.x, w.y, w.z, 8, 2, EMBER.rockHi);
          } else game.hud?.toast?.(`${w.name}: its garrison stands again, and the gate is down.`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eye.material.color.setHex(shut ? FIRE : 0x3a3038);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 1.8);
      w.grille.position.y = (1 - w.t) * w.lift;
      w.eye.rotation.y += dt * 1.2;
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
        game.hud?.toast?.(`The iron gate is down. ${w.left} of the garrison of ${w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, FIRE, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  den.nest = { x: BLACK_ROCK_RING.x, z: BLACK_ROCK_RING.z };
  Object.defineProperty(den, 'wards', { get: () => wards });
  /** Nothing the instance's own dressing puts down may stand on the dais, in the King's ground or in a gateway. */
  den.noDecor = (x, z) => Math.hypot(x - BLACK_ROCK_RING.x, z - BLACK_ROCK_RING.z) < BLACK_ROCK_RING.r + 1
    || (Math.abs(x - (V.ox + BLACK_THRONE.x)) < 9 && Math.abs(z - (V.oz + BLACK_THRONE.z)) < 7)
    || DELVE_GATES.some((w) => Math.hypot(x - w.x, z - w.z) < w.half + 1.5);
  const lit = den.update;
  den.update = (dt, at, game) => {
    lit(dt, at, game);
    if (!wards.length) return;
    tendWards(game, dt, at);
    if (den.group.visible) flow(dt);
  };
  return den;
}
