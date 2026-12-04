import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CLASS_QUESTS } from '../src/data/classQuests.js';
import { QUESTS, questById, questGiverNpc } from '../src/data/quests.js';
import { MONSTERS, gearById } from '../src/data/catalog.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { GOODS } from '../src/data/gathering.js';
import { falenstineFolk, shoreCaptain } from '../src/data/falenstineFolk.js';
import { Journal } from '../src/systems/journal.js';

const CLASS_IDS = ['warrior', 'ranger', 'mage', 'paladin'];
/** Class trainers: Oakhollow (otr_), Gilantre (gtr_) and Falenstine (ftr_). */
const TRAINERS = CLASS_IDS.flatMap((c) => [`otr_${c}`, `gtr_${c}`, `ftr_${c}`]);

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const between = (text, from, to) => {
  const a = text.indexOf(from);
  assert.ok(a >= 0, `marker ${from}`);
  const b = text.indexOf(to, a + from.length);
  return text.slice(a, b < 0 ? undefined : b);
};
const ids = (text, re = /\bid: '([A-Za-z0-9_-]+)'/g) => [...text.matchAll(re)].map((m) => m[1]);

/** Every NPC def id the ambient crowd can hold, read the same way each builder names its people. */
function npcIds() {
  const out = new Set(TRAINERS);
  // Oakhollow folk and Gilantre's PEOPLE keep their ids as written.
  for (const id of ids(between(src('src/entities/ambient.js'), 'NPC_DEFS', 'class NPC'))) out.add(id);
  for (const id of ids(between(src('src/world/gilantre.js'), 'const PEOPLE', 'function placePeople'))) out.add(id);
  // Falenstine: city, country and castle folk become falenstine_<id>; Merrow also waits on the Pirate Shore.
  for (const p of falenstineFolk()) out.add(p.id);
  out.add(shoreCaptain('x').id);
  // The Gilantre Exchange: brokers, hawkers and shoppers become exchange_<id>.
  const ex = between(src('src/world/exchange.js'), 'const BROKERS', 'function placePeople');
  for (const id of ids(ex)) out.add(`exchange_${id}`);
  for (const id of ids(ex, /^\s*\['([a-z_-]+)',/gm)) out.add(`exchange_${id}`);
  // Elves and the jungle tribes keep their ids.
  for (const id of ids(between(src('src/world/elven.js'), 'export const ELVEN_FOLK', 'function dressVillage'))) out.add(id);
  for (const id of ids(between(src('src/world/northJungle.js'), 'VILLAGERS', 'const ROOF_'))) out.add(id);
  // The fishing village captain and the charter return captain.
  for (const f of ['src/world/fishingVillage.js', 'src/world/fishingCharterDen.js']) {
    for (const id of ids(src(f), /\bid: '([A-Za-z]+)', spot:/g)) out.add(id);
  }
  // Ring farms: the farmer's NPC id is the farm id.
  for (const id of ids(between(src('src/world/ring.js'), 'const LONGACRE_FARMS', '];'))) out.add(id);
  return out;
}

/** Places the journal checks for visit steps: the keys of the pulse map in main.js. */
function questSpots() {
  const main = src('src/main.js');
  const at = main.indexOf('this.journal.pulse(this.player.pos, {');
  assert.ok(at > 0, 'the journal pulse map is wired');
  const block = main.slice(at, main.indexOf('}));', at));
  return new Set([...block.matchAll(/^\s*([a-z]+):/gm)].map((m) => m[1]));
}

const chain = (cls) => CLASS_QUESTS.filter((q) => q.classId === cls);

test('class quests are in the journal list with unique ids and a known class', () => {
  const seen = new Set();
  for (const q of CLASS_QUESTS) {
    assert.ok(!seen.has(q.id), `duplicate id ${q.id}`);
    seen.add(q.id);
    assert.ok(CLASS_IDS.includes(q.classId), `${q.id} classId ${q.classId}`);
    assert.equal(q.kind, 'quest');
    assert.ok(q.points > 0 && q.name && q.blurb && q.opening && q.series, `${q.id} has the quest fields`);
    assert.equal(questById(q.id), q, `${q.id} is in QUESTS`);
    const stepIds = q.steps.map((s) => s.id);
    assert.equal(new Set(stepIds).size, stepIds.length, `${q.id} step ids are unique`);
  }
  assert.equal(QUESTS.filter((q) => q.id === 'restless').length, 1, 'the story quests are still there');
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length, 'no class quest id clashes with a story quest');
});

