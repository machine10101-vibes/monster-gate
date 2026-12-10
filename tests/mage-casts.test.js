import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASSES, SKILLS } from '../src/data/skills.js';
import { SKILL_POSES, skillPose, samplePose } from '../src/entities/skillPoses.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const mage = CLASSES.mage || Object.values(CLASSES).find((c) => c.id === 'mage');
const ACTIVE = [...mage.trainer, ...mage.paths.flatMap((p) => p.skills)].filter((s) => s.kind !== 'passive').map((s) => s.id);
const BOLTS = ['fireball', 'frostbolt', 'spark', 'arcanemissiles'];

function body(file, name) {
  const text = src(file);
  const start = text.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  return text.slice(start, text.indexOf('\nfunction ', start + 1));
}

test('every active mage skill has its own animation for a wand hand and for a war staff', () => {
  assert.equal(ACTIVE.length, 17);
  const seen = new Map();
  for (const id of ACTIVE) {
    const pose = SKILL_POSES[id];
    assert.ok(pose?.keys?.length >= 3, `${id} has a timeline`);
    assert.ok(pose.staff?.keys?.length >= 3, `${id} has a staff timeline`);
    assert.ok(!seen.has(pose), `${id} borrows the animation of ${seen.get(pose)}`);
    seen.set(pose, id);
    assert.equal(skillPose(id, 'budgestaff'), pose.staff, `${id} with a staff`);
    assert.equal(skillPose(id, 'budgewand'), pose, `${id} with a wand`);
    assert.equal(skillPose(id, null), pose, `${id} bare-handed`);
  }
});

test('a staff cast keeps both hands on the staff and aims it; both timelines hand back cleanly', () => {
  for (const id of ACTIVE) {
    for (const [name, pose] of [['wand', SKILL_POSES[id]], ['staff', SKILL_POSES[id].staff]]) {
      assert.ok(pose.dur >= 0.4 && pose.dur <= 1.4, `${id} ${name} lasts ${pose.dur}s`);
      const times = pose.keys.map(([t]) => t);
      assert.equal(times[0], 0, `${id} ${name} starts at 0`);
      assert.equal(times.at(-1), 1, `${id} ${name} ends at 1`);
      assert.deepEqual(times, [...times].sort((a, b) => a - b), `${id} ${name} keys are in order`);
      const first = samplePose(pose, 0.05);
      assert.equal(first.w, 1);
      assert.ok(first.v.lv > 0, `${id} ${name} aims the focus from the start`);
      assert.equal(samplePose(pose, 1).w, 0, `${id} ${name} hands back to movement`);
      // A whole-body turn or a whirl of the staff ends where it began.
      const end = samplePose(pose, 1).v;
      for (const turn of ['spin', 'wy']) {
        const v = end[turn] || 0;
        assert.ok(Math.abs(v - Math.round(v / (Math.PI * 2)) * Math.PI * 2) < 1e-6, `${id} ${name} ${turn} ends on a whole turn`);
      }
    }
    assert.equal(samplePose(SKILL_POSES[id].staff, 0.1).v.two, 1, `${id} staff cast is two-handed`);
  }
});

test('bolt spells are level on the line of fire at the release', () => {
  const cast = src('src/systems/skillcast.js');
  const release = Number(/const RELEASE = ([\d.]+);/.exec(cast)[1]);
  for (const id of ['fireball', 'frostbolt']) {
    const wand = SKILL_POSES[id];
    const { v } = samplePose(wand, release / wand.dur);
    assert.ok(v.lv > 0.95 && Math.abs(v.wp) < 0.12 && Math.abs(v.wy || 0) < 0.3, `${id}: pitch ${v.wp.toFixed(2)} turn ${(v.wy || 0).toFixed(2)} at the release`);
    // A staff is not levelled out like a spear: its head is raised and pointed at the target as the bolt leaves it.
    const staff = SKILL_POSES[id].staff;
    const { v: s } = samplePose(staff, release / staff.dur);
    assert.ok(s.lv > 0.95 && s.wp < -0.3 && s.wp > -0.75 && Math.abs(s.wy || 0) < 0.3, `${id} staff: pitch ${s.wp.toFixed(2)} turn ${(s.wy || 0).toFixed(2)} at the release`);
  }
});

