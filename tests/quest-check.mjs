/**
 * The rules every quest must keep, in one place. The test suite runs them over the whole quest list;
 * a writer can run them over one file while drafting:
 *
 *   node tests/quest-check.mjs src/data/story/act03.js
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { GOODS, SKILL_ORDER, TOOLS, QUEST_TOOLS } from '../src/data/gathering.js';
import { GEAR } from '../src/data/catalog.js';
import { QUEST_ACTS } from '../src/data/questActs.js';
import { isQuestPlace } from '../src/data/questPlaces.js';
import { STATS } from '../server/content.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

export const QUEST_LINES = ['kit', 'story', 'class', 'skill', 'gate'];
export const CLASS_IDS = ['warrior', 'ranger', 'mage', 'paladin', 'rogue'];
export const GATHER_SKILLS = ['mining', 'smithing', 'fishing', 'cooking', 'woodcutting', 'firemaking', 'fletching', 'enchanting', 'weaving', 'leatherworking'];

/** The lowest quest level that may ask a hunter to fight each monster. Every type here lives on the World 1 server. */
export const MONSTER_MIN_LEVEL = {
  slime: 1, voidslime: 1, boar: 1, wraith: 1, budgedragon: 3, orcscout: 3, orcwarrior: 5, orcwarlock: 5, darkelfscout: 6, darkelfrogue: 7, darkdwarfhunter: 8, darkelfmage: 8, darkdwarfwarrior: 8, darkdwarfcannoneer: 7, pirate: 6, darksycledragon: 7,
  tiger: 8, raptor: 8, scorpion: 8, cursedpirate: 9, timberwolf: 10, grizzly: 10, demonknight: 10, holyknight: 10, lesserdemon: 11,
  keepwarden: 12, snowyeti: 12, holythroneguard: 34, holylightbearer: 34, dawnmarshal: 38, holyjuggernaut: 38, demonthroneguard: 40, demonhellcaster: 40, hellmarshal: 44, shadowking: 44, giantbudgedragon: 15, sickleraptor: 22, oasiscroc: 30, lavabudgedragon: 45, giantsnowwolf: 45,
  tuskbeetle: 48, greaterdemon: 48, sandworm: 50, sobekar: 50, corsair: 50, gunner: 50, drownedpirate: 55, firstmate: 60, pirateking: 60, darkelfblade: 60, darkelfhexer: 60, shadowguard: 65, darkprince: 65, darkdwarfaxe: 65, darkdwarfbolt: 65, slagmaster: 70, blackrockking: 70,
  cyclopsbrute: 75, cyclopshurler: 75, herdmaster: 80, stoneseer: 80, cyclopsking: 80, cinderthrall: 85, embercaster: 85, furnacewarden: 90, flamecaller: 90, magmalord: 90, trex: 60, varkarn: 70, volcanum: 75, yetiking: 75, grandiose: 85,
  courtthrall: 90, bloodacolyte: 90, gravehusk: 90, gravewright: 95, grimmaul: 95, hask: 95, sercorvin: 95, countess: 95, vorgrath: 95, doctorthorne: 95, patchwork: 95, evaine: 97, sunlessduke: 99,
  silkling: 92, hiveguard: 92, mothcaller: 92, khezzik: 95, siccara: 95, brannoch: 95, quillmarrow: 95, vesskir: 95, lumivane: 95, omm: 95, skolath: 97, oletha: 97, ysmera: 99,
};

