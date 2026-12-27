import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { World } from '../src/world/world.js';
import { placeTeleportPortals, syncPlacedPortals } from '../src/world/teleport.js';
import { PORTALS, allPortals, isPortalId, portalById, setPlacedPortals } from '../src/data/portals.js';
import { PLACED_PORTAL_ID } from '../supabase/functions/_shared/statBounds.js';
import { Progress } from '../src/systems/progress.js';
import { mountPortalList } from '../src/ui/teleport.js';

const src = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const SKY = { id: 'tp_sky01', name: 'Sky Gate', place: 'On the ridge', x: 300, z: 300, yaw: 1.57 };

function bareWorld() {
  const w = new World('high');
  w.heightAt = () => 2;
  w.raised.add('noreldin');
  w.teleports = PORTALS.map((p) => ({ ...p }));
  return w;
}
const blocked = (w, x, z) => { const b = { x, z }; w.resolve(b, 0.28); return Math.hypot(b.x - x, b.z - z) > 0.05; };

test('placed portals go up, move and come down on a running world, colliders and all', () => {
  try {
    const w = bareWorld();
    const pillar = (p) => ({ x: p.x + Math.cos(p.yaw) * 1.3, z: p.z - Math.sin(p.yaw) * 1.3 });
    syncPlacedPortals(w, setPlacedPortals([SKY]));
    const site = w.teleports.find((t) => t.id === 'tp_sky01');
    assert.ok(site?.group?.parent === w.group, 'its arch is in the world');
    assert.equal(site.y, 2);
    assert.equal(w.teleports.filter((t) => !t.placed).length, PORTALS.length, 'built-in portals untouched');
    assert.ok(blocked(w, pillar(SKY).x, pillar(SKY).z), 'its pillars are solid');
    // Renamed in place: the same arch is kept.
    syncPlacedPortals(w, setPlacedPortals([{ ...SKY, name: 'High Gate' }]));
    const renamed = w.teleports.find((t) => t.id === 'tp_sky01');
    assert.equal(renamed.group, site.group);
    assert.equal(renamed.name, 'High Gate');
    // Moved: the old arch and pillars go.
    const moved = { ...SKY, x: 320 };
    syncPlacedPortals(w, setPlacedPortals([moved]));
    assert.equal(site.group.parent, null, 'old arch removed');
    assert.equal(blocked(w, pillar(SKY).x, pillar(SKY).z), false, 'old pillars removed');
    assert.ok(blocked(w, pillar(moved).x, pillar(moved).z));
    // Taken away.
    syncPlacedPortals(w, setPlacedPortals([]));
    assert.equal(w.teleports.length, PORTALS.length);
    assert.equal(blocked(w, pillar(moved).x, pillar(moved).z), false);
  } finally {
    setPlacedPortals([]);
  }
});

test('a portal on the continent that is not made is listed, and its arch goes up when that continent is made', () => {
  try {
    const w = bareWorld();
    const far = { ...SKY, x: 2300 };
    syncPlacedPortals(w, setPlacedPortals([far]));
    const waiting = w.teleports.find((t) => t.id === 'tp_sky01');
    assert.deepEqual([waiting.x, waiting.name, waiting.group], [2300, 'Sky Gate', null]);
    w.raised.add('casindora');
    placeTeleportPortals(w);
    const sites = w.teleports.filter((t) => t.id === 'tp_sky01');
    assert.equal(sites.length, 1);
    assert.ok(sites[0].group?.parent === w.group && blocked(w, 2300 + Math.cos(far.yaw) * 1.3, far.z - Math.sin(far.yaw) * 1.3));
    // One taken away while it waits leaves nothing behind.
    const other = bareWorld();
    syncPlacedPortals(other, setPlacedPortals([far]));
    syncPlacedPortals(other, setPlacedPortals([]));
    assert.equal(other.teleports.length, PORTALS.length);
  } finally {
    setPlacedPortals([]);
  }
});

test('a placed portal can be attuned, keeps its attunement through a save, and shows in the portal list', () => {
  const element = (tag) => ({
    tag, children: [], disabled: false, classList: { add() {} }, setAttribute() {}, addEventListener() {},
    appendChild(c) { this.children.push(c); }, append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = [...c]; },
  });
  const previous = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    assert.equal(PLACED_PORTAL_ID.source, /^tp_[a-z0-9]{4,24}$/.source, 'one id rule for the game and the guild');
    const p = new Progress();
    assert.equal(p.rememberPortal('tp_sky01'), false, 'not before it is placed');
    setPlacedPortals([SKY]);
    assert.equal(portalById('tp_sky01').name, 'Sky Gate');
    assert.equal(allPortals().length, PORTALS.length + 1);
    assert.equal(p.rememberPortal('tp_sky01'), true);
    p.rememberPortal('oasis');
    // The save loads before World 1 sends the list: the attunement is kept.
    setPlacedPortals([]);
    const q = new Progress();
    q.loadRaw(JSON.parse(JSON.stringify(p.data)));
    assert.ok(q.knowsPortal('tp_sky01'));
    assert.ok(isPortalId('tp_sky01') && !isPortalId('tp_x') && !isPortalId('nope'));
    // Once placed, it is in the list with the built-in ones the hunter attuned.
    setPlacedPortals([SKY]);
    const body = element('div');
    const trips = [];
    mountPortalList(body, { progress: q, travelTo: (d) => trips.push(d) }, 'oasis');
    const list = body.children[0].children.find((c) => c.className === 'tome-list');
    const names = list.children.map((b) => b.children[0].textContent);
    assert.deepEqual(names.sort(), ['Oasis Portal', 'Sky Gate']);
    // While it is not placed, it is not offered.
    setPlacedPortals([]);
    const body2 = element('div');
    mountPortalList(body2, { progress: q, travelTo: () => {} }, 'oasis');
    const list2 = body2.children[0].children.find((c) => c.className === 'tome-list');
    assert.deepEqual(list2.children.map((b) => b.children[0].textContent), ['Oasis Portal']);
  } finally {
    setPlacedPortals([]);
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('the client takes the portal list World 1 sends, on arrival and on each change', () => {
  const mmo = src('src/net/mmo.js');
  assert.match(mmo, /if \(msg\.portals\) this\.game\?\.applyPortalEdits\?\.\(msg\.portals\);/);
  assert.match(mmo, /msg\.type === 'portals'\) \{\n\s+this\.game\?\.applyPortalEdits\?\.\(msg\);/);
  assert.match(src('src/main.js'), /const list = setPlacedPortals\(Array\.isArray\(edits\?\.add\) \? edits\.add : \[\]\);\n\s+if \(this\.world\) syncPlacedPortals\(this\.world, list\);/);
});
