import { bake } from './bakes.js';

/**
 * Hands the start-up painting to a worker, so it goes on beside the building of the world and not before it. Where
 * there is no worker (tests, a browser that will not start one) the same jobs are done on the spot.
 */

const waiting = new Map();
let worker = null;
let refused = false;
let next = 0;
let heard = 0;
let settle = [];

function finish(id, bytes) {
  const w = waiting.get(id);
  if (!w) return;
  waiting.delete(id);
  w.done(bytes);
  if (waiting.size) return;
  worker?.terminate();
  worker = null;
  for (const f of settle.splice(0)) f();
}

/** The worker is no use: paint what is left here. */
function takeOver() {
  refused = true;
  worker?.terminate();
  worker = null;
  for (const [id, w] of [...waiting]) finish(id, bake(w.job));
}

function hire() {
  if (worker || refused || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./bakeWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      heard = Date.now();
      finish(data.id, data.bytes);
    };
    worker.onerror = takeOver;
    worker.onmessageerror = takeOver;
    heard = Date.now();
  } catch {
    refused = true;
    worker = null;
  }
  return worker;
}

/** Have `job` painted (see bakes.js). `done(bytes)` is called when it is, at once where there is no worker. */
export function order(job, done) {
  if (!hire()) {
    done(bake(job));
    return;
  }
  const id = next++;
  waiting.set(id, { job, done });
  worker.postMessage({ id, job });
}

/** Resolves when everything ordered so far is painted. A worker that has gone quiet for `patience` ms is given up on. */
export function painted(patience = 9000) {
  if (!waiting.size) return Promise.resolve();
  heard = Math.max(heard, Date.now() - patience / 2);
  return new Promise((resolve) => {
    const watch = setInterval(() => {
      if (waiting.size && Date.now() - heard > patience) takeOver();
    }, 500);
    settle.push(() => {
      clearInterval(watch);
      resolve();
    });
  });
}
