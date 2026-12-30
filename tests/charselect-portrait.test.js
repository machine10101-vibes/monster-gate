import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CampStage } from '../src/world/camp.js';

// Use the production arc and camera. The row between the account header and the roster
// changes size when the browser toolbar moves or the player folds the character list.
test('portrait keeps the selected hunter, nameplate and turn buttons above the roster', (t) => {
  const previous = globalThis.window;
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 240);
  const stage = new CampStage({
    scene: new THREE.Scene(), camera, cam: { look: new THREE.Vector3() },
    screenOf(x, y, z) {
      const p = new THREE.Vector3(x, y, z).project(camera);
      return [(1 + p.x) * window.innerWidth / 2, (1 - p.y) * window.innerHeight / 2];
    },
  });
  for (const [width, height, top, bottom] of [
    [390, 698, 55, 332], [320, 568, 53, 236], [360, 640, 55, 294],
    [412, 915, 56, 473], [768, 1024, 59, 554], [390, 698, 55, 527],
  ]) {
    globalThis.window = { innerWidth: width, innerHeight: height };
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    stage.lineupFrame = { top, height: bottom - top };
    for (const count of [1, 2, 5, 8]) {
      stage.order = Array.from({ length: count }, (_, i) => String(i));
      stage.figures = new Map(stage.order.map(id => [id, { setDrawn() {} }]));
      for (const id of stage.order) {
        stage.select(id);
        for (const f of stage.figures.values()) Object.assign(f, { x: f.tx, z: f.tz, scale: f.tscale });
        for (let i = 0; i < 5; i++) stage.placeCamera(1);
        const [x, y] = stage.screenAt(id, 0.05);
        const label = stage.screenAt(id, 2.5);
        const at = width + '×' + height + ', hunter ' + id + ' of ' + count;
        assert.ok(label[1] - 39 >= top, 'name under header at ' + at);
        assert.ok(x >= 62 && x <= width - 62 && y + 38 < bottom, 'turn buttons clear at ' + at);
        for (const other of stage.order) assert.ok(stage.screenAt(other, 0)[1] < bottom, 'boots clear at ' + at);
      }
    }
  }
});
