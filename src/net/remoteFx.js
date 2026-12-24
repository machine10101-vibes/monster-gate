// What another hunter's attacks and skills look like on this screen.
//
// A remote hunter's blows are settled by their own client and the world server, so everything here is looks only.
// Rather than keep a second, thinner copy of every effect, the real skill and swing code runs against a stand-in
// game: it shares the scene, effects and terrain, but its player is the remote hunter, its monsters cannot be
// touched, and anything that would hurt, heal, cost, shake the camera or talk to the server does nothing. Its sounds
// are the hunter's voice: the same calls their own screen makes, heard here by distance (src/net/hunterSound.js).
import * as THREE from 'three';
import { GEAR } from '../data/catalog.js';
import { castSkillVisual, clearSkillWorld, keepZones, posePet, updateSkillWorld } from '../systems/skillcast.js';
import { keepElemental } from '../systems/elementals.js';
import { SKILLFX, keepBuffAuras, lightningArc, meleeSwing } from '../systems/skillfx.js';
import { ENCHANT_BY_ID } from '../data/enchanting.js';
import { enchantProcFx, fireGuard, phoenixFx, regenFx } from '../systems/enchanting.js';
import { disenchantBurst } from '../systems/disenchantFx.js';
import { tickEnchantAura } from '../systems/enchantFx.js';
import { fireRareProc } from '../systems/rareProcs.js';
import { BUFFS } from './hunterAct.js';
import { cleanHunterFx } from './hunterFx.js';
import { hunterVoice } from './hunterSound.js';
import { seekOf } from '../systems/arenaCast.js';
import { SKILLS } from '../data/skills.js';
import { swingReaches, weaponFamily } from '../entities/weaponCombat.js';

const NOOP = () => {};
/** Stands in for the HUD: every call is accepted and ignored. */
const QUIET = new Proxy({}, { get: () => NOOP });

const BY_HELD = new Map();
for (const g of GEAR) if (g.type === 'weapon' && g.item && g.held && !BY_HELD.has(g.held)) BY_HELD.set(g.held, g.item);

/** The weapon another hunter holds, found by its in-hand model. Unknown models get a plain weapon of the right family. */
export function remoteWeapon(kind) {
  const k = String(kind || 'blade');
  let it = BY_HELD.get(k);
  if (!it) {
    const crossbow = /crossbow|gun/.test(k);
    const bow = !crossbow && /bow/.test(k);
    const focus = /wand|staff|tome/.test(k);
    it = crossbow || bow || focus
      ? { kind: 'ranged', held: k, style: crossbow ? 'crossbow' : bow ? 'bow' : /staff/.test(k) ? 'staff' : 'wand', proj: focus ? 'bolt' : null, dur: 0.5 }
      : { kind: 'melee', held: k, style: /dual|claws/.test(k) ? 'dual' : 'swordshield', reach: 2.4, arc: 2, dur: 0.4 };
    BY_HELD.set(k, it);
  }
  return it;
}

let GHOSTS = new WeakMap();
/**
 * A monster the stand-in game may look at but never change. The same ghost stands for a monster through one effect
 * (so "every foe but this one" holds), and a fresh one is made for the next, so nothing an effect wrote on it
 * (Venom Burst spending the poison) hides the real monster's state from later ones.
 */
function ghostMonster(mon) {
  let g = GHOSTS.get(mon);
  if (!g) {
    g = Object.create(mon);
    g.afflict = NOOP;
    // Spending a status on the stand-in changes only its own copy: the hunter's screen tells the real end itself.
    g.endAffliction = function endAffliction(kind) {
      const key = { poison: 'poisonT', burn: 'burnT', slow: 'slowT', mark: 'markT', stun: 'stun' }[kind];
      if (key) this[key] = 0;
    };
    GHOSTS.set(mon, g);
  }
  return g;
}

/** The match this hunter is seen in, if it is one: there a skill plays as World 1 settles it (src/systems/arenaCast.js). */
const arenaOf = (game) => (game.mmo?.pvpMatchId ? game.mmo.coliseum : null);
const bareId = (remote) => String(remote.id || '').replace(/^wv:/, '');

