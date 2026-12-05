// What a hunter is doing, as their own screen draws it, so every other screen on World 1 can draw the same.
//
// The sender reads it off its own Player (captureAct) and sends it with each pose. The world server checks its
// shape (cleanAct, shared by both sides) and passes it on. Each receiving screen drives a real Player with it
// (applyAct), so other hunters are drawn by exactly the code that draws the local hunter. Looks only: nothing in
// here changes health, damage, loot or progress anywhere.

export const ACT_STATES = ['idle', 'attack', 'roll', 'dead', 'stagger', 'use', 'gather'];
/** Farther than a hunter can run between two poses (sprint, leap and knock-back included): a jump, not a run. */
export const WARP_JUMP = 16;
const STATE_SET = new Set(ACT_STATES);
const KIND = /^[a-z0-9_-]{1,24}$/;
const GATHER_ANIMS = new Set(['mine', 'chop', 'light', 'cook', 'net', 'cast', 'wait', 'bite']);

const num = (v, lo, hi, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const r2 = (v) => Math.round(v * 100) / 100;
const kind = (v) => (typeof v === 'string' && KIND.test(v) ? v : null);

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
  }
  if (p.sipping) {
    a.sip = 1;
    const fx = p.useFx || {};
    a.uf = [fx.heal > 0 ? 1 : 0, fx.mana > 0 ? 1 : 0];
  }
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
  }
  if (raw.sip) {
    a.sip = 1;
    a.uf = Array.isArray(raw.uf) ? [raw.uf[0] ? 1 : 0, raw.uf[1] ? 1 : 0] : [0, 0];
  }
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
  if (Array.isArray(raw.fl) && raw.fl.length === 4) a.fl = raw.fl.map((v) => num(v, -4000, 4000));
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
  if (!(a.g && b.g && a.g[0] === b.g[0] && a.s === b.s)) return pick;
  let gu = b.g[1];
  // A looping stroke (chop, mine) runs 0..1 and starts again: never run it backwards across the wrap.
  if (gu < a.g[1] - 0.5) gu += 1;
  const v = (a.g[1] + (gu - a.g[1]) * u) % 1;
  return { ...pick, g: [pick.g[0], v, a.g[2] + (b.g[2] - a.g[2]) * u] };
}

const near = (x, y, tol) => Math.abs(x - y) <= tol;

/**
 * Bring a Player (another hunter's figure) to the act. Timers already running on the figure keep running
 * between acts; a timer is only reset when the act shows something new (a fresh hit, a new cast, a new state)
 * or the figure has drifted from it. `hooks.onStow(on)` is told when the weapon goes away or comes back.
 */
export function applyAct(p, act, hooks = {}) {
  if (!p || !act) return;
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
    p.gatherReady = !!act.gr;
  } else if (p.state !== 'gather') {
    p.gAnim = null;
    p.gatherReady = false;
  }
  // A new hit flushes the figure red, as on the hunter's own screen.
  if ((act.h || 0) > (p.hurtT || 0) + 0.05) p.hurtT = act.h;
  if ((act.i || 0) > (p.invuln || 0) + 0.1 || (!act.i && p.invuln > 0.3)) p.invuln = act.i || 0;
  p.chillT = act.ch ? Math.max(p.chillT || 0, 0.3) : 0;
  if (act.ca && (p.castAnim !== act.ca || p.castT <= 0) && act.ct > 0.05) {
    p.castAnim = act.ca;
    p.castT = act.ct;
    p.castDur = act.cd || act.ct;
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
  if (act.sip && !p.sipping) {
    p.useFx = { heal: act.uf?.[0] ? 1 : 0, mana: act.uf?.[1] ? 1 : 0 };
    p.potionDone = false;
    p.beginSip(act.hk || 'potion');
  } else if (!act.sip && p.sipping) p.endSip();
  if (!p.sipping) hooks.hand?.(act.hk, act.so);
}