test('each class has one linked chain that starts in Oakhollow and rises in level', () => {
  for (const cls of CLASS_IDS) {
    const qs = chain(cls);
    assert.ok(qs.length >= 9 && qs.length <= 11, `${cls} has ${qs.length} quests`);
    assert.equal(new Set(qs.map((q) => q.series)).size, 1, `${cls} uses one series`);
    assert.deepEqual(qs[0].requires, [], `${cls} opens without requirements`);
    assert.ok(!qs[0].minLevel, `${cls} opens at any level`);
    assert.equal(questGiverNpc(qs[0]), `otr_${cls}`, `${cls} opens with the Oakhollow trainer`);
    assert.equal(qs[0].steps[0].npc, `otr_${cls}`, `${cls}'s starter quest leads straight to the Oakhollow trainer`);
    let level = 0;
    for (let i = 1; i < qs.length; i++) {
      assert.deepEqual(qs[i].requires, [qs[i - 1].id], `${qs[i].id} follows ${qs[i - 1].id}`);
      assert.ok(qs[i].minLevel >= level, `${qs[i].id} level does not drop`);
      level = qs[i].minLevel;
    }
    // The trainers hand the hunter on in order: Oakhollow, then Gilantre, then Falenstine.
    const firstTalk = (prefix) => qs.findIndex((q) => q.steps.some((s) => s.kind === 'talk' && s.npc === `${prefix}_${cls}`));
    assert.ok(firstTalk('otr') < firstTalk('gtr') && firstTalk('gtr') < firstTalk('ftr'), `${cls} goes Oakhollow, Gilantre, Falenstine`);
    const last = qs[qs.length - 1];
    assert.ok(last.reward.gold >= Math.max(...qs.slice(0, -1).map((q) => q.reward.gold)), `${cls} ends on the biggest purse`);
    const talks = new Set(qs.flatMap((q) => q.steps.filter((s) => s.kind === 'talk').map((s) => s.npc)));
    assert.ok(talks.has(`ftr_${cls}`), `${cls} meets the Falenstine trainer`);
  }
});

