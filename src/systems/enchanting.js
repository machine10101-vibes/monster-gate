import { PHOENIX_COOLDOWN, armorGuards, enchantMods } from '../data/enchanting.js';
import { fireExplosion, holyBurst, iceBurst, lightningArc, toxinPuff, voidBurst, zapBurst } from './skillfx.js';
import { tickEnchantAura } from './enchantFx.js';
import { actorDice, sparkDice } from '../engine/sparkDice.js';
import { diceBox } from '../engine/diceBox.js';
import { scaleHeal } from '../data/healing.js';

/**
 * Enchantments in play: stat mods are read by skillMods (src/systems/skillcast.js). This module runs what happens on
 * a landed hit (lifesteal and procs), when the hunter is struck (guards), the slow mending of Regeneration, Phoenix's
 * rebirth, and the per-frame look of every enchantment on the gear (src/systems/enchantFx.js).
 * game.enchantState caches { weapon, armor, mods, guards, phoenix } and is refreshed a few times a second.
 */

const TAU = Math.PI * 2;
// The looks roll dice every screen agrees on (the struck foe's spot, the hunter's World 1 id); the proc chances
// (onEnchantHit, onEnchantHurt) are the hunter's own screen's to roll, and are told to the others as they land.
const D = diceBox('enchanting');
const R = D.R;

export function refreshEnchants(game) {
  const worn = game.progress?.wornEnchants || { weapon: null, armor: [], all: [] };
  const phoenix = worn.armor.reduce((best, e) => Math.max(best, e.phoenix || 0), 0);
  game.enchantState = {
    weapon: worn.weapon,
    armor: worn.armor,
    mods: enchantMods(worn.all),
    guards: armorGuards(worn.armor),
    phoenix,
  };
  return game.enchantState;
}

const st = (game) => game.enchantState || refreshEnchants(game);

/** Tell other hunters nearby about a flourish drawn here (src/net/hunterFx.js). Another hunter's stand-in game has no mmo. */
const tell = (game, fx) => game.mmo?.sendHunterFx?.(fx);
const r2 = (v) => Math.round(v * 100) / 100;

/** Regeneration's mending: green sparks off the hunter. */
export function regenFx(game) {
  const p = game.player;
  game.vfx?.sparks?.(p.pos.x, p.pos.y + 1.2, p.pos.z, [0x5af07a, 0xc8ffd0], 5, 1.2, 0.06, 0.6, -2);
}

/* ------------------------------------------------------------------ per frame */

export function tickEnchants(game, dt) {
  const rt = (game._enchRt = game._enchRt || { refresh: 0, regen: 0, aura: {} });
  rt.refresh -= dt;
  if (rt.refresh <= 0) {
    rt.refresh = 0.5;
    refreshEnchants(game);
  }
  const s = game.enchantState;
  const p = game.player;
  if (!s || !p) return;
  if (p.enchBarrierT > 0) p.enchBarrierT -= dt;
  if (game.phoenixCd > 0) game.phoenixCd -= dt;
  // Regeneration: a little health every 4 seconds while hurt.
  if (s.mods.regen > 0 && !p.dead) {
    rt.regen += dt;
    if (rt.regen >= 4) {
      rt.regen = 0;
      if (p.hp < p.maxHp) {
        p.heal(scaleHeal(s.mods.regen, p.maxHp));
        regenFx(game);
        tell(game, { k: 'regen' });
      }
    }
  }
  tickEnchantAura(game, dt, s, rt.aura);
}

/* ------------------------------------------------------------------ on hit */

const near = (game, m, r) => (game.monsters || []).filter((o) => o && o !== m && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) <= r);

function bonusHit(game, m, dmg) {
  if (!m || m.dead) return;
  const p = game.player;
  const dx = m.x - p.pos.x, dz = m.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
  game.strikeMonster(m, Math.max(1, Math.round(dmg)), dx / d, dz / d, 1, false, 'spell');
}

function mend(game, frac) {
  const p = game.player;
  if (!p || p.dead) return 0;
  const before = p.hp;
  p.heal(Math.max(1, Math.round(p.maxHp * frac)));
  return Math.round(p.hp - before);
}

