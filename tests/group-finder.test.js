import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FINDER_INSTANCES, matchFinderGroup } from '../src/data/groupFinder.js';
import { DEN_LANDINGS } from '../src/data/portals.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('a group is one tank, one healer, and two damage dealers on a shared instance', () => {
  const entries = [
    { id: 'd1', role: 'dps', instances: ['budge', 'tide'], queuedAt: 1 },
    { id: 'd2', role: 'dps', instances: ['budge'], queuedAt: 2 },
    { id: 'h', role: 'healer', instances: ['budge'], queuedAt: 3 },
    { id: 't', role: 'tank', instances: ['budge', 'tide'], queuedAt: 4 },
    { id: 'extra', role: 'dps', instances: ['budge'], queuedAt: 5 },
  ];
  const group = matchFinderGroup(entries);
  assert.equal(group.instance, 'budge');
  assert.deepEqual(group.members.map((m) => m.id), ['t', 'h', 'd1', 'd2']);
  assert.equal(matchFinderGroup(entries.filter((e) => e.id !== 'h')), null);
});

test('the hunter who has waited longest picks the instance', () => {
  const entries = [
    { id: 'h', role: 'healer', instances: ['tide', 'budge'], queuedAt: 1 },
    { id: 't', role: 'tank', instances: ['budge', 'tide'], queuedAt: 5 },
    { id: 'a', role: 'dps', instances: ['budge', 'tide'], queuedAt: 6 },
    { id: 'b', role: 'dps', instances: ['budge', 'tide'], queuedAt: 7 },
  ];
  const group = matchFinderGroup(entries);
  assert.equal(group.instance, 'tide');
  assert.equal(group.members[0].id, 't');
  assert.ok(group.members.some((m) => m.id === 'h'));
});

test('the tank who has waited longest is seated first', () => {
  const entries = [
    { id: 'late', role: 'tank', instances: ['ice'], queuedAt: 50 },
    { id: 'early', role: 'tank', instances: ['volcano'], queuedAt: 1 },
    { id: 'h', role: 'healer', instances: ['ice', 'volcano'], queuedAt: 2 },
    { id: 'a', role: 'dps', instances: ['ice', 'volcano'], queuedAt: 3 },
    { id: 'b', role: 'dps', instances: ['ice', 'volcano'], queuedAt: 4 },
  ];
  assert.equal(matchFinderGroup(entries).instance, 'volcano');
  assert.equal(matchFinderGroup(entries).members[0].id, 'early');
});

test('every listed instance has a gate the server already accepts', () => {
  const landings = new Set(DEN_LANDINGS.map((d) => d.id));
  for (const inst of FINDER_INSTANCES) {
    assert.equal(landings.has(inst.landing), true, inst.id);
  }
  const html = src('../index.html');
  const friends = src('../src/social/ui.js');
  assert.doesNotMatch(html, /data-panel="finder"/);
  assert.match(html, /data-panel="friends"/);
  assert.match(friends, /Group Finder/);
  assert.match(friends, /mountGroupFinder/);
});
