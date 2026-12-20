import { QUESTS, QUEST_MARK_OFFER, QUEST_MARK_STEP, questById, questGiverNpc } from '../data/quests.js';

import { KIT_TOOLS, QUEST_TOOLS } from '../data/gathering.js';
import { KIT_QUESTS } from '../data/kitQuests.js';
import { METALS } from '../data/metals.js';

const ACTIVITY_CAP = 32;

function blankQuest() {
  return { started: false, done: false, step: 0, n: 0, pages: [], unseen: false, choice: null };
}

/**
 * True for a hunter who had already played when the starting-kit rule arrived: a saved journal with a finished
 * quest or a tool, any skill XP, or any kill. A hunter made after it has none of these on the first load.
 */
function hadPlayed(had, data) {
  if (!had || typeof had !== 'object') return false;
  if (Object.values(had.quests || {}).some((row) => row?.done)) return true;
  if (had.ownedTools && Object.values(had.ownedTools).some((v) => v === true)) return true;
  if (Object.values(data?.xp || {}).some((n) => Number(n) > 0)) return true;
  return Object.values(data?.kills || {}).some((n) => Number(n) > 0);
}

function normalize(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const quests = {};
  if (src.quests && typeof src.quests === 'object') {
    for (const q of QUESTS) {
      const row = src.quests[q.id];
      if (!row || typeof row !== 'object') continue;
      const step = Math.max(0, Math.min(q.steps.length, row.step | 0));
      quests[q.id] = {
        started: !!row.started || !!row.done || step > 0,
        done: !!row.done || step >= q.steps.length,
        step,
        n: Math.max(0, row.n | 0),
        pages: Array.isArray(row.pages) ? row.pages.filter((p) => typeof p === 'string').slice(0, 24) : [],
        unseen: !!row.unseen,
        choice: typeof row.choice === 'string' ? row.choice : null,
      };
    }
  }
  const activity = Array.isArray(src.activity)
    ? src.activity
        .filter((a) => a && typeof a.title === 'string' && typeof a.text === 'string')
        .slice(0, ACTIVITY_CAP)
        .map((a) => ({ title: a.title.slice(0, 80), text: a.text.slice(0, 400) }))
    : [];
  return {
    quests,
    activity,
    challengeNew: Math.max(0, src.challengeNew | 0),
    tracked: typeof src.tracked === 'string' ? src.tracked : null,
    // Gear a finished quest promised that has not reached the bag yet (for example, a full bag).
    ownedTools: src.ownedTools && typeof src.ownedTools === 'object' ? Object.fromEntries(QUEST_TOOLS.filter((id) => src.ownedTools[id] === true).map((id) => [id, true])) : {},
    // 2 once the starting-kit rules have been applied to this hunter (see rebind).
    kit: src.kit === 2 ? 2 : 0,
    owedGear: Array.isArray(src.owedGear) ? [...new Set(src.owedGear.filter((id) => typeof id === 'string'))].slice(0, 8) : [],
  };
}

/**
 * Story journal for one hunter. The pages are part of the save.
 * Gameplay calls onKill, finishTalk, and pulse. The menu only reads.
 */
export class Journal {
  constructor(progress) {
    this.progress = progress;
    this.state = normalize(null);
    this.onEvent = null;
    this.rebind();
  }

