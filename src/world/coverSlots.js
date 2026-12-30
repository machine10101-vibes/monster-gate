// Dense instance slots per chunk. Retire a piece by moving only the last live instance into
// its place. All other retained pieces keep their GPU offsets, even after turning around.
const STRIDE = 8;
export class CoverSlots {
  constructor(buffer) {
    this.buffer = buffer;
    this.slots = new Map();
    this.owners = [];
    this.indices = new Uint32Array(buffer.array.length / STRIDE);
  }

  update(show, kind) {
    const { buffer, slots, owners, indices } = this;
    const wanted = new Set();
    let count = 0;
    for (const chunk of show) {
      const a = chunk[kind];
      if (count + a.length > buffer.array.length) break;
      count += a.length;
      if (a.length) wanted.add(a);
    }
    let changed = false;
    for (const [a, positions] of slots) {
      if (wanted.has(a)) continue;
      for (let i = positions.length - 1; i >= 0; i--) {
        const pos = positions[i];
        const tail = owners.pop();
        const end = owners.length;
        if (pos === end) continue;
        owners[pos] = tail;
        indices[pos] = indices[end];
        tail[indices[pos]] = pos;
        buffer.array.copyWithin(pos * STRIDE, end * STRIDE, (end + 1) * STRIDE);
        buffer.addUpdateRange(pos * STRIDE, STRIDE);
        changed = true;
      }
      slots.delete(a);
    }
    const start = owners.length * STRIDE;
    for (const a of wanted) {
      if (slots.has(a)) continue;
      const positions = new Uint32Array(a.length / STRIDE);
      slots.set(a, positions);
      buffer.array.set(a, owners.length * STRIDE);
      for (let i = 0; i < positions.length; i++) {
        positions[i] = owners.length;
        indices[owners.length] = i;
        owners.push(positions);
      }
    }
    if (count > start) buffer.addUpdateRange(start, count - start);
    // The renderer merges contiguous ranges and clears them after upload. Cap deferred
    // ranges for hidden meshes (the camera may spend many frames in a den).
    if (buffer.updateRanges.length > 512) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count);
    }
    if (changed || count > start) buffer.needsUpdate = true;
    return owners.length;
  }
}
