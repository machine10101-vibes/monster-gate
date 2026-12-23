import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASSES } from '../src/data/skills.js';
import { SKILL_POSES, skillPose, samplePose } from '../src/entities/skillPoses.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const paladin = CLASSES.paladin || Object.values(CLASSES).find((c) => c.id === 'paladin');
const ACTIVE = [...paladin.trainer, ...paladin.paths.flatMap((p) => p.skills)].filter((s) => s.kind !== 'passive').map((s) => s.id);
/** Skills whose bolt, hammer or blow waits for a beat keyed in the animation. */
const TIMED = { smite: 'smite', crusader: 'crusader', judgment: 'judgment', avengershield: 'avengerShield', hammerofjustice: 'hammerOfJustice', hammerofwrath: 'hammerOfWrath', lightbringer: 'lightbringer' };

function body(file, name) {
  const text = src(file);
  const start = text.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  return text.slice(start, text.indexOf('\nfunction ', start + 1));
}

test('every active paladin skill has its own animation, one-handed and with a two-hander', () => {
  assert.equal(ACTIVE.length, 17);
  const seen = new Map();
  for (const id of ACTIVE) {
    const pose = SKILL_POSES[id];
    assert.ok(pose?.keys?.length >= 3, `${id} has a timeline`);
    assert.ok(!seen.has(pose), `${id} borrows the animation of ${seen.get(pose)}`);
    seen.set(pose, id);
    assert.equal(skillPose(id, 'ironsword'), pose, `${id} with a sword and shield`);
    assert.equal(skillPose(id, null), pose, `${id} bare-handed`);
    for (const p of [pose, pose.heavy].filter(Boolean)) {
      assert.ok(p.dur >= 0.4 && p.dur <= 1.4, `${id} lasts ${p.dur}s`);
      const times = p.keys.map(([t]) => t);
      assert.equal(times[0], 0);
      assert.equal(times.at(-1), 1);
      assert.deepEqual(times, [...times].sort((a, b) => a - b), `${id} keys are in order`);
      assert.equal(samplePose(p, 1).w, 0, `${id} hands back to movement`);
      const end = samplePose(p, 1).v;
      for (const k of ['lv', 'wp', 'wr', 'hop']) assert.ok(!end[k], `${id} ends with ${k} at rest`);
      for (const turn of ['spin', 'wy']) {
        const v = end[turn] || 0;
        assert.ok(Math.abs(v - Math.round(v / (Math.PI * 2)) * Math.PI * 2) < 1e-6, `${id} ${turn} ends on a whole turn`);
      }
    }
    if (id === 'avengershield') continue;
    assert.ok(pose.heavy, `${id} has a two-hander timeline`);
    assert.equal(skillPose(id, 'coppergreatsword'), pose.heavy, `${id} with a greatsword`);
    // Staffs and bows keep their own handling: the two-hander timeline is for swords, axes and hammers.
    assert.equal(skillPose(id, 'budgebow'), pose);
    if (id !== 'divineascension') assert.equal(samplePose(pose.heavy, 0.1).v.two, 1, `${id} keeps both hands on a two-hander`);
    assert.ok(!samplePose(pose, 0.1).v.two, `${id} leaves the shield arm free one-handed`);
  }
});

