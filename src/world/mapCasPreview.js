import * as THREE from 'three';
import { W, buildTerrainMeshes } from './terrain.js';
import { buildTileWater, buildTileRivers } from './casindoraWater.js';
import { dressCasTile } from './casindoraDress.js';
import { casPlan, underDeck } from './casindoraTerrain.js';
import { casTileData } from './mapGround.js';
import { CAS_ORIGIN, CAS_TILE as T } from '../data/casindora.js';
import { blendIntoDrawn, drawnCell, drawnData } from './landBlend.js';
import { relaxLedges } from './relax.js';
import { falenstineLandAt } from './casindoraStream.js';

/**
 * A Casindora tile the hunter has not been near yet, made only to be seen on the world map: the same ground mesh,
 * water, rivers, trees, rocks and buildings the tile has when it is built around a hunter, from the same data and the
 * same dressing, but nothing else. No colliders, no folk, no choppable trees, nothing added to the world's lands: it is
 * put in the scene only for the moment its photo is taken (mapPhoto.js) and is kept, out of the scene, for the next.
 */

/** Previews kept between photos. A tile is a ground mesh and a few hundred instanced props. */
const KEEP = 12;
const previews = new Map();

export const casPreviewKey = (cx, cz) => cx + ',' + cz;

/** The preview of a tile when it has been made, else null. */
export function casPreview(key) {
  const p = previews.get(key);
  if (!p) return null;
  previews.delete(key);
  previews.set(key, p);
  return p;
}

function dispose(p) {
  p.group.removeFromParent();
  p.group.traverse((o) => {
    o.userData.ground?.dispose();
    if (o.isInstancedMesh) o.dispose();
    else if (o.isMesh || o.isPoints) o.geometry?.dispose();
  });
}

/** Drop every preview (the map was closed for good, or the world changed). */
export function clearCasPreviews() {
  for (const p of previews.values()) dispose(p);
  previews.clear();
}

/** A placer for the dressing that only records where each prop stands, as instancing buckets. */
function recordingPlacer(group) {
  const buckets = new Map();
  const ctx = {
    place(parts, x, y, z, rotY = 0, scale = 1, opts = {}) {
      if (!Array.isArray(parts)) return;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
        new THREE.Vector3(scale, opts.scaleY ?? scale, scale)
      );
      for (const p of parts) {
        if (!p?.geo) continue;
        const kind = p.kind === 'solid' && opts.cover ? 'cover' : p.kind;
        const key = kind + '|' + p.geo.uuid;
        let b = buckets.get(key);
        if (!b) buckets.set(key, (b = { geo: p.geo, kind, matrices: [] }));
        b.matrices.push(m);
      }
    },
    circle() {},
    box() {},
    add(obj) {
      group.add(obj);
    },
  };
  return { ctx, buckets };
}

/**
 * Make the preview of tile (cx, cz). A generator: it yields between steps so the work can be spread out, and returns
 * the preview ({ key, group }) or null when it cannot be made here.
 */
export function* buildCasPreview(world, cx, cz) {
  const key = casPreviewKey(cx, cz);
  const have = casPreview(key);
  if (have) return have;
  if (!world?.casindora || !world.models || !world.mats?.terrain) return null;
  // The continent's plan (roads, rivers, towns): made once, already in hand once the painted map was drawn.
  const plan = world.casindora.plan || casPlan();
  const data = yield* casTileData(world, cx, cz);
  if (!data) return null;
  const info = { cx, cz, key, x0: CAS_ORIGIN.x + cx * T, z0: CAS_ORIGIN.z + cz * T };
  // Shaded into Falenstine's country at the border, as the streamed tile is.
  const drawn = { x0: info.x0, z0: info.z0, data };
  blendIntoDrawn(drawn, (x, z) => falenstineLandAt(world, x, z));
  const shift = relaxLedges(data, { ox: info.x0, oz: info.z0, smooth: data.smooth });
  const group = new THREE.Group();
  group.name = `map-preview-${key}`;
  group.add(
    buildTerrainMeshes(drawnData(drawn), world.mats.terrain, {
      ox: info.x0,
      oz: info.z0,
      smooth: data.smooth,
      shift,
      beyond: (x, z) => drawnCell(world.lands || [], info.x0 + x, info.z0 + z) || data.beyond(x, z),
      under: (x, z) => underDeck(cx * T + x, cz * T + z),
      outside: (x, z) => {
        const k = x + ',' + z;
        if (data.ring?.has(k)) return data.ring.get(k);
        const other = world.landAt?.(info.x0 + x, info.z0 + z);
        if (other?.data) return other.data.H[(Math.floor(info.z0 + z) - other.z0) * W + (Math.floor(info.x0 + x) - other.x0)];
        return null;
      },
    })
  );
  yield;
  const water = buildTileWater(data, cx, cz, world.waterMat, shift);
  if (water) group.add(water);
  const rivers = buildTileRivers(plan, cx, cz);
  if (rivers) group.add(rivers);
  yield;
  const { ctx, buckets } = recordingPlacer(group);
  const dress = dressCasTile(world, { info, group }, data, ctx, plan);
  if (dress && typeof dress.next === 'function') {
    let d = dress.next();
    while (!d.done) {
      yield;
      d = dress.next();
    }
  }
  for (const b of buckets.values()) {
    const mat = b.kind === 'solid' ? world.mats.solid : b.kind === 'cover' ? world.mats.cover : world.mats[b.kind];
    if (!mat || !b.matrices.length) continue;
    const mesh = new THREE.InstancedMesh(b.geo, mat, b.matrices.length);
    for (let i = 0; i < b.matrices.length; i++) mesh.setMatrixAt(i, b.matrices[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.updateMatrixWorld(true);
  const p = { key, group };
  previews.set(key, p);
  while (previews.size > KEEP) {
    const old = previews.keys().next().value;
    dispose(previews.get(old));
    previews.delete(old);
  }
  return p;
}
