/**
 * The hardest hits a class can honestly land. Skills are cast and swings struck through the real code, with talent
 * points spent for damage under the real rules, the best gear in the catalog, a sure critical at the top of its roll,
 * the class's own buffs running, a weakened foe with next to no armor, and an ally's mark at its strongest.
 */
import { CLASSES, SKILLS } from '../../src/data/skills.js';
import { GEAR, SETS } from '../../src/data/catalog.js';
import { ENCHANTS } from '../../src/data/enchanting.js';
import { armoredDamage } from '../../src/data/combatStats.js';
import { tierOpen } from '../../src/data/talents.js';
import { PETS } from '../../src/data/pets.js';
import { fireRareProc } from '../../src/systems/rareProcs.js';
import { fireGuard, onEnchantHit } from '../../src/systems/enchanting.js';
import { RARE_PROCS } from '../../src/data/rareProcs.js';
import { rollMeleeDamage } from '../../src/entities/combatMath.js';
import { abilityMul, castSkill, leapImpact, petSkill, POUNCE, rogueStrike, scaleDmg, setPetMode, skillMods, updateSkillWorld } from '../../src/systems/skillcast.js';

const NOOP = () => {};
const quiet = (own = {}) => new Proxy(own, { get: (t, k) => (k in t ? t[k] : NOOP) });
const top = (list) => Math.max(0, ...list.map((v) => Number(v) || 0));
const KINDS = ['melee', 'spell', 'ranged'];
/** Worked out once for each set of arguments. */
const once = (fn, seen = new Map()) => (...args) => {
  const key = args.map((a) => a?.id || a?.style || a).join();
  if (!seen.has(key)) seen.set(key, fn(...args));
  return seen.get(key);
};
/** The strongest mark: a Ranger's, with Kill Shot. */
const MARK = 1.7;

const ENCHANT = Object.fromEntries(KINDS.map((k) => [k, top(ENCHANTS.map((e) => e.stats?.[k]))]));

/** The most each kind of damage gains from worn gear: the best set, and the best piece in every slot. */
const bestGear = once((classId) => Object.fromEntries(KINDS.map((kind) => {
  const slots = {};
  for (const g of GEAR) {
    if (g.type === 'weapon' || !g.bonus?.[kind] || (g.cls && g.cls !== classId)) continue;
    slots[g.slot] = Math.max(slots[g.slot] || 0, g.bonus[kind]);
  }
  return [kind, top(SETS.map((s) => s[kind])) + Object.values(slots).reduce((n, v) => n + v, 0)];
})));

/** Weapon types each class has a mastery for, and so hits hardest with. */
const ARMS = {
  warrior: ['swordshield', 'twohand', 'dual'], paladin: ['swordshield', 'twohand'], rogue: ['dagger'],
  mage: ['staff', 'wand'], ranger: ['shortbow', 'longbow', 'crossbow'],
};
const isArm = (g, arm) => g.item && (arm === 'dagger' ? g.wtype === 'dagger' : g.item.style === arm);
/** The weakest weapon of a type, the one that leaves World 1's limit lowest. */
const weakest = (arm) => GEAR.filter((g) => isArm(g, arm)).sort((a, b) => a.item.dmg - b.item.dmg)[0].item;

/** The class's own buffs, all running. */
const BUFFS = {
  warrior(p, learned) {
    p.warcryT = 5;
    if (learned.avatarofrage) p.avatarT = 5;
  },
  paladin(p, learned) {
    p.mightT = 5;
    if (learned.divineascension) p.ascendT = 5;
  },
  ranger(p) {
    p.packT = 5;
    p.stillT = 9;
  },
  rogue(p, learned, foe) {
    p.stealthT = 5;
    p.sureCrit = true;
    p.deathMark = { mon: foe, t: 5 };
  },
  mage: NOOP,
};

