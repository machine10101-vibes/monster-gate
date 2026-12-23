export const SKILL_SLOTS = [
  { key: 'Z', action: 'bolt', fallback: 'Spirit Bolt' },
  { key: 'X', action: 'skill', fallback: 'Empty' },
  { key: 'V', action: 'fury', fallback: 'Fury' },
  { key: 'U', action: 'skill4', fallback: 'Empty' },
  { key: 'I', action: 'skill5', fallback: 'Empty' },
];

export const emptySkillSlots = () => SKILL_SLOTS.map(() => null);

/**
 * Classes whose empty action slots stay empty. Every other hunter's empty slot 1 casts Spirit Bolt; a Ranger or a
 * Rogue has no Spirit Bolt and no Fury, so the Talent Tree, the Skill & Spell Book and the action buttons all show
 * those slots as Empty and pressing them casts nothing.
 */
export const NO_FALLBACK_CLASSES = new Set(['ranger', 'rogue']);

/**
 * Classes that build and spend Fury: the Warrior alone (its skills cost Fury). Only they, and a hunter who has not
 * chosen a class yet, have the Fury bar in the player frame and the bare Fury cast on an empty slot 3.
 * tests/skill-onboarding.test.js checks this against each class's resource.
 */
export const FURY_CLASSES = new Set(['warrior']);

/** True when a hunter of `classId` uses Fury (no class yet counts, as before a class is picked). */
export function usesFury(classId) {
  return !classId || FURY_CLASSES.has(classId);
}

/** What an empty slot `i` does for a hunter of `classId`: 'Spirit Bolt', 'Fury', or null (nothing). */
export function slotFallback(i, classId) {
  if (NO_FALLBACK_CLASSES.has(classId)) return null;
  const f = SKILL_SLOTS[i]?.fallback;
  if (f === 'Fury' && !usesFury(classId)) return null;
  return f && f !== 'Empty' ? f : null;
}

/** The label of empty slot `i`, read the same way by every panel that shows the action slots. */
export function slotLabel(i, classId) {
  return slotFallback(i, classId) || 'Empty';
}
