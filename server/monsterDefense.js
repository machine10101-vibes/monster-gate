import { SKILLS } from '../src/data/skills.js';
import { clampTalents, holdsSkill, skillPointsEarned } from '../src/data/talents.js';
import { hunterLevel } from '../src/data/hunterLevel.js';
import { GUARD_CASTS, passiveDefense } from '../src/data/hunterDefense.js';
import { gearById } from '../src/data/catalog.js';
import { enchantById, enchantMods, fitsGear } from '../src/data/enchanting.js';
import { statLevel, meetsGear, usableArmor } from './gearGate.js';

/** Rebuild from the account roster, never from a cosmetic skill, gear or buff message. */
export function refreshDefense(player, hunt) {
  const level = hunterLevel(id => statLevel(player, id));
  const skills = clampTalents(hunt.skills, skillPointsEarned(player.classId, level));
  const worn = Object.values(usableArmor(player));
  if (player.combatWeapon && meetsGear(player, gearById(player.combatWeapon))) worn.push(player.combatWeapon);
  const enchants = [];
  for (const id of worn) {
    const e = enchantById(hunt.enchants?.[id]);
    if (e && fitsGear(e, gearById(id))) enchants.push(e);
  }
  let { dr, haste } = enchantMods(enchants);
  for (const [id, rank] of Object.entries(skills.learned)) {
    const mods = SKILLS[id].mods;
    dr += (mods?.dr || 0) * rank;
    haste += (mods?.haste || 0) * rank;
  }
  player.defenseProfile = { level, skills, dr, haste };
  // Keep cooldowns across refreshes, but stop a buff when a respec removes it.
  for (const id of Object.keys(player.guards || {})) {
    if (!holdsSkill(skills, id)) delete player.guards[id];
  }
}

/** Only the skill id travels over the wire. The server owns timers, charges and magnitude. */
export function startGuard(player, id, now) {
  const profile = player.defenseProfile;
  if (!profile || !GUARD_CASTS.has(id) || player.pvpMatchId || player.champion || player.hp <= 0) return;
  const { skills, level, haste } = profile;
  const skill = SKILLS[id];
  const has = key => holdsSkill(skills, key);
  if (skill.classId !== player.classId || !has(id) || level < (skill.level || 1)) return;
  const ready = player.guardReady ||= {};
  if (now < (ready[id] || 0)) return;
  const guards = player.guards ||= {};
  const rage = now < guards.avatarofrage ? 0.5 : 0;
  const cut = id === 'shieldslam' && has('retaliation') ? 0.7 : 1;
  ready[id] = now + 1000 * skill.cd * Math.max(0.6, 1 - haste - rage) * cut;
  let duration = skill.dur;
  if (id === 'ironcitadel') {
    duration = 6;
    player.ironHits = 3;
  }
  if (id === 'faithshield' && has('sanctuary')) duration++;
  if ((id === 'faithshield' || id === 'divineprotection') && has('lightsward')) duration += 2;
  guards[id] = now + 1000 * duration;
}

/** Called only for an incoming PvE blow which wasn't already dodged. */
export function monsterDefense(player, now, base) {
  if (!player.defenseProfile || player.champion || player.pvpMatchId) return Math.min(0.72, base);
  const { skills, dr } = player.defenseProfile;
  const active = id => now < player.guards?.[id];
  if (active('ironcitadel') && player.ironHits > 0) {
    player.ironHits--;
    return 1; // mitigatedDamage floors a positive blow at one.
  }
  let total = base + dr + passiveDefense(id => holdsSkill(skills, id), id => skills.attrs[id] || 0, player.hp, player.maxHp);
  if (active('bulwark')) total += 0.45;
  if (active('evasion')) total += 0.5;
  if (active('titansguard')) total += 0.5;
  if (active('guardianoflight')) total += 0.6;
  // Faith effects share a slot. Count only the strongest one still running.
  total += Math.max(active('shieldslam') ? 0.33 : 0, active('faithshield') ? 0.28 : 0, active('divineprotection') ? 0.4 : 0);
  return Math.min(active('titansguard') || active('guardianoflight') ? 0.82 : 0.72, total);
}
