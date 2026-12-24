import * as THREE from 'three';

/**
 * What an attack puts into the hall for as long as it runs: a lamp on its way down, a thrown blade, a bell. An attack
 * asks for each of its things anew every frame (`put`), and what it no longer asks for is put away. They hang on the
 * boss but keep to the world's own places, so they come and go with it and never turn with it.
 */
const models = new Map();
/** A thing's model, made once and shared by every copy of it. */
function copyOf(make) {
  if (!models.has(make)) {
    const o = make();
    o.traverse((q) => {
      if (!q.isMesh) return;
      q.castShadow = !q.material.isMeshBasicMaterial;
      q.userData.sharedGeo = true;
    });
    models.set(make, o);
  }
  return models.get(make).clone(true);
}

function stageOf(m) {
  if (m.stage) return m.stage;
  const root = new THREE.Group();
  root.name = 'stage';
  // The boss it hangs on moves and turns; what stands in the hall does not.
  root.updateMatrixWorld = () => {
    root.matrixWorld.identity();
    for (const c of root.children) c.updateMatrixWorld(true);
  };
  m.obj.add(root);
  return (m.stage = { root, things: new Map(), frame: 0 });
}

/** Run one frame of an attack's things: `play(put)` asks for them. */
export function onStage(m, play) {
  if (!play && !m.stage?.shown) return;
  const S = stageOf(m);
  S.frame++;
  S.shown = 0;
  /** `make` builds it, `key` tells it from others like it; it stands at (x, y, z), turned (rx, ry, rz), `s` its size. */
  const put = (key, make, x, y, z, { rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) => {
    if (!(s > 0.001)) return null;
    let t = S.things.get(key);
    if (!t || t.make !== make) {
      t?.o.removeFromParent();
      t = { make, o: copyOf(make), frame: 0 };
      t.o.rotation.order = 'YXZ';
      S.things.set(key, t);
      S.root.add(t.o);
    }
    t.frame = S.frame;
    t.o.visible = true;
    t.o.position.set(x, y, z);
    t.o.rotation.set(rx, ry, rz);
    t.o.scale.set(sx, sy, sz);
    S.shown++;
    return t.o;
  };
  play?.(put);
  for (const t of S.things.values()) if (t.frame !== S.frame) t.o.visible = false;
}

export function clearStage(m) {
  if (!m.stage) return;
  m.stage.root.removeFromParent();
  m.stage = null;
}
