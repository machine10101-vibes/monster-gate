import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ARMOR_SLOTS, GEAR, SLOT_LABEL, armorPieces, gearById, isMountGear } from '../src/data/catalog.js';
import { MOUNTS, MOUNT_ORDER, mountFacts, mountGearId, mountOfGear, normalizeMounts, settleMountGear } from '../src/data/mounts.js';
import { armorDefense } from '../src/data/combatStats.js';
import { fitsGear, ENCHANTS } from '../src/data/enchanting.js';
import { tradeable } from '../src/data/market.js';
import { Progress } from '../src/systems/progress.js';
import { BAG_SLOTS } from '../src/systems/stacks.js';
import { bagHoldChoices } from '../src/systems/bagDrop.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';
import { cleanGear } from '../server/world.js';
import { gearAppearance } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function hunter(raw = {}, level = 99) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, armor: {}, ...raw });
  Object.defineProperty(p, 'hunterLevel', { get: () => level, configurable: true });
  return p;
}

/** Fill every free bag slot with ore (one to a slot). */
function fillBag(p) {
  let n = 0;
  while (p.bagSlotsUsed() < BAG_SLOTS && n < 200) p.data.goods[`__fill${n++}`] = 20;
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
}

test('every mount is a gear piece worn in the Mount slot, bound to its hunter', () => {
  assert.ok(ARMOR_SLOTS.includes('mount'));
  assert.equal(SLOT_LABEL.mount, 'Mount');
  const pieces = GEAR.filter(isMountGear);
  assert.deepEqual(pieces.map((g) => g.mount), MOUNT_ORDER, 'one piece per mount, in the stable\'s order');
  for (const id of MOUNT_ORDER) {
    const g = gearById(mountGearId(id));
    assert.ok(g, id);
    assert.equal(g.type, 'armor');
    assert.equal(g.slot, 'mount');
    assert.equal(g.name, MOUNTS[id].name, 'the piece is named as the mount is');
    assert.equal(mountOfGear(g.id), id);
    assert.ok(g.bound === true && g.found, 'never forged; bound to its hunter by default');
    assert.equal(tradeable('gear', g.id), null, 'not for trade, the Exchange or a shared drop');
    assert.equal(mountFacts(id).length, 2);
  }
  assert.equal(mountOfGear('budgehelm'), null);
  assert.equal(mountOfGear('nope'), null);
  assert.ok(!armorPieces().some(isMountGear), 'a mount is not counted as armor in the codex');
  assert.equal(armorDefense({ mount: 'alphamount' }, null), 0, 'a mount gives no defense');
  for (const e of ENCHANTS) assert.equal(fitsGear(e, gearById('horsemount')), false, 'no enchantment binds to a mount');
});

test('an older save\'s stable becomes pieces once, the mount it rode in the Mount slot', () => {
  const p = hunter({ mounts: { owned: ['horse', 'alpha'], active: 'horse' } });
  assert.ok(p.crafted('horsemount') && p.crafted('alphamount'));
  assert.equal(p.data.armor.mount, 'horsemount');
  assert.equal(p.activeMount, 'horse');
  assert.deepEqual(p.mounts, { owned: ['horse', 'alpha'], active: 'horse' });
  assert.deepEqual(p.data.mounts, { owned: ['horse', 'alpha'], active: 'horse', gear: true });
  assert.equal(p.bagSlotsUsed(), 1, 'the alpha is in the bag; the bay, worn, takes no slot');
  // Taking the mount out of the slot sticks: a reload does not put it back.
  assert.equal(p.toggleWear('horsemount'), true);
  assert.equal(p.activeMount, null);
  assert.deepEqual(p.data.mounts, { owned: ['horse', 'alpha'], active: null, gear: true });
  const again = hunter(JSON.parse(JSON.stringify(p.data)));
  assert.equal(again.activeMount, null);
  assert.deepEqual(again.mounts, { owned: ['horse', 'alpha'], active: null });
  assert.equal(again.bagSlotsUsed(), 2);
});

test('owning a mount is having its piece: one sent to the bag counts, one taken away is gone', () => {
  // A piece the guild master airdropped (the crafted flag alone) is the hunter's mount.
  const p = hunter({ crafted: { dashmount: true }, mounts: { owned: [], active: null, gear: true } });
  assert.ok(p.ownsMount('dash'));
  assert.deepEqual(p.mounts, { owned: ['dash'], active: null });
  // A piece removed from the save is not owned, whatever the old record says; the slot cannot hold it.
  const data = { mounts: { owned: ['horse'], active: 'horse', gear: true }, crafted: {}, armor: { mount: 'horsemount' } };
  settleMountGear(data);
  assert.deepEqual(data.mounts, { owned: [], active: null, gear: true });
  assert.equal(data.armor.mount, undefined);
  // Something that is not a mount cannot sit in the Mount slot.
  const odd = settleMountGear({ mounts: { owned: [], active: null, gear: true }, crafted: { budgehelm: true }, armor: { mount: 'budgehelm' } });
  assert.equal(odd.armor.mount, undefined);
  assert.deepEqual(normalizeMounts({ owned: ['horse'], active: null, gear: true }), { owned: ['horse'], active: null, gear: true });
  assert.deepEqual(normalizeMounts({ owned: ['horse'], active: null }), { owned: ['horse'], active: 'horse' }, 'an older save always rode one');
});