function makeGame(classId, item, build, level = 1) {
  const foe = { x: 0, y: 0, z: 1.6, yaw: 0, radius: 0.5, hp: 200, maxHp: 1000, dead: false, level: 1, stun: 2, slowT: 2, burnT: 2, poisonT: 8, poisonDps: 60, markT: 0 };
  const live = [];
  const hits = [];
  // Half a second of a poison or a burn, and what the half before carried over (Monster.tickServerStatus).
  foe.afflict = (what, time, dps) => { if (what === 'poison' || what === 'burn') hits.push({ kind: 'dot', damage: Math.floor(dps / 2 + 0.99) }); };
  const rank = (id) => build.learned[id] | 0;
  const taught = (id) => SKILLS[id]?.classId === classId && SKILLS[id].source === 'trainer';
  const game = {
    monsters: [foe], items: [item], sel: 0, time: 0, scene: { add: NOOP, remove: NOOP }, screenOf: () => [0, 0], shake: NOOP, hitstop: NOOP,
    player: {
      pos: { x: 0, y: 0, z: 0 }, yaw: 0, facing: { x: 0, z: 1 }, cds: {}, state: 'idle', hp: 10, maxHp: 1000, mana: 1e5, maxMana: 1e5, stamina: 1e5, fury: 100,
      maxStamina: 1e5, leapDir: { copy: NOOP, set: NOOP }, playCast: NOOP, spend: NOOP, heal: NOOP, moveBy: NOOP,
    },
    vfx: quiet({ density: 1, scene: null, n: (c) => c, add: (o) => { o.t ||= 0; live.push(o); return o; }, trail: () => ({ add: NOOP, end: NOOP }) }),
    fx: quiet(), audio: quiet(), hud: quiet(), world: { heightAt: () => 0, canStep: () => true, resolve: NOOP },
    progress: {
      classId, weaponItem: item, bookWorn: true, data: { skills: { learned: build.learned } }, hasSkill: (id) => rank(id) > 0 || taught(id),
      level: () => level, attrRank: (id) => build.attrs[id] | 0, weaponRank: (id) => build.weapons[id] | 0, skillPoints: () => ({ spent: build.spent }),
      gearBonus: { stamina: 0, crit: 0, hp: 0, mana: 0, ...bestGear(classId) }, wornEnchants: { all: [{ stats: ENCHANT }] },
    },
    strikeMonster(m, dmg, dx, dz, knock, crit, kind = 'melee') {
      let dealt = dmg;
      if (kind === 'melee') dealt = rogueStrike(game, m, dmg, crit).dmg;
      if (kind === 'spell' && rank('shatter')) dealt = Math.round(dmg * 1.25);
      hits.push({ kind, damage: armoredDamage(Math.round(dealt * MARK), 1), raw: dealt });
      return true;
    },
    /** A blow that answers one, as Game does it. */
    retaliate: (x, z, dmg, kind) => dmg && game.strikeMonster(foe, Math.max(1, Math.round(scaleDmg(game, dmg, kind))), 0, 1, 3, false, kind),
    /** A bolt or a thrown hammer that lands, as Game's projectile step does it. */
    spawnProjectile(p) {
      const kind = p.spell ? 'spell' : 'ranged';
      let dealt = scaleDmg(game, Math.round(p.dmg * 1.15), kind);
      if (kind === 'ranged' && rank('killshot')) dealt = Math.round(dealt * 1.25);
      game.strikeMonster(foe, p.crit ? dealt : Math.round(dealt * 1.8), 0, 1, 1, true, kind);
      return { ...p, mesh: { position: {} } };
    },
  };
  /** Everything timed plays out: releases, falls, landings. */
  const fly = (dt) => {
    for (const o of live.splice(0)) {
      o.t += dt;
      if (o.update?.(dt, o)) live.push(o);
    }
  };
  const play = () => {
    for (let i = 0; i < 90 && live.length; i++) fly(0.05);
    // The first beats of a storm, a rain or Thousand Cuts, and a guardian's answer to a blow.
    if (game.skillState) for (let i = 0; i < 2; i++) updateSkillWorld(game, 0.5);
    if (game.player.guardianT > 0) game.retaliate(0, 1, game.player.guardianPower || 10, 'spell');
  };
  return { game, hits, play, fly };
}

