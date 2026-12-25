import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, CLASS_LIST, ROGUE_MASTERY_WTYPE, SKILLS, trainerGold } from '../src/data/skills.js';
import { CLASS_STARTER_ARMOR, CLASS_STARTER_WEAPON, GEAR, SETS, starterLook } from '../src/data/catalog.js';
import {
  BACKSTAB_MULT, ROGUE_HIT_ALLOWANCE, ROGUE_TIMERS, ROGUE_WTYPES, SURE_CRIT_MULT, backstabWeapon, isBehind, isHidden, rogueBlow,
} from '../src/systems/rogue.js';
import { castSkill, castSkillVisual, cooldownMul, resourceCost, rogueStrike, skillMods, updateSkillWorld, wtypeOf } from '../src/systems/skillcast.js';
import { BUFFS, applyAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { cleanHunterFx, hunterFxPoint } from '../src/net/hunterFx.js';
import { remoteFxGame } from '../src/net/remoteFx.js';
import { painterFor } from '../src/entities/armorSets.js';
import { METALS } from '../src/data/metals.js';
import { checkClientHit, hitCap } from '../server/damageCheck.js';
import { arenaBackstab } from '../server/pvp.js';
import { hiddenRogue } from '../server/world.js';
import { cleanLook } from '../server/protocol.js';
import { ENCHANTS } from '../src/data/enchanting.js';
import { armoredDamage, hunterLevel, strengthMultiplier } from '../src/data/combatStats.js';
import { skillPointsEarned } from '../src/data/talents.js';
import { Player } from '../src/entities/player.js';

const rogue = CLASSES.rogue;
const ACTIVES = [...rogue.trainer, ...rogue.paths.flatMap((p) => p.skills)].filter((s) => s.kind !== 'passive').map((s) => s.id);

/* ------------------------------ a small game to cast in ------------------------------ */

const NOOP = () => {};
/** Effects, sounds and the HUD: every call is taken and nothing is drawn. */
const quiet = (extra = {}) => new Proxy(extra, { get: (t, k) => (k in t ? t[k] : NOOP) });

function monster(x, z, yaw = 0, extra = {}) {
  return {
    x, y: 0, z, yaw, radius: 0.5, hp: 200, maxHp: 200, dead: false, stun: 0, slowT: 0, level: 1, hits: [], marks: [],
    afflict(kind, time, power) {
      this.marks.push([kind, time, power]);
      if (kind === 'stun') this.stun = time;
      if (kind === 'slow') this.slowT = time;
    },
    ...extra,
  };
}

function makeGame({ learned = {}, held = 'footpaddagger', weapons = {}, monsters = [] } = {}) {
  const item = GEAR.find((g) => g.id === held)?.item;
  assert.ok(item, `${held} is in the catalog`);
  const all = new Set([...ACTIVES, ...Object.keys(learned).filter((id) => learned[id])]);
  const p = {
    pos: { x: 0, y: 0, z: 0 }, yaw: 0, cds: {}, state: 'idle', dead: false,
    hp: 300, maxHp: 300, stamina: 500, maxStamina: 500, fury: 0, mana: 0, invuln: 0, fxSeq: 0,
    get facing() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; },
    playCast: NOOP,
    spend(n) { this.stamina -= n; },
    moveBy(dx, dz) { this.pos.x += dx; this.pos.z += dz; },
    heal: NOOP,
  };
  for (const key of ROGUE_TIMERS) p[key] = 0;
  const game = {
    player: p,
    monsters,
    items: [item],
    sel: 0,
    time: 0,
    vfx: quiet({ density: 1, n: (c) => c, trail: () => ({ add: NOOP, end: NOOP }), add: NOOP }),
    fx: quiet(),
    audio: quiet(),
    hud: quiet(),
    world: { heightAt: () => 0, canStep: () => true },
    scene: { add: NOOP, remove: NOOP },
    screenOf: () => [0, 0],
    shake: NOOP,
    progress: {
      classId: 'rogue',
      data: { skills: { learned, weapons } },
      hasSkill: (id) => all.has(id),
      weaponRank: (id) => weapons[id] || 0,
      attrRank: () => 0,
      level: () => 1,
      skillPoints: () => ({ spent: 0, total: 0, left: 0 }),
      gearBonus: { stamina: 0, spell: 0, melee: 0, ranged: 0, crit: 0, hp: 0, mana: 0 },
      wornEnchants: { all: [] },
    },
    sent: [],
    mmo: { sendSkillCast: NOOP, sendHunterFx(fx) { game.sent.push(fx); } },
    /** As Game.strikeMonster does for a blow that lands: the Rogue's rules, then the damage. */
    strikeMonster(m, dmg, dx, dz, knock, crit = false, kind = 'melee') {
      if (kind === 'melee') ({ dmg, crit } = rogueStrike(game, m, dmg, crit));
      m.hits.push({ dmg, crit, kind });
      m.hp -= dmg;
      return true;
    },
  };
  return game;
}

