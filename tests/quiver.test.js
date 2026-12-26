import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GEAR } from '../src/data/catalog.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { QUIVER_LOOK, quiverLook } from '../src/entities/quivers.js';
import { buildQuiverModel } from '../src/entities/weaponModels.js';
import { Progress } from '../src/systems/progress.js';
import { normalizePlayer } from '../src/net/worldView.js';
import { cleanArmor } from '../server/protocol.js';
import { gearAppearance } from '../server/content.js';
import { unknownLooks } from '../server/world.js';

const QUIVERS = GEAR.filter((g) => g.type === 'armor' && g.slot === 'quiver');

/** Every vertex of an object's meshes, in the hunter's upper-body frame. */
function pointsInUpper(m, obj) {
  m.root.updateMatrixWorld(true);
  const toUpper = new THREE.Matrix4().copy(m.upper.matrixWorld).invert();
  const out = [];
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const mat = new THREE.Matrix4().multiplyMatrices(toUpper, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mat));
  });
  return out;
}

/** Whether a torso's vertex colours include one colour. */
function torsoHasColor(m, hex) {
  const c = new THREE.Color(hex);
  let found = false;
  m.torso.traverse((o) => {
    const col = o.isMesh && o.geometry.attributes.color;
    if (!col) return;
    // Armour keeps its colours as they were painted.
    if (col.array instanceof Uint8Array) c.copy(new THREE.Color(hex)).convertLinearToSRGB(); else c.set(hex);
    for (let i = 0; i < col.count && !found; i++) found = Math.abs(col.getX(i) - c.r) < 0.004 && Math.abs(col.getY(i) - c.g) < 0.004 && Math.abs(col.getZ(i) - c.b) < 0.004;
  });
  return found;
}

test('every quiver in the catalog has a look and a model', () => {
  assert.ok(QUIVERS.length >= 1);
  for (const g of QUIVERS) {
    assert.ok(quiverLook(g.id), `${g.id} has a look`);
    const model = buildQuiverModel(g.id);
    assert.ok(model && model.M, `${g.id} has a model`);
  }
  // Unknown ids, including names on every object's prototype, draw nothing.
  for (const id of ['nope', 'constructor', 'toString', '__proto__', '', undefined, null, 7]) {
    assert.equal(quiverLook(id), null, String(id));
    assert.equal(buildQuiverModel(id), null, String(id));
  }
});

test('a worn quiver is part of the look, the gear report and the online view', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, crafted: { quiver: true }, armor: {} });
  assert.equal(p.armorLook().quiver, undefined, 'no quiver worn, none shown');
  p.data.armor.quiver = 'quiver';
  assert.equal(p.armorLook().quiver, 'quiver', 'the look names the quiver itself');
  assert.deepEqual(cleanArmor({ quiver: 'quiver' }), { quiver: 'quiver' });
  assert.equal(gearAppearance({ armor: { quiver: 'quiver' } }).armor.quiver, 'quiver');
  assert.equal(gearAppearance({ armor: { quiver: 'iron' } }).armor.quiver, undefined, 'a piece from another slot is not a quiver');
  assert.equal(normalizePlayer({ id: 'h1', armor: { quiver: 'quiver' } }).armor.quiver, 'quiver');
  // A quiver this server build does not know yet still shows as the hunter's own word for its look.
  assert.equal(unknownLooks({ armor: { quiver: 'newquiver' }, show: { armor: { quiver: 'quiver' } } }).armor.quiver, 'quiver');
  assert.equal(unknownLooks({ armor: { quiver: 'quiver' }, show: { armor: { quiver: 'other' } } }).armor.quiver, undefined, 'a known quiver keeps its own look');
});

for (const style of ['real', 'block']) {
  test(`a worn quiver hangs across the ${style} hunter's back, mouth behind the left shoulder`, () => {
    const opts = style === 'real' ? { hd: false, style: 'real' } : { hd: false };
    const bare = buildHumanoid({ ...opts, armor: {} });
    assert.equal(bare.quiverG.children.length, 0, 'no quiver without one worn');
    assert.equal(bare.backTrophy.visible, true);

    const m = buildHumanoid({ ...opts, armor: { quiver: 'quiver' } });
    assert.equal(m.quiverG.children.length, 1);
    assert.equal(m.backTrophy.visible, false, 'back spines and fins make way for the quiver');
    const pts = pointsInUpper(m, m.quiverG);
    const box = new THREE.Box3().setFromPoints(pts);
    // On the back, close against it, never inside the body.
    assert.ok(box.max.z <= m.torsoBounds.min.z, `behind the back (${box.max.z.toFixed(3)} vs ${m.torsoBounds.min.z.toFixed(3)})`);
    assert.ok(box.max.z > m.torsoBounds.min.z - 0.02, 'resting on the back, not floating off it');
    // Slung on a slant: the mouth (fletching) stands over the left shoulder (low x), the foot by the right hip.
    const top = pts.reduce((a, p) => (p.y > a.y ? p : a));
    const foot = pts.reduce((a, p) => (p.y < a.y ? p : a));
    assert.ok(top.x < -0.08, `mouth to the left (${top.x.toFixed(3)})`);
    assert.ok(foot.x > 0.02, `foot to the right (${foot.x.toFixed(3)})`);
    assert.ok(top.y > m.torsoBounds.max.y, 'the fletching shows above the shoulders');
    assert.ok(foot.y > m.torsoBounds.min.y && foot.y < 0.2, 'the foot is at the hip');
    // A weapon or shield carried on the back rests on the quiver.
    assert.ok(m.backSlot.position.z < box.min.z, 'the back slot is behind the quiver');
    // The strap shows across the chest.
    const strap = QUIVER_LOOK.quiver.strap;
    assert.equal(torsoHasColor(bare, strap), false);
    assert.equal(torsoHasColor(m, strap), true, 'strap painted on the torso');
    assert.equal(torsoHasColor(buildHumanoid({ ...opts, armor: { chest: 'dragonite', quiver: 'quiver' } }), strap), true, 'strap painted over a breastplate');
  });
}

test('a quiver worn over a cape sits clear of it', () => {
  const m = buildHumanoid({ hd: false, style: 'real', armor: { cape: 'yeticape', quiver: 'quiver' } });
  const quiver = new THREE.Box3().setFromPoints(pointsInUpper(m, m.quiverG));
  const cape = new THREE.Box3().setFromPoints(pointsInUpper(m, m.capeG));
  assert.ok(cape.max.y > cape.min.y, 'the cape is there');
  assert.ok(quiver.max.z < cape.min.z, 'over the cape, not through it');
  assert.ok(quiver.max.z > cape.min.z - 0.03, 'close over the cape');
  assert.ok(m.backSlot.position.z < quiver.min.z);
});
