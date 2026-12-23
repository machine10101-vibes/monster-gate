import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, SKILLS } from '../src/data/skills.js';
import { ICON_IDS, ICON_SIZE, paintSkillArt } from '../src/ui/skillIcons.js';
import { SKILL_POSES, skillPose, samplePose } from '../src/entities/skillPoses.js';

const rogue = CLASSES.rogue;
const TRAINER = rogue.trainer.map((s) => s.id);
const TALENTS = rogue.paths.flatMap((p) => p.skills.map((s) => s.id));
const ALL = [...TRAINER, ...TALENTS];
const ACTIVE = ALL.filter((id) => SKILLS[id].kind !== 'passive');
const TAU = Math.PI * 2;

/**
 * Paint a skill onto a canvas that only writes down what it is asked to draw: every call with its numbers rounded,
 * and the colours of every gradient. The first gradient of a painting is its backdrop.
 */
function paint(skill) {
  const log = [];
  const gradients = [];
  const gradient = () => {
    const stops = [];
    gradients.push(stops);
    return { addColorStop: (at, colour) => stops.push(colour) };
  };
  const ctx = new Proxy({}, {
    get(target, name) {
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return gradient;
      if (name in target) return target[name];
      return (...args) => {
        log.push([name, ...args.map((a) => (typeof a === 'number' ? Math.round(a * 100) / 100 : typeof a))]);
      };
    },
    set(target, name, value) {
      target[name] = value;
      return true;
    },
  });
  const canvas = { style: {}, getContext: () => ctx };
  const painted = paintSkillArt(canvas, skill);
  return { painted, canvas, log, backdrop: gradients[0], marks: log.filter(([name]) => name === 'fill' || name === 'stroke').length };
}

/** What is drawn on top of the backdrop, as text: two skills with the same art have the same text. */
const artOf = (skill) => JSON.stringify(paint({ ...skill, pathId: null, look: undefined }).log);

test('the Rogue has 14 trainer skills and 27 talents, 17 of them cast', () => {
  assert.equal(TRAINER.length, 14);
  assert.equal(TALENTS.length, 27);
  assert.equal(new Set(ALL).size, 41);
  assert.equal(ACTIVE.length, 17);
  assert.deepEqual(rogue.paths.map((p) => p.id), ['assassin', 'swiftblade', 'shadow']);
});

test('every Rogue skill has a painted icon of its own, not one borrowed through its look', () => {
  for (const id of ALL) {
    assert.ok(ICON_IDS.includes(id), `${id} has an icon`);
    const { painted, canvas, log, marks } = paint({ ...SKILLS[id], look: undefined });
    assert.equal(painted, true, `${id} paints without a look`);
    assert.deepEqual([canvas.width, canvas.height], [ICON_SIZE, ICON_SIZE], `${id} is painted at the icon size`);
    // The backdrop and the vignette are one fill and two strokes; the rest is the skill's own art.
    assert.ok(marks >= 8, `${id} draws a composition (${marks} marks)`);
    for (const [name, ...args] of log) for (const a of args) assert.ok(typeof a !== 'number' || Number.isFinite(a), `${id}: ${name} is given a real number`);
  }
});

test('no two icons are the same painting, among the Rogue\'s or against any other class', () => {
  const seen = new Map();
  for (const id of ICON_IDS) {
    const art = artOf(SKILLS[id] || { id });
    assert.ok(!seen.has(art), `${id} is painted the same as ${seen.get(art)}`);
    seen.set(art, id);
  }
  assert.equal(seen.size, ICON_IDS.length);
});

