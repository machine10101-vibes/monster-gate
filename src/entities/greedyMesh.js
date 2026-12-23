import * as THREE from 'three';

/**
 * Greedy mesher for VoxelModel grids. It draws exactly what VoxelModel.build
 * draws (same face culling, same per-vertex ambient occlusion, same colours)
 * but merges neighbouring faces of one colour into a single quad wherever the
 * shading across them is identical, so a model painted in flat tones costs a
 * fraction of the triangles. Models carved at double resolution use it to
 * stay inside the triangle budget of the model they replace.
 */
const GLOW = 1 << 25;
const WIN = 1 << 26;
const AO_LEVELS = [0.5, 0.68, 0.84, 1.0];
// normal axis, u axis, v axis and the normal's sign: the same frames as VoxelModel.build.
const FACES = [
  [0, 1, 2, 1],
  [0, 2, 1, -1],
  [1, 2, 0, 1],
  [1, 0, 2, -1],
  [2, 0, 1, 1],
  [2, 1, 0, -1],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

function toGeometry(d) {
  if (!d.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
  g.setIndex(d.i);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * Geometry for a model: origin (ox, oy, oz) in voxels becomes (0, 0, 0). Returns { solid, glow }, either may be null.
 * `flat` shades each face one step of its occlusion instead of blending it across the face: on a finely carved, curved
 * body the faces are small enough that it looks the same, and a fifth fewer triangles are needed.
 */
export function greedyGeometry(model, size = 1, ox = 0, oy = 0, oz = 0, aoStrength = 1, flat = false) {
  const { sx, sy, sz, data } = model;
  const dims = [sx, sy, sz];
  const out = { solid: { p: [], n: [], c: [], i: [] }, glow: { p: [], n: [], c: [], i: [] } };
  const col = new THREE.Color();
  const org = [ox, oy, oz];
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : data[x + sx * (y + sy * z)]);
  const solidAt = (x, y, z) => {
    const v = at(x, y, z);
    return v && !(v & GLOW) ? 1 : 0;
  };
  const q = [0, 0, 0];
  const p = [0, 0, 0];

  for (const [an, au, av, sign] of FACES) {
    const nu = dims[au];
    const nv = dims[av];
    const keys = new Float64Array(nu * nv);
    for (let s = 0; s < dims[an]; s++) {
      let any = false;
      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          q[an] = s;
          q[au] = u;
          q[av] = v;
          const val = at(q[0], q[1], q[2]);
          let key = 0;
          if (val) {
            const isGlow = (val & GLOW) !== 0;
            q[an] = s + sign;
            const nb = at(q[0], q[1], q[2]);
            // Opaque glow voxels hide the solid faces behind them, as build({ cullGlow: true }) does.
            if (!(nb && (isGlow || !(nb & GLOW) || !(nb & WIN)))) {
              let ao = 255;
              if (!isGlow) {
                ao = 0;
                for (let k = 0; k < 4; k++) {
                  const su = CORNERS[k][0];
                  const sv = CORNERS[k][1];
                  q[au] = u + su;
                  q[av] = v;
                  const s1 = solidAt(q[0], q[1], q[2]);
                  q[au] = u;
                  q[av] = v + sv;
                  const s2 = solidAt(q[0], q[1], q[2]);
                  q[au] = u + su;
                  const cc = solidAt(q[0], q[1], q[2]);
                  ao |= (s1 && s2 ? 0 : 3 - (s1 + s2 + cc)) << (k * 2);
                }
                if (flat) ao = Math.round(((ao & 3) + ((ao >> 2) & 3) + ((ao >> 4) & 3) + ((ao >> 6) & 3)) / 4) * 85;
              }
              key = (val & 0xffffff) + ao * 16777216 + (isGlow ? 4294967296 : 0) + 8589934592;
              any = true;
            }
          }
          keys[u + nu * v] = key;
        }
      if (!any) continue;

      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          const key = keys[u + nu * v];
          if (!key) continue;
          const isGlow = Math.floor(key / 4294967296) % 2 === 1;
          const ao = Math.floor(key / 16777216) % 256;
          const a0 = ao & 3;
          const a1 = (ao >> 2) & 3;
          const a2 = (ao >> 4) & 3;
          const a3 = (ao >> 6) & 3;
          // A run may only grow along a direction in which its shading does not change.
          const growU = a0 === a1 && a3 === a2;
          const growV = a0 === a3 && a1 === a2;
          let w = 1;
          if (growU) while (u + w < nu && keys[u + w + nu * v] === key) w++;
          let h = 1;
          if (growV)
            grow: while (v + h < nv) {
              for (let k = 0; k < w; k++) if (keys[u + k + nu * (v + h)] !== key) break grow;
              h++;
            }
          for (let dv = 0; dv < h; dv++) for (let du = 0; du < w; du++) keys[u + du + nu * (v + dv)] = 0;

          const target = isGlow ? out.glow : out.solid;
          const base = target.p.length / 3;
          const rgb = key % 16777216;
          col.setRGB(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, THREE.SRGBColorSpace);
          const lv = [a0, a1, a2, a3];
          for (let k = 0; k < 4; k++) {
            p[an] = s + (sign > 0 ? 1 : 0);
            p[au] = CORNERS[k][0] < 0 ? u : u + w;
            p[av] = CORNERS[k][1] < 0 ? v : v + h;
            target.p.push((p[0] - org[0]) * size, (p[1] - org[1]) * size, (p[2] - org[2]) * size);
            target.n.push(an === 0 ? sign : 0, an === 1 ? sign : 0, an === 2 ? sign : 0);
            const m = isGlow ? 1 : 1 - (1 - AO_LEVELS[lv[k]]) * aoStrength;
            target.c.push(col.r * m, col.g * m, col.b * m);
          }
          if (isGlow || a0 + a2 > a1 + a3) target.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else target.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
    }
  }
  return { solid: toGeometry(out.solid), glow: toGeometry(out.glow) };
}

/** A group holding the greedy mesh of a model: solid voxels on `mat`, glowing ones unlit. Mirrors humanoid.meshFrom. */
export function greedyMesh(model, ox, oy, oz, mat, size, flat = false) {
  const g = greedyGeometry(model, size, ox, oy, oz, 1, flat);
  const grp = new THREE.Group();
  if (g.solid) {
    const mesh = new THREE.Mesh(g.solid, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    grp.add(mesh);
  }
  if (g.glow) grp.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  return grp;
}
