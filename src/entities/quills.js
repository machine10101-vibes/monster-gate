import * as THREE from 'three';
import { clamp } from './beastMoves.js';

/**
 * Feathers that open and shut: the flight feathers of a wing, the fan of a tail, a crest. Every feather of a kind is the
 * same carved piece, drawn over and over in one go (an InstancedMesh), each rooted in a joint of the bird and turned about its own root.
 *
 * `hangQuills(root, geo, mat, list)`: `list` holds { joint, at: [x, y, z] in the joint's metres, size, lie } for each, where
 * `geo` is a feather rooted at its origin and pointing along -z, its blade in the plane of y and z. `lie` (a quaternion)
 * lays it on its joint; each then has a `turn` { x: up in the plane of its blade, y: out of that plane, z: about its own shaft }
 * for whoever moves the bird to set. `draw(ground)` puts them where they are; `ground` { x, y, d }, for one that lies on
 * its side, is the floor under it (up is (x, y, 0) in the bird's own space and the floor `d` below its origin): what would go through it is bent along it.
 */
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _s = new THREE.Vector3();
const _q2 = new THREE.Quaternion();
const _root = new THREE.Vector3();
const _shaft = new THREE.Vector3();
const _axis = new THREE.Vector3();

/** Turns the feather in `_m`, `len` long, up about its root until its tip is no lower than the ground. */
function lieOn({ x, y, d }, len) {
  _root.setFromMatrixPosition(_m);
  _shaft.set(-_m.elements[8], -_m.elements[9], -_m.elements[10]).normalize();
  const down = clamp(_shaft.x * x + _shaft.y * y, -1, 1);
  const most = clamp((0.03 - (_root.x * x + _root.y * y + d)) / len, -1, 1);
  if (down >= most) return;
  // One that points straight down goes over backward.
  _axis.set(x, y, 0).cross(_shaft).negate();
  if (_axis.lengthSq() < 1e-6) _axis.set(y, -x, 0);
  _m.setPosition(0, 0, 0).premultiply(_m2.makeRotationAxis(_axis.normalize(), Math.asin(most) - Math.asin(down))).setPosition(_root);
}
const _m2 = new THREE.Matrix4();

export function hangQuills(root, geo, mat, list, reach = 4) {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.castShadow = true;
  mesh.userData.sharedGeo = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, reach * 0.25, 0), reach);
  root.add(mesh);
  const none = new THREE.Quaternion();
  const quills = list.map((f) => ({ size: 1, lie: none, ...f, pos: new THREE.Vector3(...f.at), turn: { x: 0, y: 0, z: 0 } }));
  // Where each joint they hang from is, in the root's own space: worked out once a frame, however many hang from it.
  const joints = [...new Set(quills.map((f) => f.joint))].map((node) => {
    const chain = [];
    for (let g = node; g && g !== root; g = g.parent) chain.unshift(g);
    return { node, chain, at: new THREE.Matrix4() };
  });
  for (const f of quills) f.from = joints.find((j) => j.node === f.joint).at;
  geo.computeBoundingBox();
  const long = -geo.boundingBox.min.z;
  const draw = (ground = null) => {
    for (const j of joints) {
      j.at.identity();
      for (const g of j.chain) {
        g.updateMatrix();
        j.at.multiply(g.matrix);
      }
    }
    quills.forEach((f, i) => {
      _q.copy(f.lie).multiply(_q2.setFromEuler(_e.set(f.turn.x, f.turn.y, f.turn.z)));
      _m.compose(f.pos, _q, _s.setScalar(f.size)).premultiply(f.from);
      if (ground) lieOn(ground, long * f.size);
      mesh.setMatrixAt(i, _m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // How much room they take up as they lie now is worked out for whoever asks.
    mesh.boundingBox = null;
  };
  return { mesh, quills, draw };
}
