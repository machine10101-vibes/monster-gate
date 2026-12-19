import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTrophies, buildShieldModel, buildBookModel } from '../src/entities/weaponModels.js';
import { trophyFamily } from '../src/entities/monsterTrophies.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { rosterAppearance, persistStateFromSession } from '../server/content.js';
import { cleanLook } from '../server/protocol.js';

/** Gear made from a monster wears that monster's parts; smithed gear stays plain. */

const FAMILIES = { sobek: 'sobekarset', budge: 'budgeset', dark: 'darksyceset', volc: 'volcanumset', grand: 'grandioseset', yeti: 'yetiset', vark: 'varkarnset', morrow: 'morrowgauntset', bell: 'bellwardenset', velth: 'velthraset', skyr: 'skyrendset', quag: 'quagmawset', grim: 'grimthreshset' };
const solids = (r) => r.M.data.reduce((n, v) => n + (v ? 1 : 0), 0);

test('every monster family maps its plate, leather and cloth sets to the same trophies', () => {
  assert.equal(trophyFamily('budgeleather'), 'budge');
  assert.equal(trophyFamily('darkcloth'), 'dark');
  assert.equal(trophyFamily('volcanumset'), 'volc');
  assert.equal(trophyFamily('grandiosecloth'), 'grand');
  assert.equal(trophyFamily('yetileather'), 'yeti');
  for (const set of ['varkarnset', 'varkarnleather', 'varkarncloth']) assert.equal(trophyFamily(set), 'vark');
  for (const set of ['morrowgauntset', 'morrowgauntleather', 'morrowgauntcloth']) assert.equal(trophyFamily(set), 'morrow');
  for (const set of ['bellwardenset', 'bellwardenleather', 'bellwardencloth']) assert.equal(trophyFamily(set), 'bell');
  for (const set of ['velthraset', 'velthraleather', 'velthracloth']) assert.equal(trophyFamily(set), 'velth');
  for (const set of ['skyrendset', 'skyrendleather', 'skyrendcloth']) assert.equal(trophyFamily(set), 'skyr');
  for (const set of ['quagmawset', 'quagmawleather', 'quagmawcloth']) assert.equal(trophyFamily(set), 'quag');
  for (const set of ['grimthreshset', 'grimthreshleather', 'grimthreshcloth']) assert.equal(trophyFamily(set), 'grim');
  for (const set of ['sobekarset', 'sobekarleather', 'sobekarcloth']) assert.equal(trophyFamily(set), 'sobek');
  for (const plain of ['iron', 'steel', 'dragonite', 'recruitplate', 'rexset', 'pirateset', '', undefined]) assert.equal(trophyFamily(plain), null, String(plain));
});

test('helm, chest, arms and legs of each monster set carry sculpted trophies', () => {
  for (const [fam, set] of Object.entries(FAMILIES)) {
    for (const slot of ['helm', 'chest', 'arms', 'legs']) {
      const list = buildTrophies(set, slot);
      assert.ok(list.length >= 1, `${fam} ${slot}`);
      for (const t of list) assert.ok(solids(t.r) > 20, `${fam} ${slot} ${t.at} is sculpted`);
    }
    assert.equal(buildTrophies(set, 'shield').length, 0);
  }
  assert.deepEqual(buildTrophies('iron', 'helm'), []);
});

test('each monster family has its own shield and book, not one shared shape', () => {
  const shapes = new Set();
  for (const set of Object.values(FAMILIES)) {
    const r = buildShieldModel(set);
    shapes.add(`${r.M.sx}x${r.M.sy}x${r.M.sz}:${solids(r)}`);
  }
  assert.equal(shapes.size, 13);
  const books = new Set(['sobekarcloth', 'budgecloth', 'darkcloth', 'volcanumcloth', 'grandiosecloth', 'yeticloth', 'varkarncloth', 'morrowgauntcloth', 'bellwardencloth', 'velthracloth', 'skyrendcloth', 'quagmawcloth', 'grimthreshcloth'].map((s) => solids(buildBookModel(s))));
  assert.equal(books.size, 13);
});

test('a hunter in monster armour gains trophy meshes; back trophies give way to a shield', () => {
  const count = (m) => { let n = 0; m.root.traverse((o) => { if (o.isMesh) n += 1; }); return n; };
  const all = (set) => ({ helm: set, chest: set, arms: set, legs: set, boots: set });
  const iron = buildHumanoid({ hero: true, hd: false, style: 'real', armor: all('iron') });
  const budge = buildHumanoid({ hero: true, hd: false, style: 'real', armor: all('budgeset') });
  assert.ok(count(budge) > count(iron));
  assert.equal(budge.backTrophy.visible, true);
  assert.ok(budge.backTrophy.children.length >= 1);
  const shielded = buildHumanoid({ hero: true, hd: false, style: 'real', armor: { ...all('budgeset'), shield: 'budgeset' } });
  assert.equal(shielded.backTrophy.visible, false);
  // A catalog preview of one piece only gets that piece's trophies.
  const helmOnly = buildHumanoid({ armor: { helm: 'yetiset' }, parts: ['head'], hd: false });
  assert.equal(helmOnly.backTrophy.children.length, 0);
});

test('the class kit other players see comes from the roster and is never saved into the look', () => {
  const roster = { chars: [{ name: 'Ada', look: { skin: 2, hair: 1, style: 0, tunic: 3 }, hunt: { armor: {}, skills: { classId: 'mage' } } }] };
  assert.equal(rosterAppearance(roster, 'ada').look.cls, 'mage');
  assert.equal(cleanLook({ skin: 1, cls: 'necromancer' }).cls, undefined);
  assert.equal(cleanLook({ skin: 1 }).cls, undefined);
  const saved = persistStateFromSession({ name: 'Ada', look: { skin: 2, cls: 'mage' }, armor: {}, zone: 'Oakhollow', x: 0, y: 0, z: 0 });
  assert.deepEqual(saved.look, { skin: 2 });
});
