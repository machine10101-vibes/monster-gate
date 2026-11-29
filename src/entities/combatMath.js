import { comboStep } from './attackCombos.js';

/** The offline melee roll, shared with the authoritative server. */
export function rollMeleeDamage(item, combo, mods = {}, random = Math.random) {
  const step = comboStep(item, item.held, combo);
  const crit = random() < 0.12 + (mods.crit || 0);
  const damage = Math.round(item.dmg * (step?.dmg ?? (combo === 2 ? 1.5 : 1))
    * (crit ? 1.8 : 1) * (0.9 + random() * 0.25) * (mods.melee ?? 1));
  return { damage, crit };
}

/** Minimum contact-to-contact interval, including buffered follow-through cancellation. */
export function attackContactInterval(item, previousCombo, combo, speed = 1) {
  const previous = comboStep(item, item.held, previousCombo);
  const next = comboStep(item, item.held, combo);
  const duration = Number(item.dur) || 0.45;
  const hit = (step) => step?.hit ?? Math.min(0.9, Math.max(0.05, (item.hit ?? duration * 0.6) / duration));
  const tail = (previous?.dur ?? 1) * (Math.max(hit(previous), previous?.cancel ?? 1) - hit(previous));
  const windup = (next?.dur ?? 1) * hit(next);
  // One frame plus modest arrival jitter; the clock remains server-owned.
  return Math.max(50, duration * speed * (tail + windup) * 1000 - 35);
}