/* ------------------------------ the class as data ------------------------------ */

test('the Rogue is a whole class: 14 trainer skills, three paths of nine, attributes and three masteries', () => {
  assert.ok(CLASS_LIST.includes(rogue));
  assert.equal(rogue.resource, 'stamina');
  assert.equal(rogue.passive.id, 'backstab');
  assert.deepEqual(rogue.trainer.map((s) => s.level), [1, 2, 3, 5, 6, 8, 10, 12, 14, 16, 19, 22, 25, 28]);
  for (const s of rogue.trainer) assert.equal(s.gold, trainerGold(s.level), `${s.id} costs what its level costs`);
  assert.deepEqual(rogue.paths.map((p) => p.id), ['assassin', 'swiftblade', 'shadow'], 'damage, speed and stealth');
  for (const path of rogue.paths) {
    assert.equal(path.skills.length, 9, `${path.id} has nine talents`);
    assert.deepEqual(path.skills.map((s) => s.tier), [1, 1, 2, 2, 3, 3, 4, 4, 5]);
    const cap = path.skills.at(-1);
    assert.ok(cap.capstone && cap.kind !== 'passive', `${path.id} ends on a capstone to cast`);
  }
  for (const s of [...rogue.trainer, ...rogue.paths.flatMap((p) => p.skills)]) {
    assert.equal(SKILLS[s.id].classId, 'rogue', s.id);
    assert.ok(s.desc && !/—/.test(s.desc), `${s.id} is described`);
    if (s.look) assert.ok(SKILLS[s.look[0]], `${s.id} borrows a real skill's look`);
  }
  assert.deepEqual(rogue.weapons.map((w) => w.id), ['daggers', 'blades', 'maces']);
  assert.deepEqual(Object.values(ROGUE_MASTERY_WTYPE).sort(), [...ROGUE_WTYPES].sort());
});

test('a new Rogue is handed a dagger and a suit of dark leather', () => {
  const dagger = GEAR.find((g) => g.id === CLASS_STARTER_WEAPON.rogue);
  assert.ok(dagger?.starter && dagger.wtype === 'dagger' && dagger.item.style === 'swordshield', 'a one-handed starter dagger');
  assert.equal(CLASS_STARTER_ARMOR.rogue.length, 4);
  for (const id of CLASS_STARTER_ARMOR.rogue) {
    const g = GEAR.find((x) => x.id === id);
    assert.ok(g?.starter && g.set === 'footpad', id);
  }
  assert.deepEqual(starterLook('rogue'), { chest: 'footpad', arms: 'footpad', legs: 'footpad', boots: 'footpad' });
  assert.ok(painterFor('footpad'), 'the footpad set is drawn');
  const leather = SETS.filter((s) => s.tier === 'leather');
  assert.ok(leather.length > 10);
  // Every leather set suits a rogue but the Strider sets, which a leatherworker cuts for rangers.
  for (const s of leather) assert.match(s.role, s.id.endsWith('strider') ? /^Ranger$/ : /Rogue/, `${s.id} is ${s.role} armor`);
});

test('there is a dagger in every metal and from every monster line that has a one-handed hammer', () => {
  const daggers = GEAR.filter((g) => g.type === 'weapon' && g.wtype === 'dagger');
  assert.equal(METALS.length, 9);
  for (const metal of METALS) {
    const g = daggers.find((d) => d.id === `${metal.id}dagger`);
    assert.ok(g, `${metal.id} dagger`);
    const sword = GEAR.find((d) => d.id === `${metal.id}sword`);
    assert.ok(g.item.dmg < sword.item.dmg && g.item.dur < sword.item.dur, `${metal.id}: lighter and quicker than its sword`);
  }
  // A hammer a boss drops whole is not a line of forged gear, so it brings no dagger with it.
  const lines = new Set(GEAR.filter((g) => g.type === 'weapon' && g.wtype === 'hammer' && !g.metal && !g.starter && !g.found).map((g) => g.monster));
  assert.ok(lines.size >= 23);
  const withDagger = new Set(daggers.map((g) => g.monster));
  for (const m of lines) assert.ok(withDagger.has(m), `${m} has a dagger`);
  for (const g of daggers) {
    assert.equal(g.item.kind, 'melee');
    assert.equal(g.item.style, 'swordshield', `${g.id} is held in one hand`);
    assert.ok(g.item.dur <= 0.32 && g.item.reach <= 2.1, `${g.id} is quick and short`);
  }
});

