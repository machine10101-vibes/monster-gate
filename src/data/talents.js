import { CLASSES, SKILLS, TIER_POINTS } from './skills.js';
import { SKILL_SLOTS, emptySkillSlots } from './skillSlots.js';

/**
 * The saved shape of a hunter's class skills, shared by the game and the World 1 server.
 *
 *   { v: 2, classId, learned: { talentId: rank }, trained: { skillId: true }, equipped, attrs, weapons }
 *
 * learned holds talents and capstones (bought with talent points); trained holds the skills a class trainer taught.
 * Saves from before the talent rework (no v: 2) start over with the class kept: every point comes back and the
 * trainers teach the skills again.
 */
export const SKILLS_VERSION = 2;

/** Talent points the class pick grants. */
export const STARTING_TALENT_POINTS = 2;
/** Talent points each overall Hunter level past 1 grants. */
export const TALENT_POINTS_PER_HUNTER_LEVEL = 1;

/**
 * Talent points earned, shared by the game and the World 1 server: 2 for picking a class, then 1 for every Hunter level
 * past 1 (the overall level from the combat stats, src/data/combatStats.js). Kills do not grant points.
 */
export function skillPointsEarned(classId, hunterLevel) {
  if (!classId) return 0;
  const lv = Math.max(1, Math.floor(Number(hunterLevel) || 1));
  return STARTING_TALENT_POINTS + (lv - 1) * TALENT_POINTS_PER_HUNTER_LEVEL;
}

/** The Hunter level that grants the next talent point. */
export function nextPointLevel(hunterLevel) {
  const lv = Math.max(1, Math.floor(Number(hunterLevel) || 1));
  return lv + 1;
}

export function blankSkills(classId = null) {
  return { v: SKILLS_VERSION, classId: CLASSES[classId] ? classId : null, learned: {}, trained: {}, equipped: emptySkillSlots(), attrs: {}, weapons: {} };
}

/** Points spent in one path's talents. */
export function pathPoints(skills, pathId) {
  let n = 0;
  for (const [id, rank] of Object.entries(skills?.learned || {})) {
    const s = SKILLS[id];
    if (s && s.pathId === pathId) n += (rank | 0) * (s.cost || 1);
  }
  return n;
}

/** All talent points spent: talents, capstones, attributes and weapon masteries. */
export function talentSpent(skills, classId = skills?.classId) {
  let n = 0;
  for (const [id, rank] of Object.entries(skills?.learned || {})) if (SKILLS[id]?.classId === classId) n += (rank | 0) * (SKILLS[id].cost || 1);
  const cls = CLASSES[classId];
  for (const def of cls?.attributes || []) n += Math.min(def.max, skills?.attrs?.[def.id] | 0);
  for (const def of cls?.weapons || []) n += Math.min(def.max, skills?.weapons?.[def.id] | 0);
  return n;
}

/** Whether the talent's tier is open given the points already spent in its path (not counting itself). */
export function tierOpen(skills, id) {
  const s = SKILLS[id];
  if (!s || s.source === 'trainer') return false;
  const own = (skills?.learned?.[id] | 0) * (s.cost || 1);
  return pathPoints(skills, s.pathId) - own >= (TIER_POINTS[s.tier] ?? 99);
}

/** True when the hunter holds a skill: trained, or a talent with at least one rank. */
export function holdsSkill(skills, id) {
  return !!(skills?.trained?.[id] || (skills?.learned?.[id] | 0) > 0);
}

export function normalizeSkillState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const classId = CLASSES[src.classId] ? src.classId : null;
  const out = blankSkills(classId);
  if (!classId || src.v !== SKILLS_VERSION) return out;
  const cls = CLASSES[classId];
  const trainer = new Set(cls.trainer.map((s) => s.id));
  if (src.trained && typeof src.trained === 'object') for (const id of Object.keys(src.trained)) if (src.trained[id] && trainer.has(id)) out.trained[id] = true;
  // Talents count only while their tier stays open: walk each path tier by tier.
  if (src.learned && typeof src.learned === 'object') {
    for (const path of cls.paths) {
      const talents = path.skills.slice().sort((a, b) => a.tier - b.tier);
      for (const t of talents) {
        const want = Math.min(t.max || 1, src.learned[t.id] === true ? 1 : src.learned[t.id] | 0);
        if (want < 1) continue;
        if (pathPoints(out, path.id) < (TIER_POINTS[t.tier] ?? 99)) continue;
        out.learned[t.id] = want;
      }
    }
  }
  for (const def of cls.attributes || []) {
    const n = src.attrs?.[def.id] | 0;
    if (n > 0) out.attrs[def.id] = Math.min(def.max, n);
  }
  for (const def of cls.weapons || []) {
    const n = src.weapons?.[def.id] | 0;
    if (n > 0) out.weapons[def.id] = Math.min(def.max, n);
  }
  const used = new Set();
  if (Array.isArray(src.equipped)) {
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      const id = src.equipped[i];
      const sk = SKILLS[id];
      if (!sk || sk.kind === 'passive' || used.has(id) || !holdsSkill(out, id)) continue;
      used.add(id);
      out.equipped[i] = id;
    }
  }
  return out;
}

/** Drops talents (latest tiers first) until no more than `earned` points are spent. Trainer skills are kept. */
export function clampTalents(skills, earned) {
  const out = normalizeSkillState(skills);
  if (!out.classId) return out;
  const order = Object.keys(out.learned).sort((a, b) => SKILLS[b].tier - SKILLS[a].tier);
  while (talentSpent(out) > earned && order.length) delete out.learned[order.shift()];
  for (const key of ['attrs', 'weapons']) {
    for (const id of Object.keys(out[key])) {
      while (talentSpent(out) > earned && out[key][id] > 0) out[key][id]--;
      if (!out[key][id]) delete out[key][id];
    }
  }
  return normalizeSkillState(out);
}
