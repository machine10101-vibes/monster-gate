import assert from 'node:assert/strict';
import test from 'node:test';
import { VoxelModel } from '../src/engine/voxel.js';
import { greedyBuild } from '../src/engine/greedyMesh.js';
import { SKIN, stuffOf } from '../src/engine/skins.js';
import { Joiner, pieces } from '../src/world/joinery.js';
import * as F from '../src/world/furnish.js';
import * as M from '../src/world/models.js';

const NEEDS = { position: 3, normal: 3, color: 3 };

/** A part the world can draw: whole, finite, its faces turned outward and lit from that side. */
function sound(geo, name, skinned = true, leafy = false) {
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

test('every shared fitting is whole, finite and stands where it is put', () => {
  for (const name of ['barrel', 'crate', 'sack', 'wheel', 'skull', 'sword', 'shield', 'kite', 'banner', 'pennant', 'ropeCoil', 'figure', 'plinth', 'column', 'pot', 'bucket', 'table', 'book', 'anvil']) {
    const K = new Joiner(3);
    K.in([10, 2, -4], 0.7, () => F[name](K, {}));
    const [part] = pieces(K);
    sound(part.geo, name);
    const c = part.geo.boundingBox;
    assert.ok(Math.abs((c.min.x + c.max.x) / 2 - 10) < 1.2 && Math.abs((c.min.z + c.max.z) / 2 + 4) < 1.2, `${name} strays from its place`);
  }
  for (const name of ['lantern', 'brazier']) {
    const [K, G] = [new Joiner(1), new Joiner(1)];
    F[name](K, G, {});
    assert.deepEqual(pieces(K, G).map((p) => p.kind), ['solid', 'glow']);
  }
});

test('every cut a joiner knows gives each corner its skin', () => {
  const cuts = {
    leaf: (K) => K.leaf({ at: [0, 0, 0], yaw: 0, up: 1.3, down: 0.2, len: 0.3, w: [0.03, 0.035, 0.012], color: 0x55aa55 }),
    prism: (K) => K.prism([0, 0, 0], [0, 1, 0], 0.5, 0.1, 0x5ff2d6, { tip: 0xffffff }),
    lump: (K) => K.lump([0, 0, 0], 0.5, 0x6a6a42, { n: 6 }),
    chunk: (K) => K.chunk([0, 0, 0], 0.5, 0x6a6a42, { n: 6 }),
    turn: (K) => K.turn([0, 0, 0], 'y', [[0.4, 0], [0.3, 1, 0x8a5a33], [0, 1.2, 0x8a5a33]]),
    drum: (K) => K.drum([0, 0, 0], 1, 0, 1, 0x8a8a84, { r1: 0.6 }),
    bloom: (K) => K.bloom(0, 0, 0, { len: 0.2, w: [0.03, 0.05, 0.01], color: 0xd8324a, heart: 0xffd060 }),
  };
  for (const [name, cut] of Object.entries(cuts)) {
    const K = new Joiner(2);
    K.in([3, 0, 0], 0.5, () => cut(K));
    const [{ geo }] = pieces(K);
    sound(geo, name, true, true);
    assert.ok(geo.boundingBox.min.x > 1.5, `${name} is not where its frame puts it`);
  }
});

test('the same seed builds the same piece for every player', () => {
  for (const build of [() => M.buildHouse({ w: 6, d: 6, wh: 28, seed: 1, sign: 'GUILD', bigDoor: true }), () => M.buildStall(2), () => M.buildOrcHut(3), () => M.buildGate()]) {
    const [a, b] = [build(), build()];
    assert.equal(a.length, b.length);
    a.forEach((p, i) => assert.deepEqual(p.geo.attributes.position.array, b[i].geo.attributes.position.array));
  }
});

test('village and camp pieces keep the room they always took', () => {
  // [builder, half width x, height, half depth z] of the models they replaced, in metres.
  const was = [
    [() => M.buildCrate(1), 0.375, 0.75, 0.375], [() => M.buildBarrel(1), 0.39, 0.75, 0.39], [() => M.buildHay(1), 0.56, 0.69, 0.38],
    [() => M.buildTorch(1), 0.13, 1.94, 0.13], [() => M.buildStreetLamp(1), 0.19, 2.88, 0.19], [() => M.buildStall(1), 2, 3.8, 1.4],
    [() => M.buildGate(), 3.25, 8.13, 1.13], [() => M.buildForge(), 1, 2.5, 0.56], [() => M.buildForestBridge(87), 10.5, 6.38, 4.13],
    [() => M.buildHouse({ w: 6, d: 6, wh: 28, seed: 1, sign: 'GUILD', bigDoor: true, pitch: 1.15 }), 3.38, 7.5, 3.5],
    [() => M.buildOrcHut(1, 'long'), 1.88, 2.19, 1.38], [() => M.buildOrcSpike(1), 0.25, 2.38, 0.25], [() => M.buildOrcBanner(1), 0.63, 3.88, 0.38],
  ];
  for (const [build, x, y, z] of was) {
    const lo = [9e9, 9e9, 9e9];
    const hi = [-9e9, -9e9, -9e9];
    for (const p of build()) {
      sound(p.geo, `${build}`, p.kind === 'solid');
      p.geo.computeBoundingBox();
      p.geo.boundingBox.min.toArray().forEach((v, i) => { lo[i] = Math.min(lo[i], v); });
      p.geo.boundingBox.max.toArray().forEach((v, i) => { hi[i] = Math.max(hi[i], v); });
    }
    assert.ok(lo[1] > -0.25, `${build}: sinks to ${lo[1]}`);
    assert.ok(Math.abs(hi[1] - y) < 0.12 + y * 0.06, `${build}: ${hi[1]} high, was ${y}`);
    for (const [k, w] of [[0, x], [2, z]]) assert.ok(Math.max(-lo[k], hi[k]) < w * 1.2 + 0.4, `${build}: reaches ${lo[k]}..${hi[k]}, was ${w}`);
  }
});

test('voxel models are drawn as whole boards that know what they are made of', () => {
  const m = new VoxelModel(6, 24, 6);
  m.box(0, 0, 0, 4, 24, 4, 0x6b4325);
  const { solid } = greedyBuild(m, 0.0625, 2, 0, 2);
  assert.ok(solid.index.count / 3 <= 24, `a post takes ${solid.index.count / 3} triangles`);
  sound(solid, 'post');
  assert.equal(stuffOf(0x6b4325), SKIN.WOOD);
  assert.ok(Array.from({ length: solid.attributes.aSkin.count }, (_, i) => solid.attributes.aSkin.getZ(i)).includes(SKIN.WOOD));
});

test('both castles stand whole in the room their walls and obstacles keep', async () => {
  const { buildKeepModels } = await import('../src/world/keeps.js');
  const H = await import('../src/world/dawnspire.js');
  const D = await import('../src/world/hellspire.js');
  // Half width, height and half depth of what each piece stands in, in metres; both sides are placed by the same plan.
  const room = { Wall: [10, 12.4, 3.1], Tower: [4.7, 40, 4.7], Gate: [10.3, 38, 6.3], Keep: [14.6, 49, 12], Fountain: [5.6, 11.6, 5.6], Statue: [5.4, 16, 3.2] };
  for (const [side, of] of [['Holy', H], ['Demon', D]]) for (const [name, [x, y, z]] of Object.entries(room)) {
    const made = of[`build${side}${name}`](...(name === 'Wall' ? [100, 2] : []));
    const twin = of[`build${side}${name}`](...(name === 'Wall' ? [100, 2] : []));
    for (const [i, p] of made.parts.entries()) {
      sound(p.geo, `${side} ${name} ${p.kind}`, p.kind === 'solid');
      assert.deepEqual(p.geo.attributes.position.array, twin.parts[i].geo.attributes.position.array, `${side} ${name} is not the same twice`);
      p.geo.computeBoundingBox();
      const { min, max } = p.geo.boundingBox;
      assert.ok(min.y > -0.3 && max.y < y, `${side} ${name}: ${min.y}..${max.y} high`);
      assert.ok(Math.max(-min.x, max.x) < x + 0.2 && Math.max(-min.z, max.z) < z, `${side} ${name}: reaches ${min.x}..${max.x} by ${min.z}..${max.z}`);
    }
  }
  assert.ok(buildKeepModels());
});

test('the war gear and the vale of battle are whole for both sides and both weathers', async () => {
  const G = await import('../src/world/warGear.js');
  const V = await import('../src/world/valeModels.js');
  const box = { hw: 1.6, hd: 0.8 };
  const made = {};
  for (const [name, build] of Object.entries(G)) for (const holy of [false, true]) made[`${name} ${holy}`] = build(3, holy);
  for (const snow of [false, true]) Object.assign(made, Object.fromEntries(Object.entries({
    stakes: () => V.buildStakes(snow), tent: () => V.buildTent({ r: 1.7 }, 0xb8332a, snow), kiln: () => V.buildKiln({ r: 1.8 }, snow), stack: () => V.buildStack(box, snow), boiler: () => V.buildBoiler({ r: 1.3 }, snow),
    rock: () => V.buildValeRock({ r: 1.4 }, 3, snow), wall: () => V.buildValeWall(box, 3, snow), beacon: () => V.buildBeacon(snow), headframe: () => V.buildHeadframe(snow), pine: () => V.buildValePine(2, snow), tuft: () => V.buildTuft(2, snow), cart: () => V.buildCart(box, snow),
  }).map(([k, f]) => [`${k} ${snow}`, f()])));
  Object.assign(made, { crates: V.buildCrates(box, 0xb8332a), campBanner: V.buildCampBanner(0x2b63c4), hearth: V.buildHearth(), saltheap: V.buildSaltheap(box), rubble: V.buildRubble(box), gatepier: V.buildGatepier(), shards: V.buildShards(2), pole: V.buildStandardPole() });
  for (const [name, parts] of Object.entries(made)) {
    assert.ok(parts.length, name);
    for (const p of parts) sound(p.geo, `${name} ${p.kind}`, p.kind === 'solid', /^(tuft|pine|rock)/.test(name));
  }
});

test('every set piece of the coliseums is whole, lit from outside and the same for every player', async () => {
  const { ARENAS } = await import('../src/data/arenas.js');
  const { buildPiece, SUNK } = await import('../src/world/arenas/pieces.js');
  for (const a of ARENAS) a.obstacles.forEach((o, k) => {
    if (SUNK.includes(o.piece)) return;
    const [made, twin] = [0, 1].map(() => buildPiece(o, 1 + (k >> 1)));
    made.forEach((p, i) => {
      // The crown of the old tree is leaves, which take the sky's light on both sides, and carries no skin.
      sound(p.geo, `${o.piece} ${p.kind} ${i}`, p.kind === 'solid' && !(o.piece === 'oldtree' && i > 1), ['oldtree', 'ruinwall', 'boulder', 'log', 'idol'].includes(o.piece));
      assert.deepEqual(p.geo.attributes.position.array, twin[i].geo.attributes.position.array, `${o.piece} is not the same twice`);
    });
  });
});

test('the towns, camps, shores and roads of both continents are built of whole, lit parts', async () => {
  const of = (file) => import(`../src/world/${file}.js`);
  const leafy = /mill|garden|planter|ruin|idol|altar|arch|wreck|crop|house|stone|fountain|hut|moonwell|elven|scare|hay/i;
  const check = (name, made) => {
    const list = (Array.isArray(made) ? made : [made]).flat(3).flatMap((m) => m?.parts ?? m).filter((p) => p?.geo);
    assert.ok(list.length, `${name} draws nothing`);
    for (const p of list) sound(p.geo, `${name} ${p.kind}`, p.kind === 'solid', leafy.test(name));
  };
  for (const [name, parts] of Object.entries((await of('gilantre')).cityModels())) check(`gilantre ${name}`, parts);
  for (const [file, build] of [['tribeModels', 'buildTribeModels'], ['elvenModels', 'buildElvenModels']]) for (const [name, made] of Object.entries((await of(file))[build]({ setLod: (_, make) => make() }))) check(name, made);
  for (const file of ['ruinProps', 'corsairProps', 'casindoraTownModels', 'weaverCorner', 'leatherShop']) {
    for (const [name, build] of Object.entries(await of(file))) if (/^build/.test(name) && !/(Models|Shop|Corner|HideFrame|Boulders|Rowboat)$/.test(name)) check(name, build(1));
  }
});

test('the stands, towers, gates, lamps and shrines of the coliseums are whole and lit from outside', async () => {
  const A = (file) => import(`../src/world/arenas/${file}.js`);
  const [{ buildBay }, { buildTower }, { gateFront, awning }, { THEMES }, { shrineRound, shrineSign }, { BAYS }] = await Promise.all(['stands', 'towers', 'gates', 'themes', 'shrineStone', 'shell'].map(A));
  for (const [id, T] of Object.entries(THEMES)) {
    const made = { tower: () => buildTower(id), lamp: () => T.post().parts(), gate: () => gateFront(id, 0xff5a48).parts(), awning: () => awning(T.cloth).parts(), shrine: () => shrineRound(id) };
    for (const kind of new Set(BAYS)) made[`bay ${kind}`] = () => buildBay(id, kind, T.cloth);
    for (const [name, build] of Object.entries(made)) {
      const [parts, twin] = [build(), build()];
      assert.ok(parts.length, `${id} ${name}`);
      parts.forEach((p, i) => {
        sound(p.geo, `${id} ${name} ${p.kind}`, p.kind === 'solid', id === 'verdant');
        assert.deepEqual(p.geo.attributes.position.array, twin[i].geo.attributes.position.array, `${id} ${name} is not the same twice`);
      });
    }
  }
  for (const power of ['might', 'ward', 'haste', 'mend']) for (const p of shrineSign(power, 0x5ab8ff)) sound(p.geo, `sign of ${power}`, false);
});

test('Falenstine, the market, the smithy and the stables are built of whole, lit parts', async () => {
  const of = (file) => import(`../src/world/${file}.js`);
  const check = (name, made) => {
    const list = (Array.isArray(made) ? made : Object.values(made)).flat(3).flatMap((m) => m?.parts ?? m).filter((p) => p?.geo);
    assert.ok(list.length, `${name} draws nothing`);
    for (const p of list) sound(p.geo, `${name} ${p.kind}`, p.kind === 'solid', /stable|paddock|interior|stall|hay|bank|stairs/i.test(name));
  };
  const { FALENSTINE_BUILDINGS } = await import('../src/data/falenstine.js');
  const M = (await of('falenstineModels')).buildFalenstineModels();
  for (const b of FALENSTINE_BUILDINGS) check(`Falenstine ${b.kind} ${b.id}`, M.hall(b));
  for (const name of ['gatehouse', 'armWest', 'armEast', 'chain', 'keep', 'fountain', 'statue', 'crane', 'bench', 'throne', 'shelf', 'hearth', 'stairs', 'telescope', 'treasure', 'altar', 'portal']) check(`Falenstine ${name}`, M[name]());
  check('Falenstine wall', M.wall(12, 6));
  check('Falenstine tower', M.tower(5, 12, 'blue', true));
  const X = await of('exchangeModels');
  for (const name of ['buildHall', 'buildCoinFountain', 'buildLedgerBoard', 'buildArch']) check(name, X[name]());
  X.STALL_GOODS.forEach((goods, k) => check(`market stall of ${goods}`, X.buildTenderStall(k, 0xb8332a, goods)));
  check('smithy', (await of('smithyHall')).buildSmithyHall());
  check('ranger stable', (await of('stableKit')).buildRangerStable());
  check('riding stable interior', (await of('ridingInterior')).buildRidingInterior(23));
  const Y = await of('ridingYard');
  for (const name of ['buildRidingBody', 'buildPaddock', 'buildCompass', 'buildVane', 'buildRidingSign']) check(`riding stable ${name}`, Y[name](23));
  check('riding stable roof', (await of('ridingHall')).buildRidingRoof(23));
});

test('no tiled roof lets the daylight through its joints', async () => {
  const { Joiner } = await import('../src/world/joinery.js');
  const K = new Joiner(3);
  K.tiles([-2, 0, 1], [2, 0, 1], [2, 1, 0], [-2, 1, 0], [0x884433]);
  const geo = K.part().geo;
  const p = geo.attributes.position;
  // One quad as wide and as long as the slope lies under all of it.
  let whole = false;
  for (let i = 0; i + 3 < p.count; i++) if (Math.hypot(p.getX(i) - p.getX(i + 1), p.getY(i) - p.getY(i + 1), p.getZ(i) - p.getZ(i + 1)) > 3.99) whole = true;
  assert.ok(whole);
});
