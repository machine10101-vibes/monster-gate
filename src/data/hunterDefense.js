/** Fixed passives and attributes. Ranked mods.dr, gear and timed effects are added separately. */
export function passiveDefense(has, rank, hp, maxHp, shielding = false) {
  let dr = (rank('guard') + rank('resolve')) * 0.03;
  if (has('fortify')) dr += shielding ? 0.22 : 0.1;
  if (has('aegis')) dr += shielding ? 0.16 : 0.07;
  if (has('colossus')) dr += 0.06;
  if (has('icebarrier')) dr += 0.1;
  if (has('bastion')) dr += 0.05;
  if (has('acrobat')) dr += 0.05;
  const fraction = maxHp > 0 ? hp / maxHp : 1;
  if (fraction < 0.35 && has('unbreakable')) dr += 0.25;
  if (fraction < 0.3 && has('cheatdeath')) dr += 0.2;
  return dr;
}

// Avatar affects recovery of the Warrior's defensive skills.
export const GUARD_CASTS = new Set([
  'bulwark', 'ironcitadel', 'shieldslam', 'titansguard', 'avatarofrage',
  'faithshield', 'divineprotection', 'guardianoflight', 'evasion',
]);
