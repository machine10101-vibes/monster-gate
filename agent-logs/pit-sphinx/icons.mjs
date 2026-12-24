/**
 * Bag icons of the Hellmaw's and the Tomb of Riddles' weapons, taken from the sculpts themselves:
 *
 *   node agent-logs/pit-sphinx/icons.mjs        writes src/ui/iconsPitSphinx.js
 *
 * Each weapon is seen flat on, laid corner to corner as the drawn icons are, and sampled down to SIDE x SIDE dots of at
 * most 24 colours. Run it again after changing a sculpt in forgedPit.js or forgedTomb.js.
 */
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const ROOT = new URL('../..', import.meta.url).pathname;
const { buildWeaponVoxels } = await import(`${ROOT}src/entities/weaponModels.js`);
const { FORGED_PIT } = await import(`${ROOT}src/entities/forgedPit.js`);
const { FORGED_TOMB } = await import(`${ROOT}src/entities/forgedTomb.js`);

export const SIDE = 32;
const INKS = 24;
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;

/** The nearest voxel under every dot of the flat view: { w, h, at(u, v) }. */
function flat(id) {
  const { M } = buildWeaponVoxels(id), bow = /bow$/.test(id);
  // A bow is sculpted in the y-z plane, everything else in x-z.
  const w = bow ? M.sy : M.sx, d = bow ? M.sx : M.sy, px = new Int32Array(w * M.sz).fill(-1);
  for (let v = 0; v < M.sz; v++) for (let u = 0; u < w; u++) for (let k = 0; k < d; k++) {
    const c = bow ? M.data[M.idx(k, u, v)] : M.data[M.idx(u, k, v)];
    if (c) { px[u + w * v] = c & 0xffffff; break; }
  }
  let a = w, b = 0, lo = M.sz, hi = 0;
  for (let v = 0; v < M.sz; v++) for (let u = 0; u < w; u++) if (px[u + w * v] >= 0) { a = Math.min(a, u); b = Math.max(b, u); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return { cu: (a + b) / 2, cv: (lo + hi) / 2, wide: b - a + 1, tall: hi - lo + 1, bow, at: (u, v) => { u = Math.round(u); v = Math.round(v); return u < 0 || v < 0 || u >= w || v >= M.sz ? -1 : px[u + w * v]; } };
}

/** The view turned to run from the lower left to the upper right, `SIDE - 2` dots across. */
function dots(id) {
  const f = flat(id), r = Math.SQRT1_2, half = ((f.tall + f.wide * 0.86) * r) / 2, scale = (half * 2) / (SIDE - 2), n = 5;
  const out = [];
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const seen = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = (x + (i + 0.5) / n - SIDE / 2) * scale, b = (SIDE / 2 - y - (j + 0.5) / n) * scale;
      const c = f.at(f.cu + (a - b) * r, f.cv + (a + b) * r);
      if (c >= 0) seen.push(c);
    }
    // Thin parts count for more than their share, or strings and claws are lost.
    if (seen.length < n * n * 0.3) { out.push(-1); continue; }
    seen.sort((p, q) => lum(p) - lum(q));
    // The middle tone, pushed a little toward the lightest, as metal is drawn.
    out.push(seen[Math.floor(seen.length * 0.62)]);
  }
  return out;
}

/** The colours a picture is drawn in: the most used, and the odd ones out. */
function inks(px) {
  const use = new Map();
  for (const c of px) if (c >= 0) use.set(c, (use.get(c) || 0) + 1);
  const far = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
  const left = [...use].sort((a, b) => b[1] - a[1]).map(([c]) => c), pal = [];
  for (let gap = 90; pal.length < INKS && gap >= 0; gap -= 15) for (const c of left) if (pal.length < INKS && !pal.includes(c) && pal.every((q) => far(q, c) > gap)) pal.push(c);
  const near = (c) => pal.reduce((best, q, i) => (far(q, c) < far(pal[best], c) ? i : best), 0);
  return { pal, rows: Array.from({ length: SIDE }, (_, y) => px.slice(y * SIDE, (y + 1) * SIDE).map((c) => (c < 0 ? '.' : CODE[near(c)])).join('').replace(/\.+$/, '')) };
}

/** A row of the table of icons. */
export const icon = (id) => { const { pal, rows } = inks(dots(id)); return `  ${id}: { pal: '${pal.map((c) => c.toString(16).padStart(6, '0')).join('')}', rows: '${rows.join('/')}' },`; };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = [...Object.keys(FORGED_PIT), ...Object.keys(FORGED_TOMB)];
  const body = ids.map(icon).join('\n');
  writeFileSync(`${ROOT}src/ui/iconsPitSphinx.js`, `/**
 * Bag icons of the Hellmaw's and the Tomb of Riddles' weapons, ${SIDE} dots a side. Written by
 * agent-logs/pit-sphinx/icons.mjs from the sculpts in src/entities/forgedPit.js and forgedTomb.js; do not edit by hand.
 *
 * pal is six hex digits to a colour, rows are parted by a stroke: A is the first colour, a full stop is empty.
 */
export const PIT_SPHINX_ICONS = {
${body}
};
`);
  console.log(ids.length, 'icons');
}
