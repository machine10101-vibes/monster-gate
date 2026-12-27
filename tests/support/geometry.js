import assert from 'node:assert/strict';

const NEEDS = { position: 3, normal: 3, color: 3 };

/** A part the world can draw: whole, finite, its faces turned outward and lit from that side, with a skin on what is `skinned`; not so strict about what is `leafy`. */
export function sound(geo, name, skinned = true, leafy = false) {
  const n = geo.attributes.position.count;
  assert.ok(n > 0, `${name}: empty`);
  for (const [key, size] of Object.entries(skinned ? { ...NEEDS, aSkin: 3, aRim: 4 } : NEEDS)) {
    const a = geo.attributes[key];
    assert.ok(a && a.itemSize === size && a.count === n, `${name}: ${key}`);
    assert.ok(a.array.every(Number.isFinite), `${name}: ${key} holds a number that is none`);
  }
  const p = geo.attributes.position.array;
  const q = geo.attributes.normal.array;
  const idx = geo.index.array;
  let wrong = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n1 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n1);
    if (l < 1e-9) continue;
    if ((n1[0] * q[a] + n1[1] * q[a + 1] + n1[2] * q[a + 2]) / l < -0.05) wrong++;
  }
  // Blades of grass and caps of snow take the light of the sky on both sides.
  assert.ok(leafy || wrong <= idx.length / 3 / 50, `${name}: ${wrong} faces are lit from behind`);
}
