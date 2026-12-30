import * as THREE from 'three';
import { SceneryGrid } from './sceneryGrid.js';

/**
 * The finest leaves of the woods, drawn only round the hunter.
 *
 * A tree's model is one geometry whose last triangles are its loose leaves (`userData.core` says where they start,
 * plantKit.js). A tile draws all its trees without them; each such mesh carries a second one, the leaves alone, that
 * holds just the trees within the ring. Both read the same buffers. At the ring's edge a leaf is a few pixels across
 * and the colour of the crown behind it, so it comes and goes unseen.
 */

/** How far out loose leaves are drawn, as a share of the landscape detail's own radius. */
export const LEAF_SHARE = 0.62;
/** The hunter walks this far before the ring is filled again. */
const STEP = 5;

const m4 = new THREE.Matrix4();

function share(geo, from, count) {
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name]);
  g.setIndex(geo.index);
  g.boundingSphere = geo.boundingSphere;
  g.boundingBox = geo.boundingBox;
  g.setDrawRange(from, count);
  return g;
}

/** Fewer loose leaves than this (in index entries) are not worth a mesh of their own: the plant is drawn whole. */
const FEW = 1200;
const parted = (geo) => geo.userData.core != null && geo.index.count - geo.userData.core >= FEW;

/** The geometry a whole tile of this prop is drawn with: all of it, or all but its loose leaves. */
export function bodyOf(geo) {
  if (!parted(geo)) return geo;
  const core = geo.userData.core;
  return (geo.userData.body ||= share(geo, 0, core));
}

const leavesOf = (geo) => (geo.userData.leaves ||= share(geo, geo.userData.core, geo.index.count - geo.userData.core));

export class LeafRing {
  /** `made` is told of each mesh of leaves the ring makes. */
  constructor(made = null) {
    this.made = made;
    this.rows = new Set();
    this.grid = new SceneryGrid([]);
    this.local = new Set();
    /** Where the ring was last filled: { x, z, r }. */
    this.at = null;
  }

  /** `mesh` draws the bodies of `geo`; its leaves will follow the hunter. */
  add(mesh, geo) {
    if (!parted(geo)) return;
    // The standing footprint includes trees temporarily felled or later regrown.
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    const s = mesh.boundingSphere;
    const row = { mesh, geo, leaves: null, version: -1, sphere: { x: s.center.x, z: s.center.z, r: s.radius } };
    this.rows.add(row);
    this.grid.add(row);
    this.at = null;
  }

  /** Forget the meshes `gone` holds (a tile that is streamed out). */
  drop(gone) {
    for (const row of this.rows) {
      if (!gone(row.mesh)) continue;
      row.leaves?.dispose();
      this.grid.remove(row);
      this.local.delete(row);
      this.rows.delete(row);
    }
  }

  /** Called every frame; it fills the ring again when the hunter has moved, or a tree in it was felled or grew back. */
  follow(x, z, radius) {
    const at = this.at;
    const fresh = !at || at.r !== radius || (x - at.x) ** 2 + (z - at.z) ** 2 > STEP * STEP;
    if (fresh) {
      this.at = { x, z, r: radius };
      const next = new Set();
      for (const row of this.grid.nearby(x, z, radius).candidates) {
        const s = row.sphere;
        if (Math.hypot(s.x - x, s.z - z) < radius + s.r) next.add(row);
      }
      for (const row of this.local) if (!next.has(row) && row.leaves) row.leaves.visible = false;
      this.local = next;
    }
    for (const row of this.local) {
      const version = row.mesh.instanceMatrix.version;
      if (!fresh && version === row.version) continue;
      row.version = version;
      this.fill(row, this.at, radius);
    }
  }

  fill(row, { x, z }, radius) {
    const src = row.mesh.instanceMatrix.array;
    let leaves = row.leaves;
    let n = 0;
    for (let i = 0; i < row.mesh.count; i++) {
      const o = i * 16;
      // A felled tree is stamped to nothing.
      if (src[o + 5] === 0 || (src[o + 12] - x) ** 2 + (src[o + 14] - z) ** 2 > radius * radius) continue;
      if (!leaves) {
        leaves = row.leaves = new THREE.InstancedMesh(leavesOf(row.geo), row.mesh.material, row.mesh.count);
        leaves.castShadow = row.mesh.castShadow;
        leaves.receiveShadow = row.mesh.receiveShadow;
        leaves.matrixAutoUpdate = false;
        leaves.raycast = () => {};
        leaves.boundingSphere = new THREE.Sphere();
        // Under the bodies' own mesh, so it is parked, brought back and taken away with them.
        row.mesh.add(leaves);
        this.made?.(leaves);
      }
      leaves.setMatrixAt(n++, m4.fromArray(src, o));
    }
    if (!leaves) return;
    leaves.count = n;
    leaves.visible = n > 0;
    if (!n) return;
    leaves.instanceMatrix.needsUpdate = true;
    leaves.boundingSphere.center.set(x, row.mesh.boundingSphere.center.y, z);
    leaves.boundingSphere.radius = radius + row.mesh.boundingSphere.radius * 0.2 + 12;
  }
}