/* ------------------------------ the rules ------------------------------ */

test('behind is the back third of a foe, whichever way it faces', () => {
  // A foe at the origin facing +z (yaw 0): behind it is -z.
  assert.equal(isBehind(0, 0, 0, 0, -2), true);
  assert.equal(isBehind(0, 0, 0, 0, 2), false, 'in front');
  assert.equal(isBehind(0, 0, 0, 2, 0), false, 'square on its flank');
  assert.equal(isBehind(0, 0, 0, 1.5, -1.5), true, 'behind its shoulder');
  // Facing +x (yaw 90°): behind it is -x.
  assert.equal(isBehind(5, 5, Math.PI / 2, 3, 5), true);
  assert.equal(isBehind(5, 5, Math.PI / 2, 7, 5), false);
  assert.equal(isBehind(0, 0, 0, 0, 0), false, 'standing inside it is not behind it');
});

test('a backstab doubles the blow, and the talents stack on it', () => {
  const none = () => false;
  assert.deepEqual(rogueBlow({}), { mult: 1, backstab: false, opener: false });
  assert.equal(rogueBlow({ behind: true, has: none }).mult, BACKSTAB_MULT);
  assert.equal(BACKSTAB_MULT, 2);
  assert.equal(rogueBlow({ hidden: true }).mult, 2, 'a blow from hiding is a backstab from any side');
  assert.equal(rogueBlow({ marked: true }).mult, 2, 'so is one onto a Death Mark');
  const has = (...ids) => (id) => ids.includes(id);
  assert.ok(Math.abs(rogueBlow({ behind: true, has: has('coldblood') }).mult - 2.4) < 1e-9);
  assert.equal(rogueBlow({ hidden: true, opening: true, has: has('premeditation') }).opener, true);
  assert.ok(Math.abs(rogueBlow({ hidden: true, opening: true, has: has('premeditation') }).mult - 2.6) < 1e-9);
  assert.equal(rogueBlow({ hidden: true, opening: false, has: has('premeditation') }).opener, false, 'only the first blow of a stealth');
  assert.ok(Math.abs(rogueBlow({ foe: { stunned: true }, has: has('opportunist') }).mult - 1.15) < 1e-9);
  assert.ok(Math.abs(rogueBlow({ foe: { low: true }, has: has('murderousintent') }).mult - 1.2) < 1e-9);
  assert.equal(rogueBlow({ foe: { stunned: true, low: true }, has: none }).mult, 1, 'not without the talents');
});

test('only daggers, one-handed swords and maces backstab', () => {
  assert.deepEqual(ROGUE_WTYPES, ['dagger', 'onesword', 'hammer']);
  for (const [id, yes] of [['irondagger', true], ['ironsword', true], ['irononehammer', true], ['irongreatsword', false], ['budgebow', false], ['ironpickaxe', false]]) {
    const g = GEAR.find((x) => x.id === id);
    assert.ok(g, id);
    assert.equal(backstabWeapon(wtypeOf(g.item)), yes, id);
  }
});

test('in the game a Rogue hits twice as hard from behind, and no other class does', () => {
  const back = monster(0, 2, 0); // faces +z, the hunter at the origin is behind it
  const front = monster(0, 2, Math.PI); // faces the hunter
  const game = makeGame({ monsters: [back, front] });
  assert.deepEqual(rogueStrike(game, back, 10, false), { dmg: 20, crit: false });
  assert.deepEqual(rogueStrike(game, front, 10, false), { dmg: 10, crit: false });
  assert.deepEqual(game.sent.map((f) => f.k), ['stab'], 'everyone nearby is told of the backstab that landed');
  assert.ok(cleanHunterFx(game.sent[0]), 'and the message passes the shared check');

  game.progress.classId = 'warrior';
  assert.deepEqual(rogueStrike(game, back, 10, false), { dmg: 10, crit: false });
  game.progress.classId = 'rogue';
  game.items[0] = GEAR.find((g) => g.id === 'irongreatsword').item;
  assert.deepEqual(rogueStrike(game, back, 10, false), { dmg: 10, crit: false }, 'not with a two-hander');

  // The hotbar on a potion: the blow still comes from the weapon the hunter has equipped.
  game.items[0] = { id: 'potion', kind: 'use' };
  game.progress.weaponItem = GEAR.find((g) => g.id === 'irondagger').item;
  assert.deepEqual(rogueStrike(game, back, 10, false), { dmg: 20, crit: false }, 'the equipped dagger backstabs');
  game.progress.weaponItem = GEAR.find((g) => g.id === 'irongreatsword').item;
  assert.deepEqual(rogueStrike(game, back, 10, false), { dmg: 10, crit: false }, 'an equipped two-hander does not');
});

