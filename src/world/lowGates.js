import { RIMEWAKE_DEN, CISTERN_DEN } from '../data/lowDens.js';
import { markGateDressing } from './gateClearing.js';
import { placeRuneGate } from './runeGate.js';
import { buildFallenShield, buildFloeSlabs, buildHullSide, buildIceBlades, buildMast, buildOars, buildOilBasket, buildProw, buildRimeLitter, buildRuneStone, buildStores } from './rimeProps.js';
import { buildBrickStack, buildCisternLitter, buildFireBowl, buildJars, buildPier, buildRubbleHeap, buildSandSlope, buildSerpent, buildWellhead, buildWindlass } from './cisternProps.js';

/**
 * The ground of Noreldin's two gates for younger hunters (src/data/lowDens.js): the Frozen Prow on the north shore of
 * Icewind Reach's mere, where a longship's stem stands up out of the ice behind the gate, and the Broken Wellhead on the
 * sand north-east of the Oasis, the gate inside what is left of the well-builders' round of brick.
 *
 * `d` is metres across the gate, to a hunter's right as they walk up to it; `f` metres out in front.
 */
function site(world, den, name, color) {
  const g = den.outer.gate;
  const gate = placeRuneGate(world, { name, x: g.x, z: g.z, yaw: g.yaw, clear: { lane: 14, half: 3.6 } });
  const [c, s] = [Math.cos(g.yaw), Math.sin(g.yaw)];
  const at = (d, f) => [g.x + c * d + s * f, g.z - s * d + c * f];
  // Nobody walks through the gate's opening and out of its back.
  for (let d = -4.6; d <= 4.61; d += 1.15) world.circle(...at(d, -2.9), 0.9);
  world.lightSpots.push({ x: at(2.4, 1.6)[0], y: gate.y + 2.6, z: at(2.4, 1.6)[1], color });
  /** One piece of the gate's own dressing, `r` the ground nobody walks on under it. */
  const put = (model, d, f, turn = 0, scale = 1, r = 0, sunk = 0) => {
    const [x, z] = at(d, f);
    world.putAt(model, x, z, g.yaw + turn, scale, { y: world.heightAt(x, z) - sunk });
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
  };
  const light = (d, f, up, hue) => { const [x, z] = at(d, f); world.lightSpots.push({ x, y: world.heightAt(x, z) + up, z, color: hue }); };
  return { at, put, light };
}

/** The Frozen Prow: the way down into the Rimewake. */
export function placeProwGate(world) {
  if (!world.rimewake || !world.lands?.some((l) => l.kind === 'icewind')) return;
  const { at, put, light } = site(world, RIMEWAKE_DEN, 'rimewake-gate', 0x62e8e0);
  // Her stem over the gate, her sides broken open either hand of it, her mast gone over on the ice.
  put(buildProw(3, 9.6), 0, -6.6, 0, 1.62, 2.8, 0.7);
  for (const [d, f] of [[0, -9], [0, -12]]) world.circle(...at(d, f), 1.8);
  for (const s of [-1, 1]) {
    put(buildHullSide(4 + s), s * 7.2, -3.2, s * -0.62, 1, 0, 0.5);
    for (let k = -2; k <= 2; k++) { const [x, z] = at(s * 7.2 + Math.cos(0.62) * k * 1.2, -3.2 + s * Math.sin(0.62) * k * 1.2); world.circle(x, z, 0.8); }
    put(buildOilBasket(3 + s), s * 5.1, 3.4, s, 1.05, 0.7);
    light(s * 5.1, 3.4, 2.2, 0xffb060);
    put(buildIceBlades(6 + s, 3), s * 5.4, -7.4, s, 1.15, 1.4, 0.2);
    put(buildIceBlades(9 + s, 2.2), s * 10.4, -1, s * 2, 1, 1.2, 0.2);
    put(buildFloeSlabs(3 + s), s * 9, 3.2, s * 0.8, 1, 1.5, 0.1);
    put(buildRuneStone(5 + s, 3), s * 7.6, 1.4, s * -0.35, 0.95, 1);
  }
  put(buildMast(2, 7), 12.6, -5.4, -0.5, 1, 1, 0.3);
  put(buildOars(2), -12, -4.6, 0.7, 1, 0.9);
  put(buildStores(3), -10.6, 1.4, 0.9, 1, 1.1);
  put(buildFallenShield(2), -3.9, 5.2, 0.8, 1);
  put(buildFallenShield(3), 4.4, 5.8, 2.4, 1);
  for (const [d, f] of [[-6, 5.6], [6.6, 5], [-9.4, 4.6]]) put(buildRimeLitter(4 + Math.round(d)), d, f, d);
}

/** The Broken Wellhead: the way down into the Dry Cistern. */
export function placeWellheadGate(world) {
  if (!world.dryCistern || !world.lands?.some((l) => l.desert)) return;
  const { at, put, light } = site(world, CISTERN_DEN, 'drycistern-gate', 0x9ad43a);
  put(buildWellhead(1), 0, -0.6, 0, 1, 0, 0.3);
  // The round of it, but for the way in.
  for (let k = 0; k < 24; k++) {
    const a = -Math.PI + 0.98 + (k / 23) * (Math.PI * 2 - 1.96);
    world.circle(...at(Math.sin(a) * 6.6, -0.6 - Math.cos(a) * 6.6), 0.95);
  }
  for (const s of [-1, 1]) {
    put(buildFireBowl(3 + s), s * 4.6, 6.6, s, 1.05, 0.8);
    light(s * 4.6, 6.6, 1.9, 0xffa24a);
    put(buildSerpent(4 + s, 4), s * 8.6, 6, s * -0.4, 0.95, 1.1);
    put(buildPier(6 + s, 4 + s), s * 11.4, 0.6, 0, 0.95, 1.1, 0.2);
    put(buildRubbleHeap(5 + s, 1.6), s * 9.6, -4.2, s, 1, 1.5, 0.1);
  }
  put(buildWindlass(4), -11.6, 6.4, 0.5, 0.95, 1.6);
  put(buildJars(4), 11.6, 4.8, -0.5, 1, 1.1);
  put(buildBrickStack(4), 12.4, -3.6, -0.7, 1, 1.1);
  put(buildSandSlope(4), -3.4, -8, Math.PI + 0.2, 0.9, 1);
  for (const [d, f] of [[-6.6, 8.6], [6.8, 8.8], [-12.4, 2.8]]) put(buildCisternLitter(7 + Math.round(d)), d, f, d, 1.2);
}
