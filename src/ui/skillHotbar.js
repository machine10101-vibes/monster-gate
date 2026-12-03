import { SKILLS } from '../data/skills.js';

export const HOTBAR_HOLD_MS = 3000;

/** Only skills the character has learned and can actively equip. */
export function availableHotbarSkills(progress) {
  return Object.values(SKILLS).filter((skill) => skill.kind !== 'passive' && progress?.hasSkill?.(skill.id));
}

export function readHotbarLocked(storage) {
  try { return (storage || globalThis.localStorage)?.getItem('mg-hotbar-skills-locked') === '1'; }
  catch { return false; }
}

export function writeHotbarLocked(locked, storage) {
  try {
    const target = storage || globalThis.localStorage;
    if (locked) target?.setItem('mg-hotbar-skills-locked', '1');
    else target?.removeItem('mg-hotbar-skills-locked');
    return true;
  } catch { return false; }
}
