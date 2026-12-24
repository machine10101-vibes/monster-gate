import * as THREE from 'three';
import { buildWoodStump } from './gatherModels.js';

/**
 * Every decorative tree in the world is a woodcutting node.
 *
 * Trees are drawn as instances (one InstancedMesh per model and area), so a tree here is a list of
 * {bucket, index} slots. Felling one zero-scales its slots and shows a stump; regrowth stamps the
 * original matrices back with a little pop. Nodes match the grove trees' shape, so gathering,
 * World 1 sync and respawn treat both the same way.
 */

const CELL = 12;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Distance from trunk centre to where the hunter stands, at scale 1. */
const REACH = { redwood: 2.5, baobab: 1.9, worldheart: 3.6, mangrove: 1.8 };
/** How thick a trunk is at waist height (its radius at scale 1), so the axe reaches it. */
const TRUNK = { redwood: 1.15, baobab: 0.72, worldheart: 1.7, mangrove: 0.5, emberwood: 0.4, palm: 0.34, birch: 0.18, maple: 0.2, acacia: 0.21 };

/** The World 1 id of a world tree: its type and position, so every client names it the same way. */
export function worldTreeId(type, x, z) {
  const r = (v) => Math.round(v * 2) / 2;
  return `wt:${type}:${r(x)}:${r(z)}`;
}

export const WORLD_TREE_ID = /^wt:([a-z]+):(-?\d+(?:\.5)?):(-?\d+(?:\.5)?)$/;

export function parseWorldTreeId(id) {
  const m = WORLD_TREE_ID.exec(String(id || ''));
  return m ? { type: m[1], x: Number(m[2]), z: Number(m[3]) } : null;
}

export class WorldTrees {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.grid = new Map();
    this.byId = new Map();
    this.active = new Set();
    this.stumpParts = {};
  }

  /** Register a placed tree. refs are the instance slots that draw it. */
  add(type, x, y, z, rotY, scale, refs) {
    const id = worldTreeId(type, x, z);
    if (this.byId.has(id)) {
      // Two props stamped on the same half-unit (a canopy and its trunk set): one node draws both.
      for (const r of refs || []) this.byId.get(id).refs.push(r);
      return this.byId.get(id);
    }
    const self = this;
    const node = {
      id,
      serverId: id,
      world: true,
      type,
      x,
      z,
      y,
      rotY,
      scale,
      refs,
      reach: (REACH[type] || 1.35) * Math.max(0.8, scale),
      trunk: (TRUNK[type] || 0.27) * scale,
      standX: x,
      standZ: z,
      ready: true,
      respawnT: 0,
      pop: 0,
      stump: null,
      shown: true,
      root: {
        scale: {
          setScalar: (s) => self.scaleTo(node, s),
          set: (sx) => self.scaleTo(node, sx),
        },
      },
      full: {
        rotation: { z: 0 },
        get visible() {
          return node.shown;
        },
        set visible(on) {
          self.show(node, on);
        },
      },
      dead: {
        get visible() {
          return !!node.stump?.visible;
        },
        set visible(on) {
          self.showStump(node, on);
        },
      },
    };
    this.list.push(node);
    this.byId.set(id, node);
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    let cell = this.grid.get(k);
    if (!cell) this.grid.set(k, (cell = []));
    cell.push(node);
    return node;
  }

  /** Forget a tree, or the part of one that `refs` draw (a tree taken out again before the world is drawn). */
  remove(node, refs) {
    if (!node || this.byId.get(node.id) !== node) return;
    if (refs && refs.length < node.refs.length) {
      node.refs = node.refs.filter((r) => !refs.includes(r));
      return;
    }
    this.byId.delete(node.id);
    const at = this.list.indexOf(node);
    if (at >= 0) this.list.splice(at, 1);
    const cell = this.grid.get(Math.floor(node.x / CELL) + ',' + Math.floor(node.z / CELL));
    const i = cell ? cell.indexOf(node) : -1;
    if (i >= 0) cell.splice(i, 1);
  }

  /** Trees with trunks within r of (x, z). */
  near(x, z, r) {
    const out = [];
    const c0 = Math.floor((x - r) / CELL);
    const c1 = Math.floor((x + r) / CELL);
    const d0 = Math.floor((z - r) / CELL);
    const d1 = Math.floor((z + r) / CELL);
    for (let cz = d0; cz <= d1; cz++)
      for (let cx = c0; cx <= c1; cx++) {
        const cell = this.grid.get(cx + ',' + cz);
        if (!cell) continue;
        for (const n of cell) if ((n.x - x) ** 2 + (n.z - z) ** 2 <= r * r) out.push(n);
      }
    return out;
  }

  /** Stand on the hunter's side of the trunk, just outside its collision. */
  aim(node, px, pz) {
    let dx = px - node.x;
    let dz = pz - node.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d;
    dz /= d;
    node.standX = node.x + dx * node.reach;
    node.standZ = node.z + dz * node.reach;
    return node;
  }

  stamp(node, fn) {
    for (const r of node.refs) {
      const mesh = r.bucket.mesh;
      if (!mesh) continue;
      mesh.setMatrixAt(r.index, fn(r.bucket.matrices[r.index]));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  show(node, on) {
    node.shown = !!on;
    this.stamp(node, (m) => (on ? m : ZERO));
    if (on) this.active.add(node);
  }

  scaleTo(node, s) {
    if (!node.shown) return;
    const k = new THREE.Matrix4().makeScale(s, s, s);
    this.stamp(node, (m) => (s === 1 ? m : m.clone().multiply(k)));
  }

  showStump(node, on) {
    if (on && !node.stump) {
      const parts = (this.stumpParts[node.type] ||= buildWoodStump(node.type, 3));
      const g = new THREE.Group();
      const w = this.world;
      for (const p of parts) {
        const mesh = new THREE.Mesh(p.geo, p.kind === 'solid' ? w.mats.solid : p.kind === 'glow' ? w.mats.glow : w.mats.window);
        mesh.castShadow = p.kind === 'solid';
        mesh.receiveShadow = true;
        g.add(mesh);
      }
      g.position.set(node.x, node.y, node.z);
      g.rotation.y = node.rotY;
      g.scale.setScalar(Math.min(1.6, 0.68 * Math.max(0.8, node.scale) * (node.reach / 1.35)));
      w.group.add(g);
      node.stump = g;
    }
    if (node.stump) node.stump.visible = !!on;
    if (on) this.active.add(node);
  }

  /** Felled trees count down and regrow; only trees that changed are visited. */
  tick(dt, game) {
    for (const n of this.active) {
      if (!n.ready) {
        n.respawnT -= dt;
        if (n.respawnT <= 0) {
          n.ready = true;
          n.dead.visible = false;
          n.full.visible = true;
          n.pop = 0.0001;
          game?.fx?.burst(n.x, n.y + 0.7, n.z, [0xffe9a0, 0xffffff], 8, 1.4, 0.06, 0.7, -0.5, 0.8);
        }
        continue;
      }
      if (n.pop > 0) {
        n.pop = Math.min(1, n.pop + dt * 3.2);
        const k = 1 - Math.pow(1 - n.pop, 3);
        this.scaleTo(n, 0.55 + 0.45 * k + Math.sin(n.pop * Math.PI) * 0.12);
        if (n.pop >= 1) {
          n.pop = 0;
          this.scaleTo(n, 1);
        }
        continue;
      }
      this.active.delete(n);
    }
  }
}