/** Points spent one by one for one kind of damage: straight to a path's capstone first, or each where it does most. The build after each. */
const spending = once((classId, item, kind, main, rush) => {
  const cls = CLASSES[classId];
  const build = { learned: {}, attrs: {}, weapons: {}, spent: 0 };
  const { game } = makeGame(classId, item, build);
  const steps = [structuredClone(build)];
  const nodes = [
    ...cls.paths.flatMap((path) => path.skills.map((s) => ({ s, into: build.learned, path }))),
    ...cls.attributes.map((s) => ({ s, into: build.attrs })), ...cls.weapons.map((s) => ({ s, into: build.weapons })),
  ];
  // What a talent adds outside the damage bonuses, about.
  const extra = { reckoning: 1.1, wrathoflight: 1.1, overcharge: 1.05, immolate: 1.05, thickhide: 1.05, brace: 1.05, shatter: 1.25, coldblood: 1.2, premeditation: 1.3, opportunist: 1.15 };
  if (kind === 'ranged') extra.killshot = 1.25;
  if (kind === 'wolf') extra.packleader = 1.6;
  const worth = () => Object.entries(extra).reduce((n, [id, x]) => (build.learned[id] ? n * x : n), skillMods(game)[kind]);
  const last = main.skills.at(-1);
  for (;;) {
    const now = worth();
    let best = null;
    for (const { s, into, path } of nodes) {
      if ((into[s.id] | 0) >= (s.max || 1) || (path && !tierOpen(build, s.id))) continue;
      into[s.id] = (into[s.id] | 0) + 1;
      let gain = worth() / now;
      into[s.id] -= 1;
      if (!into[s.id]) delete into[s.id];
      if (s === last) gain = 9;
      else if (rush && path === main && !build.learned[last.id]) gain += 5;
      if (!best || gain > best.gain) best = { gain, s, into };
    }
    if (!best) return steps;
    best.into[best.s.id] = (best.into[best.s.id] | 0) + 1;
    build.spent++;
    steps.push(structuredClone(build));
  }
});

/** Every way to spend the points that is worth trying for one kind of damage. */
const builds = (classId, item, points, kind) => CLASSES[classId].paths.flatMap((main) => [true, false].map((rush) => spending(classId, item, kind, main, rush)[points]));

const keep = (out, name, h, weapon) => {
  const key = `${name} ${h.kind}`;
  if (h.damage > (out.get(key)?.damage || 0)) out.set(key, { name, ...h, weapon });
};

/** Every skill's hardest hit for this many points, with the weakest weapons: [{ name, kind, damage, weapon }]. */
export function hardestSkills(classId, points, level = 1) {
  const out = new Map();
  for (const arm of ARMS[classId]) {
    const item = weakest(arm);
    for (const kind of classId === 'ranger' ? ['ranged', 'wolf'] : ['melee', 'spell', 'ranged']) for (const build of builds(classId, item, points, kind)) {
      const start = () => {
        const made = makeGame(classId, item, build, level);
        BUFFS[classId](made.game.player, build.learned, made.game.monsters[0]);
        return made;
      };
      for (const s of Object.values(SKILLS)) {
        if (s.classId !== classId || s.kind === 'passive') continue;
        // A trainer teaches a skill at its level, which is one less than the points earned by then.
        if (s.capstone ? !build.learned[s.id] : s.level > Math.max(1, points - 1)) continue;
        const { game, hits, play } = start();
        // What a skill puts off to a later moment (Cataclysm's meteors) starts at once.
        const later = globalThis.setTimeout;
        globalThis.setTimeout = (fn) => fn();
        try {
          castSkill(game, s.id);
        } finally {
          globalThis.setTimeout = later;
        }
        play();
        if (game.player.leapArm) leapImpact(game);
        for (const h of hits) keep(out, s.id, h, item.dmg);
      }
      // The elemental of this build's deepest tree, by itself and through all three of its orders.
      if (kind === 'spell' && points > SKILLS.summonelemental.level && classId === 'mage') {
        const { game, hits, play, fly } = start();
        game.monsters[0].def = { aggro: 9, dmg: 1 };
        castSkill(game, 'summonelemental');
        play();
        const { kind: who } = game.skillState.elemental;
        const run = (n, secs) => {
          for (let t = 0; t < secs; t += 0.1) {
            updateSkillWorld(game, 0.1);
            fly(0.1);
            for (const h of hits.splice(0)) keep(out, `${who} ${n}`, h, item.dmg);
          }
        };
        run(0, 3);
        // Told to wait, so that every blow from here on belongs to the order given.
        setPetMode(game, 'defensive');
        run(0, 1);
        for (const n of [1, 2, 3]) {
          petSkill(game, n);
          run(n, 4);
        }
      }
      if (classId === 'ranger') {
        // The pet's own blow (tickPounce in skillcast.js).
        const { game, hits } = start();
        const pounce = Math.max(...Object.values(PETS).map((p) => p.pounce.power));
        game.strikeMonster(game.monsters[0], Math.round(POUNCE.power * pounce * abilityMul(game) * skillMods(game).wolf * (build.learned.packleader ? 1.6 : 1)), 0, 1, 5, true, 'spell');
        keep(out, 'pounce', hits[0], item.dmg);
      }
    }
  }
  return [...out.values()];
}

