// Page side of cover.mjs: builds one den from two sources with a world that only records, and compares the cells.
import * as THREE from 'three';
import { buildAtlas, toonMaterial, patchHide, patchTerrainGlow } from '/src/engine/materials.js';

/** A shot leaves a hunter's hands about this far over the floor, and dies in ground this much higher than itself. */
const SHOT = 1.1;
const OVER = 0.9;

export async function compare(file, build, dataName, tag) {
  const V = (await import(`/src/data/${file}.js`))[dataName];
  const run = async (path) => {
    const mod = await import(path);
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
    const mats = {
      terrain: patchTerrainGlow(toonMaterial({ map: buildAtlas().texture, vertexColors: true })),
      solid: patchHide(toonMaterial({ vertexColors: true }), 'solid'),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      window: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    const circles = [];
    const world = { mats, lightSpots: [], circle: (x, z, r) => circles.push([+x.toFixed(3), +z.toFixed(3), +r.toFixed(3)]), heightAt: () => 0, putAt() {} };
    return { den: mod[build](new Proxy(world, { get: (t, k) => (k in t ? t[k] : sink) })), circles };
  };
  const a = await run(`/agent-logs/den-cover/.old/${tag}/${file}.js`);
  const b = await run(`/src/world/${file}.js`);
  const floor = b.den.heightAt(V.spawn.x, V.spawn.z);
  const out = { floor: +floor.toFixed(2), open: 0, colliders: [a.circles.length, b.circles.length], collidersDiffer: JSON.stringify(a.circles) === JSON.stringify(b.circles) ? 0 : 1, walkDiffers: 0, floorDiffers: 0, shots: 0, coverLost: 0, coverGained: 0 };
  // The cells once each, so the shots below are quick.
  const W = V.w;
  const D = V.d;
  const grid = (den) => {
    const h = new Float32Array(W * D);
    const w = new Uint8Array(W * D);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      h[z * W + x] = den.heightAt(V.ox + x + 0.5, V.oz + z + 0.5);
      w[z * W + x] = den.walkable(V.ox + x + 0.5, V.oz + z + 0.5) ? 1 : 0;
    }
    return { h, w };
  };
  const A = grid(a.den);
  const B = grid(b.den);
  for (let i = 0; i < W * D; i++) {
    if (A.w[i] !== B.w[i]) out.walkDiffers++;
    if (!B.w[i]) continue;
    out.open++;
    if (Math.abs(A.h[i] - B.h[i]) > 0.13) out.floorDiffers++;
  }
  // Level shots from every other open cell, 48 ways round, 30 m: how much open ground does each reach?
  const leaks = new Map();
  const reach = (G, x0, z0, dx, dz, y) => {
    let last = 0;
    for (let s = 0.25; s <= 30; s += 0.25) {
      const x = Math.floor(x0 + dx * s);
      const z = Math.floor(z0 + dz * s);
      if (x < 0 || z < 0 || x >= W || z >= D) break;
      const i = z * W + x;
      if (G.h[i] > y + OVER) break;
      if (G.w[i]) last = s;
    }
    return last;
  };
  for (let z = 0; z < D; z += 2) for (let x = 0; x < W; x += 2) {
    const i = z * W + x;
    if (!B.w[i]) continue;
    const y = B.h[i] + SHOT;
    for (let k = 0; k < 48; k++) {
      const dx = Math.cos((k / 48) * Math.PI * 2);
      const dz = Math.sin((k / 48) * Math.PI * 2);
      const ra = reach(A, x + 0.5, z + 0.5, dx, dz, y);
      const rb = reach(B, x + 0.5, z + 0.5, dx, dz, y);
      out.shots++;
      if (rb > ra + 0.6) {
        out.coverLost++;
        // Which closed cell let it by.
        for (let s = ra; s < rb; s += 0.25) {
          const j = Math.floor(z + 0.5 + dz * s) * W + Math.floor(x + 0.5 + dx * s);
          if (!B.w[j] && A.h[j] > y + OVER) { const key = `${j % W},${(j - (j % W)) / W}: ${A.h[j].toFixed(1)} -> ${B.h[j].toFixed(1)}`; leaks.set(key, (leaks.get(key) || 0) + 1); break; }
        }
      } else if (ra > rb + 0.6) out.coverGained++;
    }
  }
  out.leaks = leaks.size;
  out.worst = [...leaks].sort((p, q) => q[1] - p[1]).slice(0, 8);
  return out;
}