test('bolts and hammers leave a levelled weapon; great blows land with the body', () => {
  for (const id of ['smite', 'hammerofjustice', 'hammerofwrath']) {
    for (const pose of [SKILL_POSES[id], SKILL_POSES[id].heavy]) {
      assert.ok(pose.release >= 0.08 && pose.release <= 0.25, `${id} releases at ${pose.release}s`);
      const { v } = samplePose(pose, pose.release / pose.dur);
      assert.ok(v.lv > 0.9 && Math.abs(v.wp) < 0.2 && Math.abs(v.wy || 0) < 0.35, `${id}: weapon level on the line at the release (${JSON.stringify([v.lv, v.wp, v.wy])})`);
    }
  }
  for (const id of ['crusader', 'judgment', 'lightbringer']) {
    const pose = SKILL_POSES[id];
    assert.equal(pose.heavy.release, pose.release, `${id} lands on the same beat with either weapon`);
    // Before the beat the weapon arm is wound up high; at it the body is driven forward into the blow.
    const before = samplePose(pose, 0).v;
    const at = samplePose(pose, pose.release / pose.dur + 0.03).v;
    const top = Math.min(...[0, 0.2, 0.4, 0.6, 0.8].map((k) => samplePose(pose, (pose.release / pose.dur) * k).v.armR));
    assert.ok(top < -2.5, `${id} winds up overhead`);
    assert.ok(at.armR > top + 1 && at.lean > 0.2, `${id} is through the blow at the beat`);
  }
});

test('timed skills wait for their beat on the world clock and start at the weapon', () => {
  for (const [id, name] of Object.entries(TIMED)) {
    const fn = body('src/systems/skillcast.js', name);
    assert.match(fn, new RegExp(`atRelease\\(game, p, looseAt\\(p, '${id}'\\)`), `${id} waits for its beat`);
    assert.doesNotMatch(fn, /setTimeout/, `${id} runs on the world's clock`);
    assert.ok(SKILL_POSES[id].release > 0, `${id} has a keyed beat`);
  }
  for (const name of ['smite', 'hammerOfJustice', 'hammerOfWrath']) assert.match(body('src/systems/skillcast.js', name), /weaponMuzzle\(p, /, `${name} leaves the weapon`);
});

test('each skill that used to borrow an effect now has its own, and hammers are hammers', () => {
  const fx = src('src/systems/skillfx.js');
  const cast = src('src/systems/skillcast.js');
  for (const name of ['hammerthrow', 'holynova', 'retribution', 'blessingofmight', 'divineascension', 'lightbringer', 'guardianoflight']) {
    assert.match(fx, new RegExp(`\\n  ${name}\\(game, p`), `${name} effect`);
    assert.match(cast, new RegExp(`SKILLFX\\.${name}\\(game, p`), `${name} is played`);
  }
  assert.match(fx, /\n  hammerofjustice: \{[^}]*hammer: 1 \}/);
  assert.match(fx, /\n  hammerofwrath: \{[^}]*hammer: 1\.45 \}/);
  assert.match(fx, /if \(st\.hammer\) \{/);
  assert.match(fx, /case 'hammerofwrath':/);
});

test('a cast can keep both hands on a two-hander', () => {
  const player = src('src/entities/player.js');
  assert.match(player, /cast && \(fam === 'staff' \|\| fam === 'heavy' \|\| fam === 'scythe'\)/);
});

test('a bolt starts at the weapon point and flies down the aim', async () => {
  const { weaponMuzzle } = await import('../src/systems/skillfx.js');
  const hunter = (world, heldKind = 'ironsword') => ({
    pos: { x: 10, y: 2, z: 20 },
    facing: { x: 0, y: 0, z: 1 },
    heldKind,
    heldTipZ: 1,
    obj: { updateMatrixWorld() {} },
    model: { heldSlot: { localToWorld: (v) => v.set(...world) } },
  });
  let m = weaponMuzzle(hunter([10.1, 3.3, 21.4]));
  assert.deepEqual([m.x, m.y, m.z].map((v) => +v.toFixed(2)), [10.1, 3.3, 21.4]);
  assert.ok(Math.abs(m.dx) < 0.03 && m.dz > 0.99);
  // Weapon still overhead or behind, or nothing in hand: the chest point, straight down the facing.
  for (const p of [hunter([10, 4.8, 20.4]), hunter([10, 3.2, 19.4]), hunter([10, 3.2, 21], null)]) {
    m = weaponMuzzle(p, 0.6, 1.25);
    assert.deepEqual([m.x, m.y, m.z, m.dx, m.dz], [10, 3.25, 20.6, 0, 1]);
  }
});