/** The blood (or soul) of a struck foe streams back to the hunter. */
function drainStream(game, m, colors) {
  const p = game.player;
  const v = game.vfx;
  const x = m.x, y = m.y + 1 + (m.hover || 0), z = m.z;
  const tx = p.pos.x - x, ty = p.pos.y + 1.2 - y, tz = p.pos.z - z;
  D.use(sparkDice(x, z, colors, 10, 3), () => {
    for (let i = 0; i < v.n(10); i++) {
      const t = R(1.2, 2);
      v.spark(x + R(-0.2, 0.2), y + R(-0.2, 0.2), z + R(-0.2, 0.2), tx * t, ty * t + R(0, 1), tz * t, colors[i % colors.length], R(0.06, 0.1), 0.45, 0, 0);
    }
  });
}

/** Each proc: what it does and how it looks. (x, y, z) is the struck foe's chest. */
const PROC = {
  burn(game, m, dmg, pw, x, y, z) {
    fireExplosion(game, x, y, z, 0.55);
    m.afflict('burn', 4, Math.max(1, dmg * pw));
  },
  chill(game, m, dmg, pw, x, y, z) {
    iceBurst(game, x, y, z, 0.8);
    m.afflict('slow', 3, 0.55);
  },
  poison(game, m, dmg, pw, x, y, z) {
    toxinPuff(game, x, y, z, 0.9);
    m.afflict('poison', 5, Math.max(1, dmg * pw));
  },
  drain(game, m, dmg, pw, x, y, z) {
    game.fx.burst(x, y, z, [0x9a0a14, 0xd01828, 0x6a0008], 12, 3, 0.07, 0.6, 9, 1);
    drainStream(game, m, [0xd01828, 0xff3040, 0x9a0a14]);
    bonusHit(game, m, dmg * pw);
    mend(game, 0.03);
  },
  shock(game, m, dmg, pw, x, y, z) {
    zapBurst(game, x, y, z, 0.9);
    bonusHit(game, m, dmg * pw);
  },
  stun(game, m, dmg, pw, x, y, z) {
    zapBurst(game, x, y, z, 1.1);
    game.vfx.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xa8b8ff, r0: 0.2, r1: 2.2, life: 0.35, thick: 0.16 });
    bonusHit(game, m, dmg * pw);
    if (!m.dead) m.afflict('stun', 0.9, 0);
  },
  holy(game, m, dmg, pw, x, y, z) {
    holyBurst(game, x, y, z, 1.2);
    bonusHit(game, m, dmg * pw);
    mend(game, 0.03);
  },
  shadow(game, m, dmg, pw, x, y, z) {
    voidBurst(game, x, y, z, 1, 0x8a4aff);
    bonusHit(game, m, dmg * pw);
  },
  inferno(game, m, dmg, pw, x, y, z) {
    fireExplosion(game, x, y, z, 1.4);
    bonusHit(game, m, dmg * pw);
    if (!m.dead) m.afflict('burn', 4, Math.max(1, dmg * 0.15));
    for (const o of near(game, m, 3)) {
      o.afflict('burn', 3, Math.max(1, dmg * 0.1));
      bonusHit(game, o, dmg * pw * 0.5);
    }
  },
  freeze(game, m, dmg, pw, x, y, z) {
    iceBurst(game, x, y, z, 1.4);
    game.vfx.prism(x, y - 1, z, { w: 0.9, h: 2.2, segs: 6, color: 0x9fe0ff, core: 0xffffff, rise: 0.06, hold: 0.5, fall: 0.3, taper: 0.4, alpha: 0.45 });
    bonusHit(game, m, dmg * pw);
    if (!m.dead) m.afflict('stun', 1.2, 0);
    for (const o of near(game, m, 3)) o.afflict('slow', 2.5, 0.55);
  },
  reap(game, m, dmg, pw, x, y, z) {
    if (!(m.maxHp > 0) || m.hp > m.maxHp * 0.3) return false;
    voidBurst(game, x, y, z, 0.6, 0x6affd8);
    drainStream(game, m, [0x6affd8, 0xbfffee]);
    bonusHit(game, m, dmg * pw);
    return 'quiet';
  },
  chain(game, m, dmg, pw, x, y, z) {
    zapBurst(game, x, y, z, 0.8);
    const targets = near(game, m, 7).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, 2);
    let from = { x, y, z };
    for (const o of targets) {
      const to = { x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z };
      lightningArc(game, from, to);
      bonusHit(game, o, dmg * pw);
      from = to;
    }
    bonusHit(game, m, dmg * pw * 0.5);
  },
  plague(game, m, dmg, pw, x, y, z) {
    toxinPuff(game, x, y, z, 1.6);
    game.vfx.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xa8e030, r0: 0.3, r1: 3.5, life: 0.5, thick: 0.18, fill: 0.15 });
    m.afflict('poison', 6, Math.max(1, dmg * pw));
    for (const o of near(game, m, 3.5)) o.afflict('poison', 5, Math.max(1, dmg * pw * 0.8));
  },
  dragon(game, m, dmg, pw, x, y, z) {
    const v = game.vfx;
    const p = game.player;
    // A cone of dragon breath from the hunter through the foe.
    const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    D.use(sparkDice(x, z, 'dragon', 18), () => {
      for (let i = 0; i < v.n(18); i++) {
        const a = Math.atan2(dz, dx) + R(-0.4, 0.4);
        const sp = R(6, 11);
        v.spark(p.pos.x + (dx / d) * 0.8, p.pos.y + 1.3, p.pos.z + (dz / d) * 0.8, Math.cos(a) * sp, R(-0.5, 1.5), Math.sin(a) * sp, i % 3 ? 0xff9a1a : 0xffe060, R(0.1, 0.18), 0.45, -1, 1.5);
      }
    });
    fireExplosion(game, x, y, z, 1.6);
    bonusHit(game, m, dmg * pw);
    if (!m.dead) m.afflict('burn', 5, Math.max(1, dmg * 0.2));
  },
  star(game, m, dmg, pw, x, y, z) {
    const v = game.vfx;
    const gy = game.world.heightAt(x, z);
    // A falling star: a streak from the sky, then a burst of starlight.
    v.prism(x, gy, z, { w: 0.35, h: 9, segs: 4, color: 0xc8b0ff, core: 0xffffff, rise: 0.04, hold: 0.06, fall: 0.3, taper: 0.2, alpha: 0.6 });
    holyBurst(game, x, y, z, 1.4);
    v.ring(x, gy + 0.12, z, { color: 0xe0d0ff, r0: 0.3, r1: 3, life: 0.45, thick: 0.18, fill: 0.2 });
    D.use(sparkDice(x, z, 'star', 10), () => {
      for (let i = 0; i < v.n(10); i++) {
        const a = (i / 10) * TAU;
        v.spark(x, gy + 0.4, z, Math.cos(a) * 4, R(2, 5), Math.sin(a) * 4, i % 2 ? 0xffffff : 0xc8b0ff, 0.1, 0.6, 9, 0.6);
      }
    });
    bonusHit(game, m, dmg * pw);
    for (const o of near(game, m, 3)) bonusHit(game, o, dmg * pw * 0.5);
  },
  void(game, m, dmg, pw, x, y, z) {
    voidBurst(game, x, y, z, 1.5, 0xb040ff);
    game.vfx.ring(x, y, z, { axis: 'cam', color: 0x2a0a44, r0: 2, r1: 0.1, life: 0.3, thick: 0.4, ease: 'lin' });
    bonusHit(game, m, dmg * pw);
  },
  eclipse(game, m, dmg, pw, x, y, z) {
    holyBurst(game, x - 0.3, y, z, 1.1);
    voidBurst(game, x + 0.3, y, z, 1.1, 0x6a7aff);
    game.vfx.ring(x, y, z, { axis: 'cam', color: 0xffb84a, r0: 0.1, r1: 1.8, life: 0.4, thick: 0.12 });
    bonusHit(game, m, dmg * pw);
    if (!m.dead) {
      m.afflict('burn', 4, Math.max(1, dmg * 0.12));
      m.afflict('slow', 3, 0.6);
    }
  },
  judgment(game, m, dmg, pw, x, y, z) {
    const v = game.vfx;
    holyBurst(game, x, y, z, 1.8);
    v.prism(x, y - 1, z, { w: 0.8, h: 8, segs: 6, color: 0xffe680, core: 0xffffff, rise: 0.05, hold: 0.2, fall: 0.4, taper: 0.15, alpha: 0.6 });
    v.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xffe680, r0: 0.2, r1: 2.6, life: 0.45, thick: 0.16 });
    bonusHit(game, m, dmg * pw);
    if (!m.dead) m.afflict('stun', 0.6, 0);
    mend(game, 0.04);
  },
};

