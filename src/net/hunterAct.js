// What a hunter is doing, as their own screen draws it, so every other screen on World 1 can draw the same.
import { ELEMENTALS } from '../data/elementals.js';
import { isMountKind } from '../data/mounts.js';
//
// The sender reads it off its own Player (captureAct) and sends it with each pose. The world server checks its
// shape (cleanAct, shared by both sides) and passes it on. Each receiving screen drives a real Player with it
// (applyAct), so other hunters are drawn by exactly the code that draws the local hunter. Looks only: nothing in
// here changes health, damage, loot or progress anywhere.

export const ACT_STATES = ['idle', 'attack', 'roll', 'dead', 'stagger', 'use', 'gather'];
/** Farther than a hunter can run between two poses (sprint, leap and knock-back included): a jump, not a run. */
export const WARP_JUMP = 16;
const STATE_SET = new Set(ACT_STATES);
/** Lasting ground zones, by one letter (src/systems/skillcast.js ZONE_KINDS): toxic, holy, rain, frost, blight, smoke. */
export const ZONE_LETTERS = ['t', 'h', 'r', 'f', 'b', 's'];
const ZONES = new Set(ZONE_LETTERS);
const KIND = /^[a-z0-9_-]{1,24}$/;
const GATHER_ANIMS = new Set(['mine', 'chop', 'shear', 'light', 'cook', 'net', 'cast', 'wait', 'bite', 'catch', 'serve', 'bury', 'smith', 'smelt']);

/** The strokes with a fish in them: landed (src/systems/catchHaul.js), turned on the spit, or taken off it (cookSpit.js). */
const FISH_ANIMS = new Set(['catch', 'cook', 'serve']);

