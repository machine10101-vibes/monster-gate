import { unpackTownRig } from './townRig.js';

const games = new WeakMap();
export function townQueue(game) {
  if (!game || typeof Worker !== 'function') return null;
  if (!games.has(game)) games.set(game, new TownQueue());
  return games.get(game);
}

// One model at a time, picked from the current route each frame. There is no work list
// behind the active job to pile up after a teleport, logout or change of direction.
export class TownQueue {
  constructor(create = () => new Worker(new URL('./townWorker.js', import.meta.url), { type: 'module' })) {
    this.create = create;
    this.ready = new Map();
    this.failed = new WeakMap();
  }

  forget(npc) {
    this.ready.delete(npc);
    if (this.job?.npc === npc) this.job.stale = true;
  }

  canBuild(npc, key) {
    return !!this.create && this.failed.get(npc) !== key;
  }

  warm(npc, key, options) {
    if (this.ready.get(npc)?.key === key || !this.canBuild(npc, key)) return;
    this.ready.delete(npc);
    if (this.job) return;
    try {
      if (!this.worker) {
        this.worker = this.create();
        this.worker.onmessage = ({ data }) => this.finish(data);
        this.worker.onerror = this.worker.onmessageerror = () => this.stop();
      }
      clearTimeout(this.timer);
      this.job = { npc, key };
      this.timer = setTimeout(() => this.stop(), 20000);
      this.worker.postMessage(options);
    } catch {
      this.stop();
    }
  }

  finish(packet) {
    clearTimeout(this.timer);
    const job = this.job;
    this.job = null;
    if (!job) return;
    if (!job.stale) {
      if (packet) this.ready.set(job.npc, { key: job.key, packet });
      else this.failed.set(job.npc, job.key);
    }
    this.timer = setTimeout(() => this.stop(false), 15000);
  }

  // Reattach joints only on demand. A mismatched outfit is never handed to the figure.
  take(npc, key) {
    const item = this.ready.get(npc);
    if (!item) return null;
    this.ready.delete(npc);
    if (key !== item.key) return null;
    try {
      return unpackTownRig(item.packet);
    } catch {
      this.failed.set(npc, key);
      return null;
    }
  }

  stop(disable = true) {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = this.job = null;
    if (disable) this.create = null;
  }
}