test('every step points at a person, place, monster or good the game knows', () => {
  const npcs = npcIds();
  const spots = questSpots();
  const monsters = new Set(MONSTERS.map((m) => m.id));
  const problems = [];
  for (const q of CLASS_QUESTS) {
    if (!npcs.has(questGiverNpc(q))) problems.push(`${q.id}: giver ${questGiverNpc(q)} is nobody`);
    if (q.reward.gear && !gearById(q.reward.gear)) problems.push(`${q.id}: reward gear ${q.reward.gear} does not exist`);
    for (const k of Object.keys(q.reward)) if (!['gold', 'gear'].includes(k)) problems.push(`${q.id}: reward field ${k} is not paid out`);
    q.steps.forEach((s, i) => {
      const where = `${q.id} step ${i + 1} (${s.kind})`;
      if (!s.objective) problems.push(`${where}: no objective`);
      if (!['talk', 'visit', 'kill', 'gather', 'hold'].includes(s.kind)) problems.push(`${where}: unknown kind`);
      if (s.kind === 'talk') {
        if (!npcs.has(s.npc)) problems.push(`${where}: nobody called ${s.npc}`);
        if (!s.lines?.length) problems.push(`${where}: nothing to say`);
        if (!s.journal && !s.choices) problems.push(`${where}: no journal page`);
        for (const c of s.choices || []) if (!c.id || !c.label || !c.reply || !c.journal) problems.push(`${where}: incomplete choice`);
        for (const d of [s.deliver, s.alsoDeliver].filter(Boolean)) {
          if (!GOODS[d.id]) problems.push(`${where}: delivers unknown ${d.id}`);
          if (!s.lack) problems.push(`${where}: no line for a hunter without ${d.id}`);
        }
      }
      if (s.kind === 'visit' && !spots.has(s.spot)) problems.push(`${where}: the journal cannot resolve spot ${s.spot}`);
      if (s.kind === 'kill') {
        if (!(s.count > 0)) problems.push(`${where}: kill count`);
        if (!s.types?.length) problems.push(`${where}: a class kill step names its monsters`);
        for (const t of [...(s.types || []), ...(s.exclude || [])]) {
          if (!monsters.has(t)) problems.push(`${where}: no catalog monster ${t}`);
          if (!MONSTER_BUILDERS[t]) problems.push(`${where}: no monster builder ${t}`);
        }
        if (!s.journal && !s.lines?.length) problems.push(`${where}: no journal page`);
      }
      if (s.kind === 'gather' && (!GOODS[s.fish] || !(s.count > 0))) problems.push(`${where}: bad gather ${s.fish}`);
      if (s.kind === 'hold') {
        if (!s.goods?.length) problems.push(`${where}: nothing to hold`);
        for (const g of [...(s.goods || []), ...(s.also || [])]) if (!GOODS[g.id]) problems.push(`${where}: no good ${g.id}`);
      }
    });
  }
  assert.deepEqual(problems, []);
});

test('the chains cross the map: both trainers, the towns, elves, tribes, the fishing village and the Exchange', () => {
  const groups = {
    oakhollow: ['guild', 'smith', 'alchemist', 'farmer', 'child', 'dalla', 'mara', 'wend'],
    gilantre: ['grimbold', 'ragnar', 'elara', 'lyra', 'marcellus', 'thrain', 'elwynn', 'gwyneth', 'osta', 'bren', 'aldric'],
    falenstine: (id) => id.startsWith('falenstine_'),
    elves: (id) => id.startsWith('silverleaf-'),
    tribes: (id) => id.startsWith('leafmask-') || id.startsWith('sunfeather-'),
    fishing: ['windwardCaptain'],
    exchange: (id) => id.startsWith('exchange_'),
  };
  for (const cls of CLASS_IDS) {
    const talks = chain(cls).flatMap((q) => q.steps.filter((s) => s.kind === 'talk').map((s) => s.npc));
    for (const [name, g] of Object.entries(groups)) {
      const hit = typeof g === 'function' ? talks.some(g) : talks.some((id) => g.includes(id));
      assert.ok(hit, `${cls} visits ${name}`);
    }
    const kills = new Set(chain(cls).flatMap((q) => q.steps.filter((s) => s.kind === 'kill').flatMap((s) => s.types)));
    assert.ok(kills.size >= 5, `${cls} fights at least five kinds of monster`);
  }
});

/** A hunter of a given level who carries whatever a hold or deliver step asks for. */
function hunter(level, classId = null) {
  const goods = {};
  const owned = new Set();
  return {
    data: { journal: null },
    classId,
    hunterLevel: level,
    goods,
    save() {},
    good: (id) => goods[id] | 0,
    takeGood(id, n) {
      if ((goods[id] | 0) < n) return false;
      goods[id] -= n;
      return true;
    },
    crafted: (id) => owned.has(id),
    grantFound(id) {
      owned.add(id);
      return true;
    },
  };
}

