import { coat } from './floorPaint.js';
import * as FLOORS from './floors.js';
import { skylineCoat } from './skylinePaint.js';

/** Lays the fine coats of one coliseum, its floor and then its horizon, beside the game. */
self.onmessage = ({ data: { floor, line } }) => {
  for (const [what, bytes] of [['floor', () => coat(floor, FLOORS[floor.arena.id])], ['line', () => skylineCoat(line)]]) {
    const done = bytes();
    self.postMessage({ what, bytes: done }, [done.buffer]);
  }
};
