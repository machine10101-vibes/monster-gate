export const SKILL_SLOTS = [
  { key: 'Z', action: 'bolt', fallback: 'Spirit Bolt' },
  { key: 'X', action: 'skill', fallback: 'Empty' },
  { key: 'V', action: 'fury', fallback: 'Fury' },
  { key: 'U', action: 'skill4', fallback: 'Empty' },
  { key: 'I', action: 'skill5', fallback: 'Empty' },
];

export const emptySkillSlots = () => SKILL_SLOTS.map(() => null);

/**
 * Classes whose empty action slots stay empty. Every other hunter's empty slot 1 casts Spirit Bolt and empty
 * slot 3 casts Fury; a Ranger or a Rogue has neither, so the Talent Tree, the Skill & Spell Book and the action buttons all
 * show those slots as Empty and pressing them casts nothing.
 */
export const NO_FALLBACK_CLASSES = new Set(['ranger', 'rogue']);

/** What an empty slot `i` does for a hunter of `classId`: 'Spirit Bolt', 'Fury', or null (nothing). */
export function slotFallback(i, classId) {
  if (NO_FALLBACK_CLASSES.has(classId)) return null;
  const f = SKILL_SLOTS[i]?.fallback;
  return f && f !== 'Empty' ? f : null;
}

/** The label of empty slot `i`, read the same way by every panel that shows the action slots. */
export function slotLabel(i, classId) {
  return slotFallback(i, classId) || 'Empty';
}