  /** Read the journal off the current hunter and open anything already earned. */
  rebind() {
    const had = this.progress.data.journal;
    this.state = normalize(had);
    this.progress.data.journal = this.state;
    let dirty = false;
    // Existing saves used the net without an entitlement. Preserve their access once.
    const legacyProgress = had && typeof had === 'object' && !had.ownedTools
      && Object.values(had.quests || {}).some((row) => row?.started || row?.done);
    if (!this.state.ownedTools.fishnet && (legacyProgress || Number(this.progress.data.xp?.fishing) > 0)) {
      this.state.ownedTools.fishnet = true;
      dirty = true;
    }
    // New hunters start with only the Teleportation Tome and earn the knife, pole, net and tinderbox from the
    // Hunter's Kit quests. Hunters who played before that rule keep every starting tool, once, and their kit
    // quests are marked done so the journal does not send them for tools they already hold.
    if (this.state.kit !== 2) {
      if (hadPlayed(had, this.progress.data)) {
        for (const id of [...KIT_TOOLS, 'fishnet']) this.state.ownedTools[id] = true;
        // They mined and chopped with the old starter pick and axe: hand over the copper pickaxe and hatchet in their
        // place unless they already own one of that kind (Tools tab, no bag slot).
        const crafted = this.progress.data.crafted || (this.progress.data.crafted = {});
        for (const [gear, kind] of [['copperpickaxe', 'pickaxe'], ['copperhatchet', 'hatchet']]) {
          if (!METALS.some((m) => crafted[`${m.id}${kind}`])) crafted[gear] = true;
        }
        for (const q of KIT_QUESTS) {
          const row = this.state.quests[q.id];
          if (!row?.done) this.state.quests[q.id] = { ...blankQuest(), started: true, done: true, step: q.steps.length };
        }
      }
      this.state.kit = 2;
      dirty = true;
    }
    if (!this.state.quests.restless?.started) {
      this.start('restless', false);
      dirty = true;
    }
    for (const q of QUESTS) {
      const row = this.state.quests[q.id];
      for (const step of q.steps?.slice(0, row?.step || 0) || []) {
        if (QUEST_TOOLS.includes(step.toolReward)) this.state.ownedTools[step.toolReward] = true;
      }
      if (this.status(q.id) === 'available' && this.start(q.id, false)) dirty = true;
    }
    if (dirty) this.persist(false);
  }

  persist(echo = true) {
    this.progress.data.journal = this.state;
    this.progress.save(echo);
  }

  row(id) {
    return this.state.quests[id] || null;
  }

  status(id) {
    const q = questById(id);
    if (!q) return 'locked';
    const st = this.row(id);
    if (!this.classReady(q)) return 'locked';
    if (st?.done) return 'done';
    if (st?.started) return 'active';
    if (q.requires.every((r) => this.row(r)?.done) && this.levelReady(q)) return 'available';
    return 'locked';
  }

  /** Class quest lines belong to one class: other hunters never see or start them. */
  classReady(q) {
    if (!q?.classId) return true;
    return (this.progress?.classId ?? this.progress?.data?.skills?.classId) === q.classId;
  }

  /** The quests this hunter could ever take: every shared quest and their own class line. */
  ownQuests() {
    return QUESTS.filter((q) => this.classReady(q));
  }

  /** True when the hunter's overall level is high enough for the quest (most quests ask none). */
  levelReady(q) {
    if (!q?.minLevel) return true;
    const level = Number(this.progress?.hunterLevel);
    return !Number.isFinite(level) || level >= q.minLevel;
  }

  trackedQuest() {
    const id = this.state.tracked;
    return id && this.status(id) === 'active' ? id : null;
  }

  /** Pin one active story quest to the HUD tracker for this hunter. */
  track(id) {
    if (this.status(id) !== 'active') return false;
    this.state.tracked = id;
    this.persist();
    return true;
  }

  /** A tool a quest handed out (starting kit or fishing). Older hunters are migrated in rebind(). */
  hasTool(id) {
    return QUEST_TOOLS.includes(id) && this.state.ownedTools[id] === true;
  }

  grantTool(id) {
    if (!QUEST_TOOLS.includes(id) || this.hasTool(id)) return false;
    this.state.ownedTools[id] = true;
    this.persist(false);
    return true;
  }

  /** Gear the hunter was promised and does not hold yet. */
  owedGear() {
    return [...(this.state.owedGear || [])];
  }

  settleGear(id) {
    const owed = this.state.owedGear || [];
    if (!owed.includes(id)) return;
    this.state.owedGear = owed.filter((g) => g !== id);
    this.persist(false);
  }

  /**
   * Hand over one owed piece of gear. 'granted' and 'owned' settle it; 'full'
   * leaves it owed so it is tried again when there is room.
   */
  deliverGear(id) {
    if (this.progress.crafted(id)) {
      this.settleGear(id);
      return 'owned';
    }
    if (!this.progress.grantFound(id)) return 'full';
    this.settleGear(id);
    return 'granted';
  }

