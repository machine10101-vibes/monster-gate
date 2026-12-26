/**
 * Weighs the classes against each other in the Colosseum: World 1's own champions fight one another through the real
 * match rules, with nobody watching and the clock run as fast as it will go.
 *
 *   node server/scripts/arena-balance.mjs [fights per pairing] [levels, e.g. 1,15,40,75] [easy|even|hard]
 *
 *   node server/scripts/arena-balance.mjs arms [fights per pairing] [champion] [easy|even|hard]
 *
 * weighs the kinds of weapon instead (src/data/arenaBlows.js): one champion against themself with another in hand, on
 * even footing, so nothing but the way each kind fights is weighed.
 *
 * Prints, for each level, how often each class beats each other class, and how long the fights last. A small edge wins
 * nearly every long fight, so `edge` says how small it is: the health the winner has left, as a share, on average (less
 * for the fights lost).
 */
import { createPvpRuntime } from '../pvp.js';
import { evenMeasure, measureOf } from '../pvpChampions.js';
import { WEAPON_WAYS } from '../../src/data/arenaBlows.js';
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
  w.pvp = createPvpRuntime(w.world, { random, arenaRandom: random, shrineRandom: random, countdownMs: 3000 });
  return w;
}

/** One fight to its end: { winner 0|1, ms, match, left: each side's health at the end, as a share }. */
export function bout(hall, mode, sides, measure, skill, each = null, health = null, even = null) {
  const match = hall.pvp.exhibit(mode, sides, measure, skill, health);
  if (even) match.even = { ...even, cap: 99 };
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
          const d = (deeds[f.name] ||= { n: 0, won: 0, dealt: 0, hits: 0, evades: 0, casts: 0, shrines: 0, finishers: 0, guards: 0, perfects: 0, stopped: 0 });
          d.n++;
          d.won += f.team === winner;
          for (const k of ['dealt', 'hits', 'evades', 'casts', 'shrines', 'finishers', 'guards', 'perfects', 'stopped']) d[k] += f[k] || 0;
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
    const each = (d, k, n = 1) => (d[k] / d.n).toFixed(n);
    for (const [name, d] of Object.entries(deeds)) console.log(`  ${name.padEnd(9)} won ${String(Math.round((d.won / d.n) * 100)).padStart(3)}%  a fight: ${each(d, 'dealt', 0)} dealt, ${each(d, 'hits')} blows (${each(d, 'finishers')} finishers), ${each(d, 'casts')} skills, ${each(d, 'evades')} evaded, ${each(d, 'guards')} guarded + ${each(d, 'perfects')} perfectly (${each(d, 'stopped', 0)} stopped), ${each(d, 'shrines')} shrines`);
  }
}
/** One champion against themself with every other kind of weapon in hand: how often each kind wins, and what it lands. */
function arms(fights = 10, who = 'brida', skill = 'hard') {
  const hall = emptyHall();
  const measure = evenMeasure();
  const kinds = Object.keys(WEAPON_WAYS).filter((k) => !!WEAPON_WAYS[k].hits === !CHAMPIONS.find((c) => c.id === who).quiver);
  const mine = Object.fromEntries(kinds.map((k) => [k, { n: 0, won: 0, edge: 0, hits: 0, finishers: 0, strikes: 0, ms: 0 }]));
  for (const a of kinds) for (const b of kinds) {
    if (a >= b) continue;
    for (let i = 0; i < Number(fights); i++) {
      const sides = (i % 2 ? [b, a] : [a, b]).map((k) => [{ ...CHAMPIONS.find((c) => c.id === who), arms: [k], shield: false }]);
      const { winner, ms, match, left } = bout(hall, '1v1', sides, measure, skill, null, null, measure);
      for (const [side, k] of (i % 2 ? [b, a] : [a, b]).entries()) {
        const f = match.fighters.get(match.teams[side][0]);
        const m = mine[k];
        m.n++; m.won += winner === side; m.edge += left[side] - left[1 - side]; m.ms += ms;
        for (const x of ['hits', 'finishers', 'strikes']) m[x] += f[x];
      }
    }
  }
  console.log(`\n${who}, ${skill}, on even footing`);
  for (const [k, m] of Object.entries(mine).sort((x, y) => y[1].won / y[1].n - x[1].won / x[1].n)) console.log(`  ${k.padEnd(10)} won ${String(Math.round((m.won / m.n) * 100)).padStart(3)}%  edge ${String(Math.round((m.edge / m.n) * 100)).padStart(4)}  a fight: ${(m.strikes / m.n).toFixed(1)} strikes, ${(m.hits / m.n).toFixed(1)} land, ${(m.finishers / m.n).toFixed(1)} finishers, ${(m.ms / m.n / 1000).toFixed(0)}s`);
}
if (process.argv[1]?.endsWith('arena-balance.mjs')) {
  if (process.argv[2] === 'arms') arms(...process.argv.slice(3));
  else await main();
}