test('a hunter can walk every class chain from first talk to final reward', () => {
  const spots = Object.fromEntries([...questSpots()].map((k, i) => [k, { x: i * 1000, z: 0 }]));
  for (const cls of CLASS_IDS) {
    const p = hunter(99, cls);
    const j = new Journal(p);
    // Clear the story so only this chain is in play.
    for (const q of QUESTS) if (!q.classId) j.state.quests[q.id] = { started: true, done: true, step: q.steps.length, n: 0, pages: [], unseen: false, choice: null };
    let gold = 0;
    const gear = [];
    for (const q of chain(cls)) {
      assert.equal(j.status(q.id) === 'active' || j.start(q.id, false) !== null, true, `${q.id} can start`);
      assert.equal(j.status(q.id), 'active');
      for (let guard = 0; guard < 40 && j.status(q.id) === 'active'; guard++) {
        const step = q.steps[j.row(q.id).step];
        let evs = [];
        if (step.kind === 'talk') {
          for (const d of [step.deliver].filter(Boolean)) p.goods[d.id] = (p.goods[d.id] | 0) + d.n;
          assert.equal(j.scriptFor(step.npc)?.questId !== undefined, true, `${q.id}: ${step.npc} has a script`);
          evs = [j.finishTalk(q.id, step.choices?.[0]?.id)];
          assert.ok(evs[0].ok, `${q.id} ${step.id} finishes`);
        } else if (step.kind === 'kill') {
          for (let n = 0; n < step.count; n++) evs.push(...j.onKill(step.types[0]));
        } else if (step.kind === 'visit') {
          evs = j.pulse(spots[step.spot], spots);
        } else if (step.kind === 'hold') {
          for (const g of step.goods) p.goods[g.id] = (p.goods[g.id] | 0) + g.n;
          evs = j.pulse({ x: -99999, z: -99999 }, spots);
        } else if (step.kind === 'gather') {
          evs = j.onGather(step.fish, step.count);
        }
        for (const e of evs) {
          if (e?.complete && e.questId === q.id) {
            gold += e.gold;
            if (e.gear) gear.push(e.gear);
          }
        }
      }
      assert.equal(j.status(q.id), 'done', `${q.id} completes`);
    }
    assert.equal(gold, chain(cls).reduce((n, q) => n + q.reward.gold, 0), `${cls} pays every purse`);
    assert.deepEqual(gear, chain(cls).filter((q) => q.reward.gear).map((q) => q.reward.gear));
  }
});

test('later class quests wait for the hunter level', () => {
  for (const cls of CLASS_IDS) {
    const qs = chain(cls);
    const gated = qs.find((q) => q.minLevel);
    const p = hunter(gated.minLevel - 1, cls);
    const j = new Journal(p);
    const before = qs[qs.indexOf(gated) - 1];
    j.state.quests[before.id] = { started: true, done: true, step: before.steps.length, n: 0, pages: [], unseen: false, choice: null };
    assert.equal(j.status(gated.id), 'locked');
    p.hunterLevel = gated.minLevel;
    assert.equal(j.status(gated.id), 'available');
  }
});

test('a class line is only for its own class', () => {
  const p = hunter(99, 'warrior');
  const j = new Journal(p);
  assert.ok(['available', 'active'].includes(j.status('warrior-oak-yard')));
  assert.equal(j.status('warrior-oath'), 'locked', 'Gilantre waits for the Oakhollow letter');
  for (const cls of ['ranger', 'mage', 'paladin']) {
    const first = chain(cls)[0];
    assert.equal(j.status(first.id), 'locked', `${first.id} stays hidden from a warrior`);
    assert.equal(j.start(first.id, false), null);
    assert.equal(j.offerFor(first.giverNpc)?.id === first.id, false);
  }
  const own = QUESTS.filter((q) => !q.classId || q.classId === 'warrior').reduce((n, q) => n + q.points, 0);
  assert.equal(j.points().total, own, 'points count only the hunter\'s own line');
  p.classId = null;
  assert.equal(j.status('warrior-oak-yard'), 'locked', 'no class, no class quests');
});
