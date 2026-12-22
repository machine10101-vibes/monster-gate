import { coveWardStep } from '../data/pirateCove.js';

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
  const den = buildCasDen(world, V, {
    hewn: cfg.hewn !== false,
    tile: cfg.tile,
    room(room, t) {
      S ||= cfg.stuff();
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
    },
    tunnel(seg, t) {
      S ||= cfg.stuff();
      cfg.tunnel?.(seg, t, S);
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
    wards = K.gates.map((w) => {
      const y = sample(w.x, w.z);
      const built = cfg.buildWard(den.group, w, y, S);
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
  den.update = (dt, at, game) => {
    if (!wards.length) return;
    tendWards(game, dt, at);
  };
  return den;
}