function progressStub(game, remote) {
  return new Proxy({}, {
    get(_, key) {
      if (key === 'classId') return remote.look?.cls || 'warrior';
      if (key === 'data') return undefined;
      // The pet the hunter has out, as their act last showed it.
      if (key === 'activePet') return remote.act?.pe?.[0] || remote.petKind || undefined;
      if (key === 'drawArrow') return () => true;
      if (key === 'skillPoints') return () => ({ spent: 0, total: 0 });
      // The skills and talents the hunter holds (told with each cast), so a cast plays at the size it did for them.
      // Talents count for nothing in the Colosseum, and make nothing larger there.
      if (key === 'hasSkill') return (id) => !!remote.talents?.has?.(id) && !(arenaOf(game) && SKILLS[id]?.kind === 'passive');
      if (key === 'talentRank') return (id) => (remote.talents?.has?.(id) && !arenaOf(game) ? 1 : 0);
      return () => false;
    },
  });
}

/** The stand-in game of one remote hunter, made the first time they do something worth showing. */
export function remoteFxGame(game, remote) {
  if (remote.fxGame) return remote.fxGame;
  const actor = {
    remote: true,
    // Its World 1 id, so its effects roll the same shared dice as on the hunter's own screen (src/engine/sparkDice.js).
    netId: remote.id,
    pos: new THREE.Vector3(),
    facing: new THREE.Vector3(0, 0, 1),
    leapDir: new THREE.Vector3(),
    cds: {},
    hp: 100, maxHp: 100, fury: 0, mana: 0, stamina: 0, maxStamina: 100,
    castDur: 0.5,
    state: 'idle',
    attackStep: null,
    get yaw() { return remote.yaw; },
    get model() { return remote.model; },
    get obj() { return remote.obj; },
    get dead() { return !!remote.dead; },
    // What is in their hand and how long it is, so a spell leaves their staff head or wand tip as it does for them.
    get heldKind() { return remote.body?.heldKind; },
    get heldTipZ() { return remote.body?.heldTipZ; },
    playCast(_kind, dur) { this.castDur = remote.castDur || dur || 0.4; },
    heal: NOOP,
    spend: NOOP,
    moveBy: NOOP,
    sync() {
      this.pos.set(remote.x, remote.y, remote.z);
      this.facing.set(Math.sin(remote.yaw), 0, Math.cos(remote.yaw));
    },
  };
  const g = Object.create(game);
  Object.defineProperties(g, {
    player: { value: actor },
    // In a match their foes are the hunters against them, and of a cast aimed at one, that one alone.
    monsters: { get: () => (arenaOf(game)?.match ? remote.arenaPrey || arenaOf(game).skills.against(arenaOf(game).teamOf(bareId(remote))) : (game.monsters || []).map(ghostMonster)) },
    progress: { value: progressStub(game, remote) },
    hud: { value: QUIET },
    audio: { get: () => hunterVoice(game, remote) },
    mmo: { value: null },
    // The weapon in the hunter's hand, for the skills that change with it (a two-hander's heavier crusader strike).
    items: { get: () => [remoteWeapon(remote.body?.wantHeld || remote.heldKind)] },
    sel: { value: 0 },
    retaliate: { value: NOOP },
    targeting: { value: null },
    skillState: { value: undefined, writable: true },
    // Their own buff auras: a war cry of theirs must never end this hunter's (skillfx.js aura keeps one per key).
    vfxAuras: { value: {}, writable: true },
    shake: { value: NOOP },
    punch: { value: NOOP },
    hitstop: { value: NOOP },
    strikeMonster: { value: NOOP },
    // The same flight as theirs, homing included; it hurts nothing (main.js updateProjectiles).
    spawnProjectile: { value: (o) => game.spawnProjectile({ ...o, owner: 'remote', cosmetic: true, dmg: 0, shooter: bareId(remote), ...(arenaOf(game) && o.skill ? { homing: 0, seek: seekOf(remote.arenaSeek, o) } : {}) }) },
  });
  remote.fxGame = g;
  return g;
}

/** Take away everything a remote hunter's effects left in the world (pet, elemental, clouds, arcs). */
export function dropRemoteFx(remote) {
  const g = remote.fxGame;
  if (!g) return;
  remote.fxGame = null;
  try {
    clearSkillWorld(g);
  } catch {
    /* nothing left to clear */
  }
}

function guard(remote, what, fn) {
  GHOSTS = new WeakMap();
  try {
    return fn();
  } catch (err) {
    // A looks-only effect must never break the frame: drop this hunter's effects and carry on.
    if (!remote.fxWarned) {
      remote.fxWarned = true;
      console.warn(`[remote fx] ${what} failed`, err);
    }
    dropRemoteFx(remote);
    return false;
  }
}