const num = (v, lo, hi, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const r2 = (v) => Math.round(v * 100) / 100;
/** Casts that last as long as work in the hands does (Game.startWork, Game.disenchantPiece). */
const HELD_CAST = /^(carve|fletch|string|spin|weave|sew|tan|disenchant)/;
const kind = (v) => (typeof v === 'string' && KIND.test(v) ? v : null);

/**
 * Buffs that show on the hunter while they last (war cry, bulwark, iron skin, faith, retribution, titan, guardian,
 * avatar, ascension, might, pack tactics, the Mana Shield barrier), by their short wire name. Their glows and
 * auras are drawn by the skill effect code from these timers, so another screen keeps them exactly as long.
 */
export const BUFFS = {
  wc: 'warcryT', bw: 'bulwarkT', pa: 'packT', ir: 'ironT', ih: 'ironHits', fa: 'faithT', rb: 'retribT',
  ti: 'titanT', av: 'avatarT', gu: 'guardianT', as: 'ascendT', mi: 'mightT', eb: 'enchBarrierT',
  // The Rogue's (src/systems/rogue.js): stealth, evasion, sprint, blade flurry, crippling poison, shadow dance, the blur of A Thousand Cuts.
  st: 'stealthT', ev: 'evasionT', sp: 'sprintT', fl: 'flurryT', cp: 'cripT', sd: 'danceT', bl: 'blurT',
};
const r1 = (v) => Math.round(v * 10) / 10;
/**
 * What an elemental's numbers may be, in the order shareElemental gives them: x, y, z, yaw, speed, stride, attack,
 * seconds into it, attacks made, aim x y z, age, time left, buff left. [lowest, highest, whole number].
 */
const EL_RANGE = [
  [-4000, 4000], [-200, 400], [-4000, 4000], [-Math.PI * 8, Math.PI * 8], [0, 30], [0, Math.PI * 2], [-1, 3, 1],
  [0, 5], [0, 65535, 1], [-4000, 4000], [-200, 400], [-4000, 4000], [0, 99], [0, 120], [0, 20],
];

/** The act of the local hunter, from its Player. `extra` carries what lives outside the Player (the fishing line). */
export function captureAct(p, extra = {}) {
  if (!p) return null;
  const a = {
    s: STATE_SET.has(p.state) ? p.state : 'idle',
    t: r2(Math.min(60, p.stateT || 0)),
    d: r2(p.stateDur > 60 ? 0 : p.stateDur || 0),
    c: p.combo || 0,
    hk: p.heldKind || null,
  };
  if (p.stow) a.so = p.stow.phase === 'in' ? 'in' : 'out';
  if (p.state === 'gather' && p.gAnim && GATHER_ANIMS.has(p.gAnim.name)) {
    a.g = [p.gAnim.name, r2(p.gAnim.u || 0), r2(p.gAnim.dip || 0)];
    a.gr = p.gatherReady ? 1 : 0;
    // The fish being landed or cooked.
    if (FISH_ANIMS.has(p.gAnim.name) && p.gAnim.fish) a.fi = p.gAnim.fish;
  }
  if (p.sipping) {
    a.sip = 1;
    const fx = p.useFx || {};
    // How much it gives, for the same burst and the same "+N" over the hunter on every screen.
    a.uf = [Math.max(0, Math.round(fx.heal || 0)), fx.mana > 0 ? 1 : 0, Math.max(0, Math.round(Math.min(fx.mana || 0, (p.maxMana || 0) - (p.mana || 0))))];
  }
  // Eating from the bag (no bottle): the bite lands with the same burst and "+N" everywhere.
  if (p.state === 'use' && !p.sipping && p.useFx?.eat) a.et = Math.max(1, Math.round(p.useFx.heal || 1));
  if (p.castT > 0 && p.castAnim) {
    a.ca = p.castAnim;
    a.ct = r2(p.castT);
    a.cd = r2(p.castDur || p.castT);
  }
  if (p.hurtT > 0) a.h = r2(p.hurtT);
  if (p.invuln > 0) a.i = r2(p.invuln);
  if (p.chillT > 0) a.ch = 1;
  if (p.shielding) a.sh = 1;
  if (p.torchOn) a.tc = 1;
  if (p.leapArm || p.leapT > 0) a.lp = [p.leapArm ? 1 : 0, r2(p.leapT || 0)];
  if (Math.abs(p.vy || 0) > 0.05) a.vy = r2(p.vy);
  if (p.warpSeq) a.wp = p.warpSeq % 100;
  // Just arrived: a hunter who only now comes into view still sees the flash.
  if (p.warpSeq && p.warpAt && Date.now() - p.warpAt < 800) a.wn = 1;
  if (extra.line) a.fl = extra.line.map(r2);
  let bf = null;
  for (const [k, key] of Object.entries(BUFFS)) {
    const v = Number(p[key]);
    if (v > 0) (bf ||= {})[k] = k === 'ih' ? Math.round(v) : Math.max(0.1, r1(v));
  }
  if (bf) a.bf = bf;
  // The hunter's pet, where and how their screen draws it: [kind, x, y, z, yaw, speed, attack, pouncing, bites, pounces].
  if (extra.pet) a.pe = [extra.pet[0], ...extra.pet.slice(1, 7).map(r2), extra.pet[7] ? 1 : 0, extra.pet[8] | 0, extra.pet[9] | 0];
  // ...and where its legs are in their stride, so every screen steps it alike.
  if (a.pe && Number.isFinite(extra.pet[10])) a.pe.push(r2(extra.pet[10]));
  // Their elemental, the same way (src/systems/elementals.js shareElemental).
  if (extra.elemental) a.el = [extra.elemental[0], ...extra.elemental.slice(1).map(r2)];
  // The ground zones the hunter has down (src/systems/skillcast.js shareZones): [kind, x, z, seconds left, radius].
  if (extra.zones?.length) a.zn = extra.zones.slice(0, 4).map(([k, x, z, t, r]) => [k, r2(x), r2(z), r1(t), r1(r)]);
  // The storage crate this hunter has open: its lid stands open on every screen nearby.
  if (extra.crate) a.sc = 1;
  // The horse under them (src/data/mounts.js), drawn under them on every screen.
  if (p.mountKind) a.mt = p.mountKind;
  return a;
}

/** The same act, checked: unknown fields dropped, numbers clamped, names limited to plain ids. */
export function cleanAct(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const a = {
    s: STATE_SET.has(raw.s) ? raw.s : 'idle',
    t: num(raw.t, 0, 60),
    d: num(raw.d, 0, 60),
    c: Math.round(num(raw.c, 0, 2)),
    hk: kind(raw.hk),
  };
  if (raw.so === 'in' || raw.so === 'out') a.so = raw.so;
  if (Array.isArray(raw.g) && GATHER_ANIMS.has(raw.g[0])) {
    a.g = [raw.g[0], num(raw.g[1], 0, 1), num(raw.g[2], -1, 1)];
    a.gr = raw.gr ? 1 : 0;
    if (FISH_ANIMS.has(raw.g[0]) && kind(raw.fi)) a.fi = raw.fi;
  }
  if (raw.sip) {
    a.sip = 1;
    a.uf = Array.isArray(raw.uf) ? [Math.round(num(raw.uf[0], 0, 99999)), raw.uf[1] ? 1 : 0, Math.round(num(raw.uf[2], 0, 99999))] : [0, 0, 0];
  }
  if (raw.et && a.s === 'use') a.et = Math.max(1, Math.round(num(raw.et, 1, 99999)));
  if (kind(raw.ca)) {
    a.ca = raw.ca;
    a.ct = num(raw.ct, 0, 5);
    a.cd = num(raw.cd, 0, 5);
  }
  if (raw.h != null) a.h = num(raw.h, 0, 1);
  if (raw.i != null) a.i = num(raw.i, 0, 5);
  if (raw.ch) a.ch = 1;
  if (raw.sh) a.sh = 1;
  if (raw.tc) a.tc = 1;
  if (Array.isArray(raw.lp)) a.lp = [raw.lp[0] ? 1 : 0, num(raw.lp[1], 0, 5)];
  if (raw.vy != null) a.vy = num(raw.vy, -60, 60);
  // The water spot a hunter fishes, or the fire they cook on, [x, y, z] (Gathering.shareLine): their line and
  // splashes are drawn out to it, their rotisserie stands over it.
  if (Array.isArray(raw.fl) && raw.fl.length === 3) a.fl = raw.fl.map((v) => num(v, -4000, 4000));
  if (raw.bf && typeof raw.bf === 'object' && !Array.isArray(raw.bf)) {
    let bf = null;
    for (const k of Object.keys(BUFFS)) {
      const v = num(raw.bf[k], 0, k === 'ih' ? 20 : 120);
      if (v > 0) (bf ||= {})[k] = v;
    }
    if (bf) a.bf = bf;
  }
  if (Array.isArray(raw.pe) && (raw.pe.length === 10 || raw.pe.length === 11) && kind(raw.pe[0])) {
    const e = raw.pe;
    a.pe = [e[0], num(e[1], -4000, 4000), num(e[2], -200, 400), num(e[3], -4000, 4000), num(e[4], -Math.PI * 8, Math.PI * 8),
      num(e[5], 0, 30), num(e[6], 0, 1), e[7] ? 1 : 0, Math.round(num(e[8], 0, 1e6)), Math.round(num(e[9], 0, 1e6))];
    if (e.length === 11) a.pe.push(num(e[10], 0, Math.PI * 2));
  }
  if (Array.isArray(raw.el) && raw.el.length === EL_RANGE.length + 1 && Object.prototype.hasOwnProperty.call(ELEMENTALS, raw.el[0])) {
    a.el = [raw.el[0], ...EL_RANGE.map(([lo, hi, whole], i) => (whole ? Math.round(num(raw.el[i + 1], lo, hi)) : num(raw.el[i + 1], lo, hi)))];
  }
  if (Array.isArray(raw.zn)) {
    const zn = raw.zn.slice(0, 4).filter((e) => Array.isArray(e) && e.length === 5 && ZONES.has(e[0]))
      .map((e) => [e[0], num(e[1], -4000, 4000), num(e[2], -4000, 4000), num(e[3], 0, 20), num(e[4], 0.5, 10, 3)]);
    if (zn.length) a.zn = zn;
  }
  if (raw.sc) a.sc = 1;
  if (isMountKind(raw.mt)) a.mt = raw.mt;
  if (raw.wp != null) a.wp = Math.round(num(raw.wp, 0, 99));
  if (raw.wn) a.wn = 1;
  return a;
}

/** Between two acts of the same hunter `u` of the way from a to b: the gathering stroke runs on, wrapping at 1. */
export function blendAct(a, b, u) {
  if (!a || !b) return b || a || null;
  let pick = u < 0.5 ? a : b;
  // The state clock runs on between the two, as it did on the hunter's screen.
  if (a.s === b.s && b.t >= a.t) pick = { ...pick, t: a.t + (b.t - a.t) * u };
  // The pet moves smoothly between the two, as the hunter does.
  if (a.pe && b.pe && a.pe[0] === b.pe[0]) {
    const L = (i) => a.pe[i] + (b.pe[i] - a.pe[i]) * u;
    let dy = (b.pe[4] - a.pe[4]) % (Math.PI * 2);
    if (dy > Math.PI) dy -= Math.PI * 2;
    if (dy < -Math.PI) dy += Math.PI * 2;
    pick = { ...pick, pe: [a.pe[0], L(1), L(2), L(3), a.pe[4] + dy * u, L(5), L(6), pick.pe?.[7] ?? 0, pick.pe?.[8] ?? 0, pick.pe?.[9] ?? 0] };
    // The stride only runs forward: from a's to b's the short way on, across the turn.
    if (a.pe.length > 10 && b.pe.length > 10) {
      const TAU = Math.PI * 2;
      const run = (((b.pe[10] - a.pe[10]) % TAU) + TAU) % TAU;
      pick.pe.push((a.pe[10] + run * u) % TAU);
    }
  }
  // So does the elemental: where it is and how far through its blow, while it is the same blow.
  if (a.el && b.el && a.el[0] === b.el[0] && Math.hypot(b.el[1] - a.el[1], b.el[3] - a.el[3]) < WARP_JUMP) {
    const el = [...(u < 0.5 ? a.el : b.el)];
    for (const i of [1, 2, 3, 5]) el[i] = a.el[i] + (b.el[i] - a.el[i]) * u;
    const TAU = Math.PI * 2;
    let dy = (b.el[4] - a.el[4]) % TAU;
    if (dy > Math.PI) dy -= TAU;
    if (dy < -Math.PI) dy += TAU;
    el[4] = a.el[4] + dy * u;
    el[6] = (a.el[6] + ((((b.el[6] - a.el[6]) % TAU) + TAU) % TAU) * u) % TAU;
    if (a.el[9] === b.el[9] && a.el[7] === b.el[7]) for (const i of [8, 10, 11, 12]) el[i] = a.el[i] + (b.el[i] - a.el[i]) * u;
    pick = { ...pick, el };
  }
  if (!(a.g && b.g && a.g[0] === b.g[0] && a.s === b.s)) return pick;
  let gu = b.g[1];
  // A looping stroke (chop, mine) runs 0..1 and starts again: never run it backwards across the wrap.
  const wraps = gu < a.g[1] - 0.5;
  if (wraps) gu += 1;
  const at = a.g[1] + (gu - a.g[1]) * u;
  // One that plays once (a catch, a fish cooked and served) ends at 1: that is its end, not its start again.
  const v = wraps ? at % 1 : at;
  // Which side a chop comes from changes with the stroke, never part way through one.
  if (a.g[0] === 'chop') return { ...pick, g: [pick.g[0], v, gu >= 1 && at < 1 ? a.g[2] : b.g[2]] };
  return { ...pick, g: [pick.g[0], v, a.g[2] + (b.g[2] - a.g[2]) * u] };
}

const near = (x, y, tol) => Math.abs(x - y) <= tol;

/**
 * Bring a Player (another hunter's figure) to the act. Timers already running on the figure keep running
 * between acts; a timer is only reset when the act shows something new (a fresh hit, a new cast, a new state)
 * or the figure has drifted from it. `hooks.onStow(on)` is told when the weapon goes away or comes back;
 * `hooks.mount(kind)` puts the figure on its horse (or takes it off) when it can be drawn without a hitch.
 */
export function applyAct(p, act, hooks = {}) {
  if (!p || !act) return;
  // Up into the saddle or down out of it first, so the hands below are dressed for it.
  if (hooks.mount) hooks.mount(act.mt || null);
  else p.setMount?.(act.mt || null);
  const owned = hooks.swingOwned?.() || false;
  // A swing told by the world is played whole on its own clock; the pose stream does not start or stop it.
  if (!owned) {
    const s = act.s === 'attack' && hooks.swingsTold ? 'idle' : act.s;
    if (p.state !== s) {
      const wasDead = p.state === 'dead';
      if (p.sipping && s !== 'use') p.endSip();
      p.state = s;
      p.stateT = act.t;
      p.stateDur = act.d || (s === 'gather' ? 1e9 : 0.4);
      // A new drink or bite: its gulp is still to land.
      if (s === 'use') p.potionDone = act.t > 0.6;
      if (s === 'dead') {
        p.dead = true;
        p.deadFx = false;
      } else if (wasDead) {
        p.dead = false;
        p.pivot.rotation.set(0, 0, 0);
      }
      if (s === 'attack') hooks.onAttack?.(act);
    } else {
      if (!near(p.stateT, act.t, 0.2)) p.stateT = act.t;
      if (act.d) p.stateDur = act.d;
    }
  }
  p.combo = owned ? p.combo : act.c;
  p.shielding = !!act.sh;
  p.torchOn = !!act.tc;
  if (act.g) {
    p.gAnim = { name: act.g[0], u: act.g[1], dip: act.g[2] };
    if (act.fi) p.gAnim.fish = act.fi;
    if (act.fl) p.gAnim.at = act.fl;
    p.gatherReady = !!act.gr;
  } else if (p.state !== 'gather') {
    p.gAnim = null;
    p.gatherReady = false;
  }
  // Hidden (Stealth, Vanish, a Smoke Bomb's smoke, Shadow Dance): the figure is the same faint shade here as on the
  // hunter's own screen (Player.veil), for exactly as long.
  p.stealthT = act.bf?.st || 0;
  p.danceT = act.bf?.sd || 0;
  // A new hit flushes the figure red, as on the hunter's own screen.
  if ((act.h || 0) > (p.hurtT || 0) + 0.05) p.hurtT = act.h;
  if ((act.i || 0) > (p.invuln || 0) + 0.1 || (!act.i && p.invuln > 0.3)) p.invuln = act.i || 0;
  p.chillT = act.ch ? Math.max(p.chillT || 0, 0.3) : 0;
  if (act.ca && (p.castAnim !== act.ca || p.castT <= 0) && act.ct > 0.05) {
    p.castAnim = act.ca;
    p.castT = act.ct;
    p.castDur = act.cd || act.ct;
  } else if (HELD_CAST.test(p.castAnim || '') && p.castT > 0) {
    // Work held in the hands (crafting, disenchanting) follows the hunter's own screen: topped up while it runs,
    // and let go as soon as they stop, instead of playing out the rest of the cast.
    if (!act.ca) p.castT = Math.min(p.castT, 0.3);
    else if (act.ca === p.castAnim && Math.abs(act.ct - p.castT) > 0.4) {
      p.castT = act.ct;
      p.castDur = act.cd || p.castDur;
    }
  }
  if (act.lp) {
    p.leapArm = !!act.lp[0];
    p.leapT = act.lp[1];
  } else {
    p.leapArm = false;
    p.leapT = 0;
  }
  // A journey by waygate, tome or ship: the arrival flash the traveller saw (Player.arriveFx), once per journey.
  if (act.wp != null && act.wp !== p.warpSeen) {
    if (p.warpSeen != null || act.wn) hooks.onWarp?.();
    p.warpSeen = act.wp;
  }
  if (act.vy != null) p.vy = act.vy;
  else if (Math.abs(p.vy || 0) > 0.05) p.vy = 0;
  // The hand: a drink, a tool, or the weapon drawn from or put back on its carry.
  if (act.et && p.state === 'use' && !act.sip) p.useFx = { heal: act.et, mana: 0, eat: true };
  if (act.sip && !p.sipping) {
    p.useFx = { heal: act.uf?.[0] || 0, mana: act.uf?.[1] ? act.uf[2] || 0 : 0, manaOn: !!act.uf?.[1] };
    p.potionDone = false;
    p.beginSip(act.hk || 'potion');
  } else if (!act.sip && p.sipping) p.endSip();
  if (!p.sipping) hooks.hand?.(act.hk, act.so);
}