test('blowing a whistle spends it and puts the mount piece in the hunter\'s gear', () => {
  const p = hunter();
  assert.equal(p.unlockMountBlock('raptorwhistle'), 'That is not a mount whistle.', 'no whistle in the bag');
  p.addGood('raptorwhistle', 1);
  assert.equal(p.unlockMountBlock('raptorwhistle'), '');
  assert.equal(p.unlockMount('raptorwhistle'), true);
  assert.equal(p.good('raptorwhistle'), 0, 'the whistle is spent');
  assert.ok(p.crafted('battleraptormount'), 'the Battle Raptor is a piece in their gear');
  assert.equal(p.activeMount, 'battleraptor', 'with the Mount slot empty it goes there');
  assert.equal(p.bagSlotsUsed(), 0);
  // With the slot taken, the next mount goes into the bag.
  p.addGood('beetlewhistle', 1);
  assert.equal(p.unlockMount('beetlewhistle'), true);
  assert.ok(p.crafted('battlebeetlemount'));
  assert.equal(p.activeMount, 'battleraptor');
  assert.equal(p.worn('battlebeetlemount'), false);
  assert.equal(p.bagSlotsUsed(), 1);
  // A second whistle for a mount they have stays in the bag.
  p.addGood('beetlewhistle', 1);
  assert.equal(p.unlockMountBlock('beetlewhistle'), 'You have the Battle Beetle already.');
  assert.equal(p.unlockMount('beetlewhistle'), false);
  assert.equal(p.good('beetlewhistle'), 1);
});

test('a mount going into the bag needs a free slot; one going into the empty Mount slot does not', () => {
  const full = hunter({ mounts: { owned: ['horse'], active: 'horse' } });
  full.addGood('raptorwhistle', 2);
  fillBag(full);
  assert.match(full.unlockMountBlock('raptorwhistle'), /No inventory space/);
  assert.equal(full.unlockMount('raptorwhistle'), false);
  assert.equal(full.good('raptorwhistle'), 2, 'the whistle is kept');
  full.data.gold = 500000;
  assert.match(full.buyMountBlock('alpha'), /No inventory space/, 'the stable says so too');
  assert.equal(full.buyMount('alpha'), false);
  assert.equal(full.gold, 500000);
  assert.equal(full.buyMountBlock('alpha', { crypto: true }), null, 'a mount paid for in crypto is never turned away');
  assert.equal(full.claimMounts(['alpha']), true);
  assert.ok(full.crafted('alphamount'));

  const empty = hunter();
  empty.addGood('raptorwhistle', 2);
  fillBag(empty);
  assert.equal(empty.unlockMount('raptorwhistle'), true, 'the empty Mount slot takes it');
  assert.equal(empty.activeMount, 'battleraptor');

  // The last whistle of a stack frees the slot its mount then takes.
  const last = hunter({ mounts: { owned: ['horse'], active: 'horse' } });
  last.addGood('raptorwhistle', 1);
  fillBag(last);
  assert.equal(last.unlockMount('raptorwhistle'), true);
  assert.equal(last.bagSlotsUsed(), BAG_SLOTS);
});

test('the mount in the Mount slot is the one ridden; it is equipped and taken off like any piece', () => {
  const p = hunter({ mounts: { owned: ['horse', 'alpha', 'dash'], active: 'alpha' } });
  assert.equal(p.activeMount, 'alpha');
  assert.equal(p.toggleWear('dashmount'), true);
  assert.equal(p.activeMount, 'dash');
  assert.equal(p.worn('alphamount'), false, 'the alpha went back to the bag');
  assert.equal(p.toggleWear('dashmount'), true);
  assert.equal(p.activeMount, null, 'an empty slot: nothing to ride');
  assert.equal(p.setActiveMount('horse'), true);
  assert.equal(p.activeMount, 'horse');
  assert.equal(p.armorLook().mount, undefined, 'a mount is not drawn on the hunter\'s body');
  // In the storage crate it is still theirs, but it cannot be equipped from there.
  assert.equal(p.putStorage('gear', 'dashmount', 1), true);
  assert.ok(p.ownsMount('dash'));
  assert.equal(p.setActiveMount('dash'), false);
});

