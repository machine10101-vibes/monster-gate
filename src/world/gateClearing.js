import * as THREE from 'three';

/**
 * Keeps the ground at every gate clear: the hunter waygate, the teleport portals and the overworld Monster Gates,
 * and the ground of a walk-in hall raised after the land was dressed (world.clearGrounds).
 *
 * The landscape is dressed by many passes (trees, cover, biome detail, woodlands, villages), several of them before
 * the gates are placed, so a palm or a boulder can land in an arch. This pass runs once, after everything is placed
 * and before the props are uploaded: any prop whose footprint reaches into a gate's clear ground is taken out, with
 * its collider and, for a tree, its woodcutting node. A gate's own dressing (its torches, the crystals that frame it)
 * is registered with `markGateDressing` and kept.
 */

/** Clear ground: a disc around the gate and a lane through the opening (both ways for an arch you walk through). */
export const GATE_CLEARANCE = {
  waygate: { r: 3.2, lane: 5.5, half: 1.9, both: true },
  portal: { r: 3.2, lane: 5.5, half: 1.9, both: true },
  rune: { r: 4.6, lane: 7.5, half: 2.7, both: false },
  hall: { r: 4.4, lane: 6, half: 1.6, both: false },
};

/** Props more than this far above the gate's base (on a cliff over a cave mouth) do not crowd it. */
const ABOVE = 3.5;

/**
 * The overworld gates with their clear ground. `dir` is the way through the opening. A gate that needs more room than
 * its kind is given (a cave mouth with a long way in) says so in `clear` when it is placed, and names any other bare
 * ground of its setting in `clearAlso` (discs: x, z, r).
 */
export function gateZones(world) {
  const out = [];
  const add = (kind, name, site, yawThrough) => {
    if (!site || !Number.isFinite(site.x) || !Number.isFinite(site.z)) return;
    out.push({ kind, name, x: site.x, z: site.z, y: site.y ?? world.heightAt(site.x, site.z), dir: { x: Math.sin(yawThrough), z: Math.cos(yawThrough) }, ...GATE_CLEARANCE[kind], ...(site.clear || {}) });
  };
  // The waygate's pillars stand north and south of it: the way through runs east and west.
  add('waygate', 'waygate', world.waygate, Math.PI / 2);
  for (const t of world.teleports || []) add('portal', t.id, t, t.yaw || 0);
  for (const g of world.runeGates || []) {
    if (g.mapParent && g.mapParent !== world.group) continue;
    add('rune', g.name, g, g.yaw || 0);
    // Ground that is part of the gate's setting and kept bare at any height (the rock a cave mouth is cut into).
    for (const d of g.clearAlso || []) out.push({ kind: 'rune', name: g.name, x: d.x, z: d.z, y: Infinity, dir: { x: 0, z: 1 }, r: d.r, lane: 0, half: 0, both: false });
  }
  // Walk-in halls that ask for it (world.clearGrounds: name, x, z, y, yaw of the door, r).
  for (const c of world.clearGrounds || []) add('hall', c.name, { ...c, clear: c.r ? { r: c.r } : null }, c.yaw || 0);
  return out;
}

/** How far (x, z) is outside a zone's clear ground (0 or less: inside). */
export function outsideZone(zone, x, z) {
  const dx = x - zone.x;
  const dz = z - zone.z;
  const disc = Math.hypot(dx, dz) - zone.r;
  const along = dx * zone.dir.x + dz * zone.dir.z;
  const across = Math.abs(dx * zone.dir.z - dz * zone.dir.x);
  const reach = zone.both ? Math.abs(along) : along;
  // Distance to the lane rectangle: [0, lane] (or [-lane, lane]) along, [-half, half] across.
  const a = reach < 0 ? -reach : Math.max(0, reach - zone.lane);
  const c = Math.max(0, across - zone.half);
  const lane = Math.hypot(a, c);
  return Math.min(disc, lane);
}

const key = (x, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`;

/** Keep the prop stamped at (x, z) even inside a gate's clear ground: it belongs to the gate. */
export function markGateDressing(world, x, z) {
  (world.gateDressing ||= new Set()).add(key(x, z));
}

const footprints = new WeakMap();
/** Half the horizontal size of a geometry at scale 1. */
function footprint(geo) {
  let f = footprints.get(geo);
  if (f === undefined) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox;
    f = Math.max(Math.abs(b.min.x), Math.abs(b.max.x), Math.abs(b.min.z), Math.abs(b.max.z));
    footprints.set(geo, f);
  }
  return f;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Takes out every prop that crowds a gate. Runs on the pending instance buckets, before they become meshes.
 * Returns what was removed, for tests and the debug log.
 */
export function clearGateGrounds(world) {
  const zones = gateZones(world);
  const removed = [];
  if (!zones.length || !world.instances?.size) return removed;
  const keep = world.gateDressing || new Set();
  const reach = Math.max(...zones.map((z) => Math.max(z.r, z.lane) + 12));

  // Every part of a prop shares its stamp's position: decide per position, so a canopy never loses its trunk.
  const stamps = new Map();
  for (const bucket of world.instances.values()) {
    const f = footprint(bucket.geo);
    bucket.matrices.forEach((m, index) => {
      const e = m.elements;
      const x = e[12];
      const z = e[14];
      const near = zones.filter((zn) => Math.abs(x - zn.x) < reach && Math.abs(z - zn.z) < reach);
      if (!near.length) return;
      const k = key(x, z);
      let s = stamps.get(k);
      if (!s) stamps.set(k, (s = { x, y: e[13], z, size: 0, slots: [], near }));
      const scale = Math.hypot(e[0], e[1], e[2]);
      s.size = Math.max(s.size, f * scale);
      s.slots.push({ bucket, index });
    });
  }

  const gone = new Set();
  for (const [k, s] of stamps) {
    if (keep.has(k)) continue;
    const hit = s.near.find((zn) => s.y - zn.y < ABOVE && outsideZone(zn, s.x, s.z) < s.size * 0.75);
    if (!hit) continue;
    for (const { bucket, index } of s.slots) bucket.matrices[index] = ZERO.clone();
    gone.add(k);
    removed.push({ gate: hit.name, x: s.x, z: s.z, size: s.size, geo: s.slots[0].bucket.geo });
  }
  if (!gone.size) return removed;

  // Their colliders go too: a collider stamped on the same spot as a removed prop is that prop's.
  const dead = new Set();
  // A collider set off its prop (a fence rail's, a doorway's posts) names the prop's stamp in `of`.
  for (const list of world.buckets?.values() || []) for (const c of list) if (gone.has(key(c.x, c.z)) || (c.of && gone.has(key(c.of.x, c.of.z)))) dead.add(c);
  if (dead.size) for (const [k, list] of world.buckets) world.buckets.set(k, list.filter((c) => !dead.has(c)));

  // A tree that is gone cannot be felled.
  const trees = world.worldTrees;
  if (trees) {
    trees.list = trees.list.filter((n) => !gone.has(key(n.x, n.z)));
    for (const [id, n] of trees.byId) if (gone.has(key(n.x, n.z))) trees.byId.delete(id);
    for (const [k, cell] of trees.grid) trees.grid.set(k, cell.filter((n) => !gone.has(key(n.x, n.z))));
  }
  return removed;
}
