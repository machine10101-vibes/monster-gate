import { COMPANIES, FIELD, FIELD_CENTRE, FIELD_MODES, STANDARD_REACH, WEATHER, WORKS, canRaise, fieldGround, normalizeFieldRecord, workById } from '../data/battlefield.js';

const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/** What a turn of the battle is called out as: { title, line } for a `bf_event`, as the hunter's own company sees it. */
export function eventCall(e, team) {
  const work = workById(e.work);
  const ours = e.team === team;
  const who = COMPANIES[e.team]?.short || '';
  // The Kilns and the Saltpans are many; the Gate, the Crag and the Delve are one.
  const many = /s$/.test(work?.name || '');
  const is = many ? 'are' : 'is';
  const mid = (work?.name || '').replace(/^The /, 'the ');
  if (e.kind === 'claimed') return { title: ours ? `Our colours are going up at ${mid}` : `${work.name} ${is} under claim`, line: ours ? `${e.by} raised them. Keep them flying.` : `${e.by} raised the ${who}'s colours. Take them down.` };
  if (e.kind === 'restored') return { title: ours ? `${work.name} hold${many ? '' : 's'}` : `Thrown off ${mid}`, line: `${e.by} took the ${COMPANIES[1 - e.team].short}'s colours down.` };
  if (e.kind === 'taken') return { title: ours ? `${work.name} ${is} ours` : `${work.name} ${is} lost`, line: ours ? `We hold ${many ? 'them' : 'it'} now.` : `The ${who} holds ${many ? 'them' : 'it'} now.` };
  if (e.kind === 'surge_soon') return { title: 'The Gate is stirring', line: 'It surges in twenty seconds, for whoever holds it.' };
  if (e.kind === 'surge') return e.team == null ? { title: 'The Gate surged', line: 'Nobody held it. The gateglass went back into the ground.' } : { title: ours ? 'The Gate surged for us' : `The Gate surged for the ${who}`, line: `${e.glass} gateglass at once.` };
  if (e.kind === 'near') return { title: ours ? 'Nearly there' : `The ${who} are nearly there`, line: ours ? 'Hold what we have.' : 'Take a works from them, now.' };
  return null;
}

/**
 * A hunter's side of Glassfall Vale: the muster and the drill, the battle as World 1 tells it (server/pvpField.js),
 * and their record with the two companies. The Colosseum's own system (src/systems/coliseum.js) carries the fighting;
 * this carries what the vale adds to it. Drawn by src/ui/vale.js.
 */
export class ValeBattle {
  constructor(coliseum) {
    this.coliseum = coliseum;
    /** On a muster: { mode, side, since, waiting, startsAt, note }. */
    this.queue = null;
    /** How busy the vale is: { waiting, fighting, weather }. */
    this.traffic = null;
    this.notice = '';
    /** What the last purchase came to: { item, ok, message }. */
    this.bought = null;
  }

  get mmo() { return this.coliseum.mmo; }
  get game() { return this.coliseum.game; }
  /** The battle in hand, or null. */
  get field() { return this.coliseum.match?.field || null; }
  /** The hunter's record with the companies, as World 1 last told it. */
  get record() { return normalizeFieldRecord(this.mmo.you?.pvp_field); }

  changed() { this.coliseum.changed(); }

  /* ------------------------------------------------ the muster ------------------------------------------------ */

  enqueue(mode, side = null) { return this.mmo.sendPvp('bf_queue', { mode, ...(side == null ? {} : { side }) }); }
  drill(mode, { skill = 'even', weather = 'clear', side = 0 } = {}) { return this.mmo.sendPvp('bf_drill', { mode, skill, weather, side }); }
  cancel() { return this.mmo.sendPvp('bf_cancel'); }
  wear(title) { return this.mmo.sendPvp('bf_title', { title: title || null }); }
  buy(item) { return this.mmo.sendPvp('bf_buy', { item }); }
  ask() { return this.mmo.sendPvp('bf_status'); }

  onQueue(msg) {
    if (msg.status === 'queued') {
      const was = this.queue?.mode === msg.mode ? this.queue : null;
      this.queue = { mode: msg.mode, tier: msg.tier ?? was?.tier ?? null, side: msg.side ?? was?.side ?? null, since: was?.since ?? clock(), waiting: msg.waiting | 0, startsAt: clock() + (Number(msg.starts_in) || 0), note: msg.message || '' };
      this.notice = '';
    } else {
      this.queue = null;
      if (msg.status === 'cancelled') this.notice = msg.message || 'You have stood down from the muster.';
    }
    this.changed();
  }