test('stealth: hidden, a backstab from any side, and gone once the blow has landed', () => {
  const foe = monster(0, 2, Math.PI);
  const game = makeGame({ monsters: [foe] });
  const p = game.player;
  assert.equal(isHidden(p), false);
  assert.equal(castSkill(game, 'stealth'), true);
  assert.equal(p.stealthT, 6);
  assert.equal(isHidden(p), true);
  assert.ok(p.cds.stealth > 0);

  // A blow from the front, out of hiding: a backstab all the same, and it gives the hunter away.
  assert.equal(castSkill(game, 'sinisterstrike'), true);
  const hit = foe.hits.at(-1);
  const plain = SKILLS.sinisterstrike.power;
  assert.ok(hit.dmg >= plain * 2 * 0.95, `${hit.dmg} is a doubled ${plain}`);
  assert.equal(p.stealthBreak, true, 'seen once this frame\'s blows are counted');

  // Just struck by a foe: there is no slipping away under its nose.
  p.cds.stealth = 0;
  p.stealthT = 0;
  p.attackedBy = { x: 0, z: 0, t: 5.9 };
  assert.equal(castSkill(game, 'stealth'), false);
  p.attackedBy.t = 4;
  assert.equal(castSkill(game, 'stealth'), true);
});

test('Cloak of Shadows, Premeditation and Vanish change how a stealth plays', () => {
  const foe = monster(0, 2, Math.PI);
  const game = makeGame({ learned: { shadowcloak: 1, premeditation: 1 }, monsters: [foe] });
  const p = game.player;
  castSkill(game, 'stealth');
  assert.equal(p.stealthT, 9, 'three seconds longer');
  p.stamina = 100;
  const first = rogueStrike(game, foe, 10, false);
  assert.equal(first.dmg, 26, 'the opener: doubled, and 30% more');
  assert.equal(p.stamina, 110, 'and it pays 10 stamina back');
  const second = rogueStrike(game, foe, 10, false);
  assert.equal(second.dmg, 20, 'the next blow of the same frame is a backstab, but not an opener');
  assert.equal(p.stamina, 110);

  const g2 = makeGame({ monsters: [foe] });
  assert.equal(castSkill(g2, 'vanish'), true);
  assert.equal(g2.player.stealthT, 5);
  const blow = rogueStrike(g2, foe, 10, false);
  assert.equal(blow.crit, true, 'the next blow is a critical');
  assert.equal(blow.dmg, Math.round(10 * 2 * SURE_CRIT_MULT));
});

test('every Rogue skill casts, with its own effect, on the hunter\'s screen and on another\'s', () => {
  for (const id of ACTIVES) {
    const foes = [monster(0, 2, 0), monster(1.5, 2.5, 0, { hp: 30 })];
    const game = makeGame({ monsters: foes });
    assert.equal(castSkill(game, id), true, `${id} casts`);
    assert.ok(game.player.cds[id] > 0, `${id} goes on cooldown`);
    assert.ok(game.player.stamina < 500, `${id} costs stamina`);
    for (let i = 0; i < 20; i++) updateSkillWorld(game, 0.1);

    // The same cast, played for a hunter standing by: nothing is struck, paid for or moved.
    const watched = [monster(0, 2, 0)];
    const base = makeGame({ monsters: watched });
    const remote = { id: 'r1', x: 0, y: 0, z: 0, yaw: 0, look: { cls: 'rogue' }, model: null, obj: null, dead: false, heldKind: 'irondagger', talents: new Set(ACTIVES) };
    const g = remoteFxGame(base, remote);
    g.player.sync();
    assert.equal(castSkillVisual(g, id), true, `${id} plays for another hunter`);
    for (let i = 0; i < 20; i++) updateSkillWorld(g, 0.1);
    assert.equal(watched[0].hits.length, 0, `${id} seen from outside hurts nothing`);
    assert.equal(watched[0].marks.length, 0);
    assert.deepEqual(base.player.pos, { x: 0, y: 0, z: 0 });
  }
});

