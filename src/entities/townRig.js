import * as THREE from 'three';
import { gearMaterial, glowMaterial } from './gearMesh.js';
import { ArmorGlow, ArmorMaterial, armorMaterial, PaintStack } from './armorSurface.js';

// Only used for town models, never for a live player's equipment. Transfer the finished
// vertex arrays, paint volumes and joint indices, without JSON-encoding millions of floats.
export function packTownRig(model) {
  const nodes = [], paints = [], materials = [], buffers = [];
  const parts = new Map(), mats = new Map(), stacks = new Map();
  function copy(a) {
    // The worker may reuse equipment geometry on a subsequent build. Don't detach its cache.
    const out = a.slice();
    buffers.push(out.buffer);
    return out;
  }
  function material(m) {
    if (mats.has(m)) return mats.get(m);
    const id = materials.length;
    mats.set(m, id);
    const stack = m.look?.stack;
    if (stack && (m instanceof ArmorMaterial || m instanceof ArmorGlow)) {
      if (!stacks.has(stack)) {
        const { data, width, height, depth } = stack.texture.image;
        stacks.set(stack, paints.length);
        paints.push({ data: copy(data), width, height, depth });
      }
      materials.push({ paint: stacks.get(stack), glow: m instanceof ArmorGlow, tone: m.toneMapped });
    } else if (m.isMeshToonMaterial && m.customProgramCacheKey() === 'gear') {
      materials.push({ gear: true, tone: m.toneMapped });
    } else if (m.isMeshBasicMaterial && m.customProgramCacheKey() === 'gearglow') {
      materials.push({ gearGlow: true, tone: m.toneMapped });
    } else if ((m.isMeshBasicMaterial || m.isMeshLambertMaterial) && !m.map && !m.transparent) {
      materials.push({ simple: true, lit: !!m.isMeshLambertMaterial, vertexColors: m.vertexColors, color: m.color.toArray(), tone: m.toneMapped });
    } else throw Error('Unsupported town outfit material');
    return id;
  }
  const attribute = (a) => {
    if (a.isInterleavedBufferAttribute) throw Error('Unexpected interleaved town rig');
    return { array: copy(a.array), size: a.itemSize, normalized: a.normalized };
  };
  model.root.traverse((o) => {
    if (!o.isGroup && !o.isMesh) throw Error('Unexpected town rig object');
    parts.set(o, nodes.length);
    const node = { parent: parts.get(o.parent), pos: o.position.toArray(), order: o.rotation.order, quat: o.quaternion.toArray(),
      scale: o.scale.toArray(), visible: o.visible, name: o.name, userData: o.userData };
    if (o.isMesh) {
      const g = o.geometry;
      if (g.drawRange.start || Number.isFinite(g.drawRange.count)) throw Error('Partial town mesh');
      if (!g.boundingSphere) g.computeBoundingSphere();
      // The first grip, sheath or bow pose would otherwise scan every vertex on arrival.
      if (!g.boundingBox) g.computeBoundingBox();
      node.box = g.boundingBox;
      node.mat = material(o.material);
      node.attributes = Object.entries(g.attributes).map(([name, a]) => [name, attribute(a)]);
      node.index = g.index && attribute(g.index);
      node.groups = g.groups;
      node.sphere = g.boundingSphere;
      node.cast = o.castShadow;
      node.receive = o.receiveShadow;
      node.renderOrder = o.renderOrder;
    }
    nodes.push(node);
  });
  const joints = {};
  for (const [key, value] of Object.entries(model)) if (value?.isObject3D) joints[key] = parts.get(value);
  const { hipY, thigh, shin, torsoBounds } = model;
  return { packet: { nodes, joints, paints, materials, mat: material(model.mat), hipY, thigh, shin, torsoBounds }, buffers };
}

export function unpackTownRig({ nodes, joints, paints, materials, mat, hipY, thigh, shin, torsoBounds }) {
  const stacks = paints.map(PaintStack.fromImage);
  const mats = materials.map((m) => {
    let out;
    if (m.gear) out = gearMaterial();
    else if (m.gearGlow) out = glowMaterial();
    else if (m.simple) {
      const Type = m.lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
      out = new Type({ vertexColors: m.vertexColors, color: new THREE.Color().fromArray(m.color) });
    } else if (!m.glow) out = armorMaterial(stacks[m.paint]);
    else {
      out = new ArmorGlow();
      out.look = { stack: stacks[m.paint] };
    }
    out.toneMapped = m.tone;
    return out;
  });
  const attr = (a) => new THREE.BufferAttribute(a.array, a.size, a.normalized);
  const objects = [];
  for (const n of nodes) {
    let obj;
    if (n.attributes) {
      const geo = new THREE.BufferGeometry();
      for (const [k, a] of n.attributes) geo.setAttribute(k, attr(a));
      if (n.index) geo.setIndex(attr(n.index));
      geo.groups = n.groups;
      geo.boundingBox = new THREE.Box3().copy(n.box);
      geo.boundingSphere = new THREE.Sphere().copy(n.sphere);
      obj = new THREE.Mesh(geo, mats[n.mat]);
      obj.material.look?.stack?.hold(geo);
      obj.castShadow = n.cast;
      obj.receiveShadow = n.receive;
      obj.renderOrder = n.renderOrder;
    } else obj = new THREE.Group();
    obj.position.fromArray(n.pos);
    obj.rotation.order = n.order;
    obj.quaternion.fromArray(n.quat);
    obj.scale.fromArray(n.scale);
    obj.visible = n.visible;
    obj.name = n.name;
    obj.userData = n.userData;
    if (obj.userData.backBounds) obj.userData.backBounds = new THREE.Box3().copy(obj.userData.backBounds);
    if (n.parent != null) objects[n.parent].add(obj);
    objects.push(obj);
  }
  const model = { hipY, thigh, shin, torsoBounds: new THREE.Box3().copy(torsoBounds), mat: mats[mat] };
  for (const [name, i] of Object.entries(joints)) model[name] = objects[i];
  for (const m of mats) if (m.emissive && m.look?.stack) m.emissive = model.mat.emissive;
  return model;
}
