import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { battleBeetleForm } from '../src/entities/battleBeetleForm.js';
import { BELLWARDEN_POINTS, buildBellwarden } from '../src/entities/bellwarden.js';
import { buildShellscuttler } from '../src/entities/shellscuttler.js';
import { SCUTTLER_SHELLS } from '../src/entities/shellscuttlerForm.js';
import { carveForm, ell } from '../src/entities/giantForm.js';

/** The guards, champions and bosses of the rebuilt instances, and what each may cost to draw, in thousands of triangles. */
const COST = {
  cyclopsbrute: 72, cyclopshurler: 58, herdmaster: 125, stoneseer: 75, cyclopsking: 175,
  cinderthrall: 65, embercaster: 60, furnacewarden: 105, flamecaller: 88, magmalord: 170,
  hellbrute: 86, hellcaller: 60, chainwarden: 105, pittyrant: 170, tombjackal: 48, embalmer: 46, sunvizier: 84, greatsphinx: 175,
  courtthrall: 76, bloodacolyte: 46, gravehusk: 40, gravewright: 76, grimmaul: 82, hask: 80, sercorvin: 84, countess: 76, vorgrath: 90, doctorthorne: 94, patchwork: 76, evaine: 78, sunlessduke: 84, silkling: 52, hiveguard: 60, mothcaller: 55, khezzik: 98, siccara: 76, brannoch: 76, quillmarrow: 64, vesskir: 66, lumivane: 66, omm: 72, skolath: 28, oletha: 74, ysmera: 112, cogmite: 44, candlecrawler: 55, kennelhound: 45, palefootman: 48, redhandmaid: 48, castlehalberd: 64, rimeraider: 62, rimesinger: 46, squibsapper: 54, squibgunner: 56, capling: 52, glowgill: 58, dancingbear: 54, ringmaster: 68, dapplegrin: 110, pennyseer: 68, joustsnail: 46, malletclown: 58, knifethrower: 40, marginhare: 52, inkscribe: 54, strongman: 68, farrows: 76, clockhound: 51, brasssentinel: 64, starreader: 44, springwinder: 64,
  tuskbeetle: 82, varkarn: 178,
  grandiose: 155, morrowgaunt: 130, gloamhound: 48, bellwarden: 165, shellscuttler: 34, thornling: 38, velthra: 180, stormfledgling: 60, skyrend: 185, bogling: 50, quagmaw: 180, strawling: 48, grimthresh: 130,
};
const BEASTS = ['varkarn', 'tuskbeetle', 'grandiose', 'morrowgaunt', 'gloamhound', 'bellwarden', 'shellscuttler', 'thornling', 'velthra', 'stormfledgling', 'skyrend', 'bogling', 'quagmaw', 'greatsphinx', 'silkling', 'khezzik', 'siccara', 'vesskir', 'lumivane', 'omm', 'skolath', 'ysmera', 'cogmite', 'clockhound', 'candlecrawler', 'kennelhound', 'joustsnail', 'dapplegrin', 'pennyseer'];
const GIANTS = Object.keys(COST).filter((t) => !BEASTS.includes(t));
const built = new Map();
const model = (type) => built.get(type) || built.set(type, MONSTER_BUILDERS[type]()).get(type);
const meshes = (root) => { const out = []; root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

test('every den monster stays inside its drawing budget', () => {
  for (const [type, max] of Object.entries(COST)) {
    const n = tris(model(type).root);
    assert.ok(n > 25000 && n < max * 1000, `${type}: ${Math.round(n)} triangles, budget ${max}k`);
    // Grandiose has eight wings, each jointed in the middle, and swims alone.
    assert.ok(meshes(model(type).root).length < (type === 'grandiose' ? 76 : 60), `${type} is drawn in too many pieces`);
  }
});

test('the giants keep every joint and prop their strokes move', () => {
  for (const type of GIANTS) {
    const { parts } = model(type);
    for (const k of ['head', 'body', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'sword']) assert.ok(parts[k]?.isObject3D, `${type} has no ${k}`);
    // (Mother Oletha is wound up to the hips: there are no legs to be seen in that.)
    for (const k of ['armL', 'armR', ...(type === 'oletha' ? ['bound'] : ['legL', 'legR']), 'head']) assert.ok(meshes(parts[k]).length, `${type}'s ${k} is empty`);
  }
  assert.ok(meshes(model('cyclopshurler').parts.bag).length, 'the hurler has no stone in hand');
  for (const type of ['cyclopsking', 'magmalord', 'pittyrant']) assert.ok(meshes(model(type).parts.boulder).length, `${type} has nothing to throw`);
  for (const type of ['cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller', 'hellcaller']) assert.ok(model(type).parts.gun.userData.muzzle, `${type} has nowhere to cast from`);
});

test('Varkarn and the beetles keep the joints the game walks and strikes with', () => {
  const v = model('varkarn').parts;
  assert.equal(v.trunk.length, 7);
  assert.equal(v.legs.length, 6);
  const b = model('tuskbeetle').parts;
  assert.equal(b.legs.length, 6);
  for (const o of [v.head, v.neck, v.jaw, v.tail, ...v.legs, ...v.trunk, ...v.plates, ...v.spines, ...v.tusks, ...v.ears]) assert.ok(meshes(o).length);
  for (const o of [b.head, b.chest, b.belly, ...b.legs, ...b.tusks, ...b.cases, ...b.wings, ...b.feelers]) assert.ok(meshes(o).length);
  // The one a hunter rides is the same with its harness on, and still costs less than a riding horse.
  const ridden = battleBeetleForm();
  assert.ok(ridden.tris > 50000 && ridden.tris < 100000, `the battle beetle: ${ridden.tris} triangles`);
});

test('the Silkling keeps every joint the game moves her by', () => {
  const { parts: p, walk, thread } = model('silkling');
  for (const o of [p.body, p.belly, ...p.jaws.flatMap((j) => [j.g, j.fang]), ...p.palps.flatMap((q) => [q.a, q.b]), ...p.legs, ...p.shins, ...p.strikers.map((k) => k.node)]) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.jaws.length, p.palps.length, p.strikers.length], [8, 2, 2, 2]);
  assert.ok(thread.isInstancedMesh, 'and her thread');
});