test('the blade skills do what they say', () => {
  // Gouge and Kidney Shot stun; Eviscerate finishes a stunned foe; Ambush is heavier from behind.
  const foe = monster(0, 2, Math.PI);
  let game = makeGame({ monsters: [foe] });
  castSkill(game, 'gouge');
  assert.equal(foe.stun, SKILLS.gouge.stun);
  castSkill(game, 'eviscerate');
  assert.equal(foe.hits.at(-1).crit, true, 'a stunned foe is cut open');
  assert.ok(foe.hits.at(-1).dmg >= Math.round(SKILLS.eviscerate.power * 1.8 * 0.9));

  const front = monster(0, 2, Math.PI);
  const back = monster(0, 2, 0);
  game = makeGame({ monsters: [front] });
  castSkill(game, 'ambush');
  const plain = front.hits.at(-1);
  game = makeGame({ monsters: [back] });
  castSkill(game, 'ambush');
  const prime = back.hits.at(-1);
  assert.equal(plain.crit, false);
  assert.equal(prime.crit, true);
  assert.ok(prime.dmg >= plain.dmg * 2.9, `from behind ${prime.dmg} against ${plain.dmg} from the front (half again, then the backstab)`);

  // Shadowstep comes out behind the nearest foe, facing its back.
  const far = monster(0, 6, Math.PI); // faces -z, so its back is at +z
  game = makeGame({ monsters: [far] });
  assert.equal(castSkill(game, 'shadowstep'), true);
  const p = game.player;
  assert.ok(isBehind(far.x, far.z, far.yaw, p.pos.x, p.pos.z), 'behind it');
  assert.ok(Math.hypot(p.pos.x - far.x, p.pos.z - far.z) < 2, 'and close');
  assert.ok(Math.cos(p.yaw) < -0.9, 'facing its back');
  assert.equal(castSkill(makeGame(), 'shadowstep'), false, 'with no foe near there is nowhere to step');

  // Death Mark: behind it, marked, and every blow on it a backstab even from the front.
  const prey = monster(0, 5, 0);
  game = makeGame({ monsters: [prey] });
  castSkill(game, 'deathmark');
  assert.ok(prey.marks.some(([k, t, amp]) => k === 'mark' && t === 8 && amp === 0.3));
  assert.equal(prey.hits.at(-1).crit, true);
  game.player.pos.x = 0;
  game.player.pos.z = 8; // round to its front
  assert.equal(rogueStrike(game, prey, 10, false).dmg, 20);
});

/** A hunter who moves as in the game (Player.moveBy) on ground of this shape, among these round trunks. */
function onGround(game, { height = () => 0, trunks = [] } = {}) {
  const p = game.player;
  Object.assign(game.world, {
    heightAt: height,
    canStep: (x, z, fromY) => height(x, z) - fromY <= 1.01,
    resolve(pos, r) {
      for (const c of trunks) {
        const d = Math.hypot(pos.x - c.x, pos.z - c.z) || 1e-6;
        if (d < r + c.r) {
          pos.x = c.x + ((pos.x - c.x) / d) * (r + c.r);
          pos.z = c.z + ((pos.z - c.z) / d) * (r + c.r);
        }
      }
    },
  });
  p.game = game;
  p.moveBy = Player.prototype.moveBy;
  p.pos.y = height(p.pos.x, p.pos.z);
  return game;
}

test('a step goes round a tree in the way and up a slope, and comes out behind a foe that faces the hunter', () => {
  for (const id of ['shadowstep', 'deathmark']) {
    for (const [what, ground] of [
      ['open ground', {}],
      ['a trunk dead ahead of the foe', { trunks: [{ x: 0, z: 6.6, r: 0.48 }] }],
      ['a trunk just off the line', { trunks: [{ x: 0.2, z: 6.6, r: 0.48 }] }],
      ['two trunks', { trunks: [{ x: 0, z: 4, r: 0.5 }, { x: -0.3, z: 6.4, r: 0.4 }] }],
      ['a stepped slope up', { height: (x, z) => Math.floor(Math.max(0, z) / 1.5) * 0.5 }],
    ]) {
      const foe = monster(0, 8, Math.PI); // faces the hunter
      const game = onGround(makeGame({ monsters: [foe] }), ground);
      const p = game.player;
      assert.equal(castSkill(game, id), true, `${id}, ${what}`);
      assert.ok(isBehind(foe.x, foe.z, foe.yaw, p.pos.x, p.pos.z), `${id}, ${what}: behind it (${p.pos.x.toFixed(2)}, ${p.pos.z.toFixed(2)})`);
      assert.ok(Math.hypot(p.pos.x - foe.x, p.pos.z - foe.z) < 2.2, `${id}, ${what}: and close`);
      assert.equal(p.pos.y, game.world.heightAt(p.pos.x, p.pos.z), `${id}, ${what}: on the ground`);
    }
  }
});

