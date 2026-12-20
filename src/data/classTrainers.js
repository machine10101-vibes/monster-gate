/**
 * Who teaches each class its active skills in Oakhollow, and where their camp is: the names and places the
 * Talent Tree and the Skill & Spell Book give a new hunter. They match the trainer NPCs (src/entities/ambient.js)
 * and their camps (src/world/trainerCamps.js); tests/skill-onboarding.test.js keeps them in step.
 */
export const OAK_CLASS_TRAINERS = {
  warrior: { npc: 'otr_warrior', name: 'Garrick Stonebrow', title: 'Warrior Trainer', where: 'north-east of Oakhollow, beside the gate road' },
  mage: { npc: 'otr_mage', name: 'Edda Quillsworth', title: 'Mage Trainer', where: 'north-west of Oakhollow, off the forest road' },
  ranger: { npc: 'otr_ranger', name: 'Wren Halloway', title: 'Ranger Trainer', where: 'west of Oakhollow, between the two forest roads' },
  paladin: { npc: 'otr_paladin', name: 'Sister Maren Dawnhollow', title: 'Paladin Trainer', where: 'south-east of Oakhollow, off the south road' },
  rogue: { npc: 'otr_rogue', name: 'Jory Latch', title: 'Rogue Trainer', where: "east of Oakhollow, behind Greyrock Pit, above Tobin's wheat" },
};

/**
 * One line telling a hunter where their active skills come from: the trainer's name and camp, and the first
 * skill they teach with its price. Null without a class.
 */
export function trainerHint(classId, firstSkill = null) {
  const t = OAK_CLASS_TRAINERS[classId];
  if (!t) return null;
  const first = firstSkill ? ` Your first, ${firstSkill.name}, costs ${firstSkill.gold} gold at level ${firstSkill.level}.` : '';
  return `Active skills are taught for gold by ${t.name}, the ${t.title}, whose camp is ${t.where}.${first}`;
}

/** Kills (chickens do not count) still needed for the next talent point, and the step between points. */
export function killsToNextPoint(kills, chicken, every) {
  const counted = Math.max(0, (kills | 0) - (chicken | 0));
  return every - (counted % every);
}
