// Casindora's open country: the ground each land is drawn with (src/world/casindoraCharacter.js) and what stands on it (casindoraWilds.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAS_ORIGIN, CAS_TILE as T } from '../src/data/casindora.js';
import { CAS_FISH_SPOTS } from '../src/data/casindoraFishing.js';
import { TILE } from '../src/engine/materials.js';
import { casPlan, codeAt, generateCasTile } from '../src/world/casindoraTerrain.js';
import { CAS_FIELDS, CAS_MEADOWS, casBloomAt, casFlowerAt, casWayStyle, fieldAt } from '../src/world/casindoraCharacter.js';
import { CAS_POSTS } from '../src/world/casindoraWilds.js';
import { casindoraLandModels } from '../src/world/casindoraLandModels.js';
import { casindoraModels } from '../src/world/casindoraModels.js';
import { dressCasTile } from '../src/world/casindoraDress.js';
import { FLOWERS } from '../src/world/landModels.js';
import { ZONE } from '../src/world/terrain.js';
import { landTextures } from '../src/engine/ground.js';
import { LAYER } from '../src/engine/groundSheet.js';

const tiles = new Map();
const tileOf = (cx, cz) => {
  const key = `${cx},${cz}`;
  if (!tiles.has(key)) tiles.set(key, generateCasTile(cx, cz));
  return tiles.get(key);
};
const K = casindoraLandModels();
const own = new Map();
for (const [name, list] of [['hoodoo', K.hoodoos], ['roadStone', K.roadStones], ['sedge', K.sedge], ...Object.entries(K.crags).map(([k, v]) => [`crag:${k}`, v])]) for (const parts of list) own.set(parts, name);
for (const [rock, m] of Object.entries(casindoraModels().mines)) own.set(m.entrance, `mine:${rock}`);

/** The world's models, each a name; the ones this file is about are kept apart from the rest by theirs. */
const list = (name, n = 3) => Array.from({ length: n }, () => Object.assign([{}], { tag: name }));
const LAND = {
  ...Object.fromEntries(['hayRoll', 'wall', 'wallEnd', 'milestone', 'milestoneElven', 'snowPole', 'sandCairn', 'emberPost', 'idolStone', 'woodLantern', 'duneGrass', 'marram', 'sastrugi', 'iceRidge', 'lavaCrack', 'crags'].map((k) => [k, list(`land:${k}`, 4)])),
  flowers: Object.fromEntries(Object.keys(FLOWERS).map((k) => [k, list(`flower:${k}`)])),
  crops: Object.fromEntries(['wheat', 'barley', 'maize', 'cabbage', 'beans'].map((k) => [k, list(`crop:${k}`)])),
};
const kit = (home) => new Proxy({}, { get: (_, k) => (typeof k !== 'string' ? undefined : k === 'land' ? LAND : ['arctic', 'desert', 'volcanic', 'jungle'].includes(k) && !home ? kit(`${k}.`) : list(`${home || ''}${k}`, 2)) });

const dressings = new Map();
/** Everything set down on a tile, in continent cells, and every collider. */
function dress(cx, cz, quality = { scatter: 1 }) {
  const key = `${cx},${cz},${JSON.stringify(quality)}`;
  if (dressings.has(key)) return dressings.get(key);
  const data = tileOf(cx, cz);
  const x0 = CAS_ORIGIN.x + cx * T;
  const z0 = CAS_ORIGIN.z + cz * T;
  const put = [];
  const circles = [];
  const known = {
    place: (parts, x, y, z, rot, scale) => put.push({ tag: own.get(parts) || parts.tag || '', x: x - CAS_ORIGIN.x, y, z: z - CAS_ORIGIN.z, scale }),
    circle: (x, z, r) => circles.push({ after: put.at(-1)?.tag || '', x: x - CAS_ORIGIN.x, z: z - CAS_ORIGIN.z, r }),
  };
  const ctx = new Proxy(known, { get: (o, k) => o[k] || (() => {}) });
  for (const step of dressCasTile({ models: kit(''), quality }, { info: { cx, cz, x0, z0 } }, data, ctx, casPlan())) void step;
  const out = { data, put, circles, at: (x, z) => Math.floor(z - cz * T) * T + Math.floor(x - cx * T) };
  dressings.set(key, out);
  return out;
}
/** Things of this pass that have a collider. */
const HARD = /^(land:(wall|wallEnd|milestone|milestoneElven|snowPole|sandCairn|emberPost|idolStone|woodLantern|iceRidge|hayRoll|crags)|hoodoo|roadStone|crag:|fence)/;
/** One tile of every sort of country, chosen for having roads, posts or water in it. */
const SAMPLE = [[4, 6], [6, 2], [9, 4], [12, 3], [13, 5], [14, 5], [14, 6], [15, 2], [11, 4]];

