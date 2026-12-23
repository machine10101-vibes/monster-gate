import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { CAVE_MOUTH, CAVE_OUTSIDE } from './southford.js';
import { placeRuneGate } from './runeGate.js';
import { DARKSYCLE_DEN, darksycleGuardPosts, inDarksycleHall } from '../data/darksycleDen.js';
import { instanceHint } from '../data/instances.js';

const CW = DARKSYCLE_DEN.w;
const CD = DARKSYCLE_DEN.d;
const OX = DARKSYCLE_DEN.ox;
const OZ = DARKSYCLE_DEN.oz;
const FLOOR = DARKSYCLE_DEN.floor;
/** Just over the hunter's head. The play camera sits above this, so the walls read as walls without covering the character. */
const WALL = 4.5;
/**
 * The way out: a corridor through the south wall, exactly as wide as the rune gate that stands across it
 * (9.2 wide, x 815.4 to 824.6), so its walls meet the gate's ends. It used to be three cells wider, and
 * invisible circles closed the open floor on either side of the gate.
 */
const inHall = inDarksycleHall;

/**
 * The Darksycle den. A small map of its own, placed far from Oakhollow so it
 * never shows through the town. Entering the Southford mouth swaps to it.
 */
export function buildCave(world) {
  const H = new Float32Array(CW * CD);
  const zone = new Uint8Array(CW * CD);
  const top = new Uint8Array(CW * CD);
  const tint = new Float32Array(CW * CD * 3);
  const pathMask = new Float32Array(CW * CD);
  const slope = new Float32Array(CW * CD);
  const forest = new Float32Array(CW * CD);
  for (let z = 0; z < CD; z++) {
    for (let x = 0; x < CW; x++) {
      const i = z * CW + x;
      const edge = x < 3 || z < 3 || x >= CW - 3 || z >= CD - 3;
      const hall = inHall(x, z);
      const nest = Math.hypot(x - DARKSYCLE_DEN.nest.x, z - DARKSYCLE_DEN.nest.z) < DARKSYCLE_DEN.nest.r;
      const bump = ((x * 17 + z * 31) % 5) * 0.12;
      let h = FLOOR;
      if (edge && !hall) h = WALL + bump;
      else if (nest) h = DARKSYCLE_DEN.nest.h;
      H[i] = h;
      const wall = h > FLOOR + 1.2;
      top[i] = wall ? TILE.STONE : TILE.DARK_STONE;
      tint[i * 3] = wall ? 0.62 : 0.78;
      tint[i * 3 + 1] = wall ? 0.58 : 0.68;
      tint[i * 3 + 2] = wall ? 0.7 : 0.95;
      zone[i] = 0;
      slope[i] = 0;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: CW, depth: CD, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'darksycle-cave';
  group.add(land);
  group.visible = false;

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
  };

  const lights = [];
  const torchAt = (lx, lz) => {
    const x = OX + lx;
    const z = OZ + lz;
    const y = sample(x, z);
    add(world.models.torchPurple, x, y, z, 0, 1);
    lights.push({ x, y: y + 1.55, z, color: 0xb25cff });
    world.circle(x, z, 0.15);
  };
  torchAt(6, 8);
  torchAt(6, 18);
  torchAt(34, 8);
  torchAt(34, 18);
  torchAt(16, 22);
  torchAt(24, 22);

  const crystalAt = (lx, lz, s, k) => {
    const x = OX + lx;
    const z = OZ + lz;
    add(world.models.crystals[k % 3], x, sample(x, z), z, k, s);
    world.circle(x, z, 0.4);
  };
  crystalAt(12, 8, 1.3, 0);
  crystalAt(28, 9, 1.1, 1);
  crystalAt(15, 14, 0.9, 2);
  crystalAt(26, 13, 1.2, 0);
  crystalAt(20, 6, 1.4, 1);

  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    const x = OX + 20 + Math.cos(ang) * 5.2;
    const z = OZ + 10 + Math.sin(ang) * 4.2;
    add(world.models.rocks[a % 4], x, sample(x, z), z, ang, 0.7);
    world.circle(x, z, 0.5);
  }

  // The way out is a rune gate across the hall. Walk into its opening to leave.
  const gateX = OX + 20;
  const gateZ = OZ + 28.4;
  placeRuneGate(world, { name: 'darksycle-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  // The gate's ends, between its pillars and the corridor walls, under its own stone.
  for (const lx of [-4, 4]) world.circle(gateX + lx, gateZ, 1);

  const minimap = paintCaveMap(H);

  function sample(x, z) {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= CW || lz >= CD) return 30;
    return H[lz * CW + lx];
  }

  return {
    kind: 'darksycle',
    name: 'Darksycle Den',
    banner: ['Dragon Cave', 'Darksycle Den'],
    enterNote: 'The Darksycle Dragon lairs here, and its brood of wraiths and void slimes haunts the walls. Walk back out to leave.',
    group,
    origin: { x: OX, z: OZ },
    w: CW,
    d: CD,
    minimap,
    lights,
    nest: { x: OX + 20, z: OZ + 10 },
    spawn: { x: OX + 20, z: OZ + 24 },
    exitZ: OZ + 28.4,
    gateX: OX + 20,
    mouth: CAVE_MOUTH,
    outside: { x: CAVE_OUTSIDE.x, y: 3, z: CAVE_OUTSIDE.z },
    cool: 0,
    respawn: 0,
    state: [],
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + CW && z < OZ + CD;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= CW || lz >= CD) return false;
      const hall = inHall(lx, lz);
      const edge = lx < 3 || lz < 3 || lx >= CW - 3 || lz >= CD - 3;
      if (edge && !hall) return false;
      const h = H[lz * CW + lx];
      return h < 8 && h > 0.5;
    },
  };
}

function paintCaveMap(H) {
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CD;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(CW, CD);
  for (let i = 0; i < CW * CD; i++) {
    const wall = H[i] > FLOOR + 1.2;
    img.data[i * 4] = wall ? 42 : 92;
    img.data[i * 4 + 1] = wall ? 36 : 62;
    img.data[i * 4 + 2] = wall ? 58 : 110;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#c45cff';
  ctx.fillRect(18, 8, 4, 4);
  return c;
}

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
  if (!game.started) return;
  const P = game.player.pos;
  if (w.realm !== 'cave') {
    if (c.cool <= 0) {
      const m = c.mouth;
      // The gate faces west and its opening is about 4.8 wide. Walk into it to go in.
      const dx = P.x - m.x;
      const dz = P.z - m.z;
      if (Math.abs(dz) < 2.3 && dx > -0.6 && dx < 2 && w.heightAt(P.x, P.z) < 6) {
        enterCave(game, c);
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
        enterCave(game, v);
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
  // The gate dens start with the camera behind the hunter, north-up like the minimap, so the cave
  // runs up the screen. (The Darksycle cave keeps its original view.)
  game.cam.targetYaw = den.outerGate ? 0 : Math.PI;
  den.cool = 1.4;
  game.zone = 'cave';
  // The Budge Nest is under the open sky; the caves are dark.
  game.sky.indoors = !den.outdoor;
  game.snapCamera();
  game.hud.setArea(den.name);
  game.hud.banner(den.banner[0], den.banner[1], 2600);
  game.hud.toast(den.enterNote, 3200);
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