/** Show another hunter's skill with its real effects. Returns false when there was nothing to show. */
export function playRemoteSkillFx(game, remote, skillId, n = null) {
  if (!game?.vfx || !remote?.model) return false;
  return guard(remote, `skill ${skillId}`, () => {
    const g = remoteFxGame(game, remote);
    g.player.sync();
    g.player.castDur = remote.castDur || 0.5;
    // The cast's number as the hunter's screen counted it: the same dice for every effect of the cast.
    if (Number.isInteger(n)) g.player.fxSeq = n;
    // The buffs a cast starts run on their own here until the hunter's next poses carry them.
    remote.buffGrace = (remote.clock || 0) + 0.8;
    return !!castSkillVisual(g, skillId);
  });
}

/** The contact frame of another hunter's weapon swing or shot: the slash, the sparks, the arrow or bolt. */
export function playRemoteSwingFx(game, remote, item, combo, step) {
  if (!game?.vfx || !remote?.model || !item) return false;
  return guard(remote, 'swing', () => {
    const g = remoteFxGame(game, remote);
    const p = g.player;
    p.sync();
    p.attackStep = step || null;
    // The swing's number as the hunter's screen counted it: the same sparks off the same swing.
    p.attackId = remote.swingN | 0;
    const f = p.facing;
    if (item.kind === 'melee') {
      const reach = (item.reach || 2.4) * (step?.reach ?? (combo === 2 ? 1.2 : 1));
      meleeSwing(g, p, item, combo, reach, step?.fx);
      if (combo === 2) game.fx?.shockwave?.(p.pos.x + f.x * reach * 0.75, p.pos.y, p.pos.z + f.z * reach * 0.75, 0xd9c9a0, 1.6);
      // The contact sound Player.doAttackHit plays when the blade finds a monster, by the same reach test.
      const around = step?.arc === 'full';
      if (g.monsters.some((m) => swingReaches(m, p.pos, f, item, reach, around))) g.audio.hit(weaponFamily(item, item.held));
    } else if (item.kind === 'ranged') {
      // The very shot the hunter's own screen looses (Player.shotOf), from the figure's own hand.
      const body = remote.body;
      const shot = body?.shotOf ? body.shotOf(item, f) : null;
      if (shot) {
        g.spawnProjectile({ ...shot, pierce: item.proj === 'crescent' || !!remote.pierce });
        // The release Player.doAttackHit plays with the shot.
        g.audio.release(weaponFamily(item, item.held));
      }
    }
    return true;
  });
}

/** The game as the enchantment aura sees it: the figure itself is the player, so the aura follows its hand and body. */
function auraGame(remote) {
  if (remote.auraGame?.player !== remote.body) {
    remote.auraGame = Object.create(remote.body.game, { player: { value: remote.body } });
    remote.auraState = {};
  }
  return remote.auraGame;
}

/** Keep a remote hunter's lasting effects (buff glows, pet, elemental, clouds, a leap about to land, enchantment aura) moving. */
export function tickRemoteFx(remote, dt) {
  const act = remote.act;
  // A pet, a buff or a ground zone already going when this hunter came into view still needs its stand-in game.
  if (!remote.fxGame && (act?.pe || act?.el || act?.bf || act?.zn) && remote.game?.vfx && remote.model) remoteFxGame(remote.game, remote);
  const g = remote.fxGame;
  if (g) {
    guard(remote, 'tick', () => {
      const p = g.player;
      p.sync();
      if (p.leapArm) {
        p.leapT = (p.leapT || 0) - dt;
        if (p.leapT <= 0) {
          p.leapArm = false;
          p.leapLand = true;
        }
      }
      // Buffs last exactly as long as on the hunter's screen: their act carries every timer. Just after a cast,
      // before the poses catch up, the timer the cast started runs down here.
      const grace = (remote.clock || 0) < (remote.buffGrace || 0);
      for (const [k, key] of Object.entries(BUFFS)) {
        const told = Number(act?.bf?.[k]) || 0;
        const own = key === 'ironHits' ? p[key] || 0 : Math.max(0, (p[key] || 0) - dt);
        p[key] = grace ? Math.max(told, own) : told;
      }
      // A buff already going when this hunter came into view: the rest of the aura its cast started.
      keepBuffAuras(g);
      if (act?.pe) remote.petKind = act.pe[0];
      posePet(g, act?.pe || null, dt);
      keepElemental(g, act?.el || null, dt);
      // Their ground zones where theirs lie, a zone cast before this hunter came into view included.
      keepZones(g, act?.zn, !grace);
      updateSkillWorld(g, dt);
    });
  }
  // The enchantments worn: the same aura on the same weapon and body as the hunter's own screen draws.
  if (remote.ench && remote.body?.obj?.visible !== false) {
    guard(remote, 'aura', () => tickEnchantAura(auraGame(remote), dt, remote.ench, remote.auraState));
  }
}