/**
 * A weapon enchantment's proc as another hunter's screen shows it: the same effect, on the same foe (or at the point
 * their screen struck when this screen has no such monster). `game` is a looks-only stand-in (src/net/remoteFx.js).
 */
export function enchantProcFx(game, type, m, x, y, z) {
  if (!PROC[type] || !m) return false;
  // Soul Reaper only shows on a foe low enough to reap: the hunter's screen already found it so.
  const foe = type === 'reap' ? Object.assign(Object.create(m), { hp: 0 }) : m;
  game._enchProc = true;
  const rare = game._rareProc;
  game._rareProc = true;
  try {
    PROC[type](game, foe, 1, 0, x, y, z);
  } finally {
    game._enchProc = false;
    game._rareProc = rare;
  }
  return true;
}

/**
 * Called for every landed weapon or spell hit (not damage over time): lifesteal, then the weapon enchantment's proc.
 * Returns the proc type that fired, or null.
 */
export function onEnchantHit(game, m, dmg, kind, rand = Math.random) {
  if (game._enchProc || kind === 'dot' || !m) return null;
  const s = st(game);
  const p = game.player;
  if (s.mods.leech > 0 && p && !p.dead && dmg > 0) {
    const before = p.hp;
    p.heal(dmg * s.mods.leech);
    const got = Math.round(p.hp - before);
    if (got > 0 && p.pos) game.hud?.floatText?.(...game.screenOf(p.pos.x, p.pos.y + 1.9, p.pos.z), '+' + got, 'heal');
  }
  const e = s.weapon;
  const proc = e?.proc;
  if (!proc || !PROC[proc.type] || m.dead || game._rareProc) return null;
  if (rand() >= proc.chance) return null;
  const x = m.x, y = m.y + 1 + (m.hover || 0), z = m.z;
  game._enchProc = true;
  // Rare-drop procs should not chain off an enchantment's bonus hits.
  const rare = game._rareProc;
  game._rareProc = true;
  let out;
  try {
    out = PROC[proc.type](game, m, dmg, proc.power, x, y, z);
  } finally {
    game._enchProc = false;
    game._rareProc = rare;
  }
  if (out === false) return null;
  tell(game, { k: 'ench', a: proc.type, ...(m.serverId ? { m: String(m.serverId) } : {}), p: [r2(x), r2(y), r2(z)] });
  if (out !== 'quiet') game.hud?.floatText?.(...game.screenOf(x, y + 0.9, z), e.name, 'crit');
  return proc.type;
}