test('every biome has flowers that exist, and roads marked in its own way', () => {
  for (const [code, m] of Object.entries(CAS_MEADOWS)) for (const kind of m.sets.flat()) assert.ok(FLOWERS[kind], `${code}: ${kind}`);
  const styles = new Set();
  for (let cz = 0; cz < 10; cz++) for (let cx = 0; cx < 20; cx++) if (codeAt(cx, cz) !== 'S') styles.add(casWayStyle(cx * T + 70, cz * T + 70, codeAt(cx, cz), codeAt(cx, cz) === 'I'));
  for (const s of ['snow', 'ash', 'sand']) assert.ok(styles.has(s), s);
  assert.ok(styles.size >= 6, [...styles].join(' '));
  assert.equal(casBloomAt(900, 700, 'V'), null, 'flowers in the ash');
  assert.equal(casFlowerAt(900, 700, 'V'), null);
});

test('the looks are painted on a copy: what is walked on keeps its own ground', () => {
  const d = tileOf(14, 5);
  assert.notEqual(d.drawn.top, d.top);
  let changed = 0;
  for (let i = 0; i < d.top.length; i++) if (d.drawn.top[i] !== d.top[i] || Math.abs(d.drawn.tint[i * 3] - d.tint[i * 3]) > 0.02) changed++;
  assert.ok(changed > 500, `${changed} cells look different`);
});

test('two tiles draw the ground along their border alike', () => {
  for (const [[ax, az], [bx, bz]] of [[[13, 5], [14, 5]], [[14, 5], [14, 6]], [[6, 2], [7, 2]], [[11, 4], [12, 4]]]) {
    const a = tileOf(ax, az);
    const b = tileOf(bx, bz);
    let same = 0;
    let n = 0;
    for (let k = 0; k < T; k++) {
      const out = ax !== bx ? a.beyond?.(T, k) : a.beyond?.(k, T);
      if (!out) continue;
      const j = ax !== bx ? k * T : k;
      n++;
      if (out.data.top[out.i] === b.drawn.top[j] && Math.abs(out.data.tint[out.i * 3] - b.drawn.tint[j * 3]) < 0.02) same++;
    }
    assert.ok(n > T * 0.9, 'the ring past the border is missing');
    assert.ok(same > n * 0.97, `${ax},${az} | ${bx},${bz}: ${same} of ${n}`);
  }
});

test('a road through snow country is trodden snow from hem to hem', () => {
  const W = 40;
  const d = { H: new Float32Array(W * W).fill(5), top: new Uint8Array(W * W).fill(TILE.SNOW), tint: new Float32Array(W * W * 3).fill(1), zone: new Uint8Array(W * W), smooth: true };
  for (let z = 0; z < W; z++) for (let x = 17; x < 27; x++) d.top[z * W + x] = TILE.PATH;
  const t = landTextures(d, W, W);
  const w = W + 4;
  for (let x = 17; x < 27; x++) assert.equal(t.plan.image.data[((20 + 2) * w + x + 2) * 4 + 3] % 64, LAYER.PACKED, `cell ${x}`);
});

test('nothing that blocks stands on a road, in water, by a monster or where a hunter fishes', () => {
  let hard = 0;
  for (const [cx, cz] of SAMPLE) {
    const { data, put, circles, at } = dress(cx, cz);
    const banks = CAS_FISH_SPOTS.map((f) => [f.standX - CAS_ORIGIN.x, f.standZ - CAS_ORIGIN.z]);
    for (const p of put) {
      if (!HARD.test(p.tag)) continue;
      hard++;
      const i = at(p.x, p.z);
      assert.ok(!data.pathMask[i], `${p.tag} on a road at ${p.x}, ${p.z}`);
      assert.ok(!data.wet[i], `${p.tag} in water at ${p.x}, ${p.z}`);
      for (const [x, z] of banks) assert.ok(Math.hypot(p.x - x, p.z - z) > 1.5, `${p.tag} on a fishing bank`);
    }
    for (const c of circles) {
      if (!HARD.test(c.after)) continue;
      for (const [x, z] of CAS_POSTS) assert.ok(Math.hypot(c.x - x, c.z - z) - c.r > 6.4, `${c.after} ${Math.hypot(c.x - x, c.z - z).toFixed(1)} from a monster's post`);
    }
  }
  assert.ok(hard > 250, `${hard} solid things over ${SAMPLE.length} tiles`);
});