/** The hardest swing or shot of every weapon in the catalog for this many points: [{ name, kind, damage, weapon }]. */
export function hardestSwings(classId, points, level = 1) {
  const out = new Map();
  const spent = new Map();
  for (const g of GEAR) {
    const { item } = g;
    if (g.type !== 'weapon' || !(item?.dmg > 0) || (g.cls && g.cls !== classId) || !['melee', 'ranged'].includes(item.kind)) continue;
    const focus = ['staff', 'wand', 'tome'].includes(item.style);
    const kind = item.kind === 'melee' ? 'melee' : focus ? 'spell' : 'ranged';
    const group = `${g.wtype} ${item.style} ${kind}`;
    if (!spent.has(group)) spent.set(group, builds(classId, item, points, kind));
    for (const build of spent.get(group)) {
      const { game, hits } = makeGame(classId, item, build, level);
      BUFFS[classId](game.player, build.learned, game.monsters[0]);
      const mods = skillMods(game);
      if (kind === 'melee') {
        for (const combo of [0, 1, 2]) game.strikeMonster(game.monsters[0], rollMeleeDamage(item, combo, { ...mods, crit: 1 }, () => 0.999999).damage, 0, 1, 1, true, kind);
      } else {
        const aimed = kind === 'ranged' && mods.deadeye;
        const dmg = item.dmg + (item.style === 'crossbow' ? mods.flatRanged || 0 : 0);
        game.spawnProjectile({ dmg: aimed ? Math.round(dmg * 1.8) : dmg, crit: aimed, spell: focus });
      }
      for (const h of hits) keep(out, g.id, h, item.dmg);
    }
  }
  return [...out.values()];
}

/** What one of those hits can set off: every rare drop, weapon enchantment and armor guard there is. */
export function hardestProcs(classId, points, { raw, weapon }) {
  const out = new Map();
  const item = weakest(ARMS[classId][0]);
  for (const build of builds(classId, item, points, 'spell')) {
    const { game, hits: own } = makeGame(classId, item, build);
    const [foe] = game.monsters;
    const near = { ...foe, x: 1 };
    game.monsters.push(near);
    game.progress.hunterLevel = Math.max(1, points - 1);
    const note = (name) => own.splice(0).forEach((h) => keep(out, name, h, weapon));
    for (const id of Object.keys(RARE_PROCS)) {
      fireRareProc(game, id, foe, raw);
      note(id);
    }
    for (const e of ENCHANTS) {
      if (e.proc) {
        game.enchantState = { weapon: e, armor: [], guards: {}, mods: { leech: 0 } };
        onEnchantHit(game, foe, raw, 'melee', () => 0);
      } else if (e.guard) fireGuard(game, e.guard.type, { power: e.guard.power, enchant: e }, 0, 1);
      note(e.id);
    }
  }
  return [...out.values()];
}