test('each talent path has its own backdrop; trainer skills sit on the slate every class uses', () => {
  const backdropOf = (id) => paint(SKILLS[id]).backdrop.join(' ');
  const slate = backdropOf(CLASSES.warrior.trainer[0].id);
  for (const id of TRAINER) assert.equal(backdropOf(id), slate, `${id} is on the trainer slate`);
  const byPath = rogue.paths.map((path) => {
    const tones = new Set(path.skills.map((s) => backdropOf(s.id)));
    assert.equal(tones.size, 1, `${path.id} talents share one backdrop`);
    return [...tones][0];
  });
  assert.equal(new Set([...byPath, slate]).size, 4, 'assassin, swiftblade, shadow and the slate are four backdrops');
  const others = Object.values(CLASSES).filter((c) => c.id !== 'rogue').flatMap((c) => c.paths.map((p) => backdropOf(p.skills[0].id)));
  for (const tone of byPath) assert.ok(!others.includes(tone), 'no other class has this backdrop');
});

/** Seconds the cast each pose replaced used to last (the animation of the skill named in `look`). */
const REPLACES = {
  stealth: 0.5, sinisterstrike: 0.72, gouge: 0.62, ambush: 0.72, evasion: 0.85, kidneyshot: 0.62, shadowstep: 0.5, fanofknives: 0.62,
  cripplingpoison: 0.7, sprint: 0.95, eviscerate: 0.72, smokebomb: 0.72, bladeflurry: 0.95, vanish: 0.5, deathmark: 0.72, thousandcuts: 0.8, shadowdance: 0.5,
};

test('every Rogue skill that is cast has its own animation, the same in either one-handed grip', () => {
  assert.deepEqual(Object.keys(REPLACES).sort(), [...ACTIVE].sort());
  const owners = new Map();
  for (const [id, pose] of Object.entries(SKILL_POSES)) owners.set(pose, [...(owners.get(pose) || []), id]);
  for (const id of ACTIVE) {
    const pose = SKILL_POSES[id];
    assert.ok(pose?.keys?.length >= 4, `${id} has a timeline`);
    assert.deepEqual(owners.get(pose), [id], `${id} shares its animation with ${owners.get(pose)}`);
    const look = SKILLS[id].look;
    if (look) assert.notEqual(pose, SKILL_POSES[look[0]], `${id} no longer borrows ${look[0]}`);
    // One timeline: a dagger, a one-handed sword, a mace or an empty hand all play it, and so does anything else.
    assert.ok(!pose.heavy && !pose.staff && !pose.crossbow && !pose.cycle, `${id} has one timeline`);
    for (const held of ['irondagger', 'footpaddagger', 'budgedagger', 'ironsword', 'ironhammer', 'coppergreatsword', null]) assert.equal(skillPose(id, held), pose, `${id} holding ${held}`);
    assert.ok(pose.dur >= 0.4 && pose.dur <= 1.0, `${id} lasts ${pose.dur}s`);
    assert.ok(Math.abs(pose.dur - REPLACES[id]) <= 0.25, `${id} lasts about as long as the cast it replaces (${pose.dur}s for ${REPLACES[id]}s)`);
    const times = pose.keys.map(([t]) => t);
    assert.equal(times[0], 0);
    assert.equal(times.at(-1), 1);
    assert.deepEqual(times, [...times].sort((a, b) => a - b), `${id} keys are in order`);
    assert.equal(new Set(times).size, times.length, `${id} has one key at a time`);
    assert.ok(times.at(-2) <= 0.78, `${id} is done before it hands back`);
  }
});

test('a Rogue pose is real numbers all the way through and puts everything back', () => {
  for (const id of ACTIVE) {
    const pose = SKILL_POSES[id];
    const channels = new Set(pose.keys.flatMap(([, k]) => Object.keys(k)));
    for (let i = 0; i <= 120; i++) {
      const { v, w } = samplePose(pose, i / 120);
      assert.ok(w >= 0 && w <= 1, `${id} weight at ${i}/120`);
      for (const ch of channels) assert.ok(Number.isFinite(v[ch]), `${id} ${ch} at ${i}/120 is ${v[ch]}`);
      assert.ok(!v.two, `${id} never takes the weapon in both hands`);
    }
    assert.equal(samplePose(pose, 0.5).w, 1, `${id} plays at full weight`);
    assert.equal(samplePose(pose, 1).w, 0, `${id} hands back to movement`);
    const end = samplePose(pose, 1).v;
    for (const k of ['lv', 'wp', 'wr', 'hop', 'tilt', 'armRz', 'armLz', 'headYaw']) assert.ok(!end[k], `${id} ends with ${k} at rest`);
    for (const turn of ['spin', 'wy']) {
      const v = end[turn] || 0;
      assert.ok(Math.abs(v - Math.round(v / TAU) * TAU) < 1e-6, `${id} ${turn} ends on a whole turn`);
    }
  }
});

