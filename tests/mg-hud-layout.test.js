import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ACTION_GAP,
  CLOCK_GAP,
  HUD_CLEAR_PAIRS,
  HUD_VIEWPORTS,
  MENU_COUNT,
  QUEST_KEY,
  QUEST_MAX_W,
  TOUCH_FAN,
  phoneHudScale,
  applyHudLayout,
  dialogClearance,
  fitMenuButtons,
  hudRects,
  layoutPlaymapLabels,
  playmapLabelKind,
  playmapPanelInner,
  touchActionRects,
  overlap,
  overlapsOf,
  readQuestOpen,
  writeQuestOpen,
} from '../src/ui/hudLayout.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('MG-UI-12: one right-edge menu column and a collapsed quest dropdown', () => {
  const html = src('../play/index.html');
  const theme = src('../src/ui/theme.css');
  assert.match(html, /id="menu-col"/);
  assert.doesNotMatch(html, /id="menu-col-left"/);
  assert.doesNotMatch(html, /id="menu-col-right"/);
  assert.match(html, /id="quest-toggle"/);
  assert.match(html, /id="q-track"/);
  assert.match(html, />Quest</);
  assert.match(html, /q-arrow/);
  assert.match(theme, /#menu-col/);
  assert.match(theme, /flex-direction:\s*column-reverse/);
  assert.match(theme, /body\.touch #touch-btns[\s\S]*--hud-action-right/);
  assert.match(theme, /#quest:not\(\.open\) \.q-track \{ display: none/);
  assert.match(theme, /#quest \.q-head/);
  const hud = src('../src/ui/hud.js');
  assert.match(hud, /bindQuestToggle/);
  assert.match(hud, /QUEST_KEY|writeQuestOpen|readQuestOpen/);
});

test('menu buttons shrink to fit the viewport and stay at least 32px on touch', () => {
  for (const vp of HUD_VIEWPORTS) {
    const fit = fitMenuButtons(vp.h, { touch: vp.touch, count: MENU_COUNT });
    const rows = fit.rows || MENU_COUNT;
    assert.ok(fit.size * rows + fit.gap * Math.max(0, rows - 1) <= vp.h - 12, vp.name);
    assert.ok(fit.height <= vp.h - 12, `${vp.name} column height`);
    if (vp.touch && vp.h > 500) assert.ok(fit.size >= 32, vp.name);
    if (vp.touch) assert.ok(fit.size >= 28, vp.name);
    assert.ok(fit.size <= 44, vp.name);
  }
});

test('MG-UI-52 phone landscape hangs the menu in two rows of four under the minimap', () => {
  const vp = { name: 'phone-landscape', w: 844, h: 390, touch: true };
  const fit = fitMenuButtons(vp.h, { touch: true, count: MENU_COUNT });
  assert.equal(fit.cols, 4);
  assert.equal(fit.rows, 2); // eight buttons: the desktop horseshoe is hidden on touch
  assert.equal(fit.colW, fit.size * 4 + fit.gap * 3);
  assert.ok(fit.size >= 28);
  const rects = hudRects(vp);
  assert.ok(Math.abs(rects.menu.y - (rects.minimap.y + rects.minimap.h)) <= 4, 'right under the minimap');
  assert.ok(rects.menu.x + rects.menu.w <= vp.w);
  // The bottom right corner belongs to the fight bubbles, and the menu ends above them.
  assert.ok(rects.menu.y + rects.menu.h < rects.bubbles.y);
  const theme = src('../src/ui/theme.css');
  assert.match(theme, /flex-wrap:\s*wrap-reverse/);
  const hunter = src('../src/ui/hunterHud.css');
  assert.match(hunter, /body\.touch #menu-col \{\s*top: var\(--hud-menu-top, 116px\);\s*bottom: auto;/);
  assert.match(src('../src/ui/hud.js'), /hangMenuUnderMinimap\(\) \{[\s\S]*?--hud-menu-top/);
});

test('HUD rects do not collide at 844x390, 390x844, 1280x800, 1920x1080', () => {
  for (const vp of HUD_VIEWPORTS) {
    const rects = hudRects(vp);
    const hits = overlapsOf(rects, HUD_CLEAR_PAIRS);
    assert.deepEqual(hits, [], vp.name);
    assert.ok(rects.menu.x + rects.menu.w <= vp.w + 0.01, vp.name);
    assert.ok(rects.menu.y >= 0, vp.name);
    assert.ok(rects.minimap.y < 64 && rects.minimap.x > vp.w / 2, `${vp.name} minimap top`);
    if (vp.touch) {
      assert.ok(rects.bubbles, vp.name);
      // A phone on its side has the bubbles in the corner under the menu; elsewhere they are left of its column.
      const gap = vp.h <= 500 ? rects.bubbles.y - (rects.menu.y + rects.menu.h) : rects.menu.x - (rects.bubbles.x + rects.bubbles.w);
      assert.ok(gap >= (vp.h <= 500 ? 6 : ACTION_GAP) - 0.01, `${vp.name} action gap ${gap}`);
    }
    assert.equal(overlap(rects.quest, rects.minimap), false, `${vp.name} quest vs minimap`);
    const clockGap = rects.menu.x - (rects.clock.x + rects.clock.w);
    assert.ok(clockGap >= CLOCK_GAP - 0.01, `${vp.name} clock vs menu ${clockGap}`);
    assert.ok(rects.menu.x - (rects.debug.x + rects.debug.w) >= CLOCK_GAP - 0.01, `${vp.name} debug vs menu`);
    assert.equal(overlap(rects.debug, rects.clock), false, `${vp.name} debug vs clock`);
  }
});

test('MG-UI-23 clock chip has 8px clearance from the menu at 844x390', () => {
  const vp = { name: 'phone-landscape', w: 844, h: 390, touch: true };
  const rects = hudRects(vp);
  assert.ok(rects.clock);
  assert.equal(overlap(rects.clock, rects.menu), false);
  assert.ok(rects.menu.x - (rects.clock.x + rects.clock.w) >= 8);
  assert.ok(rects.menu.x - (rects.debug.x + rects.debug.w) >= 8);
  assert.equal(overlap(rects.debug, rects.clock), false);
  assert.equal(overlap(rects.debug, rects.menu), false);
});

test('MG-UI-17 844x390: the attack button is in the bottom right corner and the fan clears the menu above it', () => {
  const vp = { name: 'phone-landscape', w: 844, h: 390, touch: true };
  const measured = touchActionRects(vp);
  assert.ok(Math.abs(vp.w - (measured.attack.x + measured.attack.w) - TOUCH_FAN.edge) < 0.01, 'attack against the right edge');
  assert.ok(Math.abs(vp.h - (measured.attack.y + measured.attack.h) - TOUCH_FAN.edge) < 0.01, 'attack against the bottom edge');
  assert.ok(measured.gap >= 6, `fan vs menu gap ${measured.gap}`);
  assert.equal(overlap(measured.fan, measured.menu), false);
  assert.equal(overlap(measured.attack, measured.menu), false);
  const hunter = src('../src/ui/hunterHud.css');
  assert.match(hunter, /@media \(max-height: 500px\) \{\s*body\.touch #touch-btns,\s*body\.touch #hud #touch-btns \{\s*right: calc\(6px \+ var\(--safe-r\)\);\s*bottom: calc\(6px \+ var\(--safe-b\)\);/);
  // Away from a phone on its side the bubbles still sit left of the menu column.
  const tablet = touchActionRects({ w: 1180, h: 820 });
  assert.ok(tablet.gap >= ACTION_GAP - 0.01, `tablet attack vs menu gap ${tablet.gap}`);
  assert.match(src('../src/ui/theme.css'), /--hud-action-right:\s*calc\(var\(--hud-menu-inset\) \+ var\(--menu-col-w\) \+ var\(--hud-action-gap\)/);
});

test('the fight bubbles fan round the attack button in two rings without touching', () => {
  const css = src('../src/ui/hunterHud.css');
  const at = (id) => {
    const m = css.match(new RegExp(`#touch-btns #${id} \\{ right: (\\d+)px; bottom: (\\d+)px;(?: width: (\\d+)px;)?`));
    assert.ok(m, id);
    const size = Number(m[3]) || (/evade|shield/.test(id) ? 50 : 44);
    return { id, x: Number(m[1]) + size / 2, y: Number(m[2]) + size / 2, r: size / 2 };
  };
  const attack = { id: 'tb-attack', x: 42, y: 42, r: 42 };
  const inner = ['tb-evade', 'tb-mount', 'tb-shield'].map(at);
  const outer = ['tb-bolt', 'tb-skill', 'tb-fury', 'tb-skill4', 'tb-skill5'].map(at);
  const talk = at('tb-talk');
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const b of inner) assert.ok(Math.abs(far(b, attack) - 74) < 2.5, `${b.id} on the inner ring`);
  for (const b of outer) assert.ok(Math.abs(far(b, attack) - 126) < 1.5, `${b.id} on the outer ring`);
  // Skills run in order from the left of the attack button round to the top.
  for (let i = 1; i < outer.length; i++) assert.ok(outer[i].x < outer[i - 1].x && outer[i].y > outer[i - 1].y, outer[i].id);
  const all = [attack, ...inner, ...outer, talk];
  for (const a of all) for (const b of all) if (a !== b) assert.ok(far(a, b) >= a.r + b.r + 3, `${a.id} vs ${b.id}`);
  for (const b of all) assert.ok(b.x + b.r <= TOUCH_FAN.reach + 0.5 && b.y + b.r <= TOUCH_FAN.reach + 0.5, `${b.id} inside the fan`);
});

test('from the 360px Android phone down to an iPhone SE the map, the menu and the fan stack without touching', () => {
  for (const [w, h] of [[863, 360], [915, 412], [900, 340], [814, 380], [734, 343], [667, 375], [568, 320]]) {
    const ui = phoneHudScale({ w, h, touch: true });
    const r = hudRects({ w, h, touch: true, ui });
    assert.ok(r.menu.y >= r.minimap.y + r.minimap.h, `${w}x${h} menu under the map`);
    assert.ok(r.bubbles.y - (r.menu.y + r.menu.h) >= 6, `${w}x${h} fan ${r.bubbles.y - (r.menu.y + r.menu.h)}px under the menu`);
    assert.ok(r.bubbles.x >= r.hotbar.x + r.hotbar.w, `${w}x${h} fan right of the hotbar`);
  }
});

test('talk button stays inside the 844x390 landscape action cluster', () => {
  const vp = { name: 'phone-landscape', w: 844, h: 390, touch: true };
  const measured = touchActionRects(vp);
  const talk = measured.talk;
  const box = measured.cluster;
  assert.ok(talk, 'talk rect');
  assert.ok(talk.x >= box.x - 0.01, `talk left ${talk.x} vs cluster ${box.x}`);
  assert.ok(talk.y >= box.y - 0.01, `talk top ${talk.y} vs cluster ${box.y}`);
  assert.ok(talk.x + talk.w <= box.x + box.w + 0.01, 'talk right inside cluster');
  assert.ok(talk.y + talk.h <= box.y + box.h + 0.01, 'talk bottom inside cluster');
  assert.ok(talk.x + talk.w <= vp.w, 'talk on screen');
  assert.ok(talk.y >= 0, 'talk below top of screen');
});

test('expanded quest tracker still misses the minimap', () => {
  for (const vp of HUD_VIEWPORTS) {
    const rects = hudRects(vp, { questOpen: true });
    assert.equal(overlap(rects.quest, rects.minimap), false, vp.name);
  }
});

test('quest open state persists in localStorage, default collapsed', () => {
  const mem = new Map();
  const store = {
    getItem(k) { return mem.has(k) ? mem.get(k) : null; },
    setItem(k, v) { mem.set(k, String(v)); },
  };
  assert.equal(readQuestOpen(store), false);
  writeQuestOpen(true, store);
  assert.equal(store.getItem(QUEST_KEY), '1');
  assert.equal(readQuestOpen(store), true);
  writeQuestOpen(false, store);
  assert.equal(readQuestOpen(store), false);
});

test('applyHudLayout writes CSS variables', () => {
  const props = {};
  const el = { style: { setProperty(k, v) { props[k] = v; } } };
  const fit = applyHudLayout(el, { w: 844, h: 390, touch: true });
  assert.equal(props['--menu-btn'], `${fit.size}px`);
  assert.equal(props['--menu-col-w'], `${fit.colW}px`);
  assert.ok(Number.parseInt(props['--hud-clear-bottom'], 10) >= dialogClearance({ w: 844, h: 390, touch: true }));
  assert.equal(props['--hud-clock-gap'], '8px');
  assert.ok(fit.size >= 32);
});

test('dialogue clearance sits above the hotbar and action bubbles', () => {
  for (const vp of HUD_VIEWPORTS) {
    const rects = hudRects(vp);
    const clear = dialogClearance(vp);
    assert.ok(clear >= vp.h - rects.hotbar.y + 16, `${vp.name} hotbar`);
    if (rects.bubbles) {
      assert.ok(clear >= vp.h - rects.bubbles.y + 12, `${vp.name} bubbles`);
    }
  }
});

test('MG-UI-16 expanded quest stays in frame at 844x390 and 1280x800', () => {
  for (const vp of [
    { name: 'phone-landscape', w: 844, h: 390, touch: true },
    { name: 'laptop', w: 1280, h: 800, touch: false },
  ]) {
    const rects = hudRects(vp, { questOpen: true });
    const cap = Math.min(QUEST_MAX_W, Math.floor(vp.w * 0.36));
    assert.ok(rects.quest.w <= cap + 0.01, `${vp.name} width ${rects.quest.w}`);
    assert.ok(rects.quest.w >= 72, `${vp.name} min ${rects.quest.w}`);
    assert.ok(rects.quest.x + rects.quest.w <= vp.w - rects.menu.w, `${vp.name} inside viewport`);
    assert.equal(overlap(rects.quest, rects.minimap), false, vp.name);
  }
  const theme = src('../src/ui/theme.css');
  assert.match(theme, /#quest\.open \{[\s\S]*max-width:\s*min\(240px,\s*36vw/);
  assert.match(theme, /overflow-wrap:\s*anywhere/);
});

test('desktop minimap sits top-right and combat hints sit bottom-right between skills and menus', () => {
  const style = src('../src/style.css');
  const theme = src('../src/ui/theme.css');
  assert.match(src('../play/index.html'), /id="hud-corner-right"[\s\S]*id="minimap-wrap"/);
  assert.match(style, /#hints \{[\s\S]*left: calc\(50% \+ 370px \* var\(--ui, 1\) \+ 14px\)/);
  assert.match(style, /#hints \{[\s\S]*right: calc\(var\(--menu-col-w, 44px\) \+ 20px \+ var\(--safe-r\)\)/);
  assert.match(style, /#hints \{[\s\S]*bottom: calc\(12px \+ var\(--safe-b\)\)/);
  assert.match(theme, /#hints \{[\s\S]*left: calc\(50% \+ 370px \* var\(--ui, 1\) \+ 14px\)/);
  assert.match(style, /body\.touch #hints,[\s\S]*display: none/);
  const desktop = hudRects({ name: 'desktop', w: 1920, h: 1080, touch: false });
  assert.ok(desktop.minimap.y < 64);
  assert.ok(desktop.minimap.x > 1920 / 2);
  assert.ok(desktop.quest.y > desktop.hunter.y);
});

test('MG-UI-50 map labels nudge apart instead of stacking on one pin', () => {
  const row = [
    { name: 'Harefield', nx: 42, ny: 48 },
    { name: 'Northleas', nx: 48, ny: 48 },
    { name: 'Goldmead', nx: 54, ny: 48 },
    { name: 'Snowfall', nx: 60, ny: 48 },
    { name: 'Hellspire', nx: 30, ny: 22, city: true },
    { name: 'Cinderfall', nx: 34, ny: 22 },
    { name: 'Monster Gate', nx: 50, ny: 58, landmark: true },
    { name: 'Greyrock Pit', nx: 52, ny: 58, landmark: true },
    { name: 'Oakhollow', nx: 50, ny: 62, city: true },
    { name: 'Runmouth', nx: 40, ny: 72 },
    { name: 'Southmead', nx: 46, ny: 72 },
    { name: 'Southford', nx: 52, ny: 72, city: true },
  ];
  const placed = layoutPlaymapLabels(row);
  assert.ok(placed.filter((p) => p.city || p.landmark).every((p) => p.visible));
  assert.ok(placed.find((p) => p.name === 'Oakhollow').visible);
  assert.ok(placed.find((p) => p.name === 'Southford').visible);
  assert.equal(playmapLabelKind({ name: 'Oakhollow', city: true }), 'city');
  assert.equal(playmapLabelKind({ name: 'Monster Gate' }), 'landmark');
  assert.equal(playmapLabelKind({ name: 'Harefield' }), 'minor');
  assert.equal(playmapLabelKind({ name: 'Frostwall', uncharted: true }), 'uncharted');
  const box = (p) => ({
    x: p.x / 100 * 720 - p.bw / 2,
    y: p.y / 100 * 560 - p.bh / 2,
    w: p.bw,
    h: p.bh,
  });
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (!placed[i].visible || !placed[j].visible) continue;
      assert.equal(overlap(box(placed[i]), box(placed[j]), 2), false, `${placed[i].name} x ${placed[j].name}`);
    }
  }
  const gate = placed.find((p) => p.name === 'Monster Gate');
  const pit = placed.find((p) => p.name === 'Greyrock Pit');
  const oak = placed.find((p) => p.name === 'Oakhollow');
  assert.ok(Math.hypot(gate.x - pit.x, gate.y - pit.y) > 3);
  assert.ok(Math.abs(gate.y - oak.y) > 2);
  // The map's place names were moved to mapLabels.js so the admin map shares them.
  const hud = src('../src/ui/hud.js') + src('../src/ui/mapLabels.js');
  const style = src('../src/style.css');
  assert.match(hud, /layoutPlaymapLabels/);
  assert.match(hud, /playmap-leads/);
  assert.match(hud, /playmap-player-pin/);
  assert.match(hud, /playmap-fit/);
  assert.match(hud, /chartedAnchor/);
  assert.match(hud, /holyKeep/);
  assert.match(style, /object-fit:\s*contain/);
  assert.match(style, /--map-w/);
  assert.match(style, /\.playmap-label\.uncharted \{[\s\S]*font-size: 12px/);
  assert.match(style, /\.playmap-label\.uncharted \{[\s\S]*#7a4a18/);
  assert.match(style, /\.playmap-player-pin/);
  assert.match(style, /\.playmap-label\.side-e/);
  const layout = src('../src/ui/hudLayout.js');
  assert.match(layout, /d < 8/);
  assert.match(layout, /PLAYMAP_FRAME_PAD_PX/);
  assert.match(layout, /PLAYMAP_MAX_PIN_PX = 30/);
  assert.match(layout, /PLAYMAP_SIDES/);
  const jungle = layoutPlaymapLabels([
    { name: 'Silverrun Canopy', nx: 22, ny: 52 },
    { name: 'The Lagoon', nx: 32, ny: 52 },
  ]);
  const canopy = jungle.find((p) => p.name === 'Silverrun Canopy');
  const lagoon = jungle.find((p) => p.name === 'The Lagoon');
  assert.ok(canopy.visible && lagoon.visible);
  const jbox = (p) => ({
    x: p.x / 100 * 720 - p.bw / 2,
    y: p.y / 100 * 560 - p.bh / 2,
    w: p.bw,
    h: p.bh,
  });
  assert.equal(overlap(jbox(canopy), jbox(lagoon), 2), false, 'Silverrun Canopy x The Lagoon');
  const keeps = layoutPlaymapLabels([
    { name: 'Dawnspire', nx: 32, ny: 24, city: true },
    { name: 'Bramblewood', nx: 22, ny: 24, uncharted: true },
  ]);
  const dawn = keeps.find((p) => p.name === 'Dawnspire');
  const bramble = keeps.find((p) => p.name === 'Bramblewood');
  assert.ok(dawn.visible && bramble.visible);
  assert.equal(overlap(jbox(dawn), jbox(bramble), 2), false, 'Bramblewood x Dawnspire');
  const brambleBox = jbox(bramble);
  assert.ok(brambleBox.x >= 40, `Bramblewood left ${brambleBox.x} stays inside the parchment`);
  const pinPx = Math.hypot((bramble.x - bramble.ax) / 100 * 720, (bramble.y - bramble.ay) / 100 * 560);
  assert.ok(pinPx <= 32, `Bramblewood ${pinPx.toFixed(1)}px from its marker`);
  const dawnPin = Math.hypot((dawn.x - dawn.ax) / 100 * 720, (dawn.y - dawn.ay) / 100 * 560);
  assert.ok(dawnPin <= 32, `Dawnspire ${dawnPin.toFixed(1)}px from its marker`);
  assert.ok(dawnPin >= 6, `Dawnspire sits beside its marker (${dawnPin.toFixed(1)}px)`);
  assert.equal(dawn.side, 'e');
  for (const size of [[720, 560], [1280, 800], [1920, 1080], [1920, 1200]]) {
    const sized = layoutPlaymapLabels([
      { name: 'Dawnspire', nx: 32, ny: 24, city: true },
      { name: 'Bramblewood', nx: 22, ny: 24, uncharted: true },
    ], { mapW: size[0], mapH: size[1] });
    const d = sized.find((p) => p.name === 'Dawnspire');
    assert.ok(d.visible && d.side, `Dawnspire marker side at ${size[0]}x${size[1]}`);
    const dist = Math.hypot((d.x - d.ax) / 100 * size[0], (d.y - d.ay) / 100 * size[1]);
    assert.ok(dist <= 36, `Dawnspire ${dist.toFixed(1)}px from pin at ${size[0]}x${size[1]}`);
  }
});

test('Map panel contain size stays above 300px at desktop, laptop and phone landscape', () => {
  const style = src('../src/style.css');
  assert.match(style, /#panel\.map-open \.panel-card \{[\s\S]*height:\s*min\(90dvh,\s*90vh,\s*920px\)/);
  assert.match(style, /@media \(max-height: 520px\) \{[\s\S]*#panel\.map-open \.panel-card \{[\s\S]*height:\s*min\(100dvh,\s*100vh\)/);
  for (const vp of [
    { name: 'desktop', w: 1920, h: 1080 },
    { name: 'laptop', w: 1280, h: 800 },
    { name: 'phone-landscape', w: 844, h: 390 },
  ]) {
    const inner = playmapPanelInner(vp.w, vp.h);
    assert.ok(inner.map > 300, `${vp.name} map ${inner.map.toFixed(1)}px`);
  }
});

test('map place names stay compact at every zoom and fit the actual mobile map', () => {
  const style = src('../src/style.css');
  const hud = src('../src/ui/hud.js');
  const base = style.match(/\.playmap-label \{([^}]+)\}/)?.[1] || '';
  // Names shrink about their map point (the box's top-left), so they stay beside their place at every zoom.
  assert.match(base, /--mk: var\(--map-marker-scale, 1\)/);
  assert.match(base, /transform: scale\(var\(--mk\)\) translate\(-50%, -50%\)/);
  assert.match(base, /transform-origin: 0 0/);
  for (const side of ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw']) {
    assert.match(style, new RegExp(`\\.playmap-label\\.side-${side} \\{ transform: scale\\(var\\(--mk\\)\\) translate`), side);
  }
  assert.match(base, /font-size: 10px/);
  assert.match(style, /\.playmap-label\.city \{[^}]*font-size: 11px/);
  assert.match(style, /\.playmap-label\.uncharted \{[^}]*font-size: 8px/);
  assert.match(hud, /const baseRect = fit\.getBoundingClientRect\(\)/);
  // Laid out again for the zoomed map's size, so zooming in makes room for more names.
  assert.match(hud, /layoutPlaymapLabels\(pins, \{ mapW: baseW \* scale, mapH: baseH \* scale \}\)/);
  assert.match(hud, /relayoutLabels\(view\.scale\)/);
  const placed = layoutPlaymapLabels([
    { name: 'Monster Gate', nx: 50, ny: 55, landmark: true },
    { name: 'Greyrock Pit', nx: 52, ny: 58, landmark: true },
    { name: 'Oakhollow', nx: 50, ny: 62, city: true },
    { name: 'Brookside', nx: 43, ny: 64 },
  ], { mapW: 320, mapH: 320 });
  assert.ok(placed.filter((p) => p.city || p.landmark).every((p) => p.visible));
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    const a = placed[i], b = placed[j];
    if (!a.visible || !b.visible) continue;
    const rect = (p) => ({ x: p.x * 3.2 - p.bw / 2, y: p.y * 3.2 - p.bh / 2, w: p.bw, h: p.bh });
    assert.equal(overlap(rect(a), rect(b), 2), false, `${a.name} overlaps ${b.name}`);
  }
});
