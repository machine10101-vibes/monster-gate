import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { LIVE_BAG_MS, bagSign, watchBag } from '../src/ui/liveBag.js';
import { Progress } from '../src/systems/progress.js';
import { FISH } from '../src/data/gathering.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const hunter = () => {
  const progress = new Progress();
  return { progress, gold: 10, sel: 0, player: { maxHp: 100 }, items: [{ id: 'potion', count: 2 }, null], baseItems: [{ id: 'potion', count: 2 }] };
};
const raw = Object.values(FISH).find((f) => f.cooked);

test('a fish that comes off the fire redraws the open bag once, with the cooked fish in it', () => {
  const game = hunter();
  game.progress.addGood(raw.id, 2);
  const seen = [];
  const live = watchBag(game, () => seen.push([game.progress.good(raw.id), game.progress.good(raw.cooked)]));
  live.tick();
  assert.deepEqual(seen, [], 'nothing changed yet');
  game.progress.takeGood(raw.id, 1);
  game.progress.addGood(raw.cooked, 1);
  live.tick();
  live.tick();
  assert.deepEqual(seen, [[1, 1]]);
  live.stop();
});

test('everything the bag shows changes its sign', () => {
  const changes = {
    gold: (g) => { g.gold += 1; },
    good: (g) => { g.progress.addGood(raw.id, 1); },
    'monster part': (g) => { g.progress.data.materials.budgetooth = 1; },
    'gear found': (g) => { g.progress.data.crafted.vaelsaber = true; },
    'gear worn': (g) => { g.progress.data.armor = { ...g.progress.data.armor, head: 'noctyrhelm' }; },
    'weapon in hand': (g) => { g.progress.data.weapon = 'vaelsaber'; },
    'storage box': (g) => { g.progress.data.storage[0] = { k: 'good', id: raw.id, n: 1 }; },
    'potion count': (g) => { g.items[0].count -= 1; },
    'hotbar slot': (g) => { g.sel = 1; },
    'cooking level': (g) => { g.progress.data.xp.cooking = 5_000_000; },
  };
  for (const [what, change] of Object.entries(changes)) {
    const game = hunter();
    const before = bagSign(game);
    change(game);
    assert.notEqual(bagSign(game), before, what);
  }
});

test('a redraw waits while the window is busy, then comes; the window\'s own paint is not repeated', () => {
  const game = hunter();
  let n = 0;
  let busy = true;
  const live = watchBag(game, () => { n += 1; }, () => busy);
  game.progress.addGood(raw.id, 1);
  live.tick();
  assert.equal(n, 0);
  busy = false;
  live.tick();
  assert.equal(n, 1);
  game.progress.addGood(raw.id, 1);
  live.drawn();
  live.tick();
  assert.equal(n, 1);
  live.stop();
});

test('the watcher runs by itself and stops with its window', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const game = hunter();
  let n = 0;
  const live = watchBag(game, () => { n += 1; });
  game.gold += 1;
  t.mock.timers.tick(LIVE_BAG_MS);
  assert.equal(n, 1);
  live.stop();
  game.gold += 1;
  t.mock.timers.tick(LIVE_BAG_MS * 4);
  assert.equal(n, 1);
});

test('the bag and the storage box both watch what the hunter carries, and stop when they close', () => {
  for (const file of ['../src/ui/bag.js', '../src/ui/storage.js']) {
    assert.match(src(file), /live = watchBag\(game, \(\) => paint\(true\)/, file);
    assert.match(src(file), /return \(\) => \{\s*live\.stop\(\);/, file);
  }
});
