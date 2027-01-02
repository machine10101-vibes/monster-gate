/**
 * Icons of what the Starfall Orrery, Castle Sangrave, the Rimewake, the Dry Cistern, the Undercap, the Squibworks, the
 * Midnight Carnival and the Unwritten Tale give up, for the hotbar: every weapon and every flask, taken from the sculpts
 * themselves:
 *
 *   node agent-logs/grand/icons.mjs [sheet.html]    writes src/ui/iconsGrand.js, and a page to look at them on
 *
 * A weapon is seen flat on, laid corner to corner as the drawn icons are, a flask standing up. Both are sampled down to
 * SIDE x SIDE dots of at most 24 colours. Run it again after changing a sculpt in src/entities/grand/wear/ or a bottle in
 * src/world/potionModels.js.
 */
import { writeFileSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname;
const { buildWeaponVoxels } = await import(`${ROOT}src/entities/weaponModels.js`);
const { goodsVoxels } = await import(`${ROOT}src/world/gatherModels.js`);
const { GEAR } = await import(`${ROOT}src/data/catalog.js`);
const { GRAND_FLASKS } = await import(`${ROOT}src/data/grandGear.js`);
const { GRAND_TYPES } = await import(`${ROOT}src/data/grandBosses.js`);

const SIDE = 32, INKS = 24;
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;

/** The nearest voxel under every dot of a view w across and h up, `cell(u, v, k)` counted from the eye. */
function flat(w, h, d, cell) {
  const px = new Int32Array(w * h).fill(-1), full = [];
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) for (let k = 0; k < d; k++) {
    const c = cell(u, v, k);
    if (!c) continue;
    px[u + w * v] = c & 0xffffff;
    full.push([u, v]);
    break;
  }
  return { full, at: (u, v) => { u = Math.round(u); v = Math.round(v); return u < 0 || v < 0 || u >= w || v >= h ? -1 : px[u + w * v]; } };
}

const weaponView = (id) => {
  const { M } = buildWeaponVoxels(id);
  // A bow is sculpted in the y-z plane, everything else in x-z.
  return /bow$/.test(id) ? flat(M.sy, M.sz, M.sx, (u, v, k) => M.data[M.idx(k, u, v)]) : flat(M.sx, M.sz, M.sy, (u, v, k) => M.data[M.idx(u, k, v)]);
};
const flaskView = (id) => {
  const [M] = goodsVoxels(id);
  return flat(M.sx, M.sy, M.sz, (u, v, k) => M.data[M.idx(u, v, M.sz - 1 - k)]);
};

/** The view turned by `turn`, so that it fills SIDE - 2 dots. */
function dots(f, turn) {
  const cos = Math.cos(turn), sin = Math.sin(turn), n = 5, out = [];
  const span = (list) => { let lo = Infinity, hi = -Infinity; for (const k of list) { lo = Math.min(lo, k); hi = Math.max(hi, k); } return [(lo + hi) / 2, hi - lo + 1]; };
  const [ca, wide] = span(f.full.map(([u, v]) => u * cos + v * sin)), [cb, tall] = span(f.full.map(([u, v]) => v * cos - u * sin));
  const scale = Math.max(wide, tall) / (SIDE - 2);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const seen = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = ca + (x + (i + 0.5) / n - SIDE / 2) * scale, b = cb + (SIDE / 2 - y - (j + 0.5) / n) * scale;
      const c = f.at(a * cos - b * sin, a * sin + b * cos);
      if (c >= 0) seen.push(c);
    }
    // Thin parts count for more than their share, or strings and claws are lost.
    if (seen.length < n * n * 0.2) { out.push(-1); continue; }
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

const weapons = GEAR.filter((g) => g.type === 'weapon' && !g.instance && GRAND_TYPES.includes(g.monster)).map((g) => g.id);
const made = [], missing = [];
for (const [ids, view, turn] of [[weapons, weaponView, Math.PI / 4], [Object.keys(GRAND_FLASKS), flaskView, 0]]) for (const id of ids) {
  try { made.push([id, inks(dots(view(id), turn))]); } catch (e) { missing.push(`${id}`); }
}
if (missing.length) console.log('no sculpt yet:', missing.join(', '));
if (!missing.length || process.argv.includes('--partial')) {
  writeFileSync(`${ROOT}src/ui/iconsGrand.js`, `/**
 * Icons of the weapons and flasks of the Starfall Orrery, Castle Sangrave, the Rimewake, the Dry Cistern, the Undercap,
 * the Squibworks, the Midnight Carnival and the Unwritten Tale, ${SIDE} dots a side. Written by agent-logs/grand/icons.mjs from the sculpts in
 * src/entities/grand/wear/ and src/world/potionModels.js; do not edit by hand.
 *
 * pal is six hex digits to a colour, rows are parted by a stroke: A is the first colour, a full stop is empty.
 */
export const GRAND_ICONS = {
${made.map(([id, { pal, rows }]) => `  ${id}: { pal: '${pal.map((c) => c.toString(16).padStart(6, '0')).join('')}', rows: '${rows.join('/')}' },`).join('\n')}
};
`);
}
const page = process.argv.slice(2).find((a) => a.endsWith('.html'));
if (page) {
  const box = ([id, { pal, rows }]) => `<figure><svg viewBox="0 0 ${SIDE} ${SIDE}" shape-rendering="crispEdges">${rows.flatMap((r, y) => [...r].map((ch, x) => (ch === '.' ? '' : `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="#${pal[CODE.indexOf(ch)].toString(16).padStart(6, '0')}"/>`))).join('')}</svg><figcaption>${id}</figcaption></figure>`;
  writeFileSync(page, `<!doctype html><style>body{background:#2b2622;color:#d8c8a8;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:112px;text-align:center}svg{width:112px;background:#3a332d}</style>${made.map(box).join('')}`);
}
console.log(made.length, 'icons');
