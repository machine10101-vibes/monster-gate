import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { PORTALS, isPortalLanding, tomeTownById } from '../src/data/portals.js';
import { mountPortalList, mountTeleport } from '../src/ui/teleport.js';
import { readTabCamera, writeTabCamera, Input, LOOK_SWIPE_RAD, STRAFE_STORAGE_KEY, inStickZone, lookRadiansPerPixel, readStrafeSetting, writeStrafeSetting } from '../src/engine/input.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => readFileSync(join(root, rel), 'utf8');

test('touch look is 180deg per full-width swipe and does not eat the empty 3D view', () => {
  const phone = { w: 844, h: 390 };
  const gain = lookRadiansPerPixel(phone.w, { touch: true });
  assert.equal(LOOK_SWIPE_RAD, Math.PI);
  assert.ok(Math.abs(gain * phone.w - Math.PI) < 1e-9, 'full-width swipe is 180deg');
  assert.ok(lookRadiansPerPixel(1920, { touch: false }) === 0.006, 'desktop middle-drag keep 0.006');
  assert.equal(inStickZone(80, 300, phone), true, 'bottom-left well is the stick');
  assert.equal(inStickZone(400, 180, phone), false, 'empty center of the 3D view looks');
  assert.equal(inStickZone(100, 40, phone), false, 'upper-left 3D view looks, not stick');
  assert.equal(inStickZone(700, 300, phone), false, 'right side looks / buttons');
  const input = src('src/engine/input.js');
  assert.match(input, /inStickZone/);
  assert.match(input, /lookRadiansPerPixel/);
  assert.doesNotMatch(input, /clientX < w \* 0\.42/);
  assert.doesNotMatch(input, /dx \* 0\.008/);
  assert.match(input, /if \(this\.touch\) return/);
});