  points() {
    let n = 0;
    let total = 0;
    for (const q of this.ownQuests()) {
      total += q.points;
      if (this.row(q.id)?.done) n += q.points;
    }
    return { n, total };
  }

  unseenQuests() {
    return QUESTS.filter((q) => this.row(q.id)?.unseen).length;
  }

  start(id, announce = true) {
    const q = questById(id);
    if (!q || this.row(id)?.started) return null;
    if (!this.classReady(q) || !q.requires.every((r) => this.row(r)?.done) || !this.levelReady(q)) return null;
    this.state.quests[id] = {
      ...blankQuest(),
      started: true,
      pages: q.opening ? [q.opening] : [],
      unseen: true,
    };
    this.log('Quest started', `${q.name}. ${q.blurb}`);
    return { toast: `New quest: ${q.name}`, hud: true, questId: id, quiet: !announce };
  }

  log(title, text) {
    this.state.activity.unshift({ title, text });
    if (this.state.activity.length > ACTIVITY_CAP) this.state.activity.length = ACTIVITY_CAP;
  }

  addPage(id, text) {
    if (!text) return;
    const st = this.row(id);
    if (!st) return;
    st.pages.push(text);
    st.unseen = true;
  }

  holds(goods) {
    return (goods || []).every((g) => this.progress.good(g.id) >= g.n);
  }

  objective(id) {
    const q = questById(id);
    const st = this.row(id);
    if (!q || !st?.started || st.done) return null;
    const step = q.steps[st.step];
    if (!step) return null;
    const counted = step.kind === 'kill' || step.kind === 'gather' || (step.kind === 'act' && step.count > 1);
    const total = counted ? step.count : 1;
    const n = counted ? Math.min(step.count, st.n || 0) : 0;
    return { text: step.objective, n, total, quest: q.name };
  }

  /**
   * The order the HUD tracker looks through quests: the pinned one, then the main story, then the rest (the
   * Hunter's Kit errands come first in QUESTS and must not hide the story's next step).
   */
  trackOrder() {
    const pinned = this.trackedQuest();
    const story = QUESTS.filter((q) => q.line === 'story' && q.id !== pinned);
    const rest = QUESTS.filter((q) => q.line !== 'story' && q.id !== pinned);
    return pinned ? [questById(pinned), ...story, ...rest] : [...story, ...rest];
  }

  /** The line under the minimap. The guild board shows when no story step is open. */
  tracker(board) {
    for (const q of this.trackOrder()) {
      const obj = this.objective(q.id);
      if (obj) return { text: obj.text, n: obj.n, total: obj.total, questId: q.id };
    }
    return { text: board.text, n: board.n, total: board.total, questId: null };
  }

  /** The step the tracker is showing, so the minimap can point at it. */
  focusStep() {
    for (const q of this.trackOrder()) {
      if (!q) continue;
      const st = this.row(q.id);
      if (!st?.started || st.done) continue;
      const step = q.steps[st.step];
      if (step) return step;
    }
    return null;
  }

