import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { FLOOR_Y } from './stable.js';
import { buildHorseModel, animateHorse, layReins, horseReady, warmHorse } from './horseModels.js';
import { worldSeconds } from './worldClock.js';
import { CUPOLA, PADDOCK, RIDING, buildRidingRoof } from './ridingHall.js';
import { buildRidingInterior } from './ridingInterior.js';
import { buildCompass, buildPaddock, buildRidingBody, buildRidingSign, buildVane } from './ridingYard.js';

export { PADDOCK, RIDING };

/**
 * The Gilantre riding stable, where the stable master sells horses. A hunter walks in through the sliding doors:
 * an aisle runs the length of the building, three stalls open off it along the back wall (the alpha warhorse looks
 * out over the middle door), the stable master keeps the office at the left end behind a counter, and the feed room
 * is at the right end. Outside: a timber frame on a rubble-stone plinth, shuttered windows with flower boxes, a
 * hay-loft dormer with its hoist, a stove chimney, a white cupola with a galloping-horse weathervane, a cobbled yard
 * with a hitching rail, mounting block and pump trough, and a fenced paddock where a bay grazes.
 *
 * Like the smithy (smithy.js) the roof is a model of its own, lifted off while a hunter is inside (world.walkIns).
 * The pieces are built in ridingHall.js (walls and roof), ridingInterior.js and ridingYard.js (yard, paddock, vane, sign).
 *
 * Local space: origin at the front-centre of the building on the ground, the doors facing +z. The building spans
 * x -8..8 and z -8..0, the yard runs out to z 4.5 and the paddock stands to the building's left (-x).
 */

/**
 * Where the stable master stands (behind the office counter, facing the aisle) and where each display horse waits:
 * the alpha in the middle stall with its head out over the door, the bay grazing in the paddock. Stable space.
 */
export const RIDING_SPOTS = {
  master: { x: -6.05, z: -2.2, yaw: Math.PI / 2 },
  alpha: { x: 0, z: -5.05, yaw: 0 },
  horse: { x: PADDOCK.x + 2.0, z: PADDOCK.z - 2.0, yaw: 2.55 },
};

/** What the two do with their day, and how often each: the bay is out at grass, the alpha has its door to look over. */
const PADDOCK_DAY = { graze: 9, look: 2, stand: 1, rest: 2, shake: 1, stamp: 1, round: 1, snort: 1, toss: 0.5, whinny: 0.4 };
const STALL_DAY = { look: 5, stand: 2, toss: 1.5, snort: 1.5, shake: 1, whinny: 1, stamp: 1, rest: 1 };

let cache = null;
function geometry(seed) {
  if (!cache || cache.seed !== seed) {
    cache = {
      seed,
      body: buildRidingBody(seed),
      roof: buildRidingRoof(seed),
      interior: buildRidingInterior(seed),
      paddock: buildPaddock(seed),
      compass: buildCompass(seed),
      vane: buildVane(seed),
      sign: buildRidingSign(seed),
    };
  }
  return cache;
}

