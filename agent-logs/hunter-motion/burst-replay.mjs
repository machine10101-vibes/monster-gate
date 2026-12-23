// Plays the hits burst.mjs kept through World 1's own combat code on a clock of their own.
// node agent-logs/hunter-motion/burst-replay.mjs file.json[ file.json]
import { readFileSync } from 'node:fs';
import { createCombatLoot } from '../../server/combat-loot.js';
import { BUDGET_WINDOW_MS, budgetFor, hitCap } from '../../server/damageCheck.js';
import { monsterArmor, strengthMultiplier } from '../../src/data/combatStats.js';
import { skillPointsEarned } from '../../src/data/talents.js';

const grown = { points: skillPointsEarned('warrior', 99), strength: strengthMultiplier(99) };
/** The most dealt inside any four seconds. */
const peak = (hits) => hits.reduce((most, h) => Math.max(most, hits.filter((x) => x.t >= h.t && x.t - h.t < BUDGET_WINDOW_MS).reduce((n, x) => n + x.damage, 0)), 0);

/** One fight against a foe with this level's armor. swingRule: whether a hit carries its swing's number, as the game sends it. */
export async function replay(run, level, swingRule) {
  let time = 1e6;
  const player = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0, hp: 100 };
  const monster = { id: 'm', type: 'slime', zone: 'Oakhollow', x: 1.7, z: 0, hp: 1e9, maxHp: 1e9, level, respawn: 10, drops: [] };
  const engine = createCombatLoot({ monsters: [monster], players: new Map([['a', player]]), parties: { partyOf: () => null }, now: () => time, broadcast: () => {}, persist: {},
    hitProfile: () => ({ weaponDmg: run.dmg, classId: 'warrior', grown }) });
  const armor = (1 - monsterArmor(level)) / (1 - monsterArmor(1));
  const sent = run.hits.map((h) => ({ ...h, damage: h.kind === 'dot' ? h.damage : Math.max(1, Math.round(h.damage * armor)) }));
  const took = []; const refused = [];
  for (const h of sent) {
    time = 1e6 + h.t;
    try {
      took.push({ ...h, damage: (await engine.attack(player, 'm', 0, swingRule ? h.id : null, { damage: h.damage, kind: h.kind, crit: h.crit })).damage });
    } catch (e) { refused.push({ ...h, why: e.message }); }
  }
  const held = sent.map((h) => ({ ...h, damage: Math.min(h.damage, hitCap(run.dmg, h.kind, 'warrior', grown)) }));
  const sum = (l) => l.reduce((n, h) => n + h.damage, 0);
  return { sent: sum(sent), held: sum(held), took: sum(took), peakSent: peak(sent), peakHeld: peak(held), peakTook: peak(took), hits: sent.length, over: sent.filter((h, i) => h.damage > held[i].damage).length, refused, seconds: 12 };
}

export async function report(runs) {
  const mean = (l) => l.reduce((n, v) => n + v, 0) / l.length; const max = (l) => Math.max(...l);
  console.log(`\nthe cap on one monster in four seconds: ${budgetFor(runs[0].dmg, 'warrior', grown)}`);
  for (const [level, swingRule] of [[1, false], [440, false], [1, true], [440, true]]) {
    console.log(`\nfoe with level ${level} armor (${Math.round(monsterArmor(level) * 100)}%), ${swingRule ? 'as the game sends it' : 'the swing rule left out'}: worst four seconds hit for / after the 1500 ceiling / taken; refused by the cap, by the swing rule; share of all damage that landed`);
    for (const weapon of [...new Set(runs.map((r) => r.weapon))]) for (const fight of [...new Set(runs.map((r) => r.fight))]) {
      const l = await Promise.all(runs.filter((r) => r.weapon === weapon && r.fight === fight).map((r) => replay(r, level, swingRule)));
      const why = (re) => mean(l.map((r) => r.refused.filter((h) => re.test(h.why)).length)).toFixed(1);
      const other = l.flatMap((r) => r.refused).filter((h) => !/too fast|resolved/.test(h.why)).map((h) => `${h.why} ${h.kind} ${h.damage}`);
      console.log(`${weapon.padEnd(12)} ${fight.padEnd(34)} ${max(l.map((r) => r.peakSent))} / ${max(l.map((r) => r.peakHeld))} / ${max(l.map((r) => r.peakTook))}; of ${mean(l.map((r) => r.hits)).toFixed(0)} hits ${mean(l.map((r) => r.over)).toFixed(1)} over 1500 or a burn's 90, refused ${why(/too fast/)}, ${why(/resolved/)}${other.length ? `, other ${other.length} (${other[0]})` : ''}; ${Math.round(100 * mean(l.map((r) => r.took / r.sent)))}% landed, ${Math.round(100 * mean(l.map((r) => r.took / r.held)))}% of what the ceiling allows`);
    }
  }
}
if (process.argv[1]?.endsWith('burst-replay.mjs')) await report(process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))));
