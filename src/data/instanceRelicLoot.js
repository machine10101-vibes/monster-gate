import { RELIC_DROPS, RELIC_CHANCE } from './instanceRelics.js';
import { instanceAt, instanceById } from './instances.js';
import { CAS_DENS } from './casindoraDens.js';

const roomFor = d => CAS_DENS[d.instance]?.rooms.find(r => r.id === d.room);
export function relicSource(d) {
  return [instanceById(d.instance)?.name, roomFor(d)?.name].filter(Boolean).join(' · ');
}

// Use the original spawn so pulling a guard into the last chamber cannot change its loot.
export function rollInstanceRelic(m, random = Math.random) {
  const table = RELIC_DROPS[m.type];
  if (!table) return [];
  const x = m.homeX ?? m.home?.x ?? m.x;
  const z = m.homeZ ?? m.home?.z ?? m.z;
  const den = instanceAt(x, z);
  if (!den || den.boss !== m.type) return [];
  const choices = table.filter(d => d.instance === den.id);
  if (!choices.length) return [];
  if (choices[0].room) {
    const r = roomFor(choices[0]);
    const { ox, oz } = CAS_DENS[den.id];
    if (!r || Math.hypot(x - ox - r.x, z - oz - r.z) > r.r) return [];
  }
  const slot = Math.floor(random() / RELIC_CHANCE);
  return choices[slot] ? [{ kind: 'gear', id: choices[slot].id, amount: 1 }] : [];
}
