import { drawnData } from './landBlend.js';

// Only the numerical inputs to coverChunk cross the worker boundary. No scene, colliders or player data.
function snapshotOf(land) {
  const { H, zone, top, tint, forest, dry, water, smooth } = drawnData(land);
  return { x0: land.x0, z0: land.z0, desert: !!land.desert, shift: land.shift,
    data: { H, zone, top, tint, forest, dry, water, smooth: !!smooth } };
}

export class CoverQueue {
  constructor(create) {
    this.create = create;
    this.tiles = new Map();
    this.serial = 0;
    this.pending = new Map();
    this.ready = [];
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.create = null;
    this.tiles.clear();
    this.pending.clear();
    this.ready.length = 0;
  }

  // Replan after moving two units or changing direction. Keep a full ring for sudden reversals.
  plan(x, z, reach, motion, size) {
    const vx = motion?.x || 0, vz = motion?.z || 0;
    const last = this.last;
    if (last && reach === last.reach && (x - last.x) ** 2 + (z - last.z) ** 2 < 4 &&
        (vx - last.vx) ** 2 + (vz - last.vz) ** 2 < 9) return;
    this.last = { x, z, vx, vz, reach };
    const lead = Math.min(1.25, 16 / (Math.hypot(vx, vz) || 1));
    const fx = x + vx * lead, fz = z + vz * lead;
    const ring = reach + size * 2;
    const queue = [];
    for (let i = Math.floor((Math.min(x, fx) - ring) / size); i <= Math.floor((Math.max(x, fx) + ring) / size); i++) {
      for (let j = Math.floor((Math.min(z, fz) - ring) / size); j <= Math.floor((Math.max(z, fz) + ring) / size); j++) {
        const px = (i + 0.5) * size, pz = (j + 0.5) * size;
        const distance = Math.min(Math.hypot(px - fx, pz - fz), Math.hypot(px - x, pz - z) + 4);
        if (distance <= ring + 4) queue.push({ x: i, z: j, px, pz, key: i + ',' + j, distance });
      }
    }
    this.queue = queue.sort((a, b) => b.distance - a.distance);
  }

  // At most one dispatch and one completed chunk per frame. The visible ring never waits on this.
  advance(cover, x, z, reach, motion, size, density) {
    if (!this.create) return;
    const done = this.ready.shift();
    if (done) {
      this.pending.delete(done.key);
      if (!cover.chunks.has(done.key) && done.density === density &&
          cover.world.landAt(done.px, done.pz) === done.land &&
          Math.hypot(done.px - x, done.pz - z) < reach + 40) {
        cover.cachePieces(done.key, done.pieces, done.land, density);
      }
    }
    if (this.pending.size >= 3) return;
    this.plan(x, z, reach, motion, size);
    while (this.queue.length) {
      const job = this.queue.pop();
      if (cover.chunks.has(job.key) || cover.prepared.has(job.key) || this.pending.has(job.key)) continue;
      const land = cover.world.landAt(job.px, job.pz);
      if (!land?.data?.top) continue;
      try {
        if (!this.worker) {
          this.worker = this.create();
          this.worker.onmessage = ({ data }) => {
            const job = this.pending.get(data.id);
            if (job) this.ready.push({ ...job, pieces: data.pieces });
          };
          this.worker.onerror = this.worker.onmessageerror = () => this.stop();
        }
        let tile = this.tiles.get(land), snapshot, drop;
        if (tile == null) {
          if (this.tiles.size >= 4) {
            const oldest = this.tiles.keys().next().value;
            drop = this.tiles.get(oldest);
            this.tiles.delete(oldest);
          }
          tile = this.serial++;
          this.tiles.set(land, tile);
          snapshot = snapshotOf(land);
        }
        this.pending.set(job.key, { ...job, land, density });
        this.worker.postMessage({ id: job.key, tile, snapshot, drop, x: job.x, z: job.z, density });
      } catch {
        this.stop();
      }
      return;
    }
  }
}