/** The pose `seconds` after the press. */
const at = (id, seconds) => samplePose(SKILL_POSES[id], seconds / SKILL_POSES[id].dur).v;

test('blows are through by the time the hit is dealt: about a tenth of a second after the press', () => {
  // Sinister Strike: cocked at the hip, then the arm straight out with the point on the line.
  assert.ok(at('sinisterstrike', 0).armR > -0.2 && at('sinisterstrike', 0).eR > 1.2, 'the stab starts cocked');
  let v = at('sinisterstrike', 0.1);
  assert.ok(v.armR < -1.4 && v.eR < 0.15 && v.lv > 0.9 && Math.abs(v.wp) < 0.1 && v.lean > 0.25 && v.legR < -0.4, `stab: ${JSON.stringify(v)}`);
  // Gouge: the off hand at eye height, the weapon held back.
  v = at('gouge', 0.09);
  assert.ok(v.armL < -1.7 && v.eL < 0.3 && v.oL === 1 && v.armR > -0.3, `gouge: ${JSON.stringify(v)}`);
  assert.ok(at('gouge', 0).armLz < -0.4 && at('gouge', 0.22).armLz > 0.6, 'the rake crosses the face');
  // Ambush: reversed overhead, then down with the body behind it.
  assert.ok(at('ambush', 0).armR < -2.6 && at('ambush', 0).wp > 0.5, 'the plunge starts overhead, point down');
  v = at('ambush', 0.11);
  assert.ok(v.armR > -1 && v.lean > 0.45 && v.wp > 1.2 && v.crouch > 0.15, `ambush: ${JSON.stringify(v)}`);
  // Kidney Shot: low, the elbow bent, hooked in from the right.
  v = at('kidneyshot', 0.1);
  assert.ok(v.armR > -1.2 && v.armR < -0.7 && v.eR > 1 && v.armRz < -0.3 && v.crouch > 0.2 && v.wy < -0.6, `kidney shot: ${JSON.stringify(v)}`);
  assert.ok(at('kidneyshot', 0).armRz > 0.5, 'the hook starts wide');
  // Eviscerate: from low across the body to high on the far side.
  assert.ok(at('eviscerate', 0).armR > -0.6 && at('eviscerate', 0).wp > 0.4 && at('eviscerate', 0).crouch > 0.2, 'the rip starts low');
  v = at('eviscerate', 0.11);
  assert.ok(v.armR < -2.3 && v.wp < -0.9 && v.lean < 0 && v.crouch < 0.06, `eviscerate: ${JSON.stringify(v)}`);
  // Fan of Knives: both arms thrown wide as the knives leave, one whole turn.
  v = at('fanofknives', 0.1);
  assert.ok(v.armRz > 1 && v.armLz < -1 && v.eR < 0.2 && v.eL < 0.2, `fan of knives: ${JSON.stringify(v)}`);
  assert.equal(samplePose(SKILL_POSES.fanofknives, 1).v.spin, TAU);
});