test('what blocks a hunter is the same whatever the graphics are set to', () => {
  for (const [cx, cz] of [[13, 5], [11, 4]]) {
    const hi = dress(cx, cz);
    const lo = dress(cx, cz, { scatter: 0.3 });
    const of = (d) => d.circles.map((c) => `${c.x.toFixed(2)},${c.z.toFixed(2)},${c.r.toFixed(2)}`);
    assert.deepEqual(of(lo), of(hi));
    const flowers = (d) => d.put.filter((p) => p.tag.startsWith('flower:')).length;
    assert.ok(flowers(lo) < flowers(hi), 'Low draws as many flowers as High');
  }
});

test('each country has its own things standing in it', () => {
  const tags = (cx, cz) => new Set(dress(cx, cz).put.map((p) => p.tag));
  const has = (cx, cz, ...want) => {
    const t = tags(cx, cz);
    for (const w of want) assert.ok([...t].some((k) => k.startsWith(w)), `${w} on tile ${cx},${cz}`);
  };
  has(14, 5, 'hoodoo');
  has(6, 2, 'land:emberPost', 'land:lavaCrack', 'crag:ash');
  has(14, 6, 'land:sandCairn', 'land:duneGrass');
  has(15, 2, 'land:snowPole', 'land:sastrugi');
  has(4, 6, 'flower:');
});

test('no snowy pine or ice crystal grows in a red desert canyon', () => {
  const { put, data, at } = dress(14, 5);
  let red = 0;
  for (const p of put) {
    const i = at(p.x, p.z);
    if (!(data.tint[i * 3] > data.tint[i * 3 + 2] * 1.3)) continue;
    red++;
    if (data.zone[i] === ZONE.MINE) assert.doesNotMatch(p.tag, /^(pines|oaks|autumn|giants|alpine|snowPines|frostPines)$/, `at ${p.x}, ${p.z}`);
    assert.doesNotMatch(p.tag, /^arctic\..*(pine|crystal|ice|snow)|frost/i, `at ${p.x}, ${p.z}`);
  }
  assert.ok(red > 20, `${red} things on red rock`);
});

test('the villages keep fields: tilled, fenced, in rows, and nothing else in them', () => {
  assert.ok(CAS_FIELDS.length >= 10);
  for (const [fx, fz, hw, hd, crop] of CAS_FIELDS.slice(0, 6)) {
    const [cx, cz] = [Math.floor(fx / T), Math.floor(fz / T)];
    const { put, data, at } = dress(cx, cz);
    assert.equal(data.drawn.top[at(fx, fz)], TILE.FARMLAND, `${crop} at ${fx}, ${fz}`);
    const inside = put.filter((p) => Math.abs(p.x - fx) < hw - 2 && Math.abs(p.z - fz) < hd - 2);
    const rows = inside.filter((p) => p.tag === `crop:${crop}`);
    assert.ok(rows.length > 15, `${rows.length} lengths of ${crop} at ${fx}, ${fz}`);
    for (const p of inside) if (fieldAt(p.x, p.z)?.k > 0.5) assert.match(p.tag, /^crop:|^fence|^flower:|^land:/, `${p.tag} in the ${crop}`);
    for (let z = -hd; z <= hd; z++) for (let x = -hw; x <= hw; x++) if (Math.floor((fx + x) / T) === cx && Math.floor((fz + z) / T) === cz) assert.ok(!data.pathMask[at(fx + x, fz + z)], 'a road through a field');
  }
});

test('each canyon has its mine cut in its own rock, and the models stay light', () => {
  const m = casindoraModels();
  assert.deepEqual(Object.keys(m.mines).sort(), ['basalt', 'granite', 'ice', 'red']);
  const count = (parts) => parts.reduce((n, p) => n + (p.geo.index?.count || 0) / 3, 0);
  for (const { entrance, veins, pile } of Object.values(m.mines)) {
    assert.ok(count(entrance) < 16000 && count(pile) < 6000 && veins.every((v) => count(v) < 5000));
    // Black rock is how a missing colour shows: only the dark inside the adit may be that dark.
    let black = 0;
    let all = 0;
    for (const { geo } of entrance) {
      const c = geo.getAttribute('color');
      for (let i = 0; i < c.count; i++, all++) if (c.getX(i) + c.getY(i) + c.getZ(i) < 0.03) black++;
    }
    assert.ok(black < all * 0.12, `${black} of ${all} corners are black`);
  }
});
