import { continentAt } from './continents.js';
import { darksycleGuardPosts } from '../data/darksycleDen.js';
import { buildDarksycleDen } from './darksycleDen.js';
import { instanceHint } from '../data/instances.js';
import { afterPaint, onceInside, showEntering } from '../ui/entering.js';

/** The Darksycle den itself is built in src/world/darksycleDen.js; this file is how a hunter goes in and out of any den. */
export { buildDarksycleDen as buildCave };

/** True when a hunter at P has just stepped through a rune gate: across its opening, just past its plane. */
export function throughGate(gate, P) {
  const fx = Math.sin(gate.yaw);
  const fz = Math.cos(gate.yaw);
  const dx = P.x - gate.x;
  const dz = P.z - gate.z;
  const along = dx * fx + dz * fz;
  const across = dx * fz - dz * fx;
  return Math.abs(across) < 2.3 && along > -2 && along < 0.6;
}

/** Walk into a monster gate (the Southford mouth, or a rune gate out in the world), or back out of a den. */
export function updateCaveTravel(game, dt) {
  const w = game.world;
  const c = w.cave;
  if (!c || !game.player) return;
  for (const den of w.dens) den.cool = Math.max(0, den.cool - dt);
  if (!game.started || w.entering) return;
  const P = game.player.pos;
  if (w.realm !== 'cave') {
    if (c.cool <= 0) {
      const m = c.mouth;
      // The gate faces west and its opening is about 4.8 wide. Walk into it to go in.
      const dx = P.x - m.x;
      const dz = P.z - m.z;
      if (Math.abs(dz) < 2.3 && dx > -0.6 && dx < 2 && w.heightAt(P.x, P.z) < 6) {
        goThrough(game, c);
        return;
      }
      if (!c.hinted && Math.hypot(dx, dz) < 12 && w.heightAt(P.x, P.z) < 6) {
        c.hinted = true;
        game.hud.toast('Darksycle Cave — walk into the gate', 2800);
      }
    }
    // The monster gates out in the world: Cinderfall's into the Volcano Den, Rimefang Mesa's into the Frozen
    // Throne, Oakhollow's into the Budge Nest.
    for (const v of w.dens) {
      if (!v.outerGate || v.cool > 0 || w.realm !== 'over') continue;
      if (throughGate(v.outerGate, P)) {
        goThrough(game, v);
        return;
      }
      if (!v.hinted && Math.hypot(P.x - v.outerGate.x, P.z - v.outerGate.z) < 12) {
        v.hinted = true;
        game.hud.toast(instanceHint(v.hint, v.spawn) || `${v.name} — walk into the gate`, 2800);
      }
    }
  } else if (w.den.cool <= 0 && P.z > w.den.exitZ && Math.abs(P.x - w.den.gateX) < 2.3) {
    leaveCave(game);
  }
}

/**
 * Into an instance, behind the Gate (src/ui/entering.js). One nobody here has been in is made meanwhile. `step` puts the
 * hunter in; `may` says whether they are still to go once the Gate is up.
 */
export function goThrough(game, den, cover = showEntering, painted = afterPaint, step = () => enterCave(game, den), may = () => game.world.realm === 'over') {
  const w = game.world;
  const uncover = cover(den.name);
  w.entering = den;
  painted(() => {
    w.entering = null;
    const show = () => painted(uncover);
    try {
      // World 1 may have moved the hunter while the page went up.
      if (may()) step();
      uncover.made?.();
    } catch (err) {
      show();
      throw err;
    }
    // The Gate stays until the graphics card has made what the instance is drawn with, but the hunt goes on behind it.
    if (game.prepareLook) game.prepareLook(3000).then(show, show);
    else show();
  });
}

/**
 * The way out of a den stands behind the arriving hunter, so the follow camera would look at its back and not at the
 * hunter. While the camera is on its far side only its swirl is drawn, on the ground where a hunter walks out.
 */
export function tendExitGate(world, cam) {
  for (const gate of world.runeGates || []) {
    if (gate.parent !== world.den?.group) continue;
    gate.show((cam.x - gate.x) * Math.sin(gate.yaw) + (cam.z - gate.z) * Math.cos(gate.yaw) > 0.6);
  }
}

export function enterCave(game, den = game.world.cave) {
  const w = game.world;
  const P = game.player.pos;
  w.returnPos = { x: P.x, y: P.y, z: P.z };
  w.realm = 'cave';
  w.group.visible = false;
  w.showDen(den);
  if (w.rift) {
    w.rift.group.visible = false;
    if (w.rift.chest) {
      game.scene.remove(w.rift.chest.obj);
      w.rift.chest = null;
    }
  }
  stockDen(game, den);
  const y = den.heightAt(den.spawn.x, den.spawn.z);
  P.set(den.spawn.x, y, den.spawn.z);
  game.player.yaw = Math.PI;
  // The dens start with the camera behind the hunter, north-up like the minimap, so the cave runs up the screen.
  game.cam.targetYaw = den.outerGate || den.northward ? 0 : Math.PI;
  den.cool = 1.4;
  game.zone = 'cave';
  // The Budge Nest is under the open sky; the caves are dark.
  game.sky.indoors = !den.outdoor;
  game.snapCamera();
  game.hud.setArea(den.name);
  onceInside(() => {
    if (w.realm !== 'cave' || (w.den && w.den !== den)) return;
    game.hud.banner(den.banner[0], den.banner[1], 2600);
    game.hud.toast(den.enterNote, 3200);
  });
}