test('Death Mark points, then plunges on its keyed beat', () => {
  const pose = SKILL_POSES.deathmark;
  assert.ok(pose.release >= 0.13 && pose.release <= 0.2, `the plunge lands ${pose.release}s after the press`);
  const point = at('deathmark', 0.03);
  assert.ok(point.lv === 1 && Math.abs(point.wp) < 0.05 && point.armR < -1.5 && point.eR < 0.1, `the blade is levelled at the foe: ${JSON.stringify(point)}`);
  assert.ok(at('deathmark', 0.117).armR < -2.6, 'the blade goes up');
  const land = at('deathmark', pose.release + 0.005);
  assert.ok(land.armR > -1 && land.wp > 1.2 && land.lean > 0.45, `the blade is down at the beat: ${JSON.stringify(land)}`);
  for (const id of ACTIVE) if (id !== 'deathmark') assert.equal(SKILL_POSES[id].release, undefined, `${id} lands on the press`);
});

test('the tricks read as what they are', () => {
  // Stealth and Vanish end low; Vanish sweeps the cloak arm across first.
  assert.ok(at('stealth', 0.2).crouch > 0.27 && at('stealth', 0.2).armLz > 0.4 && at('stealth', 0.2).armR > 0, 'stealth crouches with the cloak drawn in');
  assert.ok(at('vanish', 0).armLz < -0.8 && at('vanish', 0.12).armLz > 0.7, 'vanish sweeps the cloak across');
  assert.ok(at('vanish', 0.3).crouch > 0.33 && at('vanish', 0.3).legL < -0.8, 'vanish drops to a knee');
  // Evasion sways to one side and back through to the other.
  assert.ok(at('evasion', 0.144).tilt > 0.35 && at('evasion', 0.368).tilt < -0.35, 'evasion sways both ways');
  // Shadowstep arrives low and lunges.
  assert.ok(at('shadowstep', 0).crouch > 0.3 && at('shadowstep', 0.18).armR < -1.2 && at('shadowstep', 0.18).legR < -0.6, 'shadowstep drops and lunges');
  // Crippling Poison: the blade lies across the cupped off hand, then is lifted.
  let v = at('cripplingpoison', 0);
  assert.ok(v.oL === 1 && v.wy < -1 && v.armRz < -0.4 && v.head > 0.2, `poison: ${JSON.stringify(v)}`);
  assert.ok(at('cripplingpoison', 0.3).armRz > 0.4 && at('cripplingpoison', 0.44).wp < -1, 'the blade is drawn across and lifted');
  // Sprint leans in and pumps the arms against each other.
  assert.ok(at('sprint', 0.16).lean > 0.4, 'sprint leans into the run');
  assert.ok(at('sprint', 0.16).armR > 0 && at('sprint', 0.16).armL < -1 && at('sprint', 0.36).armR < -1 && at('sprint', 0.36).armL > 0, 'sprint pumps the arms');
  // Smoke Bomb: let go low from the off hand.
  v = at('smokebomb', 0.108);
  assert.ok(at('smokebomb', 0).armL > 0.5 && v.armL < -0.5 && v.armL > -0.9 && v.oL === 1 && v.lean > 0.3, `smoke bomb: ${JSON.stringify(v)}`);
  // Blade Flurry: the blade crosses the body four times before the thrust.
  const sides = [0, 0.12, 0.24, 0.36, 0.48].map((u) => Math.sign(samplePose(SKILL_POSES.bladeflurry, u).v.wy));
  assert.deepEqual(sides, [1, -1, 1, -1, 1], 'blade flurry cuts forehand and backhand by turns');
  // A Thousand Cuts: one turn, the blade going high and low inside them.
  assert.equal(samplePose(SKILL_POSES.thousandcuts, 1).v.spin, TAU, 'one turn, as fast as feet can step round');
  const heights = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((u) => samplePose(SKILL_POSES.thousandcuts, u).v.armR < -1.5);
  assert.deepEqual(heights, [true, false, true, false, true, false, true], 'a thousand cuts go high and low');
  // Shadow Dance: one turn, sunk.
  assert.equal(samplePose(SKILL_POSES.shadowdance, 1).v.spin, TAU);
  assert.ok(samplePose(SKILL_POSES.shadowdance, 0.5).v.crouch > 0.28, 'shadow dance turns in a crouch');
});