test('bolt spells leave the focus on the release beat, on every screen', () => {
  const names = { fireball: 'fireball', frostbolt: 'frostBolt', spark: 'spark', arcanemissiles: 'arcaneMissiles' };
  for (const id of BOLTS) {
    const fn = body('src/systems/skillcast.js', names[id]);
    assert.match(fn, /atRelease\(game, p, /, `${id} waits for the release`);
    assert.match(fn, /spellMuzzle\(p, /, `${id} leaves the staff head or wand tip`);
    assert.doesNotMatch(fn, /setTimeout/, `${id} runs on the world's clock`);
  }
  // Another hunter's stand-in knows what they hold, so their spells leave their focus too.
  const remote = src('src/net/remoteFx.js');
  assert.match(remote, /get heldKind\(\) \{ return remote\.body\?\.heldKind; \}/);
  assert.match(remote, /get heldTipZ\(\) \{ return remote\.body\?\.heldTipZ; \}/);
});

test('each skill that used to borrow an effect now has its own', () => {
  const fx = src('src/systems/skillfx.js');
  for (const name of ['arcanemissile', 'blink', 'skycall', 'inferno', 'blizzard', 'absolutezero']) assert.match(fx, new RegExp(`\\n  ${name}\\(game, p`), name);
  assert.match(fx, /arcanemissiles: \{ core:/, 'arcane missiles have their own look in flight');
  assert.match(body('src/systems/skillcast.js', 'blink'), /SKILLFX\.blink\(game, p, x0, y0, z0\)/);
  assert.match(body('src/systems/skillcast.js', 'absoluteZero'), /SKILLFX\.absolutezero\(/);
  assert.match(body('src/systems/skillcast.js', 'inferno'), /SKILLFX\.inferno\(/);
  assert.ok(SKILLS.arcanemissiles && SKILLS.blink);
});

test('the player reads the pose for what is held and lets it drive the weapon', () => {
  const player = src('src/entities/player.js');
  assert.doesNotMatch(player, /SKILL_POSES\[/, 'poses are looked up through skillPose');
  assert.match(player, /skillPose\(this\.castSkillId, this\.heldKind\)/);
  assert.match(player, /level = Math\.max\(level, \(cp\.lv \|\| 0\) \* cp\.w\)/);
  assert.match(player, /want = clamp\(\(cast\.two \|\| 0\) \* cast\.w, 0, 1\)/);
  assert.match(player, /const bookOut = /, 'a book beside a wand is carried up, not left hanging');
});

test('a bolt starts at the focus but stays on the line of fire and at a foe\'s height', async () => {
  const { spellMuzzle } = await import('../src/systems/skillfx.js');
  const hunter = (tip, heldKind = 'budgestaff') => ({
    pos: { x: 10, y: 2, z: 20 },
    facing: { x: 0, y: 0, z: 1 },
    heldKind,
    heldTipZ: 2,
    obj: { updateMatrixWorld() {} },
    model: { heldSlot: { localToWorld: (v) => v.set(...tip) } },
  });
  // Level on the line: the bolt leaves the head itself.
  let m = spellMuzzle(hunter([10, 3.2, 22]));
  assert.deepEqual([m.x, m.y, m.z].map((v) => +v.toFixed(2)), [10, 3.2, 22]);
  assert.ok(Math.abs(m.dx) < 1e-9 && Math.abs(m.dz - 1) < 1e-9);
  // Caught mid-sweep, 0.8 m to the side and high: pulled in to the line and down to a foe's height, and closing on the line.
  m = spellMuzzle(hunter([10.8, 3.9, 21.5]));
  assert.ok(Math.abs(m.x - 10) <= 0.25 + 1e-9, `starts ${Math.abs(m.x - 10).toFixed(2)} m off the line`);
  assert.ok(m.y - 2 <= 1.45 + 1e-9);
  const t = (26 - m.z) / m.dz;
  assert.ok(Math.abs(m.x + m.dx * t - 10) < 1e-6, 'on the line 6 m out');
  // Head behind the hunter (wind-up) or no focus in hand: the old chest point, straight down the facing.
  for (const p of [hunter([10, 3.5, 19.5]), hunter([10, 3.2, 22], 'coppergreatsword'), { ...hunter([10, 3.2, 22]), heldKind: null }]) {
    m = spellMuzzle(p, 0.6, 1.2);
    assert.deepEqual([m.x, m.y, m.z, m.dx, m.dz], [10, 3.2, 20.6, 0, 1]);
  }
});
