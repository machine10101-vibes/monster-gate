import { GOODS } from '../data/gathering.js';
import { MATERIALS } from '../data/catalog.js';

/**
 * Squares the bag with World 1's record of this hunter when the record arrives on (re)join (reward_snapshot).
 *
 * Goods and materials the record holds that the bag lacks (a World 1 reward the last account save missed) come
 * back, but only as far as the bag has room. The record is first read less what this game has used, sold or
 * dropped and not yet told World 1 (snapshot.pendingSpend). Whatever the bag cannot take is reported spent, so
 * the record comes down to what the hunter holds.
 *
 * Before this, the larger of the two counts won outright: a reconnect handed back ore and coal already smelted
 * (the spend was still waiting to be sent) and put them in the bag past its room.
 *
 * @param {import('./progress.js').Progress} progress
 * @param {{ join?: boolean, goods?: object, materials?: object, crafted?: object, pendingSpend?: { goods?: object, materials?: object, gear?: string[] } }} snapshot
 * @param {(kind: 'good'|'material', id: string, n: number) => void} reportSpend
 */
export function squareBagWithRecord(progress, snapshot, reportSpend) {
  if (!progress || !snapshot) return;
  const pending = snapshot.pendingSpend || {};
  const square = (bag, kind, server, known, add) => {
    for (const [id, raw] of Object.entries(server || {})) {
      const value = Math.max(0, Math.floor(Number(raw) || 0));
      if (!known[id]) {
        // Not an item this build knows: keep the old merge and never take it off the record.
        if (value > (Number(progress.data[bag]?.[id]) || 0)) progress.data[bag] = { ...progress.data[bag], [id]: value };
        continue;
      }
      const owed = Math.max(0, Math.floor(Number(pending[bag]?.[id]) || 0));
      const record = Math.max(0, value - owed);
      const have = Math.max(0, Math.floor(Number(progress.data[bag]?.[id]) || 0));
      if (record <= have) continue;
      const added = add(id, record - have) || 0;
      const extra = record - have - added;
      if (extra > 0 && snapshot.join) reportSpend?.(kind, id, extra);
    }
  };
  // Sales, drops and disenchanting can be in the same outgoing batch as spent materials.
  const outgoing = new Set(pending.gear || []);
  progress.data.crafted ||= {};
  for (const [id, owned] of Object.entries(snapshot.crafted || {})) {
    if (owned && !outgoing.has(id)) progress.data.crafted[id] = true;
  }
  progress.data.goods ||= {};
  progress.data.materials ||= {};
  square('goods', 'good', snapshot.goods, GOODS, (id, n) => progress.addGood(id, n, false));
  square('materials', 'material', snapshot.materials, MATERIALS, (id, n) => progress.addPart(id, n, false));
}
