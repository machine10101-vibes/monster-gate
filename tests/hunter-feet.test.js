import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { KNEE_CLEAR, footBox, legDrop, plantFeet, standAnkle } from '../src/entities/hunterFeet.js';

const hunter = () => buildHumanoid({ hd: true, style: 'real', kit: 'rogue', armor: {} });

/** The lowest point of a posed foot below the hip, measured on the model itself. */
function measured(m, side, th, k, a) {
  const leg = side < 0 ? m.legL : m.legR;
  const knee = side < 0 ? m.kneeL : m.kneeR;
  const ankle = side < 0 ? m.ankleL : m.ankleR;
  leg.rotation.set(th, 0, 0);
  knee.rotation.x = k;
  ankle.rotation.x = a;
  m.root.updateWorldMatrix(true, true);
  const hip = new THREE.Vector3();
  m.hip.getWorldPosition(hip);
  return hip.y - new THREE.Box3().setFromObject(ankle).min.y;
}

test('the foot drop below the hip matches the model for standing, lunging and kneeling legs', () => {
  const m = hunter();
  for (const side of [-1, 1]) {
    const f = footBox(m, side);
    assert.ok(f.thigh > 0.2 && f.shin > 0.2, 'leg lengths come from the model');
    for (const [th, k] of [[0, 0.05], [-0.6, 0.9], [0.5, 0.2], [0.15, 1.4], [-1.4, 1.4]]) {
      const a = standAnkle(th, k);
      assert.ok(Math.abs(legDrop(f, th, k, a) - measured(m, side, th, k, a)) < 0.004, `leg ${side} at ${th}/${k}`);
    }
  }
});

test('a standing foot stays flat and a shin far over the foot lifts the heel', () => {
  assert.ok(Math.abs(standAnkle(0, 0)) < 1e-9);
  // A crouch and a short lunge keep the sole flat: the foot turns back by exactly the shin's lean.
  assert.ok(Math.abs(standAnkle(-0.5, 0.9) + 0.4) < 1e-9);
  assert.ok(Math.abs(standAnkle(0.3, 0.1) + 0.4) < 1e-9);
  // A kneeling back leg rolls onto the ball of the foot: toe down, never past the joint's reach.
  const kneel = standAnkle(0.1, 1.4);
  assert.ok(0.1 + 1.4 + kneel > 0.5 && kneel >= -0.75);
});

test('planting puts both feet of a lunge on the floor', () => {
  const m = hunter();
  const fl = footBox(m, -1);
  const fr = footBox(m, 1);
  for (const [thL, thR, k] of [[-0.6, 0.5, 0.3], [-0.9, 0.85, 0.2], [0.3, -0.5, 0.4], [-0.14, -1.09, 1.4]]) {
    const sol = plantFeet(m, [{ th: thL, k, z: 0, off: 0 }, { th: thR, k, z: 0, off: 0 }]);
    const dl = legDrop(fl, thL, sol.kL, standAnkle(thL, sol.kL));
    const dr = legDrop(fr, thR, sol.kR, standAnkle(thR, sol.kR));
    assert.ok(Math.abs(dl - sol.hip) < 0.004 && Math.abs(dr - sol.hip) < 0.004, `feet at ${dl.toFixed(3)} / ${dr.toFixed(3)} under a hip at ${sol.hip.toFixed(3)}`);
    assert.ok(sol.kL >= 0.05 && sol.kR >= 0.05, 'no knee locked back');
  }
});

test('a kneel never puts the knee through the floor', () => {
  const m = hunter();
  const f = footBox(m, 1);
  // A deep crouch on top of a split stance: the back thigh near upright, the front one high.
  const sol = plantFeet(m, [{ th: -1.9, k: 2.2, z: 0, off: 0 }, { th: -0.25, k: 2.2, z: 0, off: 0 }]);
  assert.ok(sol.hip - f.thigh * Math.cos(-0.25) >= KNEE_CLEAR - 1e-6);
});

test('a raised knee is left in the air and a rolled body plants the lower foot deeper', () => {
  const m = hunter();
  const raised = plantFeet(m, [{ th: -1.3, k: 0.3, z: 0, off: 0 }, { th: 0, k: 0.1, z: 0, off: 0 }]);
  assert.ok(Math.abs(raised.kL - 0.3) < 1e-6, 'the lifted leg keeps its knee');
  // Rolled to one side, the floor is further below one foot than the other.
  const rolled = plantFeet(m, [{ th: 0, k: 0.2, z: 0, off: -0.02 }, { th: 0, k: 0.2, z: 0, off: 0.02 }]);
  const fl = footBox(m, -1);
  const fr = footBox(m, 1);
  const dl = legDrop(fl, 0, rolled.kL, standAnkle(0, rolled.kL));
  const dr = legDrop(fr, 0, rolled.kR, standAnkle(0, rolled.kR));
  assert.ok(Math.abs(dr - dl - 0.04) < 0.004);
});

test('a deep lunge onto a kneeling back leg brings the hip down until the front foot is on the floor too', () => {
  const m = hunter();
  // Execute's lunge: the front thigh near level, the back knee bent hard under the body.
  const legs = [{ th: -1.33, k: 1.49, z: 0, off: 0 }, { th: -0.16, k: 1.63, z: 0, off: 0 }];
  const sol = plantFeet(m, legs);
  const fl = footBox(m, -1);
  const fr = footBox(m, 1);
  const dl = legDrop(fl, legs[0].th, sol.kL, standAnkle(legs[0].th, sol.kL));
  const dr = legDrop(fr, legs[1].th, sol.kR, standAnkle(legs[1].th, sol.kR));
  assert.ok(Math.abs(dl - sol.hip) < 0.004, `front foot on the floor (${(sol.hip - dl).toFixed(3)} short)`);
  assert.ok(Math.abs(dr - sol.hip) < 0.004, `back foot on the floor (${(sol.hip - dr).toFixed(3)} short)`);
  assert.ok(sol.hip >= fr.thigh * Math.cos(legs[1].th) + KNEE_CLEAR - 1e-6, 'the back knee stays off the floor');
});