test('Grandiose, Morrowgaunt, Bellwarden and their packs keep every joint the game moves them by', () => {
  const all = (...list) => list.flat().forEach((o) => assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it'));
  const g = model('grandiose').parts;
  assert.ok(g.segs.length >= 5);
  all(g.segs, g.head, g.jaw);
  const m = model('morrowgaunt').parts;
  all(m.body, m.rump, m.neck, m.nape, m.head, m.jaw, m.ears, m.antlers, m.blaze, m.disc, m.pall, m.tail, m.lanterns, m.shrouds.flat(), m.legs);
  const h = model('gloamhound').parts;
  all(h.head, h.jaw, h.neck, h.loin, h.rump, h.lamp, h.chain, h.pall, h.tail, h.legs);
  const b = model('bellwarden').parts;
  all(b.body, b.shell, b.bell, b.clapper, b.chain, b.chest, b.head, b.eyes, b.arms.flatMap((a) => [a.arm, a.hand, a.finger]), model('bellwarden').walk.legs.flatMap((L) => [L.hip, L.knee, L.foot]));
  assert.deepEqual([m.legs.length, h.legs.length, b.legs.length, b.arms.length], [4, 4, 6, 2]);
  // Its windows blaze when it is enraged, and no other monster's do with them.
  assert.ok(model('bellwarden').glow !== buildBellwarden().glow);
  for (const shell of SCUTTLER_SHELLS) {
    const s = buildShellscuttler(shell);
    all(s.parts.body, s.parts.home, s.parts.chest, s.parts.head, s.parts.eyes, s.parts.arms.flatMap((a) => [a.arm, a.hand, a.finger]), s.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot]), s.parts.trail);
    assert.equal(s.parts.shellKind, shell);
    assert.ok(tris(s.root) < COST.shellscuttler * 1000, shell);
  }
});

test('the Thornling keeps every joint the game moves it by', () => {
  const { parts: p, walk } = model('thornling');
  for (const o of [p.body, p.chest, p.head, p.jaws, p.feelers, p.rose, p.petals, p.tail, p.curl, walk.legs.flatMap((L) => [L.hip, L.knee])].flat()) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.petals.length], [6, 9]);
});