  onStatus(msg) {
    this.traffic = { waiting: msg.waiting || {}, fighting: msg.fighting || {}, weather: msg.weather || 'clear' };
    if (msg.record && this.mmo.you) this.mmo.you.pvp_field = msg.record;
    if (!msg.queued && this.queue) this.queue = null;
    this.changed();
  }

  onRecord(msg) {
    if (msg.record) this.keep(msg.record);
    if (msg.bought) this.bought = { ...msg.bought, at: clock() };
    this.changed();
  }

  /** World 1's word on the record goes into what the hunter's own saves carry, so neither overwrites the other. */
  keep(record) {
    const rec = normalizeFieldRecord(record);
    if (this.mmo.you) this.mmo.you.pvp_field = rec;
    this.game?.syncPvpRank?.();
  }

  /* ------------------------------------------------ the battle ------------------------------------------------ */

  /** What a match in the vale starts as, from World 1's `pvp_match_start`. */
  begin(msg) {
    const f = msg.field || {};
    this.queue = null;
    return {
      mode: FIELD_MODES[f.mode] || FIELD_MODES.battle, weather: WEATHER[f.weather] || WEATHER.clear, drill: !!f.drill, goal: Number(f.goal) || 1600, sight: Number(f.sight) || 0,
      raiseMs: Number(f.raise_ms) || 7000, claimMs: Number(f.claim_ms) || 40000, waveMs: Number(f.wave_ms) || 20000,
      score: [0, 0], works: WORKS.map((w) => ({ id: w.id, owner: null, claim: null, claimUntil: 0, sealedUntil: 0 })),
      raising: new Map(), mates: [], endsAt: 0, surgeAt: 0, waveAt: [0, 0], riseAt: 0, reward: null, call: null, events: [],
    };
  }

  onState(msg) {
    const m = this.coliseum.match;
    const F = m?.field;
    if (!F || msg.match_id !== m.id) return;
    const t = clock();
    F.score = [msg.score?.[0] | 0, msg.score?.[1] | 0];
    F.works = (msg.works || []).map((w) => ({ id: w.id, owner: w.owner ?? null, claim: w.claim ?? null, claimUntil: w.claim != null ? t + (Number(w.claim_left) || 0) : 0, sealedUntil: w.sealed_left ? t + Number(w.sealed_left) : 0 }));
    F.raising = new Map((msg.raising || []).map((r) => [r.id, { work: r.work, team: r.team, until: t + (Number(r.left) || 0), span: F.raiseMs }]));
    F.mates = msg.mates || [];
    F.endsAt = t + (Number(msg.left) || 0);
    F.surgeAt = t + (Number(msg.surge_in) || 0);
    F.waveAt = (msg.wave_in || [0, 0]).map((ms) => t + (Number(ms) || 0));
    if (msg.rise_in != null) F.riseAt = t + Number(msg.rise_in);
    this.game?.world?.colosseum?.tellWorks?.(F.works);
    this.changed();
  }

  onEvent(msg) {
    const m = this.coliseum.match;
    const F = m?.field;
    if (!F || msg.match_id !== m.id) return;
    const call = eventCall(msg, m.team);
    if (!call) return;
    const t = clock();
    const team = msg.team ?? m.team;
    F.call = { ...call, team, at: t, kind: msg.kind };
    m.shout = { title: call.title, line: call.line, team, at: t };
    F.events.push({ ...call, team, at: t });
    if (F.events.length > 4) F.events.shift();
    const audio = this.game?.audio;
    const ours = msg.team === m.team;
    if (msg.kind === 'taken') (ours ? audio?.victory : audio?.horn)?.call(audio);
    else if (msg.kind === 'claimed') (ours ? audio?.drum : audio?.horn)?.call(audio, 2);
    else if (msg.kind === 'surge_soon') audio?.tone?.(196, 0.9, 'sine', 0.09, 60);
    else if (msg.kind === 'surge') audio?.gong?.();
    else audio?.drum?.(1);
    this.changed();
  }

  onRaising(msg) {
    const m = this.coliseum.match;
    const F = m?.field;
    if (!F || msg.match_id !== m.id) return;
    const g = this.game;
    if (msg.ms) {
      F.raising.set(msg.id, { work: msg.work, team: msg.team, until: clock() + Number(msg.ms), span: Number(msg.ms) });
      if (msg.id === this.coliseum.me) { g?.player?.setState?.('idle'); g?.audio?.select?.(); }
    } else {
      F.raising.delete(msg.id);
      if (msg.id === this.coliseum.me) {
        if (msg.stopped === 'struck') g?.hud?.toast?.('A blow broke your hold on the standard.', 1800);
        else if (msg.done) g?.audio?.victory?.();
      }
    }
    this.changed();
  }