test('a foe up a cliff cannot be stepped to, and trying costs nothing', () => {
  for (const id of ['shadowstep', 'deathmark']) {
    // Far off, and right under it.
    for (const z of [8, 2]) {
      const foe = monster(0, z, 0);
      const game = onGround(makeGame({ monsters: [foe] }), { height: (x, zz) => (zz > 1.2 ? 3 : 0) });
      const p = game.player;
      assert.equal(castSkill(game, id), false, id);
      assert.deepEqual([p.pos.x, p.pos.y, p.pos.z, p.yaw], [0, 0, 0, 0], 'the hunter has not moved');
      assert.equal(p.stamina, 500);
      assert.ok(!(p.cds[id] > 0), 'nothing to wait for');
      assert.equal(foe.hits.length + foe.marks.length, 0);
      assert.ok(!p.deathMark);
    }
  }
  // Its back to a wall it can still be reached: the hunter comes out at its side.
  const foe = monster(0, 5, Math.PI);
  const game = onGround(makeGame({ monsters: [foe] }), { height: (x, z) => (z > 5.9 ? 4 : 0) });
  assert.equal(castSkill(game, 'shadowstep'), true);
  assert.ok(Math.hypot(game.player.pos.x, game.player.pos.z - 5) < 2.6);
});

test('World 1 is told where a step came out before the blow that follows it', () => {
  const game = makeGame({ monsters: [monster(0, 10.6, 0)] });
  const told = [];
  game.mmo.sendStep = () => told.push(['step', game.player.pos.z]);
  const strike = game.strikeMonster;
  game.strikeMonster = (...a) => { told.push(['blow']); return strike(...a); };
  castSkill(game, 'deathmark');
  assert.deepEqual(told.map((t) => t[0]), ['step', 'blow']);
  assert.ok(told[0][1] > 8.5, 'from beside the foe');
});

test('the buffs: evasion, sprint, crippling poison, blade flurry, a thousand cuts, shadow dance, smoke', () => {
  const foe = monster(0, 1.5, Math.PI);
  const game = makeGame({ monsters: [foe] });
  const p = game.player;
  castSkill(game, 'evasion');
  assert.equal(p.evasionT, 4);
  castSkill(game, 'sprint');
  assert.equal(p.sprintT, 5);
  castSkill(game, 'cripplingpoison');
  assert.equal(p.cripT, 10);
  castSkill(game, 'bladeflurry');
  assert.equal(p.flurryT, 6);
  assert.ok(skillMods(game).speed < 1, 'the blades swing faster');
  castSkill(game, 'shadowdance');
  assert.equal(p.danceT, 8);
  assert.equal(isHidden(p), true);
  assert.equal(rogueStrike(game, foe, 10, false).dmg, 20, 'every blow of the dance is a backstab');

  castSkill(game, 'thousandcuts');
  assert.equal(p.blurT, 3);
  const before = foe.hits.length;
  for (let i = 0; i < 30; i++) updateSkillWorld(game, 0.1);
  assert.ok(foe.hits.length - before >= 8, 'cut again and again');

  // Smoke hides the hunter who stands in it, and shows them for a moment after a blow.
  const g2 = makeGame({ monsters: [monster(0, 1, Math.PI)] });
  castSkill(g2, 'smokebomb');
  updateSkillWorld(g2, 0.1);
  assert.ok(g2.player.stealthT > 0, 'hidden in the smoke');
  assert.ok(g2.monsters[0].slowT > 0, 'the foe in it is slowed');
  g2.player.stealthT = 0;
  g2.player.revealT = 1;
  updateSkillWorld(g2, 0.1);
  assert.equal(g2.player.stealthT, 0, 'just seen: not yet');
  g2.player.revealT = 0;
  g2.player.pos.x = 30;
  updateSkillWorld(g2, 0.1);
  assert.equal(g2.player.stealthT, 0, 'outside the smoke there is nothing to hide in');
});

test('masteries follow the weapon in the hand, and the speed and stealth talents do their part', () => {
  const ranks = { daggers: 3, blades: 3, maces: 3 };
  const plain = skillMods(makeGame({ held: 'irondagger' }));
  const dagger = skillMods(makeGame({ held: 'irondagger', weapons: ranks }));
  const sword = skillMods(makeGame({ held: 'ironsword', weapons: ranks }));
  const mace = skillMods(makeGame({ held: 'irononehammer', weapons: ranks }));
  assert.ok(Math.abs(dagger.melee / plain.melee - 1.24) < 1e-6 && Math.abs(dagger.crit - plain.crit - 0.12) < 1e-6);
  assert.ok(Math.abs(sword.speed - 0.85) < 1e-6 && dagger.speed === 1);
  assert.ok(Math.abs(mace.knock - 1.3) < 1e-6 && Math.abs(mace.melee / skillMods(makeGame({ held: 'irononehammer' })).melee - 1.27) < 1e-6);

  const swift = makeGame({ learned: { quickness: 1, adrenaline: 1, acrobat: 1, nightstalker: 1, sealfate: 1, opportunist: 1 } });
  const m = skillMods(swift);
  assert.ok(Math.abs(m.run - 1.08) < 1e-9 && Math.abs(m.speed - 0.92) < 1e-9);
  assert.ok(Math.abs(m.staminaRegen - 1.3) < 1e-9 && Math.abs(m.rollCost - 2 / 3) < 1e-9);
  assert.equal(cooldownMul(swift, 'sprint'), 0.75);
  assert.equal(cooldownMul(swift, 'shadowstep'), 0.75);
  assert.equal(cooldownMul(swift, 'stealth'), 0.7);
  assert.equal(cooldownMul(swift, 'ambush'), 0.75);
  assert.equal(resourceCost(swift, SKILLS.sinisterstrike), SKILLS.sinisterstrike.resource - 4);
  assert.equal(castSkill(swift, 'sprint'), true);
  assert.equal(swift.player.sprintT, 8, 'Acrobat: three seconds longer');
});