  scriptFor(npcId) {
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'active') continue;
      const step = q.steps[this.row(q.id).step];
      if (step?.kind === 'talk' && step.npc === npcId) {
        return { questId: q.id, lines: step.lines, choices: step.choices || null };
      }
    }
    return null;
  }

  /** First available quest this NPC is offering (gold !). */
  offerFor(npcId) {
    if (!npcId) return null;
    for (const q of QUESTS) {
      if (this.status(q.id) === 'available' && questGiverNpc(q) === npcId) return q;
    }
    return null;
  }

  /**
   * Nameplate bang: gold `offer` for a quest this NPC is handing out,
   * green `step` for a talk objective already in progress.
   */
  markFor(npcId) {
    if (!npcId) return '';
    let offer = false;
    for (const q of QUESTS) {
      const st = this.status(q.id);
      if (st === 'active') {
        const row = this.row(q.id);
        const step = q.steps[row.step];
        if (step?.kind === 'talk' && step.npc === npcId) {
          if ((row.step | 0) > 0) return QUEST_MARK_STEP;
          offer = true;
        }
      } else if (st === 'available' && questGiverNpc(q) === npcId) {
        offer = true;
      }
    }
    return offer ? QUEST_MARK_OFFER : '';
  }

  finishTalk(questId, choiceId) {
    const q = questById(questId);
    const st = this.row(questId);
    if (!q || !st || st.done) return { ok: false };
    const step = q.steps[st.step];
    if (!step || step.kind !== 'talk') return { ok: false };
    if (step.deliver || step.alsoDeliver) {
      const primary = step.deliver && this.progress.good(step.deliver.id) >= step.deliver.n ? step.deliver : null;
      const alt = step.alsoDeliver && this.progress.good(step.alsoDeliver.id) >= step.alsoDeliver.n ? step.alsoDeliver : null;
      const take = primary || alt;
      if (!take) return { ok: false, blocked: true, line: step.lack };
      this.progress.takeGood(take.id, take.n);
    }
    let page = step.journal;
    if (step.choices) {
      const choice = step.choices.find((c) => c.id === choiceId) || step.choices[0];
      st.choice = choice.id;
      page = choice.journal || page;
    }
    return { ok: true, ...this.completeStep(questId, page) };
  }

  onKill(type) {
    const events = [];
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'active') continue;
      const st = this.row(q.id);
      const step = q.steps[st.step];
      if (!step || step.kind !== 'kill') continue;
      if (step.exclude?.includes(type)) continue;
      if (step.types && !step.types.includes(type)) continue;
      st.n = (st.n || 0) + 1;
      const line = step.lines?.[Math.min(st.n, step.lines.length) - 1];
      if (st.n >= step.count) {
        events.push(this.completeStep(q.id, line || step.journal));
      } else if (line) {
        this.addPage(q.id, line);
        this.persist();
        events.push({ hud: true, questId: q.id });
      }
    }
    return events;
  }

  /** Only call after a successful catch has been credited. Purchases and old bag stock do not count. */
  onGather(fishId, amount = 1) {
    const events = [];
    const count = Math.max(0, Math.min(99, Math.trunc(Number(amount) || 0)));
    if (!count) return events;
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'active') continue;
      const st = this.row(q.id);
      const step = q.steps[st.step];
      if (step?.kind !== 'gather' || (step.fish || step.good) !== fishId) continue;
      st.n = Math.min(step.count, (st.n || 0) + count);
      if (st.n >= step.count) events.push(this.completeStep(q.id, step.journal));
      else {
        this.persist();
        events.push({ hud: true, questId: q.id });
      }
    }
    return events;
  }

  /**
   * Something the hunter did that a quest step can ask for: forging, enchanting, lighting a fire, sailing,
   * training a skill and so on. The names are listed in QUEST_ACTS (src/data/questActs.js).
   */
  onAct(act, amount = 1, detail = null) {
    const events = [];
    const count = Math.max(1, Math.min(999, Math.trunc(Number(amount) || 1)));
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'active') continue;
      const st = this.row(q.id);
      const step = q.steps[st.step];
      if (step?.kind !== 'act' || step.act !== act) continue;
      if (step.only && !(Array.isArray(step.only) ? step.only.includes(detail) : step.only === detail)) continue;
      const need = Math.max(1, step.count || 1);
      st.n = Math.min(need, (st.n || 0) + count);
      if (st.n >= need) events.push(this.completeStep(q.id, step.journal));
      else {
        this.persist();
        events.push({ hud: true, questId: q.id });
      }
    }
    return events;
  }

  /** Start every quest whose requirements and level are now met (a level gained since the last look). */
  openAvailable() {
    const events = [];
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'available') continue;
      const ev = this.start(q.id, true);
      if (ev) events.push(ev);
    }
    if (events.length) this.persist();
    return events;
  }

  /** Visits and items already in the bag. Safe to call every few seconds. */
  pulse(pos, spots, hunter = null) {
    if (hunter?.dead) return [];
    const events = [];
    this.pulseN = (this.pulseN || 0) + 1;
    if (this.pulseN % 12 === 0) events.push(...this.openAvailable());
    for (let guard = 0; guard < 4; guard++) {
      const hit = this.autoStep(pos, spots);
      if (!hit) break;
      events.push(hit);
    }
    return events;
  }

  autoStep(pos, spots) {
    for (const q of QUESTS) {
      if (this.status(q.id) !== 'active') continue;
      const st = this.row(q.id);
      const step = q.steps[st.step];
      if (!step) continue;
      if (step.kind === 'visit') {
        const spot = spots?.[step.spot];
        if (!spot || !pos) continue;
        if (Math.hypot(pos.x - spot.x, pos.z - spot.z) <= (step.radius || spot.r || 12)) {
          return this.completeStep(q.id, step.journal);
        }
      }
      if (step.kind === 'skill' && this.progress.level(step.skill) >= step.level) return this.completeStep(q.id, step.journal);
      if (step.kind === 'level' && (Number(this.progress.hunterLevel) || 1) >= step.level) return this.completeStep(q.id, step.journal);
      if (step.kind === 'hold') {
        if (this.holds(step.goods)) return this.completeStep(q.id, step.journal);
        if (step.also && this.holds(step.also)) return this.completeStep(q.id, step.alsoJournal || step.journal);
      }
    }
    return null;
  }

  completeStep(id, page) {
    const q = questById(id);
    const st = this.row(id);
    if (page) this.addPage(id, page);
    const tool = q.steps[st.step]?.toolReward;
    if (tool) this.grantTool(tool);
    // Taking the quest from its giver (its opening talk) puts it on the HUD tracker, so a new hunter is pointed
    // at what they just agreed to. TRACK QUEST in the journal still picks any other one.
    const accepted = st.step === 0 && q.steps[0]?.kind === 'talk' && q.steps.length > 1;
    st.step += 1;
    if (accepted) this.state.tracked = id;
    st.n = 0;
    st.unseen = true;
    if (st.step >= q.steps.length) {
      st.done = true;
      if (this.state.tracked === id) this.state.tracked = null;
      st.step = q.steps.length;
      this.log('Quest complete', `${q.name}. ${q.points} quest point${q.points === 1 ? '' : 's'}.`);
      if (q.reward?.gear) {
        const owed = this.state.owedGear || (this.state.owedGear = []);
        if (!owed.includes(q.reward.gear)) owed.push(q.reward.gear);
      }
      const started = [];
      const follow = [];
      for (const next of QUESTS) {
        if (this.status(next.id) !== 'available') continue;
        const ev = this.start(next.id, false);
        if (ev) started.push(next.name);
      }
      this.persist();
      return {
        complete: true,
        questId: id,
        quest: q.name,
        gold: q.reward?.gold || 0,
        xp: q.reward?.xp || 0,
        skillXp: q.reward?.skillXp || null,
        gear: q.reward?.gear || null,
        points: q.points,
        started,
        fanfare: true,
        banner: ['Quest complete', q.name],
        toast: started.length ? `New: ${started.slice(0, 2).join(', ')}${started.length > 2 ? ` and ${started.length - 2} more` : ''}` : `+${q.reward?.gold || 0} gold`,
        hud: true,
        follow,
      };
    }
    const obj = this.objective(id);
    this.log(q.name, obj?.text || 'The work continues.');
    this.persist();
    return { advance: true, questId: id, quest: q.name, tool: tool || null, toast: tool ? 'Small Net received — ' + (obj?.text || q.name) : obj?.text || q.name, hud: true };
  }

  noteChallenge(rankName, count) {
    this.state.challengeNew = Math.min(9, (this.state.challengeNew || 0) + 1);
    this.log('Guild board', `The board advanced. ${rankName}. The next mark is ${count} gate creatures.`);
    this.persist();
  }

  seeQuest(id) {
    const st = this.row(id);
    if (!st?.unseen) return;
    st.unseen = false;
    this.persist(false);
  }

  seeChallenges() {
    if (!this.state.challengeNew) return;
    this.state.challengeNew = 0;
    this.persist(false);
  }

  markRead(id) {
    this.seeQuest(id);
  }
}