test('mouse wheel zooms from the window so HUD overlays do not swallow it', () => {
  const input = src('src/engine/input.js');
  const main = src('src/main.js');
  assert.match(input, /window\.addEventListener\('wheel'/);
  assert.match(input, /#panel, #dialog, #title/);
  assert.match(main, /clamp\(this\.cam\.targetDist \+ inp\.zoomDelta \* 1\.6, 8, 52\)/);
  assert.match(input, /Math\.abs\(e\.deltaY\) \/ 100/);
});


test('strafe preference persists and movement/facing use independent references', () => {
  const values = new Map();
  const store = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(readStrafeSetting(store), false, 'strafe is off by default');
  assert.equal(writeStrafeSetting(true, store), true);
  assert.equal(values.get(STRAFE_STORAGE_KEY), '1');
  assert.equal(readStrafeSetting(store), true);
  assert.equal(writeStrafeSetting(false, store), false);
  assert.equal(readStrafeSetting(store), false);

  const player = src('src/entities/player.js');
  const hud = (src('src/ui/hud.js') + src('src/ui/options.js'));
  assert.match(player, /const moveYaw = cy;/);
  assert.doesNotMatch(player, /const moveYaw = inp\.strafe/);
  assert.match(player, /addScaledVector\(right, inp\.moveX\)\.addScaledVector\(fwd, -inp\.moveY\)/);
  assert.match(player, /!inp\.touch && inp\.strafe && !inp\.aim\?\.has/);
  assert.match(player, /!inp\.touch && inp\.aim\?\.has && this\.aimDir/);
  assert.match(hud, /checkbox\('set-strafe'/);
  assert.match(hud, /game\.input\.strafe = writeStrafeSetting\(on\)/);
});


test('the tome takes a hunter to its one bound town only, and a moderator to every portal, once per click', () => {
  const input = src('src/engine/input.js');
  assert.match(input, /!SKILL_ACTIONS\.has\(act\) && act !== 'talk'/);
  assert.match(input, /e\.type === 'pointerup' && act === 'talk'/);
  const element = (tag) => ({ tag, children: [], appendChild(c) { this.children.push(c); }, append(...c) { this.children.push(...c); } });
  const previous = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    const body = element('div');
    const trips = [];
    // Even with portals attuned before this change, a hunter's tome lists Oakhollow alone.
    let bound = 'town';
    const progress = { knownPortals: () => ['oasis'], tomeTown: () => tomeTownById(bound) };
    mountTeleport(body, { progress, travelTo: d => trips.push(d) });
    const root = body.children[0];
    const list = root.children.find(c => c.className === 'tome-list');
    assert.equal(list.children.length, 1);
    assert.equal(list.children[0].children[0].textContent, 'Oakhollow');
    assert.equal(root.children.filter(c => c.tag === 'button').length, 0);
    list.children[0].onclick();
    list.children[0].onclick();
    assert.equal(trips.length, 1);
    assert.equal(trips[0].id, 'town');
    // Bound to Gilantre by its guild master: the tome lists Gilantre alone, and lands where World 1 accepts it.
    bound = 'gilantre-city';
    const gBody = element('div');
    mountTeleport(gBody, { progress, travelTo: d => trips.push(d) });
    const gList = gBody.children[0].children.find(c => c.className === 'tome-list');
    assert.deepEqual(gList.children.map(b => b.children[0].textContent), ['Gilantre']);
    gList.children[0].onclick();
    assert.equal(trips.length, 2);
    assert.equal(trips[1].id, 'gilantre-city');
    assert.ok(isPortalLanding(trips[1].x, trips[1].z), 'World 1 accepts the jump');
    // A window left open after the tome was bound elsewhere cannot take the old town.
    bound = 'town';
    gList.children[0].onclick();
    assert.equal(trips.length, 2);
    trips.length = 1;
    const modBody = element('div');
    const mod = { staffRole: 'moderator', progress: { knownPortals: () => [], tomeTown: () => tomeTownById('town') }, travelTo: d => trips.push(d) };
    mountTeleport(modBody, mod);
    const modList = modBody.children[0].children.find(c => c.className === 'tome-list');
    assert.equal(modList.children.length, PORTALS.length + 1);
    mod.staffRole = '';
    modList.children[1].onclick();
    assert.equal(trips.length, 1);
    mod.staffRole = 'moderator';
    modList.children[1].onclick();
    assert.equal(trips.length, 2);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});


test('focus loss releases movement, combat and queued actions', () => {
  const input = Object.assign(Object.create(Input.prototype), {
    keys: new Set(['KeyW', 'ShiftLeft']), pressed: new Set(['attack', 'evade']),
    attackHeld: true, shieldBtn: true, drag: true,
    stick: { id: 1, x: 1, y: -1 }, look: { id: 2 },
    moveX: 1, moveY: -1, rotateDelta: 2, zoomDelta: 3, slotSelect: 4,
    resetStick() { this.reset = true; },
  });
  input.releaseControls();
  input.update();
  assert.equal(input.keys.size, 0);
  assert.equal(input.pressed.size, 0);
  assert.equal(input.attackHeld, false);
  assert.equal(input.shieldHeld, false);
  assert.equal(input.drag, false);
  assert.equal(input.stick.id, null);
  assert.equal(input.look.id, null);
  assert.equal(input.moveX, 0);
  assert.equal(input.moveY, 0);
  assert.equal(input.rotateDelta, 0);
  assert.equal(input.zoomDelta, 0);
  assert.equal(input.slotSelect, -1);
  assert.equal(input.reset, true);
});

test('Tab camera preference persists and shares R action only during gameplay', () => {
  const map = new Map();
  const store = { getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v) };
  assert.equal(readTabCamera(store), true);
  assert.equal(writeTabCamera(false, store), false);
  assert.equal(readTabCamera(store), false);
  assert.equal(writeTabCamera(true, store), true);
  assert.equal(readTabCamera(store), true);
  assert.match(src('src/engine/input.js'), /if \(!e\.repeat\) this\.press\('rotateR'\)/);
  assert.match(src('src/main.js'), /canTabCamera = \(\) => this\.started/);
  assert.match((src('src/ui/hud.js') + src('src/ui/options.js')), /game\.input\.tabCamera = writeTabCamera\(on\)/);
});


test('a mouse button released outside the window does not leave attack or camera drag held', () => {
  const input = Object.assign(Object.create(Input.prototype), { attackHeld: true, drag: true });
  // Still holding both buttons: nothing changes.
  input.syncMouseButtons(1 | 4);
  assert.equal(input.attackHeld, true);
  assert.equal(input.drag, true);
  // Back in the window with the left button up: the attack lets go, the drag stays.
  input.syncMouseButtons(4);
  assert.equal(input.attackHeld, false);
  assert.equal(input.drag, true);
  // Middle button up too.
  input.syncMouseButtons(0);
  assert.equal(input.drag, false);
  const src2 = src('src/engine/input.js');
  assert.match(src2, /if \(!this\.touch\) this\.syncMouseButtons\(e\.buttons\)/);
  assert.match(src2, /addEventListener\('pointercancel', \(e\) => \{\n\s*if \(e\.pointerType === 'mouse'\) this\.syncMouseButtons\(0\)/);
  assert.match(src2, /window\.addEventListener\('blur', \(\) => this\.releaseControls\(\)\)/);
});

test('a teleportation portal lists the portals this hunter attuned and asks before travelling', () => {
  const element = (tag) => ({
    tag, children: [], disabled: false, classList: { add() {} }, setAttribute() {},
    appendChild(c) { this.children.push(c); }, append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = [...c]; },
  });
  const previous = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    const body = element('div');
    const trips = [];
    const known = ['oasis', 'glimmerfrost'];
    mountPortalList(body, { staffRole: '', progress: { knownPortals: () => known }, travelTo: (d) => trips.push(d) }, 'glimmerfrost');
    const root = body.children[0];
    const list = () => root.children.find((c) => c.className === 'tome-list');
    const names = list().children.map((b) => b.children[0].textContent);
    assert.deepEqual(names.sort(), ['Glimmerfrost Portal', 'Oasis Portal'], 'attuned portals only, never the tome\'s Oakhollow');
    const here = list().children.find((b) => b.children[0].textContent === 'Glimmerfrost Portal');
    assert.equal(here.disabled, true);
    assert.equal(here.children[1].textContent, 'You are here');
    const oasis = () => list().children.find((b) => b.children[0].textContent === 'Oasis Portal');
    const ask = () => root.children.find((c) => c.className === 'portal-confirm');
    const button = (cls) => ask().children.find((c) => c.className === 'portal-confirm-row').children.find((b) => b.className.includes(cls));

    // No cancels and goes back to the list.
    oasis().onclick();
    assert.equal(trips.length, 0, 'choosing a portal only asks');
    assert.match(ask().children[0].textContent, /Are you sure you want to teleport to Oasis Portal\?/);
    button('portal-no').onclick();
    assert.equal(trips.length, 0);
    assert.ok(list(), 'back to the list');

    // Yes travels once, to the portal's arrival point.
    oasis().onclick();
    button('portal-yes').onclick();
    button('portal-yes').onclick();
    assert.equal(trips.length, 1);
    assert.equal(trips[0].id, 'oasis');
    const portal = PORTALS.find((p) => p.id === 'oasis');
    assert.ok(Number.isFinite(trips[0].x) && Math.hypot(trips[0].x - portal.x, trips[0].z - portal.z) < 12);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
  const main = src('src/main.js');
  assert.match(main, /const fresh = this\.progress\.rememberPortal\(site\.id\);[\s\S]*?this\.openPortalList\(site\);/, 'every hunter attunes, then sees the portal list');
});

test('the tap that opens a portal list does not pick a portal; every opening starts at a fresh list', () => {
  const element = (tag) => ({
    tag, children: [], disabled: false, classList: { add() {} }, setAttribute() {}, listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    appendChild(c) { this.children.push(c); }, append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = [...c]; },
  });
  const previous = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    const trips = [];
    const game = { staffRole: '', progress: { knownPortals: () => ['oasis', 'glimmerfrost', 'gilantre'] }, travelTo: (d) => trips.push(d) };
    const open = () => {
      const body = element('div');
      mountPortalList(body, game, 'gilantre');
      const root = body.children[0];
      return {
        root,
        list: () => root.children.find((c) => c.className === 'tome-list'),
        ask: () => root.children.find((c) => c.className === 'portal-confirm'),
        press: () => root.listeners.pointerdown.forEach((fn) => fn()),
      };
    };
    const pick = (v, name) => v.list().children.find((b) => b.children[0].textContent === name);
    const yes = (v) => v.ask().children.find((c) => c.className === 'portal-confirm-row').children.find((b) => b.className.includes('portal-yes'));

    // The touch use button fires on release; its click then lands on the new list. It must not ask.
    let v = open();
    pick(v, 'Oasis Portal').onclick({ detail: 1 });
    assert.ok(v.list() && !v.ask(), 'the opening tap leaves the list showing');
    // A real tap on the list asks, then Yes travels.
    v.press();
    pick(v, 'Oasis Portal').onclick({ detail: 1 });
    assert.ok(v.ask(), 'a tap that started on the list asks');
    v.press();
    yes(v).onclick({ detail: 1 });
    assert.equal(trips.length, 1);
    assert.equal(trips[0].id, 'oasis');

    // The next visit starts at the list again, and a stray click cannot repeat the last pick.
    v = open();
    assert.ok(v.list() && !v.ask(), 'fresh list each time');
    pick(v, 'Oasis Portal').onclick({ detail: 1 });
    assert.ok(!v.ask(), 'no confirm for the last place without a real tap');
    // Keyboard (Enter or Space on a focused button) still works.
    pick(v, 'Glimmerfrost Portal').onclick({ detail: 0 });
    assert.match(v.ask().children[0].textContent, /Glimmerfrost Portal/);
    assert.equal(trips.length, 1);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