/** Put the overworld and the daylight sky back. Safe to call when already outside. */
export function restoreOverworld(game) {
  const w = game.world;
  w.realm = 'over';
  w.group.visible = true;
  for (const den of w.dens) {
    den.group.visible = false;
    den.cool = 1.6;
  }
  const r = w.rift;
  if (r) {
    r.group.visible = false;
    if (r.chest) {
      game.scene.remove(r.chest.obj);
      r.chest = null;
    }
  }
  if (game.riftRun) {
    for (const m of game.monsters) if (m.realm === 'rift') m.dispose?.();
    game.monsters = game.monsters.filter((m) => m.realm !== 'rift');
    game.riftRun = null;
  }
  if (game.sky) game.sky.indoors = false;
}

export function leaveCave(game) {
  const w = game.world;
  const den = w.den;
  const P = game.player.pos;
  // Out onto a continent that is not made yet: it is made first, with the hunter still inside (crossing.js).
  if (game.crossing && !game.crossing.ready(continentAt(den.outside.x, den.outside.z))) {
    game.crossing.go(den.outside, () => leaveCave(game));
    return;
  }
  restoreOverworld(game);
  const o = den.outside;
  P.set(o.x, w.heightAt(o.x, o.z), o.z);
  const yaw = den.outerGate ? den.outerGate.yaw : Math.PI / 2;
  game.player.yaw = yaw;
  game.cam.targetYaw = den.outerGate || den.interior ? yaw + Math.PI : yaw;
  den.cool = 1.6;
  game.zone = den.outerGate || den.interior ? w.zoneAt(o.x, o.z) : 9;
  game.sky.indoors = false;
  game.snapCamera();
  if (den.outerGate || den.interior) {
    game.hud.setArea(den.area || 'Cinderfall');
    const [a, b] = den.areaBanner || ['The Smoking Mountain', 'Cinderfall'];
    game.hud.banner(a, b, 2400);
  } else {
    game.hud.setArea('Southford');
    game.hud.banner('River Vale', 'Southford', 2400);
  }
}

/** True when the World 1 server runs this hunter's monsters, so the den must not invent its own. */
function serverRuns(game) {
  return game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
}

/** The monster posts of a den: what stands where. The Darksycle den holds its dragon and the dragon's brood. */
function denPosts(den) {
  if (den.posts) return den.posts;
  return [
    { type: 'darksycledragon', x: den.nest.x, z: den.nest.z, delay: 40 },
    ...darksycleGuardPosts().map(([type, x, z]) => ({ type, x, z, delay: 25 })),
  ];
}

/**
 * Put the den's monsters in place. A post that has never been filled is filled at once; a post whose monster
 * is gone fills again after its respawn delay, counted from the moment the hunter is next here. On World 1 the
 * server runs the gate dens' monsters, so the den does not invent its own.
 */
function stockDen(game, den) {
  if (!game.spawner) return;
  // Every den, the Darksycle cave included: World 1 has its own dragon there (server/content.js darksycle_0).
  if (serverRuns(game)) return;
  const now = Date.now();
  denPosts(den).forEach((post, i) => {
    const st = den.state[i] || (den.state[i] = {});
    if (denMonster(game, den, i)) {
      st.spawned = true;
      st.freeAt = 0;
      return;
    }
    if (st.spawned && !st.freeAt) st.freeAt = now + post.delay * 1000;
    if (st.spawned && now < st.freeAt) return;
    const m = game.spawner.spawn(post.type, post.x, post.z, false);
    if (!m) return;
    m.realm = 'cave';
    m.denPost = `${den.kind}:${i}`;
    st.spawned = true;
    st.freeAt = 0;
  });
}

function denMonster(game, den, i) {
  const key = `${den.kind}:${i}`;
  return game.monsters.find((m) => m.denPost === key && !m.remove && !m.dead)
    || (den.kind === 'darksycle' && i === 0 && game.monsters.find((m) => m.type === 'darksycledragon' && m.realm === 'cave' && !m.remove && !m.dead));
}

/** The den keeps its monsters while the hunter is in it (twice a second is plenty). */
export function tendCaveDragon(game, dt) {
  const w = game.world;
  const den = w?.den;
  if (!den || w.realm !== 'cave') return;
  den.tend = (den.tend || 0) - dt;
  if (den.tend > 0) return;
  den.tend = 0.5;
  stockDen(game, den);
}