test('Velthra keeps every joint the game moves her by', () => {
  const { parts: p, walk } = model('velthra');
  const arms = p.arms.flatMap((a) => [a.a, a.b, a.c]);
  const wings = p.wings.flatMap((w) => [w.g, w.fan]);
  for (const o of [p.body, p.chest, p.head, p.crown, p.jaws, p.feelers, p.blooms, p.tail, arms, wings, walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat()) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.arms.length, p.wings.length, p.blooms.length], [4, 2, 2, 6]);
});

test('the Stormfledgling keeps every joint the game moves it by', () => {
  const { parts: p, walk } = model('stormfledgling');
  for (const o of [p.body, p.rump, p.neck, p.head, p.jaw, p.crest, p.lids, p.ears, p.tail, p.talons, p.paws, p.wings.flatMap((w) => [w.arm, w.hand, w.fan]), walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat()) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.wings.length, p.lids.length], [4, 2, 2]);
});

test('Skyrend keeps every joint the game moves it by', () => {
  const { parts: p, walk } = model('skyrend');
  const wings = p.wings.flatMap((w) => [w.a, w.b, w.c, w.lots]);
  for (const o of [p.body, p.rump, p.ruff, p.neck, p.mane, p.head, p.jaw, p.lids, p.crest, p.tail, p.talons, p.paws, wings, walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat(3)) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.wings.length, p.wings[0].lots.length, p.crest.length, p.tail.length], [4, 2, 6, 2, 3]);
  for (const o of [p.crestTip, ...p.wings.flatMap((w) => [w.wrist, w.tip])]) assert.ok(o?.isObject3D, 'its lightning has somewhere to start');
});

test('Ankharet keeps every joint the game moves her by', () => {
  const { parts: p, walk } = model('greatsphinx');
  const wings = p.wings.flatMap((w) => [w.a, w.b, w.c, w.lots]);
  for (const o of [p.body, p.rump, p.neck, p.head, p.jaw, p.lids, p.lappets, p.braid, p.cobra, p.snake, p.scarab, p.sun, p.rays, p.obelisk, p.tail, p.claws, wings, walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat(3)) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.wings.length, p.wings[0].lots.length, p.lids.length, p.tail.length], [4, 2, 5, 2, 3]);
  assert.ok(!p.sun.visible && !p.obelisk.visible, 'the sun and the stone are put away');
});

test('the Bogling keeps every joint the game moves it by', () => {
  const { parts: p, walk } = model('bogling');
  for (const o of [p.body, p.rump, p.reeds, p.head, p.jaw, p.pouch, p.tongue, p.tip, p.eyes.flatMap((e) => [e, e.lid]), p.gills, p.lures.flatMap((l) => [l.stalk, l.rod, l.lamp]), p.tail, walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat()) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.eyes.length, p.gills.length, p.lures.length, p.tail.length], [4, 2, 2, 2, 4]);
});

test('Quagmaw keeps every joint the game moves her by, each head with its own light', () => {
  const { parts: p, walk } = model('quagmaw');
  for (const o of [p.body, p.rump, p.reeds, p.rushes, p.lamps, p.lids, p.pouch, p.tail, p.necks.flatMap((n) => [n.segs, n.head, n.jaw]), walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat(2)) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual([walk.legs.length, p.lids.length, p.lamps.length, p.tail.length], [4, 4, 2, 4]);
  assert.deepEqual(p.necks.map((n) => n.kind), ['gator', 'toad', 'eel']);
  for (const n of p.necks) {
    assert.equal(n.segs.length, 4);
    assert.ok(n.jaw.parent === n.head && n.head.parent === n.segs[3]);
    assert.ok(n.head.children.some((o) => o.isMesh && o.material.isMeshBasicMaterial), `${n.kind} head glows`);
  }
  assert.ok(p.body.children.some((o) => o.material === p.ventMat), 'and her vents');
});

test('the Strawling keeps every joint the game moves it by, and what it is hung with', () => {
  const { parts: p, walk, fire } = model('strawling');
  for (const o of [p.jaw, p.hat, p.stake, p.wisp, p.heap, p.skirts, p.shield, p.crow, p.wings, walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat()) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.deepEqual(p.strikers.map((s) => s.node), [p.hand, p.shield], 'it cuts with both sickles');
  assert.ok(!p.heap.visible && !p.wisp.visible && p.crow.visible, 'what it is not using is put away');
  for (const o of [p.body, p.head, p.wisp]) assert.ok(o.children.some((n) => n.material === fire), 'it burns');
});

test('Grimthresh keeps every joint the game moves him by, his flail, his bale and his six crows', () => {
  const { parts: p, walk, fire } = model('grimthresh');
  for (const o of [p.jaw, p.hat, p.pads, p.fires, p.bale, p.lantern, p.fingers, p.heat, p.chain, p.flail, p.heap, p.skirts, p.crows.map((c) => [c.g, c.wings]), walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])].flat(3)) assert.ok(o?.isObject3D && meshes(o).length, 'a joint has something on it');
  assert.equal(p.crows.length, 6);
  assert.deepEqual(p.crows.filter((c) => c.home).map((c) => c.home.on), [p.pads[0], p.hat], 'two of them live on him');
  assert.ok(p.scythe === p.hand && p.sword === p.hand, 'he strikes with the scythe');
  assert.ok(!p.heap.visible && !p.heat.visible && p.bale.visible, 'what he is not using is put away');
  for (const o of [...p.fires, p.body, p.head, p.bale, p.flail, p.lantern]) assert.ok(o.children.some((n) => n.material === fire), 'he burns');
});