  onFallen(msg) {
    const F = this.field;
    if (!F) return;
    F.riseAt = clock() + (Number(msg.rise_in) || 0);
    this.changed();
  }

  /** Somebody is on their feet again at a hearthfire: { id, at, pose, hp, max_hp }. */
  onRise(msg) {
    const c = this.coliseum;
    const m = c.match;
    const f = c.fighter(msg.id);
    if (!m?.field || msg.match_id !== m.id || !f) return;
    f.out = false;
    f.hp = msg.hp;
    if (msg.max_hp) f.maxHp = msg.max_hp;
    const row = this.mmo.nearby.get(msg.id);
    if (row) Object.assign(row, { hp: msg.hp, pvp_dead: false, x: msg.pose.x, y: msg.pose.y, z: msg.pose.z });
    const g = this.game;
    if (msg.id === c.me && g?.player) {
      const p = g.player;
      p.pos.set(msg.pose.x, msg.pose.y, msg.pose.z);
      p.yaw = msg.pose.yaw || 0;
      p.vel?.set(0, 0, 0);
      p.knock?.set(0, 0, 0);
      p.hp = msg.hp;
      p.dead = false;
      g.clearFaint?.();
      p.setState?.('idle');
      p.syncObj?.();
      m.fellAt = 0;
      m.watch = null;
      m.field.riseAt = 0;
      g.cam.targetYaw = p.yaw + Math.PI;
      g.snapCamera?.();
      g.refreshHud?.();
      const work = workById(msg.at);
      g.hud?.toast?.(work ? `You rise at ${work.name}.` : `You rise in ${COMPANIES[m.team].camp}.`, 2200);
    }
    g?.fx?.ring?.(msg.pose.x, msg.pose.y + 0.2, msg.pose.z, COMPANIES[f.team].color, 22, 3.6, 0.1, 0.8);
    this.changed();
  }

  onReward(msg) {
    const m = this.coliseum.match;
    if (msg.record) this.keep(msg.record);
    if (m?.field && msg.match_id === m.id) m.field.reward = msg;
    this.changed();
  }

  /** The standard the hunter stands at, and what raising colours there would do: { work, state, does, why }, or null. */
  near() {
    const m = this.coliseum.match;
    const F = m?.field;
    const p = this.game?.player?.pos;
    if (!F || !p || m.result || !m.begun) return null;
    const lx = p.x - FIELD_CENTRE.x;
    const lz = p.z - FIELD_CENTRE.z;
    const work = WORKS.find((w) => Math.hypot(lx - w.x, lz - w.z) <= STANDARD_REACH);
    if (!work) return null;
    const state = F.works.find((w) => w.id === work.id) || { owner: null, claim: null, sealedUntil: 0 };
    const t = clock();
    if (state.sealedUntil > t) return { work, state, does: null, why: `Sealed for ${Math.ceil((state.sealedUntil - t) / 1000)}s` };
    const does = canRaise({ owner: state.owner, claim: state.claim, sealedTo: 0 }, m.team, 1);
    return { work, state, does, why: does ? '' : state.claim === m.team ? 'Our colours are going up. Keep them flying.' : 'Our colours fly here.' };
  }

  /** What the hunter is raising now: { work, left, share }, or null. */
  mine() {
    const r = this.field?.raising.get(this.coliseum.me);
    if (!r) return null;
    const left = Math.max(0, r.until - clock());
    return { work: workById(r.work), left, share: 1 - left / (r.span || 1) };
  }

  /** F at a standard: raise the company's colours there. True when World 1 was asked. */
  raise() {
    const at = this.near();
    if (!at) return false;
    if (this.game?.player?.dead) return false;
    if (this.mine()) return true;
    if (!at.does) { this.game?.hud?.toast?.(at.why, 1600); return false; }
    return this.mmo.sendPvp('bf_raise', { work: at.work.id });
  }

  /** How far a foe may be and still be seen, struck or aimed at: the Long Snow's reach, or no limit. */
  get sight() { return this.field?.sight || 0; }

  /** A place in the vale as a point of the world, feet on its ground. */
  static at(p) {
    const x = FIELD_CENTRE.x + p.x;
    const z = FIELD_CENTRE.z + p.z;
    return { x, y: fieldGround(x, z), z };
  }
}

export const isVale = (id) => id === FIELD.id;