/** Every id a person in the world answers to, named the way each builder names its people. */
export function npcIds() {
  const ids = new Set();
  const grab = (text, re = /\bid: '([A-Za-z0-9_-]+)'/g, prefix = '') => { for (const m of text.matchAll(re)) ids.add(prefix + m[1]); };
  for (const file of ['src/entities/ambient.js', 'src/world/gilantre.js', 'src/data/falenstineFolk.js', 'src/world/elven.js', 'src/world/northJungle.js', 'src/world/fishingVillage.js', 'src/world/gidraCamp.js', 'src/world/fishingCharterDen.js', 'src/world/ring.js']) grab(src(file));
  // Falenstine folk are person('<id>', ...) and spawn as falenstine_<id>.
  grab(src('src/data/falenstineFolk.js'), /\bperson\('([a-z_-]+)'/g, 'falenstine_');
  // Class trainers there keep a plain id of their own.
  grab(src('src/data/falenstineFolk.js'), /\bnpcId: '([a-z_-]+)'/g);
  // Exchange brokers, hawkers and shoppers spawn as exchange_<id>.
  const ex = src('src/world/exchange.js');
  const people = ex.slice(ex.indexOf('const BROKERS'), ex.indexOf('function placePeople'));
  grab(people, /\bid: '([a-z_-]+)'/g, 'exchange_');
  grab(people, /^\s*\['([a-z_-]+)',/gm, 'exchange_');
  // Casindora's settlements: cas_<settlement>_<key>.
  const towns = src('src/world/casindoraTowns.js');
  const folk = towns.slice(towns.indexOf('export const SETTLEMENT_FOLK'));
  let town = '';
  for (const line of folk.slice(0, folk.indexOf('\n};')).split('\n')) {
    const t = line.match(/^  ([a-z]+): \[/);
    if (t) town = t[1];
    const k = line.match(/^    \['([a-z_-]+)',/);
    if (k && town) ids.add(`cas_${town}_${k[1]}`);
  }
  // The dwarves of Durnhal Hold: durnhal_<key>.
  const dress = src('src/world/casindoraDress.js');
  const dwarves = dress.slice(dress.indexOf('const DWARVES = ['));
  grab(dwarves.slice(0, dwarves.indexOf('\n];')), /^  \['([a-z_-]+)',/gm, 'durnhal_');
  return ids;
}

const NPCS = npcIds();
const GEAR_IDS = new Set(GEAR.map((g) => g.id));
const words = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;

/** Problems with one quest, as plain sentences. `known` is the set of every quest id (for `requires`). */
export function checkQuest(q, known = null) {
  const out = [];
  const bad = (m) => out.push(`${q.id || '(no id)'}: ${m}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(q.id || '')) bad('id must be lower-case words joined by dashes');
  for (const f of ['name', 'series', 'giver', 'blurb', 'opening']) if (!q[f] || typeof q[f] !== 'string') bad(`needs ${f}`);
  if (!['quest', 'miniquest'].includes(q.kind)) bad('kind must be quest or miniquest');
  if (!QUEST_LINES.includes(q.line)) bad(`line must be one of ${QUEST_LINES.join(', ')}`);
  if (!(Number.isInteger(q.level) && q.level >= 1 && q.level <= 99)) bad('level must be a whole number 1-99');
  if (![1, 2, 3, 4].includes(q.size)) bad('size must be 1, 2, 3 or 4');
  if (!(Number.isInteger(q.points) && q.points >= 1 && q.points <= 8)) bad('points must be 1-8');
  // Quest levels stop at 99 (rewards top out there); a hunter's own level can climb past it, so a gate may ask more.
  if (q.minLevel != null && !(q.minLevel >= 1 && (q.minLevel <= q.level || q.level === 99))) bad('minLevel must not be above level');
  if (q.line === 'class' && !CLASS_IDS.includes(q.classId)) bad('a class quest needs classId');
  if (q.line !== 'class' && q.classId) bad('only class quests carry classId');
  if (q.line === 'skill' && !GATHER_SKILLS.includes(q.skill)) bad('a skill quest needs skill');
  if (q.line !== 'skill' && q.skill) bad('only skill quests carry skill');
  if (q.reward?.gear && !GEAR_IDS.has(q.reward.gear)) bad(`unknown gear reward ${q.reward.gear}`);
  if (!Array.isArray(q.requires)) bad('requires must be a list');
  if (known) for (const r of q.requires || []) if (!known.has(r)) bad(`requires unknown quest ${r}`);
  if (words(q.blurb) > 40) bad('blurb is over 40 words');
  if (words(q.opening) < 18) bad('opening is too thin (under 18 words)');
  const steps = q.steps || [];
  if (steps.length < (q.size >= 2 ? 3 : 2)) bad('too few steps for its size');
  if (steps[0]?.kind !== 'talk') bad('the first step must be a talk with the quest giver');
  if (q.giverNpc && steps[0]?.npc !== q.giverNpc) bad('the first talk must be with giverNpc');
  if (!q.giverNpc) bad('needs giverNpc');
  if (steps.length && steps[steps.length - 1].kind !== 'talk') bad('the last step must be a talk (the hand-in)');
  const seen = new Set();
  steps.forEach((s, i) => {
    const where = `step ${i + 1} (${s.kind})`;
    const sb = (m) => bad(`${where}: ${m}`);
    if (!s.id) sb('no id');
    if (seen.has(s.id)) sb(`duplicate step id ${s.id}`);
    seen.add(s.id);
    if (!s.objective || words(s.objective) > 16) sb('needs a short objective (16 words at most)');
    const paged = s.journal || (s.choices && s.choices.every((c) => c.journal)) || (s.kind === 'kill' && s.lines?.length);
    if (!paged) sb('no journal page');
    if (s.kind === 'talk') {
      if (!NPCS.has(s.npc)) sb(`nobody called ${s.npc}`);
      if (!Array.isArray(s.lines) || !s.lines.length) sb('needs spoken lines');
      for (const l of s.lines || []) if (words(l) > 60) sb('a spoken line is over 60 words');
      if (s.choices) {
        if (s.choices.length < 2 || s.choices.length > 3) sb('choices come in twos or threes');
        for (const c of s.choices) if (!c.id || !c.label || !c.reply || !c.journal) sb('each choice needs id, label, reply and journal');
      }
      for (const d of [s.deliver, s.alsoDeliver].filter(Boolean)) {
        if (!GOODS[d.id]) sb(`delivers unknown ${d.id}`);
        if (!(d.n > 0)) sb('deliver needs n');
        if (!s.lack) sb(`no line for when the hunter lacks ${d.id}`);
      }
    } else if (s.kind === 'visit') {
      if (!isQuestPlace(s.spot)) sb(`no place called ${s.spot}`);
    } else if (s.kind === 'kill') {
      if (!(s.count > 0 && s.count <= 30)) sb('kill count must be 1-30');
      if (!s.types?.length && !s.exclude) sb('needs types');
      for (const t of [...(s.types || []), ...(s.exclude || [])]) {
        if (!STATS[t] && t !== 'chicken') sb(`no monster ${t} on World 1`);
        else if (s.types?.includes(t) && q.level < (MONSTER_MIN_LEVEL[t] || 1)) sb(`${t} is too strong for a level ${q.level} quest (needs ${MONSTER_MIN_LEVEL[t]})`);
      }
    } else if (s.kind === 'hold') {
      if (!s.goods?.length) sb('nothing to hold');
      for (const g of [...(s.goods || []), ...(s.also || [])]) if (!GOODS[g.id] || !(g.n > 0)) sb(`bad item ${g.id}`);
    } else if (s.kind === 'gather') {
      if (!(s.count > 0 && s.count <= 60)) sb('gather count must be 1-60');
      if (!GOODS[s.fish || s.good]) sb(`no good ${s.fish || s.good}`);
    } else if (s.kind === 'skill') {
      if (!SKILL_ORDER.includes(s.skill)) sb(`no skill ${s.skill}`);
      if (!(s.level >= 2 && s.level <= 99)) sb('skill level must be 2-99');
    } else if (s.kind === 'level') {
      if (!(s.level >= 2 && s.level <= 99)) sb('hunter level must be 2-99');
      if (s.level > q.level) sb('asks for a hunter level above the quest level');
    } else if (s.kind === 'act') {
      if (!QUEST_ACTS[s.act]) sb(`no act ${s.act}`);
      if (s.count != null && !(s.count >= 1 && s.count <= 200)) sb('act count must be 1-200');
    } else sb('unknown step kind');
    if (s.toolReward && !QUEST_TOOLS.includes(s.toolReward)) sb(`unknown tool reward ${s.toolReward}`);
  });
  return out;
}

export function checkQuests(list, extraKnown = []) {
  const known = new Set([...list.map((q) => q.id), ...extraKnown]);
  const out = [];
  const ids = new Set();
  for (const q of list) {
    if (ids.has(q.id)) out.push(`${q.id}: duplicate quest id`);
    ids.add(q.id);
    out.push(...checkQuest(q, known));
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { QUESTS } = await import('../src/data/quests.js');
  const all = QUESTS.map((q) => q.id);
  let failed = 0;
  for (const file of process.argv.slice(2)) {
    const mod = await import(pathToFileURL(file).href);
    const list = Object.values(mod).filter(Array.isArray).flat().filter((q) => q && q.steps);
    const line = /skillQuests/.test(file) ? 'skill' : /class|oakTrainer/i.test(file) ? 'class' : 'story';
    for (const q of list) if (!q.line) q.line = line;
    // Quests in other files may still be on their way, so an unknown requirement is only noted here.
    const problems = checkQuests(list, all).map((p) => (p.includes('requires unknown quest') ? `(note) ${p}` : p));
    console.log(`${file}: ${list.length} quests, ${problems.length} problems`);
    for (const p of problems) console.log('  ' + p);
    failed += problems.filter((p) => !p.startsWith('(note)')).length;
  }
  process.exit(failed ? 1 : 0);
}