test('a mount stays with its hunter: no drop, sale or disenchanting; it leaves only in a trade World 1 allowed', () => {
  const p = hunter({ mounts: { owned: ['horse', 'alpha'], active: 'horse' } });
  assert.equal(p.releaseCrafted('alphamount'), false);
  assert.equal(p.releaseCrafted('horsemount'), false);
  assert.ok(p.crafted('alphamount') && p.crafted('horsemount'));
  // A trade or listing World 1 accepted takes it (worn or not), and the mount record follows.
  assert.equal(p.releaseCrafted('horsemount', { transfer: true }), true);
  assert.equal(p.crafted('horsemount'), false);
  assert.equal(p.activeMount, null, 'the slot it was worn in is empty');
  assert.deepEqual(p.data.mounts.owned, ['alpha']);
  assert.equal(p.disenchantBlock('alphamount'), 'That cannot be disenchanted.');
  assert.equal(p.disenchant('alphamount'), null);
  assert.ok(!p.enchantableGear().some(isMountGear));
  assert.equal(bagHoldChoices({ drop: { k: 'gear', id: 'alphamount' }, keep: true }).drop, null, 'the bag offers no Drop');
  assert.ok(bagHoldChoices({ drop: { k: 'gear', id: 'budgehelm' } }).drop);
  assert.match(src('../src/main.js'), /spec\.k === 'gear' && isMountGear\(gearById\(spec\.id\)\)/, 'dropBagItem refuses a mount');
  assert.match(src('../src/ui/hud.js'), /g\.id !== 'knife' && g\.slot !== 'mount'/, 'the merchant does not offer to buy one');
  assert.match(src('../src/main.js'), /releaseCrafted\(id, \{ transfer: true \}\)/, 'trades and listings World 1 made take the piece');
});

test('World 1 keeps the mount piece and the Mount slot, shows it on inspect, and never dresses a hunter in it', () => {
  const kept = sanitizeState({ ...blankState('Ann'), crafted: { knife: true, horsemount: true }, armor: { mount: 'horsemount', helm: 'horsemount' }, mounts: { owned: ['horse'], active: 'horse', gear: true } });
  assert.equal(kept.crafted.horsemount, true);
  assert.equal(kept.armor.mount, 'horsemount');
  assert.equal(kept.armor.helm, undefined, 'a mount fits only the Mount slot');
  assert.deepEqual(kept.mounts, { owned: ['horse'], active: 'horse', gear: true });
  assert.deepEqual(cleanGear({ armor: { mount: 'alphamount', ring: 'alphamount' } }).armor, { mount: 'alphamount' });
  assert.deepEqual(gearAppearance({ armor: { mount: 'alphamount' } }).armor, {}, 'the look other hunters draw has no mount in it');
});

test('the Mount slot is on the character page and the inspect window, with the mount\'s own picture', () => {
  assert.match(src('../src/ui/gear.js'), /const RIGHT = \['legs', 'boots', 'ring', 'quiver', 'mount'\];/);
  assert.match(src('../src/ui/inspect.js'), /const RIGHT = \['legs', 'boots', 'ring', 'quiver', 'mount'\];/);
  const cat = src('../src/ui/catalog.js');
  assert.match(cat, /if \(mountPiece\?\.slot === 'mount'\) spec = \{ \.\.\.spec, kind: 'mount', id: mountPiece\.mount \};/, 'a mount piece is pictured as the animal');
  const bag = src('../src/ui/bag.js');
  // Every page that prints a mount's pace and level imports what it calls (a missing import only fails in a browser).
  for (const file of ['bag.js', 'gear.js', 'inspect.js', 'itemTip.js']) {
    const text = src(`../src/ui/${file}`);
    assert.match(text, /mountFacts\(/, file);
    assert.match(text, /import \{[^}]*\bmountFacts\b[^}]*\} from '\.\.\/data\/mounts\.js';/, `${file} imports mountFacts`);
  }
  assert.match(bag, /action = 'Blow whistle';/);
  assert.match(bag, /game\.blowMountWhistle\(id\)/);
  assert.match(bag, /keep: isMountGear\(g\)/);
});

test('the Mount key calls the mount in the slot, and a rider follows a change of slot', () => {
  const main = src('../src/main.js');
  assert.match(main, /const kind = this\.progress\?\.activeMount;\s*if \(!kind\) \{\s*this\.hud\.toast\(this\.progress\?\.mounts\?\.owned\?\.length\s*\? 'No mount equipped\./);
  assert.match(main, /if \(g\.slot === 'mount'\) this\.syncRiddenMount\(\);/);
  assert.match(main, /syncRiddenMount\(\) \{[\s\S]{0,400}if \(!kind\) \{\s*this\.dismount\(\);/);
  assert.match(main, /else this\.syncRiddenMount\(\);/, 'checked every frame while riding (the crate, a claim, a sync)');
});