test("Bellwarden's effects start where the bell, the spire and the claws are", () => {
  const { root, parts } = model('bellwarden');
  root.updateMatrixWorld(true);
  const box = (o) => new THREE.Box3().setFromObject(o);
  const p = Object.fromEntries(Object.entries(BELLWARDEN_POINTS).map(([k, v]) => [k, new THREE.Vector3(...v)]));
  assert.ok(box(parts.bell).expandByScalar(0.1).containsPoint(p.bell), 'the toll');
  for (const k of ['belfry', 'spire']) assert.ok(box(parts.shell).containsPoint(p[k]), k);
  for (const [k, c] of [['crusher', parts.arms[0]], ['cutter', parts.arms[1]]]) assert.ok(box(c.hand).expandByScalar(0.15).containsPoint(p[k]), k);
});

test('their feet reach the ground and nothing hangs below it', () => {
  // Grandiose swims.
  for (const type of Object.keys(COST).filter((t) => t !== 'grandiose')) {
    const { root, parts } = model(type);
    root.updateMatrixWorld(true);
    // The boulder a boss throws is out of sight until it is called for.
    const low = Math.min(...meshes(root).filter((m) => !(parts.boulder && meshes(parts.boulder).includes(m))).map((m) => new THREE.Box3().setFromObject(m, true).min.y));
    assert.ok(Math.abs(low) < 0.01, `${type} stands ${low.toFixed(3)} from the ground`);
  }
});

