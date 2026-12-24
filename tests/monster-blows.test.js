import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blowIn, kitOf, THROWERS } from '../src/entities/blow.js';
import { DEFS } from '../src/entities/monsters.js';
import { joints, near, screen } from './support/monsterScreen.js';

/**
 * Every monster's ordinary attacks as a hunter's screen plays them (src/entities/blow.js, strikeFx.js): the body moves,
 * something shows where the blow lands, two screens show the same, and nothing is left over.
 */

const TYPES = Object.keys(DEFS).filter((t) => t !== 'chicken');
const DT = 1 / 30;

/** One attack on screen `s`, from the idle before it to the idle after it. */
function play(s, type, attack) {
  const m = s.m;
  const shots = [];
  s.game.spawnProjectile = (o) => shots.push(o);
  s.log.length = 0;
  let T = s.T ?? 5000;
  let moved = 0;
  let still = null;
  const run = (secs) => {
    for (let t = 0; t < secs - 1e-6; t += DT) {
      T += DT;
      s.frame(T, DT);
      if (m.strikeFailed) throw m.strikeFailed;
      const now = joints(m);
      assert.ok(now.every(Number.isFinite), `${type}.${attack}: every joint is somewhere`);
      if (still) moved = Math.max(moved, ...now.map((v, i) => Math.abs(v - still[i]) || 0));
    }
  };
  s.tell(T, { state: 'idle' });
  run(0.3);
  still = joints(m);
  const [windup, strike] = attack === 'attack' ? ['windup', 'attack'] : [`${attack}wind`, attack];
  const b = blowIn(type, windup);
  assert.ok(b, `${type}.${attack} is a blow`);
  const aim = [0, 0.9, 6];
  s.tell(T, { state: windup, aim });
  run(b.wind);
  const before = s.log.length;
  s.tell(T, { state: strike, aim });
  run(b.strike);
  const landed = s.log.length - before;
  s.tell(T, { state: 'recover' });
  run(b.rest);
  s.tell(T, { state: 'idle' });
  run(1.2);
  assert.equal(m.blow, null, `${type}.${attack} is over`);
  assert.ok(Math.abs(m.model.root.position.z) < 0.02, `${type}.${attack}: it stands where it stood`);
  s.T = T;
  return { log: [...s.log], moved, landed, shots };
}

for (const type of TYPES) {
  test(`${type}: its attacks move it, show where they land, and are the same on two screens`, () => {
    const kit = kitOf(type);
    const [one, two] = [screen(type, 7), screen(type, 99)];
    for (const attack of kit.length ? kit : ['attack']) {
      const [a, b] = [play(one, type, attack), play(two, type, attack)];
      assert.ok(a.moved > 0.15, `${type}.${attack} moves (${a.moved})`);
      assert.ok(a.landed > 0, `${type}.${attack}: something shows as it lands`);
      if (THROWERS.has(type) && attack === 'attack') assert.equal(a.shots.length, 1, `${type} lets one go`);
      // The ribbon is asked for on every frame the weapon is quick enough: that it is there is all that is compared.
      const [seen, other] = [a, b].map((x) => x.log.filter(([k]) => k !== 'ribbon'));
      assert.equal(a.log.length > seen.length, b.log.length > other.length, `${type}.${attack}: a ribbon`);
      assert.deepEqual(seen.map(([k]) => k), other.map(([k]) => k), `${type}.${attack}`);
      seen.forEach(([k, args], i) => near(args, other[i][1], `${type}.${attack} ${k} (${i})`));
    }
  });
}
