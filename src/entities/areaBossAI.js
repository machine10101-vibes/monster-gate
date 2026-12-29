import { kneeLift } from './limbJoints.js';
import { clamp } from '../engine/voxel.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { HIP_Y } from './pirates.js';
import { S } from '../data/pirates.js';
import { K, easeIn, easeOut, mixPose, poseRig } from './pirateAI.js';
import { blowTime, worldBlow } from './blow.js';
import { rigPose } from './bossSpecials.js';
import { attackClock, howOf, swingPose, turning } from './strokes.js';
import { crater, gust, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';
import { lay, lift, showMark } from './bossMarks.js';

/**
 * The brain and body language of a boss that keeps to a ring of ground and strikes with attacks that hit everyone
 * in their area at once (src/data/areaBoss.js): Urgoth, the Cyclops King (src/entities/cyclopsKingAI.js), Kharzul,
 * the Magma Lord (src/entities/magmaLordAI.js), Malzagoth, the Pit Tyrant (src/entities/pitTyrantAI.js) and Ankharet,
 * the Great Sphinx (src/entities/greatSphinxAI.js). Each of a boss's attacks plays one of these parts:
 *
 *   slam   the weapon comes over his head and down on the floor a stride ahead (a circle out in front)
 *   sweep  it goes round in a flat arc before him (a broad band)
 *   rush   he puts his shoulder down and runs a line
 *   throw  he tears something out of the floor and throws it far down the hall (a circle far out)
 *   hurl   as `throw`, but what he throws gathers out of the air over his hand
 *   fall   she looks up, and something comes down out of the dark (a circle far out)
 *   stomp  he stamps, and the floor heaves in a ring round him
 *   beam   something burns down one long line from his head (the King's eye)
 *   fan    he drives the weapon into the floor and three lines run out from it
 *   breath he breathes, or stares, down three lines at once
 *
 * and, for the courts of Hollowmere and the Loomdeep (src/entities/greatBossAI.js):
 *
 *   rake   both hands, one after the other, across his front      whirl   he goes round and round where he stands
 *   thrust the point goes out in front of him with a long step    leap    he jumps, and comes down where the mark lies
 *   lash   an arm comes over like a whip                          scream  his head goes back, and comes forward open
 *   raise  he draws both hands up, and something comes with them  cast    he pushes it away from him, open-handed
 *   volley his arms cross on his chest, and are flung wide
 *
 * They stand on the swordsman's skeleton (src/entities/grand/manBody.js), posed here with their own strokes; one with
 * another body (the Sphinx goes on four legs) brings its own poses as `body`. Solo,
 * `think` runs one and hurts the hunter. On World 1 the server runs him and hurts every hunter in the area; the
 * client only shows the windups and the strikes (`serverState`).
 *
 * `cfg`: { type, def, fx, scale, kit (bossKit), ring, inside, cooldown, rage, roles: { skill: part },
 *          pal: { tele, glow: [4], debris: [4], dust, arc: { color, hot }, scorch, beam },
 *          tones: { skill: [hz, seconds, wave] } for a windup with a sound of its own, live(m, info),
 *          strikes: { skill(m, api) } for a strike with effects of its own, teleOf(skill) the colour of its mark,
 *          head: { fwd, up } where its face is, in its own units; extra(p, info) moves what no other giant has (wings,
 *          a tail), alive and dead; ends: { part: pose } what his own weapon needs at the end of a stroke; body: { pose(p, info), dead(m, dt, c, info) } for one that is not on that rig }
 *
 * A boss on another rig (the lords of the two thrones, src/entities/throneLordAI.js) brings its own `animate` and
 * `dead`: `api.phase` tells it where in an attack he is, and `api.aura` draws the light and grit of a windup.
 */
export function makeAreaBoss(cfg) {
  const { type, scale: SCALE, kit, roles, pal } = cfg;
  const SK = kit.skills;
  const STATES = kit.states;
  const TYPES = new Set([type]);
  const DEFS = { [type]: cfg.def };
  const BOSS_FX = { accel: 7, accelFn: (m) => (roles[m.state] === 'rush' ? 40 : 7), knock: 0, stun: 0, heavy: true, rage: 0.5, slowmo: true, lift: 0, noLift: true, tele: pal.tele, ...cfg.fx };
  const FX = { [type]: BOSS_FX };
  const GLOW = pal.glow;
  const SOIL = soilOf(type);
  const DEBRIS = pal.debris;

  const busy = (m) => STATES.has(m.state);
  const holdsWarn = (m) => STATES.has(m.state) && m.state.endsWith('wind');
  const rand = ([a, b]) => a + Math.random() * (b - a);
  const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
  const lineSkill = (skill) => ['line', 'fan', 'cross'].includes(SK[skill]?.shape);
  /** An attack marked on the floor in more pieces than the shared marks have room for (src/entities/bossMarks.js draws these). */
  const inPieces = (s) => s.shape === 'star' || s.shape === 'spots' || (s.shape === 'fan' && !!s.n);

  /** The ground he keeps to: the middle of his hall, or a ring round his post anywhere else. */
  function ringOf(m) {
    const home = m.home || { x: m.x, z: m.z };
    return cfg.inside(home.x, home.z) ? cfg.ring : { x: home.x, z: home.z, r: 10 };
  }

  /** Where a lunge of `reach` (below zero: a leap back) ends, by the same rule the World 1 server uses: never out of his ring. */
  function lungeTo(m, reach, ring) {
    for (let d = Math.abs(reach); d > 0; d -= 0.5) {
      const x = m.x + Math.sin(m.yaw) * d * Math.sign(reach);
      const z = m.z + Math.cos(m.yaw) * d * Math.sign(reach);
      if (Math.hypot(x - ring.x, z - ring.z) > ring.r - 2) continue;
      return { x, z };
    }
    return { x: m.x, z: m.z };
  }

  /** An attack in several pieces has a mark for each: the first is the one every monster has, the rest go when the windup does. */
  function dropMarks(m) {
    for (const k of m.sideMarks || []) if (k.slot.owner === m) m.game?.fx?.cancelTelegraph?.(k.slot);
    m.sideMarks = null;
  }

  /** The marks of an attack in several pieces, round a boss who stands at (x, z) and faces `yaw`. */
  function pieces(skill, { x, z, yaw }) {
    const s = SK[skill];
    if (s.shape === 'spots') return kit.spots(skill, x, z, yaw).map((c) => ({ shape: 'circle', ...c, r0: 0, yaw: 0, at: 0 }));
    return kit.lines(skill, yaw).map((a) => ({ shape: 'line', x, z, yaw: a, w: s.w, l: s.l, at: 0 }));
  }

  /**
   * Shows them `at` seconds from the blow; they fill as it winds up, flare as it lands and are gone. False once spent.
   */
  function showPieces(m, at, wind) {
    const M = m.pieces;
    const where = at < 0 ? { x: m.x, z: m.z, yaw: m.yaw } : stance(m);
    const y = (m.game.world?.heightAt?.(where.x, where.z) ?? m.y) + 0.1;
    let on = false;
    pieces(M.skill, where).forEach((mark, i) => {
      const mesh = (M.meshes[i] ||= lay(m.game.scene, mark, y, pal.tele));
      const out = mark.shape === 'line' ? mark.l / 2 : 0;
      mesh.position.set(mark.x + Math.sin(mark.yaw) * out, y, mark.z + Math.cos(mark.yaw) * out);
      mesh.rotation.y = mark.yaw;
      on = showMark(mesh, mark, at, wind) || on;
    });
    return on;
  }
  function dropPieces(m) {
    for (const mesh of m.pieces?.meshes || []) lift(mesh);
    m.pieces = null;
  }

  /** Keeps an attack's marks where the attack will land: a blast's circle lies out ahead of him, not under him. */
  function placeMarks(m, skill) {
    const s = SK[skill];
    const g = m.game;
    if (!s || !g) return;
    const gy = (g.world?.heightAt?.(m.x, m.z) ?? m.y) + 0.1;
    if (s.shape === 'blast' && m.teleSlot?.owner === m && m.teleSlot.active) {
      const c = kit.blastAt(skill, m.x, m.z, m.yaw);
      m.teleSlot.mesh.position.set(c.x, gy, c.z);
    }
    const lines = s.shape === 'fan' || s.shape === 'cross' ? kit.lines(skill, m.yaw) : [];
    const spots = s.shape === 'rain' ? kit.spots(skill, m.x, m.z, m.yaw) : [];
    const lay = (slot, i) => {
      if (slot?.owner !== m || !slot.active) return;
      if (spots[i]) return void slot.mesh.position.set(spots[i].x, gy, spots[i].z);
      if (lines[i] === undefined) return;
      slot.mesh.position.set(m.x + Math.sin(lines[i]) * s.l * 0.5, gy, m.z + Math.cos(lines[i]) * s.l * 0.5);
      slot.mesh.rotation.y = lines[i];
    };
    for (const k of m.sideMarks || []) lay(k.slot, k.i);
    if (spots.length || lines.length) lay(m.teleSlot, 0);
  }

  function telegraph(m, skill, dur) {
    const s = SK[skill];
    if (!s) return;
    m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
    dropMarks(m);
    dropPieces(m);
    if (inPieces(s)) {
      if (m.game?.scene) m.pieces = { skill, meshes: [] };
    } else if (s.shape === 'ring') m.warn('ring', s.r, s.r0, dur, true);
    else if (s.shape === 'line') m.warn('line', s.w, s.l, dur);
    else if (s.shape === 'blast') {
      m.warn('circle', s.r, s.r, dur, true);
      // A mark that is not kept under his feet (src/entities/monsters.js placeWarn): placeMarks keeps it ahead of him.
      m.teleKind = 'dive';
    } else {
      // A fan, a cross or a rain: one mark for each piece of it, all but the first kept here.
      const rain = s.shape === 'rain';
      const n = rain ? s.n : kit.lines(skill, 0).length;
      if (rain) m.warn('circle', s.r, s.r, dur, true);
      else m.warn('line', s.w, s.l, dur);
      // The first of a wide fan is not the one straight ahead, so it is placed here with the rest.
      m.teleKind = 'dive';
      const fx = m.game?.fx;
      if (fx?.telegraph) {
        m.sideMarks = Array.from({ length: n - 1 }, (_, i) => {
          const slot = rain ? fx.telegraph(m.x, m.y, m.z, 0, 'circle', s.r, s.r, pal.tele, dur) : fx.telegraph(m.x, m.y, m.z, m.yaw, 'line', s.w, s.l, pal.tele, dur);
          slot.owner = m;
          return { slot, i: i + 1 };
        });
      }
    }
    if (cfg.teleOf) for (const slot of [m.teleSlot, ...(m.sideMarks || []).map((k) => k.slot)]) if (slot?.owner === m) slot.mesh?.material?.uniforms.uCol.value.set(cfg.teleOf(skill));
    placeMarks(m, skill);
  }

  const sfx = (g, ...a) => {
    try {
      g.audio.tone(...a);
    } catch { /* node tests stub audio */ }
  };
  const shakeNear = (m, amt) => {
    const P = m.game?.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 36) m.game.shake(amt);
  };
  /** A point `fwd` ahead of him, `side` to his left and `up` above his feet, for effects on his body. */
  const bodyPoint = (m, fwd, up, side = 0) => ({ x: m.x + Math.sin(m.yaw) * fwd - Math.cos(m.yaw) * side, y: m.y + up, z: m.z + Math.cos(m.yaw) * fwd + Math.sin(m.yaw) * side });
  /** Where he stood and faced as he wound up: the server may already have carried him on by the time a strike shows. */
  const stance = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
  /** His eye, or the middle of his mask. */
  const FACE = cfg.head || { fwd: 0.2, up: 1.5 };
  const headPoint = (m) => bodyPoint(m, FACE.fwd * SCALE, FACE.up * SCALE);

  /** The weapon lands: the floor breaks under it and what it is made of flies. */
  function slamFx(m, skill) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    const c = kit.blastAt(skill, at.x, at.z, at.yaw);
    shock(g, c.x, m.y + 0.05, c.z, pal.tele, s.r);
    g.vfx.ring(c.x, m.y + 0.12, c.z, { r0: 0.5, r1: s.r, life: 0.4, color: GLOW[1], thick: 0.3 });
    scatter(g, c.x, m.y + 0.3, c.z, DEBRIS, 28, 7, 0.16, 0.9, 14, 6);
    scatter(g, c.x, m.y + 0.3, c.z, GLOW, 16, 5, 0.1, 0.5, 4, 3);
    crater(g, c.x, m.y, c.z, s.r, SOIL);
    g.vfx.flash(c.x, m.y + 1, c.z, pal.tele, 5, 0.25, 16);
    sfx(g, 50, 0.5, 'square', 0.2, -25);
    sfx(g, 140, 0.2, 'sawtooth', 0.12, -90);
    shakeNear(m, 0.7);
  }

  /** The flat arc: a broad band across his front, and grit thrown off the floor under it. */
  function sweepFx(m, skill) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    gust(g, at.x, m.y, at.z, at.yaw, s.l, SOIL, { flip: -1 });
    sfx(g, 110, 0.35, 'sawtooth', 0.14, -70);
    shakeNear(m, 0.35);
  }

  /** The rush: dust down the line he ran, and a wall of grit where he pulls up. */
  function rushFx(m, skill) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    const fx = Math.sin(at.yaw);
    const fz = Math.cos(at.yaw);
    for (let k = 0; k <= 6; k++) {
      const d = (k / 6) * s.l;
      g.fx.dust(at.x + fx * d, m.y, at.z + fz * d, 4, 1.8, pal.dust);
      if (k % 2 === 0) scatter(g, at.x + fx * d, m.y + 0.3, at.z + fz * d, pal.scorch ? GLOW : DEBRIS, 6, 4, 0.08, 0.35, 6, 2);
      if (pal.scorch && k % 2) g.vfx.scorch(at.x + fx * d, at.z + fz * d, 1.6, pal.scorch, 0.5, 5);
    }
    g.vfx.streak({ x: at.x, y: m.y + 1.4, z: at.z }, { x: at.x + fx * s.l, y: m.y + 1.4, z: at.z + fz * s.l }, { color: pal.arc.color, width: 3.4, life: 0.28 });
    sfx(g, 70, 0.5, 'sawtooth', 0.16, 40);
    sfx(g, 200, 0.2, 'square', 0.08, -120);
    shakeNear(m, 0.45);
  }

  /** What he threw lands and breaks apart. */
  function throwFx(m, skill) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    const c = kit.blastAt(skill, at.x, at.z, at.yaw);
    shock(g, c.x, m.y + 0.05, c.z, pal.tele, s.r);
    g.vfx.ring(c.x, m.y + 0.12, c.z, { r0: 0.6, r1: s.r, life: 0.45, color: pal.tele, thick: 0.3 });
    scatter(g, c.x, m.y + 0.5, c.z, DEBRIS, 34, 8, 0.2, 1.0, 15, 7);
    scatter(g, c.x, m.y + 0.5, c.z, GLOW, 18, 6, 0.1, 0.5, 3, 3);
    for (let k = 0; k < 6; k++) g.fx.dust(c.x + Math.cos(k) * s.r * 0.6, m.y, c.z + Math.sin(k) * s.r * 0.6, 3, 1.6, pal.dust);
    crater(g, c.x, m.y, c.z, s.r, SOIL);
    g.vfx.flash(c.x, m.y + 1, c.z, pal.tele, 5, 0.25, 18);
    sfx(g, 46, 0.6, 'square', 0.2, -20);
    sfx(g, 180, 0.25, 'sawtooth', 0.1, -120);
    shakeNear(m, 0.65);
  }

  /** The stamp: the floor heaves in a ring round him and stone jumps all along it. */
  function stompFx(m, skill) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    const mid = (s.r0 + s.r) / 2;
    g.vfx.ring(at.x, m.y + 0.1, at.z, { r0: s.r0, r1: s.r, life: 0.55, color: pal.tele, thick: 0.34 });
    upheaval(g, at.x, m.y, at.z, s.r0, s.r, SOIL);
    sfx(g, 40, 0.8, 'square', 0.22, -12);
    sfx(g, 90, 0.4, 'sawtooth', 0.12, -40);
    shakeNear(m, 0.8);
  }

  /** Lines of fire: one from his eye down the hall, or three out of the floor from where his weapon went in. */
  function linesFx(m, skill, beam) {
    const g = m.game;
    const s = SK[skill];
    const at = stance(m);
    const from = beam ? FACE.up * SCALE : 0.3;
    const ahead = beam ? FACE.fwd * SCALE : 0;
    for (const yaw of kit.lines(skill, at.yaw)) {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      g.vfx.streak({ x: at.x + Math.sin(at.yaw) * ahead, y: m.y + from, z: at.z + Math.cos(at.yaw) * ahead }, { x: at.x + fx * s.l, y: m.y + 0.3, z: at.z + fz * s.l }, { color: GLOW[1], width: beam ? 1.8 : 1.2, life: beam ? 0.5 : 0.3 });
      g.vfx.streak({ x: at.x + Math.sin(at.yaw) * ahead, y: m.y + from, z: at.z + Math.cos(at.yaw) * ahead }, { x: at.x + fx * s.l, y: m.y + 0.25, z: at.z + fz * s.l }, { color: pal.beam || GLOW[2], width: beam ? 4.4 : 3.4, life: beam ? 0.7 : 0.5 });
      rupture(g, at.x, m.y, at.z, yaw, beam ? 4 : 1.5, s.l, SOIL, { w: s.w * 0.62, secs: beam ? 0.12 : 0.24 });
    }
    const hp = beam ? headPoint(m) : { x: at.x, y: m.y + 1.2, z: at.z };
    if (!beam) shock(g, at.x, m.y + 0.05, at.z, pal.tele, 4);
    g.vfx.flash(hp.x, hp.y, hp.z, pal.tele, 6, 0.4, 22);
    sfx(g, beam ? 300 : 38, 1.0, 'sawtooth', 0.2, beam ? -220 : -8);
    sfx(g, 160, 0.5, 'square', 0.12, -100);
    shakeNear(m, 0.9);
  }

  const STRIKE = { slam: slamFx, sweep: sweepFx, rush: rushFx, throw: throwFx, hurl: throwFx, fall: throwFx, stomp: stompFx, beam: (m, k) => linesFx(m, k, true), breath: (m, k) => linesFx(m, k, true), fan: (m, k) => linesFx(m, k, false) };
  const WIND_TONE = { slam: [120, 0.5, 'sawtooth'], sweep: [150, 0.4, 'sawtooth'], rush: [80, 0.6, 'sawtooth'], throw: [60, 0.8, 'square'], hurl: [90, 0.8, 'sawtooth'], fall: [520, 0.9, 'triangle'], stomp: [50, 0.9, 'sawtooth'], beam: [420, 1.1, 'sawtooth'], breath: [64, 1.2, 'sawtooth'], fan: [44, 1.1, 'sawtooth'], rake: [170, 0.4, 'sawtooth'], leap: [70, 0.8, 'sawtooth'], raise: [58, 1.0, 'triangle'], whirl: [130, 0.7, 'sawtooth'], scream: [330, 0.9, 'sawtooth'], lash: [210, 0.6, 'sawtooth'], thrust: [140, 0.6, 'sawtooth'], cast: [240, 0.9, 'triangle'], volley: [280, 0.7, 'triangle'] };

  function strikeFx(m, skill) {
    if (!m.game || !SK[skill]) return;
    try {
      const own = cfg.strikes?.[skill];
      if (own) own(m, api);
      else STRIKE[roles[skill]]?.(m, skill);
    } catch { /* node tests stub fx */ }
  }

  function windFx(m, skill) {
    const tone = cfg.tones?.[skill] || WIND_TONE[roles[skill]];
    if (m.game && tone) sfx(m.game, tone[0], tone[1], tone[2], 0.1, -30);
  }

  /** The middle of what caught a hunter at `pos`: of the circle, the nearest of several, or the boss himself. */
  function hitFrom(skill, at, pos) {
    const s = SK[skill];
    if (s.shape === 'blast') return kit.blastAt(skill, at.x, at.z, at.yaw);
    if (s.shape !== 'spots') return at;
    const far = (c) => Math.hypot(pos.x - c.x, pos.z - c.z) - c.r;
    return kit.spots(skill, at.x, at.z, at.yaw).reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  /** The local hunter is pushed back by an attack the World 1 server landed. */
  function shove(m, skill) {
    const P = m.game?.player;
    const s = SK[skill];
    if (!P || P.dead || !s || !P.knock) return;
    if (Math.abs(P.pos.y - m.y) > 4) return;
    // Judged from where he stood as he wound up (the server may already have carried him forward).
    const at = stance(m);
    if (!kit.hits(skill, at.x, at.z, at.yaw, P.pos.x, P.pos.z)) return;
    const k = s.knock * 0.6;
    // Down the line, or back up it for one that drags; a hook lets go of a hunter it has brought to his feet.
    const along = lineSkill(skill) && s.shape !== 'cross';
    if (along && (k > 0 || Math.hypot(P.pos.x - at.x, P.pos.z - at.z) > 2.5)) return void P.knock.set(Math.sin(at.yaw) * k, 0, Math.cos(at.yaw) * k);
    if (along) return;
    // The rest throw a hunter away from where the blow landed.
    const c = hitFrom(skill, at, P.pos);
    const dx = P.pos.x - c.x;
    const dz = P.pos.z - c.z;
    const d = Math.hypot(dx, dz) || 1;
    P.knock.set((dx / d) * k, 0, (dz / d) * k);
  }

  /**
   * A World 1 state change from the server: mark the windup on the floor, or show the strike landing and push the
   * hunter back if they were in it.
   */
  function serverState(m, state) {
    const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
    if (skill && SK[skill]) {
      m.atk = skill;
      const rage = raging(m) ? cfg.rage : 1;
      telegraph(m, skill, SK[skill].wind / rage);
      windFx(m, skill);
    } else if (SK[state]) {
      m.atk = state;
      m.clearWarn();
      dropMarks(m);
      if (!m.windAt) m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
      strikeFx(m, state);
      shove(m, state);
    } else dropMarks(m);
  }

  /** The solo brain. Returns the move this frame, like the other brains. */
  function think(m, dt, { g, P, dist, sees, toP }) {
    let mvx = 0;
    let mvz = 0;
    const rage = m.enraged ? cfg.rage : 1;
    const R = ringOf(m);
    const home = m.home || R;
    m.skillCd = (m.skillCd ?? 1.2) - dt;

    const toward = (tx, tz, speed, stop) => {
      const ddx = tx - m.x;
      const ddz = tz - m.z;
      const d = Math.hypot(ddx, ddz);
      if (d <= stop) return;
      m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 3.5);
      const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
      mvx = Math.sin(m.yaw) * speed * k;
      mvz = Math.cos(m.yaw) * speed * k;
    };
    const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
    const st = m.state;
    if (st === 'idle' || st === 'wander') {
      if (sees) {
        m.state = 'chase';
        sfx(g, 70, 0.8, 'sawtooth', 0.12, -20);
      } else toward(home.x, home.z, m.def.speed * 0.5, 0.6);
    } else if (st === 'chase') {
      if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
      m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3.5);
      const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
      const skill = m.skillCd <= 0 && facing && huntIn ? kit.pick(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
      if (skill) {
        m.state = `${skill}wind`;
        m.atk = skill;
        m.lastSkill = skill;
        m.t = 0;
        m.yaw = toP;
        telegraph(m, skill, SK[skill].wind / rage);
        windFx(m, skill);
      } else if (huntIn) toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.25 : 1), 0.8 * SCALE);
      else toward(home.x, home.z, m.def.speed * 0.7, 0.6);
    } else if (st.endsWith('wind') && SK[st.slice(0, -4)]) {
      const skill = st.slice(0, -4);
      const s = SK[skill];
      if (m.t > s.wind / rage) {
        m.state = skill;
        m.t = 0;
        m.clearWarn();
        dropMarks(m);
        m.lungeTo = s.lunge ? lungeTo(m, s.lunge, R) : null;
        strikeFx(m, skill);
        if (Math.abs(P.pos.y - m.y) <= 4 && kit.hits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
          // The lines throw a hunter down their length; the rest away from where the blow landed.
          const c = hitFrom(skill, m, P.pos);
          const back = lineSkill(skill) && s.shape !== 'cross' ? 3 : 0;
          P.hurt(s.dmg, c.x - Math.sin(m.yaw) * back, c.z - Math.cos(m.yaw) * back, s.knock);
        }
      }
    } else if (SK[st]) {
      const s = SK[st];
      // The rush carries him forward (never out of the ring: the target was worked out inside it).
      if (m.lungeTo && m.t < s.strike * 0.8) {
        mvx = (m.lungeTo.x - m.x) * 6;
        mvz = (m.lungeTo.z - m.z) * 6;
      }
      if (m.t > s.strike) {
        m.state = 'recover';
        m.t = 0;
        m.lungeTo = null;
        m.skillCd = rand(m.enraged ? cfg.cooldown.enraged : cfg.cooldown.calm);
      }
    } else if (st === 'recover') {
      if (m.t > 0.55 / rage) m.state = 'chase';
    } else m.state = 'chase';
    // Keep to his ground: a step that would leave the ring is not taken (a step back toward it always is).
    const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
    if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
      mvx = 0;
      mvz = 0;
    }
    return [mvx, mvz];
  }

  // -------------------------------------------------------------------------------------------------- the body

  /** How he stands between attacks: the weapon over his right shoulder, his left fist at his belt, chin down. */
  const STAND = K({ lean: 0.04, rx: -0.55, rz: 0.22, re: -1.5, rb: -2.25, lx: 0.2, lz: 0.42, le: -1.25, hx: 0.06, ...cfg.stand });

  /**
   * Each part's poses, in the order they are passed through (the joints are named in src/entities/pirateAI.js):
   * [windup, stroke] for most; the throw has three (tearing it out, overhead, thrown).
   */
  const POSES = {
    // Both fists on the haft, the head far back over his crown; then down on the floor a stride ahead.
    slam: [
      K({ lean: -0.34, rx: -2.85, rz: -0.2, re: -0.7, rb: -2.9, lx: -2.7, lz: -0.3, le: -0.9, ll: 0.25, lr: -0.2, kl: 0.25, crouch: 0.08, hx: -0.25 }),
      K({ lean: 0.72, rx: -0.95, rz: -0.25, re: -0.2, rb: 0.95, lx: -0.9, lz: -0.3, le: -0.35, ll: 0.5, lr: -0.45, kl: 0.3, kr: 0.5, crouch: 0.3, hx: 0.3 }),
    ],
    // Wound round to his right with the weapon held out flat; then all the way across.
    sweep: [
      K({ lean: 0.1, twist: 1.2, rx: -1.35, rz: 1.1, re: -0.7, rb: -0.9, rr: -1.2, lx: -0.9, lz: -0.5, le: -1.1, ll: 0.3, lr: -0.3, kl: 0.3, crouch: 0.18 }),
      K({ lean: 0.55, twist: -1.0, rx: -0.62, rz: 0.2, re: -0.15, rb: 0.5, rr: -1.45, lx: -0.1, lz: 0.9, le: -0.6, ll: 0.35, lr: -0.4, kl: 0.3, kr: 0.4, crouch: 0.32, hx: 0.2 }),
    ],
    // Head down, left shoulder forward, the weapon trailing; then running flat out.
    rush: [
      K({ lean: 0.5, twist: 0.45, rx: 0.5, rz: 0.2, re: -0.5, rb: 1.9, lx: -0.7, lz: -0.2, le: -1.7, ll: 0.6, lr: -0.6, kl: 0.5, kr: 0.9, crouch: 0.3, hx: 0.3 }),
      K({ lean: 0.78, twist: 0.5, rx: 0.7, rz: 0.25, re: -0.4, rb: 2.1, lx: -0.9, lz: -0.3, le: -1.8, crouch: 0.22, hx: 0.35 }),
    ],
    // Down on one knee with his left hand in the floor; the block overhead; the arm thrown forward.
    throw: [
      K({ lean: 0.75, twist: -0.3, rx: -0.4, rz: 0.3, re: -1.4, rb: -2.0, lx: -0.75, lz: 0.1, le: -0.15, ll: 0.7, lr: -0.4, kl: 0.9, kr: 1.3, crouch: 0.42, hx: 0.3 }),
      K({ lean: -0.3, twist: -0.25, rx: -0.3, rz: 0.3, re: -1.3, rb: -2.0, lx: -2.95, lz: 0.1, le: -0.35, ll: 0.2, lr: -0.25, kl: 0.2, crouch: 0.08, hx: -0.3 }),
      K({ lean: 0.45, twist: 0.5, rx: 0.1, rz: 0.3, re: -1.2, rb: -1.6, lx: -1.25, lz: 0.15, le: -0.1, ll: 0.5, lr: -0.5, kr: 0.5, crouch: 0.2, hx: 0.15 }),
    ],
    // The right foot comes up to his belt and the weapon with it; then down, with all his weight.
    stomp: [
      K({ lean: -0.18, rx: -2.3, rz: 0.2, re: -1.0, rb: -2.4, lx: -1.3, lz: 0.7, le: -0.9, ll: 0.1, lr: -1.35, kr: 1.7, crouch: 0.02, hx: -0.15 }),
      K({ lean: 0.4, rx: -0.5, rz: 0.3, re: -0.9, rb: 1.4, lx: -0.4, lz: 0.8, le: -0.8, ll: 0.35, lr: -0.25, kl: 0.4, kr: 0.5, crouch: 0.36, hx: 0.25 }),
    ],
    // Reared back with both arms flung wide and his face to the roof; then hunched forward, glaring down the line.
    beam: [
      K({ lean: -0.4, rx: -0.9, rz: 1.2, re: -0.7, rb: -1.2, lx: -0.9, lz: 1.2, le: -0.7, ll: 0.2, lr: -0.2, crouch: 0.04, hx: -0.5 }),
      K({ lean: 0.5, rx: 0.3, rz: 0.7, re: -0.9, rb: -0.6, lx: 0.3, lz: 0.7, le: -0.9, ll: 0.45, lr: -0.4, kl: 0.3, kr: 0.3, crouch: 0.3, hx: 0.1 }),
    ],
    // Both fists high with the weapon's butt pointing at the floor; then driven in, down on his haunches.
    fan: [
      K({ lean: -0.3, rx: -2.7, rz: -0.25, re: -0.9, rb: 1.5, lx: -2.6, lz: -0.3, le: -1.0, ll: 0.2, lr: -0.2, crouch: 0.04, hx: -0.3 }),
      K({ lean: 0.5, rx: -1.0, rz: -0.22, re: -0.9, rb: 1.57, lx: -1.0, lz: -0.3, le: -1.0, ll: 0.5, lr: -0.4, kl: 0.3, kr: 0.3, crouch: 0.42, hx: 0.3 }),
    ],
  };

  Object.assign(POSES, {
    // The right hand far back and high, the left held out; then the right across, and the left after it.
    rake: [
      K({ lean: 0.08, twist: 0.95, rx: -1.7, rz: 1.25, re: -0.9, rb: -2.2, lx: -1.0, lz: 0.1, le: -0.9, ll: 0.35, lr: -0.3, kl: 0.3, crouch: 0.2, hx: 0.05 }),
      K({ lean: 0.42, twist: -0.95, rx: -1.25, rz: -0.5, re: -0.25, rb: 0.2, lx: 0.5, lz: 1.1, le: -0.5, ll: -0.3, lr: 0.5, kr: 0.3, crouch: 0.26, hx: 0.12 }),
    ],
    // Down on his haunches with both arms behind him; at the top of it; then down with all of it under his fists.
    leap: [
      K({ lean: 0.62, rx: 0.9, rz: 0.4, re: -0.4, rb: 1.6, lx: 0.9, lz: 0.4, le: -0.4, ll: 0.3, lr: -0.2, kl: 0.2, kr: 0.2, crouch: 0.6, hx: -0.3 }),
      K({ lean: -0.24, rx: -2.8, rz: 0.3, re: -0.5, rb: -2.6, lx: -2.8, lz: 0.3, le: -0.5, ll: -0.7, lr: -0.4, kl: 1.3, kr: 1.1, crouch: 0.05, hx: 0.2 }),
      K({ lean: 0.8, rx: -0.9, rz: 0.2, re: -0.2, rb: 0.9, lx: -0.9, lz: 0.2, le: -0.2, ll: 0.5, lr: -0.35, kl: 0.4, kr: 0.7, crouch: 0.52, hx: 0.1 }),
    ],
    // Bent low with both hands to the floor; then hauled up over his head.
    raise: [
      K({ lean: 0.5, rx: -0.3, rz: 0.75, re: -0.3, rb: 0.5, lx: -0.3, lz: 0.75, le: -0.3, ll: 0.3, lr: -0.25, kl: 0.3, kr: 0.3, crouch: 0.36, hx: 0.25 }),
      K({ lean: -0.32, rx: -2.55, rz: 0.55, re: -0.35, rb: -2.0, lx: -2.55, lz: 0.55, le: -0.35, ll: 0.2, lr: -0.2, crouch: 0.02, hx: -0.4 }),
    ],
    // Wound right round against himself; then the arms straight out while the whole of him turns (posture spins the hips).
    whirl: [
      K({ lean: 0.2, twist: 1.15, rx: -0.9, rz: 0.9, re: -0.7, rb: -0.1, rr: -1.45, lx: -0.8, lz: -0.3, le: -1.2, ll: 0.35, lr: -0.35, kl: 0.4, kr: 0.2, crouch: 0.3 }),
      K({ lean: 0.12, twist: -0.3, rx: -0.6, rz: 1.35, re: -0.1, rb: -0.05, rr: -1.45, lx: -0.4, lz: 1.35, le: -0.1, ll: 0.25, lr: -0.25, kl: 0.25, crouch: 0.22 }),
    ],
    // Drawn back with his arms across him; then bent forward into it, arms thrown behind.
    scream: [
      K({ lean: -0.42, rx: -1.0, rz: -0.2, re: -1.9, rb: -2.4, lx: -1.0, lz: -0.2, le: -1.9, ll: 0.2, lr: -0.25, crouch: 0.06, hx: -0.55 }),
      K({ lean: 0.5, rx: 0.75, rz: 0.8, re: -0.4, rb: 1.4, lx: 0.75, lz: 0.8, le: -0.4, ll: 0.5, lr: -0.45, kl: 0.2, kr: 0.4, crouch: 0.24, hx: -0.4 }),
    ],
    // The right arm far back over his shoulder; then straight out in front, body behind it.
    lash: [
      K({ lean: -0.26, twist: 0.7, rx: -2.9, rz: 0.35, re: -1.3, rb: -3.6, lx: -0.9, lz: 0.3, le: -0.6, ll: 0.4, lr: -0.35, kl: 0.2, crouch: 0.12, hx: -0.12 }),
      K({ lean: 0.5, twist: -0.6, rx: -1.45, rz: 0.05, re: -0.05, rb: 0.05, lx: 0.6, lz: 0.6, le: -0.7, ll: -0.35, lr: 0.6, kr: 0.45, kl: 0.2, crouch: 0.22, hx: 0.1 }),
    ],
    // The haft drawn back past his hip; then the whole length of it, on a long front leg.
    thrust: [
      K({ lean: 0.06, twist: 0.85, rx: 0.7, rz: 0.15, re: -1.9, rb: -0.05, lx: -1.3, lz: -0.1, le: -0.5, ll: 0.55, lr: -0.6, kl: 0.6, kr: 0.6, crouch: 0.3, hx: -0.05 }),
      K({ lean: 0.55, twist: -0.55, rx: -1.45, rz: 0, re: -0.08, rb: 0.03, lx: 0.65, lz: 0.5, le: -0.4, ll: -0.7, lr: 0.75, kl: 0.55, kr: 0.2, crouch: 0.34, hx: 0 }),
    ],
    // Something gathered between the left hand and his chest; then pushed away with the flat of it.
    cast: [
      K({ lean: -0.16, twist: -0.6, rx: 0.1, rz: 0.5, re: -1.3, rb: -1.9, lx: -0.55, lz: -0.3, le: -2.1, ll: 0.3, lr: -0.3, kl: 0.2, crouch: 0.14, hx: -0.05 }),
      K({ lean: 0.34, twist: 0.6, rx: 0.4, rz: 0.7, re: -0.8, rb: -1.6, lx: -1.55, lz: 0.05, le: -0.05, ll: 0.5, lr: -0.45, kl: 0.4, kr: 0.2, crouch: 0.2, hx: 0 }),
    ],
    // Hugging himself; then both arms out as wide as they go.
    volley: [
      K({ lean: 0.16, rx: -1.3, rz: -0.75, re: -1.6, rb: -2.8, lx: -1.3, lz: -0.75, le: -1.6, ll: 0.25, lr: -0.25, crouch: 0.2, hx: 0.25 }),
      K({ lean: -0.12, rx: -1.35, rz: 1.1, re: -0.05, rb: -1.3, lx: -1.35, lz: 1.1, le: -0.05, ll: 0.35, lr: -0.4, kl: 0.2, crouch: 0.12, hx: -0.15 }),
    ],
  });
  /** How each is swung (src/entities/strokes.js). A leap keeps its own time: he is down as the blow lands. */
  const KIND = { slam: 'slam', sweep: 'sweep', rush: 'rush', stomp: 'stomp', beam: 'cast', breath: 'cast', fan: 'slam', fall: 'cast', rake: 'rake', whirl: 'whirl', thrust: 'thrust', lash: 'lash', raise: 'raise', scream: 'cast', cast: 'cast', volley: 'cast' };
  POSES.hurl = POSES.throw;
  POSES.breath = POSES.beam;
  // A long blade lands on its edge where a maul lands on its head: a boss may end a stroke in his own way.
  for (const [part, end] of Object.entries(cfg.ends || {})) Object.assign(POSES[part][POSES[part].length - 1], end);

  const safe = (fn) => {
    try {
      fn();
    } catch { /* node tests and the model viewer stub fx */ }
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  /** When, through a leap's windup, he leaves the floor. He is down as it ends. */
  const AIR = 0.5;

  /** When, through the throw's windup, the block is out of the floor, and when it leaves his hand. */
  const TORN = 0.34;
  const THROWN = 0.64;

  /**
   * What he throws, in his own frame (x to his left, y up, z ahead; one unit is one of his own, so a distance on
   * the floor is divided by his size). It comes up out of the floor by his left hand (or grows out of the air over
   * it), is held overhead, and flies to where the mark lies, landing as the windup ends.
   */
  function placeBoulder(m, p, skill, wk) {
    const b = p.boulder;
    if (!b) return;
    if (!skill) {
      b.visible = false;
      return;
    }
    const bs = m.baseScale || SCALE;
    const out = SK[skill].off / bs;
    b.visible = true;
    const ground = [-0.42, -0.1, 0.62];
    const high = [-0.36, 1.72, 0.1];
    let at;
    let size = 1.9;
    if (wk < THROWN && roles[skill] === 'hurl') {
      at = high;
      size *= 0.12 + 0.88 * ease3(wk / THROWN);
    } else if (wk < TORN) {
      const k = ease3(wk / TORN);
      at = [ground[0], lerp(ground[1], 0.2, k), ground[2]];
      size *= 0.4 + 0.6 * k;
    } else if (wk < THROWN) {
      const k = ease3((wk - TORN) / (THROWN - TORN));
      at = [lerp(ground[0], high[0], k), lerp(0.2, high[1], k), lerp(ground[2], high[2], k)];
    } else {
      const k = (wk - THROWN) / (1 - THROWN);
      at = [lerp(high[0], 0, k), lerp(high[1], 0.3, k) + Math.sin(k * Math.PI) * 1.1, lerp(high[2], out, k)];
    }
    b.position.set(at[0], at[1], at[2]);
    b.scale.setScalar(size);
    b.rotation.set(wk * 7, wk * 3, wk * 5);
  }

  /** Where in an attack he is this frame: `wind` or `hit` names it, `wk` and `sk` run 0..1 through the windup and the strike. */
  function phase(m, dt) {
    const st = m.state === 'dead' ? 'idle' : m.state;
    const bt = stateClock(m, dt);
    const wind = STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
    const hit = !wind && SK[st] ? st : null;
    const windAs = wind ? roles[wind] : null;
    const hitAs = hit ? roles[hit] : null;
    const enraged = raging(m);
    const rage = enraged ? cfg.rage : 1;
    const wk = wind ? clamp(bt / (SK[wind].wind / rage), 0, 1) : 0;
    const sk = hit ? clamp(bt / SK[hit].strike, 0, 1) : 0;
    if (!wind && !hit && st !== 'recover') m.windAt = null;
    // He stands still to wind up, but he may still be turning to face them as it starts.
    if (wind && m.windAt && wk < 0.6) Object.assign(m.windAt, { x: m.x, z: m.z, yaw: m.yaw });
    if (wind) placeMarks(m, wind);
    else if (m.sideMarks) dropMarks(m);
    if (m.pieces) {
      const dur = wind ? SK[wind].wind / rage : 0.55;
      if ((!wind && !hit) || (wind || hit) !== m.pieces.skill || !showPieces(m, wind ? Math.min(-1e-3, bt - dur) : bt, dur)) dropPieces(m);
    }
    return { st, bt, wind, hit, windAs, hitAs, enraged, wk, sk };
  }

  function animate(m, dt, ctx) {
    const p = m.model.parts;
    const { spd, t } = ctx;
    const at = phase(m, dt);
    const { st, bt, wind, hit, windAs, hitAs, enraged, wk, sk } = at;

    const stride = (spd || 0) / SCALE;
    const gait = wind || (hit && hitAs !== 'rush') ? 0 : hitAs === 'rush' ? 1 : Math.min(1, stride / 1.1);
    // A giant's legs go round slowly: a long stride for every one of a man's.
    m.gaitC = (m.gaitC || 0) + dt * (cfg.body?.cadence ? cfg.body.cadence(p, hitAs === 'rush' ? Math.max(spd || 0, 9) : spd || 0) : hitAs === 'rush' ? 11 : 1.5 + stride * 2.2);
    const c = m.gaitC;
    const last = roles[m.atk];
    // The blow keeps World 1's time (src/entities/strokes.js): the weapon is on its mark as it lands.
    const atk = wind || hit || (st === 'recover' && last ? m.atk : null);
    const [s, windS] = atk ? attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: SK[atk].wind / (enraged ? cfg.rage : 1), strike: SK[atk].strike }) : [0, 1];
    const info = { dt, t, st, spd, ctx, gait, c, wind, hit, windAs, hitAs, wk, sk, bt, last, enraged, atk, s, windS, strike: atk ? SK[atk].strike : 0 };
    const root = cfg.body ? cfg.body.pose(p, info, m) : posture(m, p, info);
    aura(m, t, info);
    return root;
  }

  /**
   * A leap: off the floor half-way through the windup and down on the mark as it ends. The strike then carries the
   * monster itself the same way (`lunge`), so the body is held where it landed until that catches up.
   */
  function jump(m, p, skill, windAs, hitAs, wk) {
    p.hip.position.x = 0;
    p.hip.position.z = 0;
    if ((windAs !== 'leap' && hitAs !== 'leap') || !skill) return;
    const at = stance(m);
    const k = windAs ? clamp((wk - AIR) / (1 - AIR), 0, 1) : 1;
    const to = lungeTo(at, SK[skill].lunge || 0, ringOf(m));
    const bs = m.baseScale || SCALE;
    const dx = at.x + (to.x - at.x) * k - m.x;
    const dz = at.z + (to.z - at.z) * k - m.z;
    p.hip.position.z = (dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw)) / bs;
    p.hip.position.x = (dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw)) / bs;
    p.hip.position.y += Math.sin(k * Math.PI) * 1.35;
  }

  /** The pose of a giant on the swordsman's rig. */
  function posture(m, p, info) {
    const { dt, t, st, ctx, gait, c, wind, hit, windAs, hitAs, wk, sk, bt, s: at, windS } = info;
    const atk = POSES[roles[info.atk]] ? info.atk : null;
    const as = atk ? roles[atk] : null;
    const thrown = as === 'throw' || as === 'hurl';
    const special = rigPose(m, STAND);
    let T;
    if (special) T = special;
    else if (windAs === 'hurl' && wk < THROWN) T = mixPose(STAND, POSES.throw[1], ease3(Math.min(1, (wk / THROWN) * 1.8)));
    else if (windAs === 'throw' || windAs === 'hurl') {
      const [a, b, d] = POSES.throw;
      T = wk < TORN ? mixPose(STAND, a, ease3(Math.min(1, (wk / TORN) * 1.4))) : wk < THROWN ? mixPose(a, b, ease3((wk - TORN) / (THROWN - TORN))) : mixPose(b, d, easeIn((wk - THROWN) / (1 - THROWN)));
    } else if (windAs === 'leap') {
      const [a, b, d] = POSES.leap;
      const k = (wk - AIR) / (1 - AIR);
      T = wk < AIR ? mixPose(STAND, a, ease3(Math.min(1, (wk / AIR) * 1.3))) : k < 0.5 ? mixPose(a, b, easeOut(k * 2)) : mixPose(b, d, easeIn(k * 2 - 1));
    } else if (hitAs === 'throw' || hitAs === 'hurl') T = POSES.throw[2];
    else if (hitAs === 'leap') T = POSES.leap[2];
    else if (as === 'leap') T = mixPose(POSES.leap[2], STAND, ease3(clamp((bt - 0.12) / 0.5, 0, 1)));
    else if (thrown) T = mixPose(POSES.throw[2], STAND, ease3(clamp((bt - 0.12) / 0.5, 0, 1)));
    else if (atk) T = swingPose(STAND, POSES[as][0], POSES[as][1], at, windS, howOf(KIND[as], SK[atk].strike));
    else T = { ...STAND };

    if (!special && !wind && (!hit || hitAs === 'rush') && st !== 'recover') {
      // The walk: a great weight carried slowly, rolling from side to side, the weapon riding on his shoulder.
      const sa = Math.sin(c) * 0.5 * gait;
      const sb = Math.sin(c + Math.PI) * 0.5 * gait;
      T = {
        ...T,
        lean: T.lean + gait * 0.07 + Math.sin(t * 1.0) * 0.014,
        twist: T.twist + Math.sin(c) * 0.11 * gait,
        roll: Math.sin(c) * 0.08 * gait,
        rx: T.rx + sb * 0.08 + Math.sin(t * 1.0) * 0.012,
        lx: T.lx - sa * (hit ? 0.1 : 0.34),
        ll: sa,
        lr: sb,
        kl: kneeLift(c) * 0.75 * gait,
        kr: kneeLift(c + Math.PI) * 0.75 * gait,
      };
    }
    const sp = poseRig(m, T, dt, ctx, { gait, c, idle: st === 'idle', rate: special ? 45 : atk && !thrown ? 14 + 60 * clamp((at + windS) / 0.14, 0, 1) : hit ? 30 : wind ? 13 : 9 });
    // A whirl takes all of him round, twice, and ends where it began. He is already going round as it lands.
    p.hip.rotation.y = as === 'whirl' ? turning(at, SK[atk].strike) : 0;
    jump(m, p, wind || hit, windAs, hitAs, wk);

    // The left hand lies open along the forearm, and turns palm-up under the block.
    p.handL.rotation.x += (((windAs === 'throw' && wk > TORN && wk < THROWN) || (windAs === 'hurl' && wk < THROWN) ? -1.2 : 0) - p.handL.rotation.x) * Math.min(1, dt * 10);
    placeBoulder(m, p, windAs === 'throw' || windAs === 'hurl' ? wind : null, wk);

    // A mantle hangs plumb however he leans, and streams back when he runs.
    if (p.cape) {
      const fly = hitAs === 'rush' ? 0.9 : hitAs === 'sweep' ? 0.4 * Math.sin(sk * Math.PI) : 0;
      const capeX = clamp(0.05 - sp.lean * 0.9 + gait * 0.2 + fly + Math.sin(t * 1.5) * 0.02, -0.3, 1.25);
      p.cape.rotation.x += (capeX - p.cape.rotation.x) * Math.min(1, dt * 7);
      p.cape.rotation.z = Math.sin(c) * 0.05 * gait + Math.sin(t * 1.1) * 0.01;
    }
    cfg.extra?.(p, { ...info, lean: sp.lean });
    return { rootY: Math.abs(Math.sin(c)) * 0.05 * gait, rootX: hitAs === 'rush' ? 0.1 : 0 };
  }

  /** What comes off him and the floor as he moves: the light and grit of a windup, on the floor it will strike and through his own armour. */
  function aura(m, t, { st, wind, hit, windAs, hitAs, enraged, wk, sk }) {
    const g = m.game;
    if (g) {
      // Grit jumps off the floor where a slam or a throw will land; light shows along a beam and a fan.
      if (wind && (SK[wind].shape === 'blast' || SK[wind].shape === 'rain')) {
        safe(() => {
          const s = SK[wind];
          const spots = kit.spots(wind, m.x, m.z, m.yaw);
          for (const { R } of monsterEvents(m, 'grit', 12 + spots.length * 6)) {
            const at = spots[(R() * spots.length) | 0];
            const a = R() * TAU;
            const r = R() * s.r;
            g.fx.emit(at.x + Math.cos(a) * r, m.y + 0.1, at.z + Math.sin(a) * r, 0, 1 + R() * 1.4, 0, (pal.scorch && R() < 0.5 ? GLOW : DEBRIS)[(R() * 4) | 0], 0.08, 0.4, -3);
          }
        });
      }
      if (windAs === 'throw' && wk < TORN) {
        safe(() => {
          const at = bodyPoint(m, 0.3 * SCALE, 0.2, 0.2 * SCALE);
          for (const { R } of monsterEvents(m, 'tear', 30)) g.fx.emit(at.x + (R() - 0.5), at.y, at.z + (R() - 0.5), (R() - 0.5) * 3, 2 + R() * 3, (R() - 0.5) * 3, DEBRIS[(R() * 4) | 0], 0.11, 0.6, -9);
        });
      }
      if (wind && SK[wind].shape === 'ring') {
        safe(() => {
          const s = SK[wind];
          for (const { R } of monsterEvents(m, 'shiver', 26)) {
            const a = R() * TAU;
            const r = s.r0 + R() * (s.r - s.r0);
            g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.1, m.z + Math.sin(a) * r, 0, 0.8 + R() * 1.2, 0, (pal.scorch && R() < 0.5 ? GLOW : DEBRIS)[(R() * 4) | 0], 0.08, 0.4, -3);
          }
        });
      }
      if (windAs === 'hurl' && wk < THROWN) {
        safe(() => {
          const at = bodyPoint(m, 0.1 * SCALE, 1.9 * SCALE, 0.36 * SCALE);
          for (const { R } of monsterEvents(m, 'draw', 34)) {
            const a = R() * TAU;
            const r = 1.6 + R() * 2.4;
            g.fx.emit(at.x + Math.cos(a) * r, at.y + (R() - 0.5) * 3.4, at.z + Math.sin(a) * r, -Math.cos(a) * r * 2.6, 0, -Math.sin(a) * r * 2.6, GLOW[(R() * 4) | 0], 0.11, 0.38, 0);
          }
        });
      }
      if (windAs === 'fan' || windAs === 'beam' || windAs === 'breath' || (wind && lineSkill(wind) && SK[wind].shape !== 'line')) {
        safe(() => {
          const s = SK[wind];
          const lines = kit.lines(wind, m.yaw);
          for (const { R } of monsterEvents(m, 'seam', 36)) {
            const yaw = lines[(R() * lines.length) | 0];
            const d = R() * s.l * wk;
            g.fx.emit(m.x + Math.sin(yaw) * d, m.y + 0.1, m.z + Math.cos(yaw) * d, 0, 1.4 + R() * 2, 0, GLOW[(R() * 4) | 0], 0.09, 0.5, -0.6);
          }
          if (windAs === 'beam' || windAs === 'breath') {
            // Light gathers at his eye, or in his mouth.
            const hp = headPoint(m);
            for (const { R } of monsterEvents(m, 'gather', 30)) {
              const a = R() * TAU;
              const r = 1.5 + R() * 2;
              g.fx.emit(hp.x + Math.cos(a) * r, hp.y + (R() - 0.5) * 3, hp.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, 0, -Math.sin(a) * r * 2.4, GLOW[(R() * 4) | 0], 0.1, 0.4, 0);
            }
          }
        });
      }
      if (hitAs === 'rush') {
        safe(() => {
          for (const { R } of monsterEvents(m, 'trail', 40)) g.fx.emit(m.x + (R() - 0.5) * 2.2, m.y + 0.1 + R() * 0.5, m.z + (R() - 0.5) * 2.2, 0, 1.2, 0, (pal.scorch ? GLOW : DEBRIS)[(R() * 4) | 0], 0.12, 0.5, -1);
        });
      }
      if (enraged && (st === 'chase' || wind || hit)) {
        safe(() => {
          for (const { R } of monsterEvents(m, 'cinder', 10)) g.fx.emit(m.x + (R() - 0.5) * 0.6 * SCALE, m.y + 0.5 + R() * 1.6 * SCALE, m.z + (R() - 0.5) * 0.6 * SCALE, 0, 1.2 + R(), 0, GLOW[(R() * 4) | 0], 0.07, 0.8, -0.8);
        });
      }
      if (cfg.live) safe(() => cfg.live(m, { g, t, st, wind, hit, windAs, hitAs, enraged, wk, sk, headPoint, bodyPoint }));
    }

    // Windups flare through him; once enraged he smoulders between them.
    if (m.flash <= 0) {
      const [er, eg, eb] = pal.flare || [1.3, 0.45, 0];
      if (wind) {
        const k = 0.1 + wk * 0.12 + Math.sin(t * 30) * 0.04;
        m.model.mat.emissive.setRGB(k * er, k * eg, k * eb);
      } else if (enraged) {
        const k = 0.08 + Math.sin(t * 5) * 0.02;
        m.model.mat.emissive.setRGB(k * er, k * eg, k * eb);
      } else m.model.mat.emissive.setRGB(0, 0, 0);
    }
  }

  /** He goes down on his knees, the weapon falls from his hand and he pitches forward. */
  function dead(m, dt, c) {
    const o = m.obj;
    const p = m.model.parts;
    const g = m.game;
    const fl = c.fl || m;
    dropPieces(m);
    if (cfg.body) {
      dropMarks(m);
      cfg.body.dead(m, dt, c, { safe, sfx, bodyPoint, fl });
      const k3 = c.dissolve(cfg.body.gone ?? 2.4, 0.9, BOSS_FX.death, 7);
      o.scale.setScalar(c.bs * (1 - k3 * k3));
      return;
    }
    const k0 = c.ease(clamp(c.u / 0.7, 0, 1));
    const k1 = c.ease(clamp((c.u - 0.8) / 0.8, 0, 1));
    dropMarks(m);
    o.position.set(m.x, m.y, m.z);
    o.rotation.set(0, m.yaw, 0);
    p.hip.rotation.y = 0;
    p.hip.position.y = HIP_Y * S - 0.36 * k0 - 0.3 * k1;
    m.model.root.rotation.x = 1.35 * k1 * k1;
    m.model.root.position.y = 0.12 * k1;
    p.body.rotation.set(0.25 * k0 - 0.1 * k1, 0, 0.06 * k0);
    p.head.rotation.x = 0.5 * k0;
    p.legL.rotation.x = -0.5 * k0 + 0.4 * k1;
    p.legR.rotation.x = -0.4 * k0 + 0.4 * k1;
    p.kneeL.rotation.x = 1.7 * k0 - 1.2 * k1;
    p.kneeR.rotation.x = 1.6 * k0 - 1.1 * k1;
    p.armR.rotation.set(-0.3 * k0, 0, 0.5 * k0 + 0.6 * k1);
    p.armL.rotation.set(-0.2 * k0 - 1.2 * k1, 0, -(0.4 * k0 + 0.5 * k1));
    p.elbowR.rotation.x = -0.3;
    p.elbowL.rotation.x = -0.5;
    p.handR.rotation.x = 1.2 * k0;
    if (p.boulder) p.boulder.visible = false;
    if (p.cape) p.cape.rotation.x = 0.1 * (1 - k1);
    cfg.extra?.(p, { dead: true, k0, k1, dt, t: 0, gait: 0, c: 0, wk: 0, sk: 0, lean: 0 });
    m.model.mat.emissive.setRGB(0, 0, 0);
    if (!fl.bossKnees && c.u > 0.6) {
      fl.bossKnees = true;
      safe(() => {
        g.fx.dust(m.x, m.y, m.z, 10, 2.6, pal.dust);
        sfx(g, 60, 0.4, 'square', 0.16, -25);
        g.shake(0.3);
      });
    }
    if (!fl.bossFell && c.u > 1.5) {
      fl.bossFell = true;
      safe(() => {
        const at = bodyPoint(m, 0.55 * SCALE, 0);
        shock(g, at.x, m.y + 0.05, at.z, pal.tele, 5);
        scatter(g, at.x, m.y + 0.5, at.z, [...DEBRIS.slice(0, 2), GLOW[0], 0xffffff], 34, 6, 0.14, 1.0, 9, 4);
        g.shake(0.7);
        g.punch?.(0.3);
        sfx(g, 40, 0.9, 'square', 0.2, -12);
      });
    }
    const k3 = c.dissolve(2.4, 0.9, BOSS_FX.death, 7);
    o.scale.setScalar(c.bs * (1 - k3 * k3));
  }

  /** Everything he has laid on the floor goes with him (Monster.dispose, and when he is out of sight). */
  function gone(m) {
    dropMarks(m);
    dropPieces(m);
    cfg.gone?.(m);
  }

  const api = { SK, STATES, SCALE, kit, pal, GLOW, DEBRIS, phase, aura, dropMarks, raging, stance, bodyPoint, headPoint, sfx, shakeNear, linesFx, lungeTo, ringOf, STRIKE };
  // Out of the hunter's sight, whatever it had raised or thrown goes with it.
  return { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState, gone, hide: gone, api };
}
