/**
 * Weighs the classes against each other in the Colosseum: World 1's own champions fight one another through the real
 * match rules, with nobody watching and the clock run as fast as it will go.
 *
 *   node server/scripts/arena-balance.mjs [fights per pairing] [levels, e.g. 1,15,40,75] [easy|even|hard]
 *
 * Prints, for each level, how often each class beats each other class, and how long the fights last. A small edge wins
 * nearly every long fight, so `edge` says how small it is: the health the winner has left, as a share, on average (less
 * for the fights lost).
 */
import { createPvpRuntime } from '../pvp.js';
import { measureOf } from '../pvpChampions.js';
import { CHAMPIONS } from '../../src/data/champions.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { GEAR, isToolGear } from '../../src/data/catalog.js';

const STEP_MS = 1000 / 15;
const CLASSES = ['warrior', 'paladin', 'ranger', 'rogue', 'mage'];

/** A hunter of a level as they usually come: health by their level, a weapon and armour near the best they may wear. */
export function typical(level) {
  const p = { maxHp: 20 + 10 * (level - 1) };
  for (const s of ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit']) p[s + 'Xp'] = xpForLevel(level, s);
  const swords = GEAR.filter((g) => g.type === 'weapon' && g.item && g.wtype === 'onesword' && !isToolGear(g) && (g.reqStrength || 0) <= level && (g.reqAttack || 0) <= level && (g.reqLevel || 0) <= level)
    .sort((a, b) => a.item.dmg - b.item.dmg);
  p.combatWeapon = swords[Math.floor(swords.length * 0.75)]?.id || null;
  const armor = {};
  for (const g of GEAR) {
    if (g.type !== 'armor' || !['helm', 'chest', 'legs', 'arms', 'boots'].includes(g.slot) || (g.reqDefense || 0) > level || (g.reqLevel || 0) > level || (g.reqAgility || g.reqSpirit || g.reqStrength || 0) > level) continue;
    if (!armor[g.slot] || (g.def || 0) > armor[g.slot].def) armor[g.slot] = g;
  }
  p.combatArmor = Object.fromEntries(Object.entries(armor).map(([slot, g]) => [slot, g.id]));
  return p;
}

/** A hall with nobody in it but champions, and a clock of its own. */
export function emptyHall(random = Math.random) {
  const w = { t: 1_000_000 };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(), social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send() {}, sendSnapshot() {}, persistPose() {},
  };
  w.pvp = createPvpRuntime(w.world, { random, countdownMs: 3000 });
  return w;
}

/** One fight to its end: { winner 0|1, ms, match, left: each side's health at the end, as a share }. */
export function bout(hall, mode, sides, measure, skill, each = null, health = null) {
  const match = hall.pvp.exhibit(mode, sides, measure, skill, health);
  const from = hall.t + 3000;
  const all = match.players.map((id) => hall.pvp.champions.get(id));
  while (match.winner === undefined) {
    hall.t += STEP_MS;
    hall.pvp.tick();
    if (match.winner === undefined) each?.(match, hall);
  }
  const ms = hall.t - from;
  const left = match.teams.map((ids) => ids.reduce((n, id) => n + all.find((c) => c.id === id).hp / match.fighters.get(id).max_hp, 0) / ids.length);
  hall.pvp.matches.delete(match.id);
  for (const id of match.players) hall.pvp.champions.delete(id);
  return { winner: match.winner, ms, match, left };
}

async function main() {
  const [fights = 20, levels = '1,15,40,75', skill = 'hard'] = process.argv.slice(2);
  const hall = emptyHall();
  for (const level of levels.split(',').map(Number)) {
    const measure = measureOf([typical(level)]);
    const won = Object.fromEntries(CLASSES.map((a) => [a, Object.fromEntries(CLASSES.map((b) => [b, [0, 0]]))]));
    const edge = Object.fromEntries(CLASSES.map((c) => [c, [0, 0]]));
    const spans = [];
    const deeds = {};
    for (const a of CHAMPIONS) for (const b of CHAMPIONS) {
      if (a.cls === b.cls || a.id > b.id) continue;
      for (let i = 0; i < Number(fights); i++) {
        const flip = i % 2;
        const { winner, ms, match, left } = bout(hall, '1v1', flip ? [[b], [a]] : [[a], [b]], measure, skill);
        const first = (winner === 0) !== !!flip;
        won[a.cls][b.cls][0] += first; won[a.cls][b.cls][1]++;
        won[b.cls][a.cls][0] += !first; won[b.cls][a.cls][1]++;
        const by = flip ? left[1] - left[0] : left[0] - left[1];
        edge[a.cls][0] += by; edge[a.cls][1]++;
        edge[b.cls][0] -= by; edge[b.cls][1]++;
        spans.push(ms / 1000);
        for (const f of match.fighters.values()) {
          const d = (deeds[f.name] ||= { n: 0, won: 0, dealt: 0, hits: 0, evades: 0, casts: 0, shrines: 0 });
          d.n++;
          d.won += f.team === winner;
          for (const k of ['dealt', 'hits', 'evades', 'casts', 'shrines']) d[k] += f[k] || 0;
        }
      }
    }
    spans.sort((x, y) => x - y);
    const at = (q) => spans[Math.floor((spans.length - 1) * q)].toFixed(0);
    console.log(`\nlevel ${level}: ${spans.length} fights, health ${measure.hp}, weapon x${measure.weapon.toFixed(1)}, defense ${measure.defense}; they last ${at(0.1)}s / ${at(0.5)}s / ${at(0.9)}s (tenth, middle, nine tenths)`);
    console.log('          ' + CLASSES.map((c) => c.padStart(8)).join('') + '     all    edge');
    for (const a of CLASSES) {
      const all = CLASSES.reduce((n, b) => [n[0] + won[a][b][0], n[1] + won[a][b][1]], [0, 0]);
      console.log(a.padEnd(10) + CLASSES.map((b) => (a === b ? '-' : `${Math.round((won[a][b][0] / won[a][b][1]) * 100)}%`).padStart(8)).join('') + `${Math.round((all[0] / all[1]) * 100)}%`.padStart(8) + `${Math.round((edge[a][0] / edge[a][1]) * 100)}`.padStart(8));
    }
    for (const [name, d] of Object.entries(deeds)) console.log(`  ${name.padEnd(9)} won ${String(Math.round((d.won / d.n) * 100)).padStart(3)}%  a fight: ${(d.dealt / d.n).toFixed(0)} dealt, ${(d.hits / d.n).toFixed(1)} blows, ${(d.casts / d.n).toFixed(1)} skills, ${(d.evades / d.n).toFixed(1)} evaded, ${(d.shrines / d.n).toFixed(1)} shrines`);
  }
}
if (process.argv[1]?.endsWith('arena-balance.mjs')) await main();