let defaultMats = null;
function materials() {
  if (!defaultMats)
    defaultMats = {
      solid: withSkins(toonMaterial({ vertexColors: true })),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
  return defaultMats;
}

function meshes(parts, mats, name) {
  const g = new THREE.Group();
  g.name = name;
  for (const p of parts) {
    const mesh = new THREE.Mesh(p.geo, mats[p.kind] || mats.solid);
    mesh.userData.sharedGeo = true;
    if (p.kind === 'solid') {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    g.add(mesh);
  }
  return g;
}

/**
 * Builds the riding stable. Returns { group, roof, interior, paddock, vane: { compass, spin }, sign, parts }:
 *  group     THREE.Group at the building's front-centre on the ground, the doors facing +z; holds everything
 *  roof      the gables, loft, roof, dormer, cupola, chimney stack and weathervane: hide it while a hunter is inside
 *  interior  the floors, stalls, office and feed room: hide it from afar
 *  paddock   the paddock (at PADDOCK.x/z), where the bay grazes
 *  vane      the weathervane's compass (turn it to face world north) and the horse that swings in the wind
 * opts: { seed = 23, mats = { solid, glow, window } }.
 */
export function buildRidingStable(opts = {}) {
  const seed = opts.seed ?? 23;
  const mats = opts.mats || materials();
  const geo = geometry(seed);
  const group = new THREE.Group();
  group.name = 'riding-stable';
  group.add(meshes(geo.body, mats, 'riding-stable-building'));
  const roof = meshes(geo.roof, mats, 'riding-stable-roof');
  group.add(roof);
  const inside = meshes(geo.interior, mats, 'riding-stable-interior');
  group.add(inside);
  const paddock = meshes(geo.paddock, mats, 'riding-paddock');
  paddock.position.set(PADDOCK.x, 0, PADDOCK.z);
  group.add(paddock);
  const compassG = meshes(geo.compass, mats, 'riding-vane-compass');
  compassG.position.set(0, CUPOLA.apex, -RIDING.depth / 2);
  roof.add(compassG);
  const spin = meshes(geo.vane, mats, 'riding-vane');
  spin.position.set(0, CUPOLA.apex + 1.2, -RIDING.depth / 2);
  roof.add(spin);
  const board = meshes(geo.sign, mats, 'riding-sign');
  board.position.set(7.875, 2.43, 0.825);
  group.add(board);
  return { group, roof, interior: inside, paddock, vane: { compass: compassG, spin }, sign: board, parts: geo };
}

/** Stable space to world space for a site { x, z, yaw }. */
export function ridingToWorld(site, lx, lz) {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  return { x: site.x + lx * c + lz * s, z: site.z - lx * s + lz * c };
}

/** World space to stable space for a site { x, z, yaw }. */
export function ridingFromWorld(site, x, z) {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  const dx = x - site.x;
  const dz = z - site.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** Inside the walls, or on the doorstep so the roof is already off as a hunter steps in (stable space). */
export function ridingInside(lx, lz) {
  const { width: W, depth: D } = RIDING;
  return (Math.abs(lx) < W / 2 && lz > -D && lz < 0) || (Math.abs(lx) < 1.6 && lz >= 0 && lz < 0.9);
}

/** Where the raised floor is underfoot: inside the walls and across the threshold (stable space). */
export function ridingFloor(lx, lz) {
  return (Math.abs(lx) < 7.75 && lz > -7.75 && lz < -0.25) || (Math.abs(lx) < RIDING.door && lz >= -0.25 && lz < 0.25);
}

/**
 * Collision shapes in stable space: boxes { x, z, hw, hd } (axis-aligned in stable space) and circles { x, z, r }.
 * The walls with the doorway left open, the chimney, the office behind its counter, the stalls and the feed room
 * behind their fronts, the trough and bench inside, the props in the yard, the paddock fence (gate open) and its
 * fittings, and the alpha's head over its door.
 */
export function ridingColliders() {
  const { width: W, depth: D, door, stallFront: F } = RIDING;
  const P = PADDOCK;
  const side = (W / 2 + 0.125 - door) / 2;
  const boxes = [
    { x: -door - side, z: -0.125, hw: side, hd: 0.25 },
    { x: door + side, z: -0.125, hw: side, hd: 0.25 },
    { x: 0, z: -D + 0.0625, hw: W / 2 + 0.125, hd: 0.1875 },
    { x: -W / 2 + 0.0625, z: -D / 2, hw: 0.1875, hd: D / 2 + 0.125 },
    { x: W / 2 - 0.0625, z: -D / 2, hw: 0.1875, hd: D / 2 + 0.125 },
    { x: -8.4375, z: -4, hw: 0.4375, hd: 0.875 },
    { x: (-7.75 + RIDING.office - 0.075) / 2, z: -4, hw: (7.75 + RIDING.office - 0.075) / 2, hd: 3.75 },
    { x: 0, z: (-7.75 + F + 0.125) / 2, hw: 4.875, hd: (7.75 + F + 0.125) / 2 },
    { x: 6.3125, z: (-7.75 + F + 0.125) / 2, hw: 1.4375, hd: (7.75 + F + 0.125) / 2 },
    { x: 7.425, z: -2.6, hw: 0.325, hd: 1.0 },
    { x: 3.75, z: -0.5, hw: 0.75, hd: 0.25 },
    { x: 6.3, z: 0.7, hw: 1.2, hd: 0.45 },
    { x: -2.475, z: 2.35, hw: 0.625, hd: 0.45 },
    { x: 9.33, z: -5.43, hw: 1.0, hd: 1.22 },
    { x: -5.575, z: 0.3125, hw: 0.6, hd: 0.2 },
    { x: P.x - P.hw + 0.62, z: P.z - 1.3, hw: 0.35, hd: 1.25 },
    { x: P.x + 3.55, z: P.z - P.hd + 0.58, hw: 1.1, hd: 0.42 },
  ];
  const circles = [
    { x: -9.3, z: 1.1, r: 0.55 },
    { x: -8.55, z: -1.45, r: 0.5 },
    { x: 7.62, z: 0.7, r: 0.2 },
    { x: 8.92, z: 0.47, r: 0.42 },
    { x: 9.55, z: -2.0, r: 0.55 },
    { x: -3.5, z: 3.0, r: 0.26 },
    { x: 2.5, z: -3.45, r: 0.24 },
    { x: 0, z: F + 0.38, r: 0.32 },
  ];
  for (let x = -7.0; x <= -4.0; x += 0.5) circles.push({ x, z: 2.5, r: 0.18 });
  const fence = (ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.55));
    for (let i = 0; i <= n; i++) circles.push({ x: P.x + ax + ((bx - ax) * i) / n, z: P.z + az + ((bz - az) * i) / n, r: 0.24 });
  };
  fence(-P.hw, -P.hd, P.hw, -P.hd);
  fence(-P.hw, -P.hd, -P.hw, P.hd);
  fence(P.hw, -P.hd, P.hw, P.hd);
  fence(-P.hw, P.hd, -P.gate, P.hd);
  fence(P.gate, P.hd, P.hw, P.hd);
  fence(-P.gate + 0.19, P.hd - 0.2, -P.gate + 0.19, P.hd - 2.3);
  return { boxes, circles };
}

/** Collision circles along a display horse standing at a spot (stable space). */
export function horseColliders(spot, scale = 1) {
  const fx = Math.sin(spot.yaw);
  const fz = Math.cos(spot.yaw);
  return [-0.75, 0, 0.75].map((d) => ({ x: spot.x + fx * d * scale, z: spot.z + fz * d * scale, r: 0.42 * scale }));
}

/** Lantern light in stable space: over the doors, down the aisle, over the office counter. */
export const RIDING_LIGHTS = [
  { x: 0, y: 2.6, z: 0.7, color: 0xffb347 },
  { x: 0, y: 2.4, z: -2.1, color: 0xffb347 },
  { x: -5.0, y: 2.3, z: -2.2, color: 0xffb347 },
];

/** Which way the wind blows the vane (world yaw), from the world clock so every hunter sees the same. */
export const windYaw = (t) => 0.6 + Math.sin(t * 0.031) * 0.9 + Math.sin(t * 0.17 + 1) * 0.12;

const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 50));