test('every player sees the same monster: nothing in them is thrown by dice', () => {
  for (const f of ['giantForm', 'courtThrallForm', 'courtThrall', 'bloodAcolyteForm', 'bloodAcolyte', 'graveHuskForm', 'graveHusk', 'handTo', 'gravewrightForm', 'gravewright', 'grimmaulForm', 'grimmaul', 'haskForm', 'hask', 'serCorvinForm', 'serCorvin', 'countessForm', 'countess', 'vorgrathForm', 'vorgrath', 'doctorThorneForm', 'doctorThorne', 'patchworkForm', 'patchwork', 'evaineForm', 'evaine', 'valdricForm', 'valdric', 'silklingForm', 'silkling', 'hiveGuardForm', 'hiveGuard', 'grounded', 'mothCallerForm', 'mothCaller', 'khezzikForm', 'khezzik', 'siccaraForm', 'siccara', 'adrift', 'giantBody', 'cyclopsKingForm', 'cyclopsKing', 'tornBlock', 'cyclopsForm', 'cyclopsRig', 'cyclopsBruteForm', 'cyclopsBrute', 'cyclopsHurlerForm', 'cyclopsHurler', 'hurledStone', 'herdmasterForm', 'herdmaster', 'plantedStaff', 'stoneSeerForm', 'stoneSeer', 'cinderForm', 'cinderThrallForm', 'cinderThrall', 'emberCasterForm', 'emberCaster', 'furnaceWardenForm', 'furnaceWarden', 'flamecallerForm', 'flamecaller', 'magmaLordForm', 'magmaLord', 'openPalm', 'cinderModel', 'varkarnForm', 'varkarn', 'grandioseModel', 'grandioseForm', 'grandioseMoves', 'finSail', 'morrowgauntForm', 'morrowgaunt', 'bellwardenForm', 'bellwarden', 'crabLegs', 'velthraForm', 'velthra', 'briarPaint', 'stormfledglingForm', 'stormfledgling', 'stormPaint', 'skyrendForm', 'skyrend', 'fenPaint', 'boglingForm', 'bogling', 'quagmawForm', 'quagmaw', 'lowBody', 'tombForm', 'tombJackalForm', 'tombJackal', 'embalmerForm', 'embalmer', 'sunVizierForm', 'sunVizier', 'sphinxForm', 'sphinx', 'strawPaint', 'strawlingForm', 'strawling', 'grimthreshForm', 'grimthresh', 'brannochForm', 'brannoch', 'quillForm', 'quillmarrow', 'vesskirForm', 'vesskir', 'lumivaneForm', 'lumivane', 'ommForm', 'omm', 'skolathForm', 'skolath', 'olethaForm', 'oletha', 'manyLegs', 'ysmeraForm', 'ysmera', 'manyLegs', 'grand/cogmiteForm', 'grand/mobs/cogmite', 'grand/candleCrawlerForm', 'grand/mobs/candlecrawler', 'grand/clockhoundForm', 'grand/mobs/clockhound', 'grand/clockPaint', 'onFloor', 'grand/sentinelForm', 'grand/mobs/brassSentinel', 'grand/starReaderForm', 'grand/mobs/starReader', 'grand/winderForm', 'grand/mobs/springwinder', 'grand/maidenForm', 'grand/maiden', 'grand/korvausForm', 'grand/korvaus', 'grand/forged', 'grand/serethaForm', 'grand/seretha', 'grand/vaelisForm', 'grand/vaelis', 'grand/brachyonForm', 'grand/brachyon', 'grand/oramundForm', 'grand/oramund', 'grand/skathrixForm', 'grand/skathrix', 'grand/regulonForm', 'grand/regulon', 'grand/leap', 'grand/orsolenForm', 'grand/orsolen', 'grand/auronaxForm', 'grand/auronax', 'grand/bladeArms', 'grand/fighterBody', 'grand/bosses/lanternmaiden', 'plumb', 'grand/kennelHoundForm', 'grand/mobs/kennelhound', 'grand/housePaint', 'grand/footmanForm', 'grand/handmaidForm', 'grand/mobs/handmaid', 'grand/mobs/footman', 'grand/halberdForm', 'grand/mobs/halberdier', 'grand/bothHands', 'grand/lupharrForm', 'grand/lupharr', 'grand/aldricForm', 'grand/aldric', 'grand/gristleForm', 'grand/gristle', 'grand/longbow', 'grand/rosalineForm', 'grand/rosaline', 'grand/marrowenForm', 'grand/marrowen', 'grand/mordrakeForm', 'grand/vey', 'grand/veyForm', 'grand/veshkara', 'grand/veshkaraForm', 'grand/noctharyx', 'grand/noctharyxForm', 'grand/sangrave', 'grand/sangraveForm', 'grand/mordrake']) {
    assert.doesNotMatch(readFileSync(new URL(`../src/entities/${f}.js`, import.meta.url), 'utf8'), /Math\.random|Date\.now|performance\.now/, f);
  }
  const make = () => carveForm({ K: 1.5, box: [-6, 6, -6, 6, -6, 6], shapes: [ell('a', [0, 0, 0], [4, 5, 3]), ell('b', [2, 2, 0], [2, 2, 2])], paint: (q) => (q.d > 0 ? 0 : 0x804020 + Math.round(q.ny * 8)) });
  const [a, b] = [make(), make()];
  assert.deepEqual(a.M, b.M);
});

test('a form can be hung from any point without changing its shape', () => {
  const make = (pivot) => carveForm({ K: 2, box: [-4, 4, 0, 8, -4, 4], pivot, shapes: [ell('a', [0, 4, 0], [3, 3, 3])], paint: (q) => (q.d > 0 ? 0 : 0x336699) });
  const [a, b] = [make([0, 0, 0]), make([0, 6, 1])];
  assert.deepEqual(a.M, b.M);
  assert.equal(b.oy - a.oy, 12);
  assert.equal(b.oz - a.oz, 2);
});
