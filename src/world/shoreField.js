/**
 * What the water shader needs to know about a sheet of water: how far each point is from dry ground (the surf breaks
 * by it) and how deep it is (the colour runs from shallow to deep by it).
 *
 * Read straight off the plan, both came out in steps: the bed of a coast is cut in half-unit terraces, so the deep
 * water ended in a blocky line, and a corner where a bank turns gave three points on the shore out of four, which
 * filled half a cell with solid foam. Here the depth is the bed's, smoothed over a few cells and never deeper than
 * the distance from the bank allows, and `sheet` puts a point in the middle of every cell beside the shore.
 */

const REACH = 8;
const DIAG = Math.SQRT2;

/**
 * `isLand(x, z)` and `depthAt(x, z)` are asked for cells up to REACH outside the `width` by `depth` sheet.
 * Returns `shore(vx, vz)` and `deep(vx, vz)` at grid corners, and `middle(x, z)`: distance and depth at a cell's centre.
 */
export function shoreField(width, depth, isLand, depthAt) {
  const cw = width + REACH * 2;
  const cd = depth + REACH * 2;
  const land = new Uint8Array(cw * cd);
  let bed = new Float32Array(cw * cd);
  for (let z = 0; z < cd; z++)
    for (let x = 0; x < cw; x++) {
      const i = z * cw + x;
      land[i] = isLand(x - REACH, z - REACH) ? 1 : 0;
      bed[i] = land[i] ? 0 : depthAt(x - REACH, z - REACH);
    }
  for (let r = 0; r < 2; r++) bed = blur(blur(bed, cw, cd, 1, cw), cw, cd, cw, 1);
  const vw = cw + 1;
  const vd = cd + 1;
  const dist = new Float32Array(vw * vd).fill(REACH);
  for (let z = 0; z < cd; z++)
    for (let x = 0; x < cw; x++) {
      if (!land[z * cw + x]) continue;
      const v = z * vw + x;
      dist[v] = dist[v + 1] = dist[v + vw] = dist[v + vw + 1] = 0;
    }
  const pull = (v, o, step) => {
    if (dist[o] + step < dist[v]) dist[v] = dist[o] + step;
  };
  for (let z = 0; z < vd; z++)
    for (let x = 0; x < vw; x++) {
      const v = z * vw + x;
      if (x > 0) pull(v, v - 1, 1);
      if (z > 0) {
        pull(v, v - vw, 1);
        if (x > 0) pull(v, v - vw - 1, DIAG);
        if (x < vw - 1) pull(v, v - vw + 1, DIAG);
      }
    }
  for (let z = vd - 1; z >= 0; z--)
    for (let x = vw - 1; x >= 0; x--) {
      const v = z * vw + x;
      if (x < vw - 1) pull(v, v + 1, 1);
      if (z < vd - 1) {
        pull(v, v + vw, 1);
        if (x < vw - 1) pull(v, v + vw + 1, DIAG);
        if (x > 0) pull(v, v + vw - 1, DIAG);
      }
    }
  const at = (vx, vz) => (vz + REACH) * vw + vx + REACH;
  const slope = (d) => 0.06 + d * 0.62;
  return {
    shore: (vx, vz) => dist[at(vx, vz)],
    deep: (vx, vz) => {
      const c = (vz + REACH) * cw + vx + REACH;
      const mean = (bed[c] + bed[c - 1] + bed[c - cw] + bed[c - cw - 1]) / 4;
      return Math.min(mean, slope(dist[at(vx, vz)]));
    },
    middle: (x, z) => {
      const c = (z + REACH) * cw + x + REACH;
      const beside = land[c - 1] || land[c + 1] || land[c - cw] || land[c + cw];
      const corner = land[c - cw - 1] || land[c - cw + 1] || land[c + cw - 1] || land[c + cw + 1];
      const d = beside ? 0.5 : corner ? 0.71 : 1.5;
      return [d, Math.min(bed[c], slope(d))];
    },
  };
}

/** Mean over seven cells along one axis (`step` between cells, `line` between rows). */
function blur(src, w, d, step, line) {
  const out = new Float32Array(src.length);
  const len = step === 1 ? w : d;
  const rows = step === 1 ? d : w;
  const R = 3;
  for (let r = 0; r < rows; r++) {
    const o = r * line;
    const get = (i) => src[o + Math.min(len - 1, Math.max(0, i)) * step];
    let sum = 0;
    for (let i = -R; i <= R; i++) sum += get(i);
    for (let i = 0; i < len; i++) {
      out[o + i * step] = sum / (R * 2 + 1);
      sum += get(i + R + 1) - get(i - R);
    }
  }
  return out;
}

/** Collects the quads of a sheet of water, with a point in the middle of each cell that touches the shore. */
export function waterSheet() {
  const pos = [];
  const deep = [];
  const shore = [];
  const idx = [];
  return {
    pos,
    deep,
    shore,
    idx,
    /** `ring`: the corners as [x, y, z, depth, shore], counter-clockwise seen from below. `mid` likewise, or null for four. */
    cell(ring, mid) {
      const base = pos.length / 3;
      for (const p of ring) {
        pos.push(p[0], p[1], p[2]);
        deep.push(p[3]);
        shore.push(p[4]);
      }
      if (!mid) {
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        return;
      }
      pos.push(mid[0], mid[1], mid[2]);
      deep.push(mid[3]);
      shore.push(mid[4]);
      const n = ring.length;
      for (let k = 0; k < n; k++) idx.push(base + n, base + k, base + ((k + 1) % n));
    },
  };
}