/**
 * Places the riding stable at a site { x, z, yaw = PI } (its front-centre; yaw in quarter turns): the building on
 * the ground, its colliders, light spots, and a walk-in hall in world.walkIns so the roof lifts off inside and
 * world.heightAt stands hunters on the floor. Returns { x, z, y, yaw, site, hall, stable, horses, near, tick }:
 * near(px, pz) shows the interior and the display horses within sight (building the horses on idle time the
 * first time a hunter comes close), tick(t, dt) swings the vane and animates the horses.
 */
export function placeRidingStable(world, opts) {
  const site = { x: opts.x, z: opts.z, yaw: opts.yaw ?? Math.PI };
  const y = opts.y ?? world.heightAt(site.x, site.z);
  const stable = buildRidingStable({ seed: opts.seed ?? 23, mats: world.mats });
  stable.group.position.set(site.x, y, site.z);
  stable.group.rotation.y = site.yaw;
  world.group.add(stable.group);
  stable.vane.compass.rotation.y = -site.yaw;

  const q = ((Math.round(site.yaw / (Math.PI / 2)) % 4) + 4) % 4;
  const { boxes, circles } = ridingColliders();
  for (const b of boxes) {
    const p = ridingToWorld(site, b.x, b.z);
    world.box(p.x, p.z, q % 2 ? b.hd : b.hw, q % 2 ? b.hw : b.hd);
  }
  for (const c of [...circles, ...horseColliders(RIDING_SPOTS.horse)]) {
    const p = ridingToWorld(site, c.x, c.z);
    world.circle(p.x, p.z, c.r);
  }
  // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
  for (let lz = -9; lz <= 5.51; lz += 1.5)
    for (let lx = -26; lx <= 11.51; lx += 1.5) {
      const p = ridingToWorld(site, lx, lz);
      world.occupy(p.x, p.z, 1.6);
    }
  for (const l of RIDING_LIGHTS) {
    const p = ridingToWorld(site, l.x, l.z);
    world.lightSpots.push({ x: p.x, y: y + l.y, z: p.z, color: l.color });
  }

  const centre = ridingToWorld(site, 0, -RIDING.depth / 2);
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  const local = (px, pz) => {
    const dx = px - site.x;
    const dz = pz - site.z;
    return [dx * c - dz * s, dx * s + dz * c];
  };
  const hall = {
    x: centre.x,
    y,
    z: centre.z,
    group: stable.group,
    roof: stable.roof,
    name: 'Riding Stable',
    inside(px, pz) {
      if (Math.abs(px - centre.x) > 9 || Math.abs(pz - centre.z) > 9) return false;
      const [lx, lz] = local(px, pz);
      return ridingInside(lx, lz);
    },
    floorAt(px, pz) {
      if (Math.abs(px - centre.x) > 9 || Math.abs(pz - centre.z) > 9) return null;
      const [lx, lz] = local(px, pz);
      return ridingFloor(lx, lz) ? y + RIDING.floor : null;
    },
  };
  (world.walkIns ||= []).push(hall);

  // The display horses: the bay grazing in the paddock, the alpha looking out over its stall door.
  const horses = {};
  let wanted = false;
  let queued = false;
  const build = () => {
    queued = false;
    const kind = !horses.horse ? 'horse' : !horses.alpha ? 'alpha' : null;
    if (!kind) return;
    // Sculpted a piece at a time while the browser is idle, then put in its place.
    if (!horseReady(kind)) {
      queued = true;
      warmHorse(kind, build);
      return;
    }
    const spot = RIDING_SPOTS[kind];
    const m = buildHorseModel(kind);
    m.root.position.set(spot.x, kind === 'alpha' ? RIDING.floor + 0.02 : FLOOR_Y, spot.z);
    m.root.rotation.y = spot.yaw;
    m.root.visible = shown;
    stable.group.add(m.root);
    horses[kind] = m;
    if (!horses.alpha) {
      queued = true;
      idle(build);
    }
  };
  let shown = true;
  const near = (px, pz) => {
    const d = Math.hypot(px - centre.x, pz - centre.z);
    const showInside = d < 60;
    if (stable.interior.visible !== showInside) stable.interior.visible = showInside;
    shown = d < 120;
    for (const m of Object.values(horses)) if (m.root.visible !== shown) m.root.visible = shown;
    if (d < 150 && !wanted) wanted = true;
    if (wanted && !queued && (!horses.horse || !horses.alpha)) {
      queued = true;
      idle(build);
    }
  };
  const tick = (t, dt) => {
    stable.vane.spin.rotation.y = windYaw(t) - site.yaw;
    if (!shown) return;
    const clock = worldSeconds();
    const bay = horses.horse;
    if (bay) {
      animateHorse(bay, t, dt, 0, { clock, who: 3, habits: PADDOCK_DAY });
      layReins(bay, null);
    }
    const alpha = horses.alpha;
    if (alpha) {
      animateHorse(alpha, t, dt, 0, { clock, who: 8, habits: STALL_DAY });
      layReins(alpha, null);
    }
  };
  return { x: site.x, z: site.z, y, yaw: site.yaw, site, centre, hall, stable, horses, near, tick };
}
