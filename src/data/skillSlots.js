export const SKILL_SLOTS = [
  { key: 'Z', action: 'bolt', fallback: 'Spirit Bolt' },
  { key: 'X', action: 'skill', fallback: 'Empty' },
  { key: 'V', action: 'fury', fallback: 'Fury' },
  { key: 'U', action: 'skill4', fallback: 'Empty' },
  { key: 'I', action: 'skill5', fallback: 'Empty' },
];

export const emptySkillSlots = () => SKILL_SLOTS.map(() => null);
