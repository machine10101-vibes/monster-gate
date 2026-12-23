// Page side of colliders.mjs: builds the den from two sources with a world that only records, and compares.
import * as THREE from 'three';
import { buildAtlas, toonMaterial, patchHide, patchTerrainGlow } from '/src/engine/materials.js';
import { GRIMTHRESH_DEN as V } from '/src/data/grimthreshDen.js';

export async function compare() {
    const run = async (path) => {
      const mod = await import(path);
      const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
      const mats = {
        terrain: patchTerrainGlow(toonMaterial({ map: buildAtlas().texture, vertexColors: true })),
        solid: patchHide(toonMaterial({ vertexColors: true }), 'solid'),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
        window: new THREE.MeshBasicMaterial({ vertexColors: true }),
      };
      const rec = (list) => ({ mats, lightSpots: [], circle: (x, z, r) => list.push([+x.toFixed(4), +z.toFixed(4), +r.toFixed(4)]), heightAt: () => V.outer.y, putAt() {} });
      const inside = [];
      const den = mod.buildGrimthreshDen(new Proxy(rec(inside), { get: (t, k) => (k in t ? t[k] : sink) }));
      const outside = [];
      mod.placeTitheBarn(new Proxy(rec(outside), { get: (t, k) => (k in t ? t[k] : sink) }));
      // Heights and walkable ground, sampled four times a stride over the whole den.
      const heights = [];
      const walk = [];
      for (let z = V.oz; z < V.oz + V.d; z += 0.25)
        for (let x = V.ox; x < V.ox + V.w; x += 0.25) {
          heights.push(+den.heightAt(x, z).toFixed(4));
          walk.push(den.walkable ? (den.walkable(x, z) ? 1 : 0) : 0);
        }
      const plain = (v) => JSON.stringify(v, (k, val) => (val && val.isObject3D ? undefined : typeof val === 'function' ? undefined : ArrayBuffer.isView(val) ? Array.from(val) : val));
      const rest = {};
      for (const k of Object.keys(den)) if (!['group', 'lights', 'update', 'minimap'].includes(k) && typeof den[k] !== 'function') rest[k] = plain(den[k]);
      return { inside, outside, heights: heights.join(), walk: walk.join(''), rest, keys: Object.keys(den).sort().join(), lights: den.lights.length };
    };
    const a = await run('/agent-logs/sheaf-art/.old/grimthreshDen.js');
    const b = await run('/src/world/grimthreshDen.js');
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const fields = {};
    for (const k of new Set([...Object.keys(a.rest), ...Object.keys(b.rest)])) fields[k] = a.rest[k] === b.rest[k];
    return {
      'colliders inside': [a.inside.length, b.inside.length, same(a.inside, b.inside)],
      'colliders at the barn': [a.outside.length, b.outside.length, same(a.outside, b.outside)],
      heights: [a.heights.length, b.heights.length, a.heights === b.heights],
      walkable: [a.walk.length, b.walk.length, a.walk === b.walk],
      'returned keys': [a.keys, b.keys, a.keys === b.keys],
      fields,
      lights: [a.lights, b.lights],
    };
  }
