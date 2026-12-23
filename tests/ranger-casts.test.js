import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASSES } from '../src/data/skills.js';
import { SKILL_POSES, skillPose, samplePose } from '../src/entities/skillPoses.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ranger = CLASSES.ranger || Object.values(CLASSES).find((c) => c.id === 'ranger');
const ACTIVE = [...ranger.trainer, ...ranger.paths.flatMap((p) => p.skills)].filter((s) => s.kind !== 'passive').map((s) => s.id);
/** Skills that put an arrow in the air: drawn and loosed on the bow, squeezed off a crossbow. */
const SHOTS = { poisonvolley: 'poisonVolley', multishot: 'multiShot', aimedshot: 'aimedShot', plaguearrow: 'plagueArrow', snipe: 'snipe', heartseeker: 'heartseeker', rainofarrows: 'rainOfArrows' };

function body(file, name) {
  const text = src(file);
  const start = text.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  return text.slice(start, text.indexOf('\nfunction ', start + 1));
}

test('every active ranger skill has its own animation', () => {
  assert.equal(ACTIVE.length, 17);
  const seen = new Map();
  for (const id of ACTIVE) {
    const pose = SKILL_POSES[id];
    assert.ok(pose?.keys?.length >= 3, `${id} has a timeline`);
    assert.ok(!seen.has(pose), `${id} borrows the animation of ${seen.get(pose)}`);
    seen.set(pose, id);
    for (const p of [pose, pose.crossbow].filter(Boolean)) {
      assert.ok(p.dur >= 0.4 && p.dur <= 1.4, `${id} lasts ${p.dur}s`);
      const times = p.keys.map(([t]) => t);
      assert.equal(times[0], 0);
      assert.equal(times.at(-1), 1);
      assert.deepEqual(times, [...times].sort((a, b) => a - b), `${id} keys are in order`);
      assert.equal(samplePose(p, 1).w, 0, `${id} hands back to movement`);
    }
  }
});

test('a shot is drawn on the bow and loosed at the release; a crossbow is shouldered in both hands', () => {
  for (const id of Object.keys(SHOTS)) {
    const bow = SKILL_POSES[id];
    const xbow = bow.crossbow;
    assert.ok(xbow, `${id} has a crossbow timeline`);
    assert.equal(skillPose(id, 'budgebow'), bow);
    assert.equal(skillPose(id, 'budgeshortbow'), bow);
    assert.equal(skillPose(id, 'budgecrossbow'), xbow);
    assert.ok(bow.release >= 0.12 && bow.release <= 0.35, `${id} looses ${bow.release}s after the press`);
    assert.equal(xbow.release, bow.release, `${id} leaves both weapons on the same beat`);
    const u = bow.release / bow.dur;
    // Just before the release: bow arm on the line, string hand on the string at (or past) the anchor, arrow nocked.
    const drawn = samplePose(bow, u - 0.006).v;
    assert.ok(drawn.aim > 0.95 && drawn.dw > 0.95 && drawn.pull >= 0.85 && drawn.arw > 0.5, `${id} is at full draw: ${JSON.stringify(drawn)}`);
    // The draw grows from the nock to the anchor.
    assert.ok(samplePose(bow, 0).v.pull < 0.3 && samplePose(bow, 0).v.arw > 0.5, `${id} starts with the arrow nocked`);
    // At the release the string hand lets go and the arrow is gone from the string.
    const loosed = samplePose(bow, u + 0.001).v;
    assert.ok(loosed.pull < 0.05 && loosed.dw < 0.05 && loosed.arw < 0.5, `${id} lets go`);
    const held = samplePose(xbow, u).v;
    assert.ok(held.aim > 0.95 && held.two === 1, `${id} crossbow is shouldered in both hands at the trigger`);
    assert.ok(samplePose(xbow, u + 0.05).v.wp < held.wp - 0.15, `${id} crossbow kicks`);
    // The rest state puts everything back.
    const end = samplePose(bow, 1).v;
    assert.ok(!end.aim && !end.dw && !end.pull && !end.arw && !end.wp && !end.wr, `${id} ends at rest`);
  }
  // Flat shots are level at the release; the rain goes up over the top.
  for (const id of Object.keys(SHOTS)) {
    const wp = samplePose(SKILL_POSES[id], SKILL_POSES[id].release / SKILL_POSES[id].dur - 0.006).v.wp || 0;
    if (id === 'rainofarrows') assert.ok(wp < -0.8, 'the rain is shot skyward');
    else assert.ok(Math.abs(wp) < 0.05, `${id} is level at the release`);
  }
});

