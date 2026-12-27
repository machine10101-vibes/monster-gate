/**
 * Any instance of the game built without a browser: just enough world for a den to be set out in, keeping every wall and
 * pillar a hunter is stopped at. For scripts/gen-den-floors.mjs and tests/den-floors.test.js.
 */
import * as THREE from 'three';
import { buildPine } from '../src/world/models.js';
import { FINDER_INSTANCES } from '../src/data/groupFinder.js';
import { sampleDenFloor } from '../src/world/denFloors.js';

const ctx = new Proxy({}, {
  get: (t, k) => (k === 'createImageData' || k === 'getImageData' ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) }) : t[k] ?? (() => ({ addColorStop() {} }))),
  set: (t, k, v) => { t[k] = v; return true; },
});
const one = (file, name) => async () => (await import(`../src/world/${file}.js`))[name];
const cas = (id) => async () => {
  const [{ buildCasDen }, { CAS_DENS }] = await Promise.all([import('../src/world/casindoraDens.js'), import('../src/data/casindoraDens.js')]);
  return (world) => buildCasDen(world, CAS_DENS[id]);
};
const BUILD = {
  darksycle: one('cave', 'buildCave'), volcano: one('volcanoDen', 'buildVolcanoDen'), ice: one('iceDen', 'buildIceDen'), budge: one('budgeNest', 'buildBudgeNest'),
  varkarn: one('varkarnDen', 'buildVarkarnDen'), morrow: one('morrowgauntDen', 'buildMorrowDen'), bellwarden: one('bellwardenDen', 'buildBellwardenDen'),
  velthra: one('velthraDen', 'buildVelthraDen'), skyrend: one('skyrendDen', 'buildSkyrendDen'), quagmaw: one('quagmawDen', 'buildQuagmawDen'),
  grimthresh: one('grimthreshDen', 'buildGrimthreshDen'), sobekar: one('sobekarDen', 'buildSobekarDen'), piratecove: one('pirateCove', 'buildPirateCove'),
  sunlesscourt: one('sunlessCourt', 'buildSunlessCourt'), tide: one('tideDen', 'buildTideDen'),
  dawnthrone: one('throneHall', 'buildDawnThrone'), hellthrone: one('throneHall', 'buildHellThrone'),
  deeps: cas('deeps'), sewers: cas('sewers'), mine: cas('mine'),
  blackrock: one('blackrockDelve', 'buildBlackrockDelve'), titanfold: one('titanFold', 'buildTitanFold'), emberdeep: one('emberdeep', 'buildEmberdeep'),
  hellmaw: one('hellmaw', 'buildHellmaw'), riddletomb: one('riddleTomb', 'buildRiddleTomb'), orrery: one('starfallOrrery', 'buildStarfallOrrery'),
  sangrave: one('castleSangrave', 'buildCastleSangrave'), hollowmere: one('hollowmere', 'buildHollowmere'), loomdeep: one('loomdeep', 'buildLoomdeep'),
};

/** The floor of one instance, gone over square by square. `dressed`: with everything in it that is only set out when a hunter goes in. */
export async function denFloor(id, dressed = true) {
  const canvas = () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, toDataURL: () => '' });
  globalThis.document ??= { createElement: canvas };
  const { buildCasDen } = await import('../src/world/casindoraDens.js');
  const mat = new THREE.MeshBasicMaterial();
  const pines = [1, 2, 3, 4].map((k) => buildPine(k));
  // Whatever shelf of props a den asks for, there is something on it: what it looks like stops nobody.
  const shelf = () => new Proxy(pines, { get: (t, k) => (k in t || typeof k === 'symbol' ? t[k] : shelf()) });
  const circles = [];
  const boxes = [];
  const world = {
    group: new THREE.Group(), mats: new Proxy({}, { get: () => mat }), models: shelf(),
    waterMat: mat, lightSpots: [], rockNodes: [], nodes: [], dens: [], lands: [],
    circle: (x, z, r) => circles.push([x, z, r]), box: (x, z, hw, hd) => boxes.push([x, z, hw, hd]), putAt() {}, putOnGround() {}, occupy() {}, heightAt: () => 0,
  };
  const den = (await BUILD[id]())(world, buildCasDen);
  if (dressed) den.prepare?.();
  const clear = (x, z, r) => !circles.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r)
    && !boxes.some(([bx, bz, hw, hd]) => Math.hypot(Math.max(0, Math.abs(bx - x) - hw), Math.max(0, Math.abs(bz - z) - hd)) < r);
  return sampleDenFloor(den, clear, FINDER_INSTANCES.find((i) => i.id === id));
}
