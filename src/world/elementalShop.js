import { hasElemental, sliceElemental, takeElemental } from './elementalModels.js';

/**
 * Has the elementals carved in a worker, beside the game: half a second of work each. Where there is no worker (tests,
 * a browser that will not start one) they are carved here, a little of each frame.
 */

/** Longest a worker is waited for, in ms, before the carving is done here. */
export const PATIENCE = 6000;

/** What the worker is still to bring, and when it was asked. */
const asked = new Map();
let worker = null;
let refused = false;

function dismiss() {
  worker?.terminate();
  worker = null;
  asked.clear();
}

/** The worker is no use: prepareElemental goes on without it. */
function giveUp() {
  refused = true;
  dismiss();
}

function hire() {
  if (worker || refused || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./elementalWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      takeElemental(data.name, data.shapes);
      asked.delete(data.name);
      // The rest are carved one after another: each has the whole wait from here.
      for (const name of asked.keys()) asked.set(name, performance.now());
      if (!asked.size) dismiss();
    };
    worker.onerror = giveUp;
    worker.onmessageerror = giveUp;
  } catch {
    giveUp();
  }
  return worker;
}

/** Have a kind carved in the worker. False: there is none, and nothing was done. */
export function orderElemental(name) {
  if (hasElemental(name) || asked.has(name)) return true;
  if (!hire()) return false;
  asked.set(name, performance.now());
  worker.postMessage({ name });
  return true;
}

/** Call it each frame until it says the kind is ready. Without a worker it carves for about `ms` of the frame. */
export function prepareElemental(name, ms = 4) {
  if (hasElemental(name)) return true;
  if (asked.has(name) && performance.now() - asked.get(name) > PATIENCE) giveUp();
  return orderElemental(name) ? false : sliceElemental(name, ms);
}