test('skills that are not shots leave the bow arm alone and work with the free hand', () => {
  for (const id of ['callwolf', 'packtactics', 'markedprey', 'toxiccloud', 'venomburst', 'blightstorm']) {
    const pose = SKILL_POSES[id];
    assert.ok(pose.keys.some(([, k]) => 'armL' in k), `${id} uses the left hand`);
    for (const [, k] of pose.keys) assert.ok(!('armR' in k) || k.armR > -1.2, `${id} never throws the bow arm up`);
    assert.equal(samplePose(pose, 0.2).v.aim, undefined, `${id} is not a shot`);
  }
});

test('arrows wait for the release and leave the bow, on every screen', () => {
  for (const [id, name] of Object.entries(SHOTS)) {
    const fn = body('src/systems/skillcast.js', name);
    assert.match(fn, new RegExp(`atRelease\\(game, p, looseAt\\(p, '${id}'\\)`), `${id} waits for its release`);
    assert.doesNotMatch(fn, /setTimeout/, `${id} runs on the world's clock`);
    if (id !== 'rainofarrows') assert.match(fn, /arrowMuzzle\(p, |looseFan\(game, p, /, `${id} leaves the bow`);
  }
  assert.match(body('src/systems/skillcast.js', 'looseFan'), /arrowMuzzle\(p, /);
  assert.match(body('src/systems/skillcast.js', 'looseAt'), /skillPose\(id, p\.heldKind\)\?\.release/);
  // Aim bought by standing still is spent on the press, not lost to a step taken during the draw.
  for (const name of ['aimedShot', 'snipe']) {
    const fn = body('src/systems/skillcast.js', name);
    assert.ok(fn.indexOf('consumeAim(') < fn.indexOf('atRelease('), `${name} spends aim on the press`);
  }
});

test('each skill that used to borrow an effect now has its own', () => {
  const fx = src('src/systems/skillfx.js');
  for (const name of ['multishot', 'heartseeker', 'rainofarrows', 'disengage', 'venomburst', 'blightstorm', 'callofthewild', 'wildhunt']) {
    assert.match(fx, new RegExp(`\\n  ${name}\\(game, p`), `${name} effect`);
    assert.match(src('src/systems/skillcast.js'), new RegExp(`SKILLFX\\.${name}\\(game, p`), `${name} is played`);
  }
  assert.match(fx, /\n  multishot: \{ c1:/, 'multi-shot arrows have their own look in flight');
  assert.match(fx, /\n  heartseeker: \{ c1:/, 'the heartseeker has its own look in flight');
});

test('the player lets a keyed bow skill work the bow rig', () => {
  const player = src('src/entities/player.js');
  assert.match(player, /const shot = cast && cast\.aim !== undefined && \(fam === 'bow' \|\| fam === 'crossbow'\)/);
  assert.match(player, /this\.placeDrawHand\(bowK, bowStep, drawW\)/);
  assert.match(player, /this\.updateBowRig\(shot \|\| \(ranged \? k : null\), bowStep, drawW \* .*, dt\)/);
  assert.match(player, /if \(inAir && !castKeys\?\.land\)/, 'the backward spring plays its own animation in the air');
  for (const p of [SKILL_POSES.disengage, SKILL_POSES.disengage.crossbow]) assert.ok(p.land > 0.4 && p.land < 0.6, 'and is flown from take-off to landing');
});

test('an arrow starts at the arrow rest or the crossbow nose and flies down the aim', async () => {
  const { arrowMuzzle } = await import('../src/systems/skillfx.js');
  const asked = [];
  const hunter = (world, heldKind) => ({
    pos: { x: 10, y: 2, z: 20 },
    facing: { x: 0, y: 0, z: 1 },
    heldKind,
    heldTipZ: 0.8,
    obj: { updateMatrixWorld() {} },
    model: { heldSlot: { localToWorld: (v) => { asked.push([v.x, v.y, v.z].map((n) => +n.toFixed(3))); return v.set(...world); } } },
  });
  let m = arrowMuzzle(hunter([10.05, 3.3, 20.8], 'budgebow'));
  assert.deepEqual(asked.pop(), [0.03, 0.1, 0.14], 'a bow shoots from its arrow rest');
  assert.deepEqual([m.x, m.y, m.z].map((v) => +v.toFixed(2)), [10.05, 3.3, 20.8]);
  assert.ok(Math.abs(m.dx) < 0.02 && m.dz > 0.99);
  m = arrowMuzzle(hunter([10, 3.3, 21], 'budgecrossbow'));
  assert.deepEqual(asked.pop(), [0, 0, 0.768], 'a crossbow shoots from its nose');
  // Bow swung skyward or behind, or no bow in hand: the chest point, straight down the facing.
  for (const p of [hunter([10, 4.6, 20.5], 'budgebow'), hunter([10, 3.2, 19.5], 'budgebow'), hunter([10, 3.2, 21], 'coppersword')]) {
    m = arrowMuzzle(p, 0.55, 1.2);
    assert.deepEqual([m.x, m.y, m.z, m.dx, m.dz], [10, 3.2, 20.55, 0, 1]);
  }
});