/* ------------------------------ the same on every screen ------------------------------ */

test('the Rogue\'s buffs travel with every pose, and a hidden hunter is hidden on the watching screen', () => {
  for (const key of ['stealthT', 'evasionT', 'sprintT', 'flurryT', 'cripT', 'danceT', 'blurT']) {
    assert.ok(Object.values(BUFFS).includes(key), `${key} is told`);
  }
  const p = { state: 'idle', stealthT: 4.26, sprintT: 2, danceT: 0 };
  const act = cleanAct(JSON.parse(JSON.stringify(captureAct(p))));
  assert.deepEqual(act.bf, { st: 4.3, sp: 2 });
  assert.equal(cleanAct({ bf: { st: 9999 } }).bf.st, 120, 'clamped');

  // The watching screen's figure of that hunter takes the same timers, so Player.veil fades it there too.
  const body = { state: 'idle', stealthT: 0, danceT: 0, pivot: { rotation: { set: NOOP } } };
  applyAct(body, act);
  assert.equal(body.stealthT, 4.3);
  assert.equal(isHidden(body), true);
  applyAct(body, cleanAct(captureAct({ state: 'idle' })));
  assert.equal(isHidden(body), false, 'and steps back into sight with them');
});

test('a backstab and a flurry cut are flourishes every screen may draw, and nothing else rides along', () => {
  assert.deepEqual(cleanHunterFx({ k: 'stab', m: 'field_slime_1', p: [72, 3, 73], hp: 0 }), { k: 'stab', m: 'field_slime_1', p: [72, 3, 73] });
  assert.equal(cleanHunterFx({ k: 'stab' }), null);
  assert.deepEqual(cleanHunterFx({ k: 'flurry', p: [1, 1, 1], q: [3, 1, 2] }), { k: 'flurry', p: [1, 1, 1], q: [3, 1, 2] });
  assert.equal(cleanHunterFx({ k: 'flurry', p: [1, 1, 1], q: [30, 1, 2] }), null, 'no farther than a flurry reaches');
  assert.deepEqual(hunterFxPoint({ k: 'stab', p: [5, 1, 6] }), { x: 5, z: 6 }, 'the world checks it is near the hunter');
});

/* ------------------------------ World 1 ------------------------------ */

test('World 1 knows the class, allows a Rogue\'s backstab, and holds every other class where it was', () => {
  assert.deepEqual(cleanLook({ skin: 1, hair: 1, tunic: 1, style: 1, cls: 'rogue' })?.cls, 'rogue');
  assert.equal(ROGUE_HIT_ALLOWANCE, 2.4);
  assert.equal(hitCap(20, 'melee'), 180);
  assert.equal(hitCap(20, 'melee', 'warrior'), 180);
  assert.equal(hitCap(20, 'melee', 'rogue'), 432);
  assert.equal(hitCap(20, 'spell', 'rogue'), hitCap(20, 'spell'), 'only the blade');
  assert.equal(hitCap(400, 'melee', 'rogue'), 1500, 'never past the hard ceiling');
  const hit = { kind: 'melee', damage: 400, weaponDmg: 20, dist: 2 };
  assert.equal(checkClientHit(hit).ok, false);
  assert.equal(checkClientHit({ ...hit, classId: 'rogue' }).ok, true);
  assert.equal(checkClientHit({ ...hit, damage: 433, classId: 'rogue' }).ok, false);
});

