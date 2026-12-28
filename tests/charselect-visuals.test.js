import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { classCrestSvg } from '../src/ui/classCrest.js';
import { buildAura, buildMark, markColor } from '../src/world/campMark.js';
import { buildLantern } from '../src/world/campScenery.js';
import { CLASS_LIST } from '../src/data/skills.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('every class has a crest of its own, and an unsworn hunter still gets a mark', () => {
  const seen = new Set();
  for (const def of CLASS_LIST) {
    const svg = classCrestSvg(def.id);
    assert.match(svg, /^<svg viewBox="0 0 32 32"[^>]*aria-hidden="true"/, def.id);
    assert.ok((svg.match(/<path/g) || []).length >= 4, `${def.id} is drawn`);
    if (!svg.includes('<g ')) for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) for (const n of d.match(/-?[\d.]+/g)) assert.ok(+n >= 0 && +n <= 32, `${def.id} stays in its frame`);
    seen.add(svg);
  }
  assert.equal(seen.size, CLASS_LIST.length);
  assert.match(classCrestSvg(null), /<path/);
  assert.equal(classCrestSvg(null), classCrestSvg('nobody'));
});

test('each hunter stands on a mark in their class colour; marks share one shape and one brings its own light', () => {
  const marks = CLASS_LIST.map((def) => buildMark(def.id));
  marks.forEach((m, i) => {
    assert.equal(m.material.uniforms.uColor.value.getHexString(), new THREE.Color(CLASS_LIST[i].color).getHexString());
    assert.equal(m.geometry, marks[0].geometry);
    assert.equal(m.material.uniforms.uOn.value, 0);
  });
  assert.equal(markColor(null), '#ffd45a');
  assert.equal(buildAura(8).group.children.length, 2);
});

test('camp lanterns are modelled, with lit glass', () => {
  assert.deepEqual(buildLantern().map((p) => p.kind).sort(), ['glow', 'solid']);
});

test('the camp keeps sparks to a true size on every screen, and its flames below the faces behind them', () => {
  const camp = read('src/world/camp.js');
  assert.match(camp, /uScale\.value = px;/);
  assert.match(camp, /fire\.children\.at\(-1\)\.scale\.setScalar\(0\.72\)/);
  assert.doesNotMatch(camp, /RingGeometry/);
});

test('list pictures are drawn one a frame, and dropped when the row they belong to is gone', () => {
  const cs = read('src/ui/charselect.js');
  assert.match(cs, /drawPictures\(\) \{[\s\S]*?if \(!node\.isConnected\) continue;\s*draw\(\);\s*return;/);
  assert.match(cs, /close\(\) \{[\s\S]*?this\.pictures\.length = 0;/);
});

test('phones keep the hunter in sight while they are made: the sheet docks right or low', () => {
  const css = read('src/style.css');
  assert.match(css, /@media \(max-height: 559px\) and \(min-aspect-ratio: 5\/4\) \{\s*#charselect form\.cs-form:not\(\.minimized\) \{\s*left: auto;/);
  assert.match(css, /@media \(max-aspect-ratio: 5\/6\) \{\s*#charselect form\.cs-form:not\(\.minimized\) \{\s*top: auto;/);
  // The fixed sheet has no offsetParent, so the camera must read its box.
  const frame = read('src/ui/charselect.js').match(/measureFrame\(\) \{[\s\S]*?\n  \}/)[0];
  assert.doesNotMatch(frame, /\.offsetParent/);
});

test('the delete box stands over the character list, so its buttons are never covered', () => {
  const z = (css, rule) => Number(css.match(new RegExp(`${rule} \\{[^}]*z-index: (\\d+)`))[1]);
  assert.ok(z(read('src/ui/charselect.css'), ':root #charselect \\.cs-confirm') > z(read('src/style.css'), '#charselect \\.cs-panel'));
});