/* ------------------------------------------------------------------ when struck */

function nearestFoe(game, x, z, r = 4) {
  let best = null;
  let bd = r;
  for (const m of game.monsters || []) {
    if (!m || m.dead) continue;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

/**
 * One armor guard answering a blow from (fromX, fromZ): what it does and how it looks. `g` is { power, enchant }.
 * Another hunter's screen calls it on its looks-only stand-in game, where nothing it does can hurt or heal.
 */
export function fireGuard(game, type, g, fromX, fromZ) {
  const p = game.player;
  const lvl = game.progress?.hunterLevel || 1;
  const px = p.pos.x, py = p.pos.y + 1.1, pz = p.pos.z;
  const say = (text) => game.hud?.floatText?.(...game.screenOf(px, py + 1.4, pz), text, 'gold');
  const foe = nearestFoe(game, fromX, fromZ);
  if (type === 'thorns') {
    if (!foe) return false;
    game.vfx.sparks(foe.x, foe.y + 1, foe.z, g.enchant?.id === 'aegis' ? [0xffe680, 0xffffff] : [0x8ac040, 0x3a5a18], 10, 4, 0.07, 0.4, 6);
    game.retaliate?.(fromX, fromZ, Math.round(g.power * (1 + lvl * 0.1)), 'spell');
  } else if (type === 'chill') {
    if (!foe) return false;
    iceBurst(game, foe.x, foe.y + 1, foe.z, 0.7);
    game.retaliate?.(fromX, fromZ, 0, 'chill');
  } else if (type === 'burn') {
    if (!foe) return false;
    fireExplosion(game, foe.x, foe.y + 1, foe.z, 0.6);
    foe.afflict('burn', 4, Math.max(1, g.power * (1 + lvl * 0.05)));
  } else if (type === 'shock') {
    if (!foe) return false;
    lightningArc(game, { x: px, y: py, z: pz }, { x: foe.x, y: foe.y + 1 + (foe.hover || 0), z: foe.z });
    game.retaliate?.(fromX, fromZ, Math.round(g.power * (1 + lvl * 0.1)), 'spell');
  } else if (type === 'barrier') {
    p.enchBarrierT = 3;
    game.vfx.ring(px, py, pz, { axis: 'cam', color: 0x6fb8ff, r0: 0.3, r1: 1.4, life: 0.5, thick: 0.18, fill: 0.15 });
    game.vfx.sparks(px, py, pz, [0x6fb8ff, 0xc8e8ff], 10, 2.5, 0.06, 0.5, 0);
    say('Mana Shield');
  } else if (type === 'heal') {
    const got = mend(game, g.power);
    game.vfx.sparks(px, py, pz, [0xff9ad8, 0x9af0a0, 0xffffff], 12, 2, 0.07, 0.7, -2);
    if (got > 0) say('+' + got);
  } else if (type === 'phase') {
    p.invuln = Math.max(p.invuln || 0, g.power);
    game.vfx.glow(px, py, pz, 0xc0b8ff, 2.4, 0.6, { grow: 0.6, gain: 0.5 });
    say('Phased');
  } else return false;
  return true;
}

/** Called after the hunter takes a blow from (fromX, fromZ). Rolls each armor guard. */
export function onEnchantHurt(game, fromX, fromZ, rand = Math.random) {
  const s = st(game);
  const p = game.player;
  if (!p || p.dead) return [];
  const fired = [];
  for (const [type, g] of Object.entries(s.guards)) {
    if (rand() >= g.chance) continue;
    fired.push(type);
    if (fireGuard(game, type, g, fromX, fromZ) && g.enchant?.id) tell(game, { k: 'guard', a: type, e: g.enchant.id, p: [r2(fromX), 0, r2(fromZ)] });
  }
  return fired;
}

/**
 * Phoenix's look and cooldown after a rebirth. World 1 already restored health; the hunter's own screen
 * (phoenixRebirth) restores it here when there is no world.
 */
export function honorPhoenix(game) {
  const p = game.player;
  if (!p) return;
  game.phoenixCd = PHOENIX_COOLDOWN;
  p.invuln = Math.max(p.invuln || 0, 2);
  phoenixFx(game);
  tell(game, { k: 'phoenix' });
  game.hud?.banner?.('Phoenix', 'Reborn from the flames', 2000);
}

/** A killing blow: Phoenix (if worn and ready) leaves the hunter alive. Returns true when it did. */
export function phoenixRebirth(game) {
  const s = st(game);
  const p = game.player;
  if (!p || !(s.phoenix > 0) || game.phoenixCd > 0) return false;
  p.hp = Math.max(1, Math.round(p.maxHp * s.phoenix));
  honorPhoenix(game);
  return true;
}

/** Phoenix's burst of fire round a hunter reborn. */
export function phoenixFx(game) {
  const p = game.player;
  const x = p.pos.x, y = p.pos.y + 1, z = p.pos.z;
  fireExplosion(game, x, y, z, 1.8);
  const v = game.vfx;
  v.prism(x, y - 1, z, { w: 0.9, h: 5, segs: 6, color: 0xff8a1a, core: 0xfff0a0, rise: 0.06, hold: 0.25, fall: 0.5, taper: 0.4, alpha: 0.6 });
  D.use(actorDice(p, 'phoenix'), () => {
    for (let i = 0; i < v.n(16); i++) {
      const a = (i / 16) * TAU;
      v.spark(x, y, z, Math.cos(a) * 3, R(3, 6), Math.sin(a) * 3, i % 2 ? 0xffd040 : 0xff4a10, 0.12, 0.9, 4, 0.6);
    }
  });
}