test('World 1 takes every honest Rogue skill, whatever the blade, at every level', () => {
  const best = {};
  for (const g of GEAR) if (g.type !== 'weapon' && g.bonus?.melee) best[g.slot] = Math.max(best[g.slot] || 0, g.bonus.melee);
  const bestGear = (1 + Object.values(best).reduce((n, v) => n + v, 0)) * (1 + Math.max(...ENCHANTS.map((e) => e.stats?.melee || 0)));
  const weak = GEAR.find((g) => g.type === 'weapon' && g.wtype === 'dagger' && g.item.dmg <= 8).item.dmg;
  for (const lv of [1, 5, 10, 13, 15, 20, 30, 40, 50, 60, 75, 99]) {
    // The hardest build of its level: the damage path, Might and the mastery first, then all the rest.
    const points = skillPointsEarned('rogue', hunterLevel(() => lv));
    let left = points;
    const took = { talents: {}, attrs: {}, weapons: {} };
    const take = (list, into) => { for (const s of list) { const n = Math.min(left, s.max || 1); if (n > 0) { into[s.id] = n; left -= n; } } };
    take(rogue.paths[0].skills, took.talents);
    take(rogue.attributes.filter((a) => a.id === 'might'), took.attrs);
    take(rogue.weapons, took.weapons);
    for (const path of rogue.paths.slice(1)) take(path.skills, took.talents);
    const strength = strengthMultiplier(lv);
    const grown = { points, strength };
    for (const id of ACTIVES) {
      // A trainer teaches a skill at its level, never before.
      if (SKILLS[id].capstone ? !took.talents[id] : SKILLS[id].level > lv) continue;
      for (const hidden of [false, true]) {
        const foe = monster(0, 1.6, 0, { hp: 300, maxHp: 1000, stun: 2, slowT: 2 });
        const game = makeGame({ learned: took.talents, held: 'orcdagger', weapons: took.weapons, monsters: [foe] });
        const p = game.player;
        const pr = game.progress;
        pr.data.skills.attrs = took.attrs;
        pr.attrRank = (x) => took.attrs[x] || 0;
        pr.level = () => lv;
        pr.skillPoints = () => ({ spent: points - left });
        p.stealthT = hidden ? 5 : 0;
        p.deathMark = { mon: foe, t: 8 };
        castSkill(game, id);
        for (const h of foe.hits.filter((x) => x.kind === 'melee')) {
          // An ally's mark at its strongest, and from level 5 the best piece in every slot and the best enchantment.
          const damage = armoredDamage(Math.round(h.dmg * 1.7 * (lv < 5 ? 1.03 : bestGear)), 1);
          const r = checkClientHit({ kind: 'melee', damage, weaponDmg: weak, classId: 'rogue', grown, dist: 2 });
          assert.equal(r.ok, true, `${id} at ${lv}: ${damage} (${r.reason})`);
          assert.equal(r.damage, Math.min(1500, damage), `${id} at ${lv}`);
        }
      }
    }
  }
  // No more than that: a new Rogue is held where they were, and nobody passes the ceiling.
  const fresh = { points: 2, strength: 1 };
  assert.equal(hitCap(8, 'melee', 'rogue', fresh), 216);
  assert.equal(checkClientHit({ kind: 'melee', damage: 217, weaponDmg: 8, classId: 'rogue', grown: fresh, dist: 2 }).ok, false);
  const top = { points: 100, strength: 1.98 };
  assert.equal(hitCap(8, 'melee', 'rogue', top), 1500);
  assert.equal(checkClientHit({ kind: 'melee', damage: 50000, weaponDmg: 8, classId: 'rogue', grown: top, dist: 2 }).ok, false);
  assert.equal(hitCap(8, 'ranged', 'rogue', top), 120, 'only the blade, and what a cut sets off');
});

test('a monster World 1 drives does not pick out a hidden Rogue; only a Rogue can be hidden', () => {
  assert.equal(hiddenRogue({ classId: 'rogue', act: { bf: { st: 3 } } }), true);
  assert.equal(hiddenRogue({ classId: 'rogue', act: { bf: { sd: 3 } } }), true);
  assert.equal(hiddenRogue({ classId: 'rogue', act: { bf: { sp: 3 } } }), false);
  assert.equal(hiddenRogue({ classId: 'rogue', act: null }), false);
  assert.equal(hiddenRogue({ classId: 'warrior', act: { bf: { st: 3 } } }), false, 'another class claiming stealth is still seen');
});

test('in the Colosseum a Rogue\'s blade from behind is a backstab', () => {
  const target = { x: 0, z: 0, yaw: 0 };
  const stats = { strengthXp: 1e9, attackXp: 1e9, defenseXp: 1e9, smithingXp: 1e9 };
  const rogueBehind = { classId: 'rogue', weapon: 'footpaddagger', x: 0, z: -2, ...stats };
  assert.equal(arenaBackstab(rogueBehind, target), true);
  assert.equal(arenaBackstab({ ...rogueBehind, z: 2 }, target), false, 'from the front');
  assert.equal(arenaBackstab({ ...rogueBehind, classId: 'warrior' }, target), false);
  assert.equal(arenaBackstab({ ...rogueBehind, weapon: 'budgebow' }, target), false);
});