const foeAt = (g, fx) => {
  const id = fx.m;
  const mon = id ? g.monsters.find((m) => m && String(m.serverId || '') === id) : null;
  if (mon) return mon;
  // A monster only their screen has (a chicken, a local roamer): the effect still plays where it was.
  return { x: fx.p[0], y: fx.p[1] - 1, z: fx.p[2], hover: 0, radius: 0.5, hp: 1, maxHp: 1, dead: false, afflict: NOOP };
};

/**
 * A flourish another hunter's screen drew in the world (src/net/hunterFx.js), drawn here by the same effect code on
 * their stand-in game: an enchantment or rare-drop proc, an armor guard, Regeneration, Phoenix, a blow taken or
 * blocked, the bare-handed bolt and fury, a status left on a shared monster.
 */
export function playRemoteFlourish(game, remote, raw) {
  const fx = cleanHunterFx(raw);
  if (!fx || !game || !remote?.model) return false;
  if (fx.k === 'afflict') {
    const mon = (game.monsters || []).find((m) => m && String(m.serverId || '') === fx.m);
    mon?.showAffliction?.(fx.a, fx.t, fx.s);
    return !!mon;
  }
  if (!game.vfx) return false;
  return guard(remote, `fx ${fx.k}`, () => {
    const g = remoteFxGame(game, remote);
    const p = g.player;
    p.sync();
    switch (fx.k) {
      case 'ench':
        return enchantProcFx(g, fx.a, foeAt(g, fx), fx.p[0], fx.p[1], fx.p[2]);
      case 'rare':
        return fireRareProc(g, fx.a, foeAt(g, fx), 1);
      case 'guard': {
        const e = ENCHANT_BY_ID[fx.e];
        return fireGuard(g, fx.a, { power: e?.guard?.power || 0, enchant: e }, fx.p[0], fx.p[2]);
      }
      case 'regen':
        regenFx(g);
        return true;
      case 'phoenix':
        phoenixFx(g);
        return true;
      case 'disen':
        // Drawn at their own figure's hands, where its motes were drawn in (src/systems/disenchantFx.js).
        return disenchantBurst(g, remote.body?.pos ? remote.body : p, fx.a);
      case 'hurt':
        remote.body?.hurtFx?.(fx.p[0], fx.p[2], !!fx.b);
        // Player.hurt's ring of a blow caught on the shield, or the cry of one taken.
        if (fx.b) g.audio.block();
        else g.audio.hurt();
        return true;
      case 'bolt': {
        const body = remote.body;
        if (!body?.boltShot) return false;
        if (fx.w != null) body.yaw = fx.w;
        g.spawnProjectile(body.boltShot());
        g.audio.bolt();
        return true;
      }
      case 'arc':
        lightningArc(g, { x: fx.p[0], y: fx.p[1], z: fx.p[2] }, { x: fx.q[0], y: fx.q[1], z: fx.q[2] });
        return true;
      case 'stab':
        SKILLFX.stab(g, p, foeAt(g, fx));
        return true;
      case 'flurry':
        SKILLFX.flurryCut(g, p, { x: fx.p[0], y: fx.p[1] - 1, z: fx.p[2] }, { x: fx.q[0], y: fx.q[1] - 1, z: fx.q[2] });
        return true;
      case 'fury':
        // Player.furyFx, on the stand-in whose player is this hunter, with the dice of the hunter's own count.
        if (fx.n != null) p.fxSeq = fx.n;
        SKILLFX.warcry(g, p, 5.5, 0);
        SKILLFX.whirlwind(g, p, 4.6, 0xffb347, 0xfff0b0);
        g.audio.fury();
        return true;
      default:
        return false;
    }
  });
}
