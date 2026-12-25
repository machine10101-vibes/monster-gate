/**
 * Weighs the Gauntlet (src/data/gauntlet.js): sends hunters of three measures up the cards of several weeks, each played
 * by one of World 1's own fighters, and prints how many come through each bout and how far a run goes.
 *
 *   node server/scripts/gauntlet-climb.mjs [weeks] [levels, e.g. 20,60]
 *
 * An `easy` fighter stands for somebody new to the sand, an `even` one for a hunter who knows their class, a `hard` one
 * for the best of them. A run ends with the first bout lost, as it does in the game.
 */
import { bout, emptyHall, typical } from './arena-balance.mjs';
import { measureOf } from '../pvpChampions.js';
import { CHAMPIONS, championById } from '../../src/data/champions.js';
import { BOUTS, gauntletCard } from '../../src/data/gauntlet.js';

const [weeks = 6, levels = '20,60'] = process.argv.slice(2);
const hall = emptyHall();
for (const level of levels.split(',').map(Number)) {
  const measure = measureOf([typical(level)]);
  console.log(`\nlevel ${level}: health ${measure.hp}`);
  console.log(`${'hunter'.padEnd(8)}${BOUTS.map((b, i) => `${i + 1} ${b.skill} ${b.health}`.padStart(13)).join('')}   mean   all ten   time to the top`);
  for (const measureOfHunter of ['easy', 'even', 'hard']) {
    const met = BOUTS.map(() => [0, 0]);
    const far = [];
    const clears = [];
    for (let w = 0; w < Number(weeks); w++) for (const me of CHAMPIONS) {
      let won = 0;
      let ms = 0;
      for (const b of gauntletCard(`2027-W${String(w + 1).padStart(2, '0')}`)) {
        // Nobody meets themself: another of the same trade steps in.
        const foe = b.champion === me.id ? CHAMPIONS.find((c) => c.id !== me.id && c.cls === me.cls) : championById(b.champion);
        const out = bout(hall, '1v1', [[me], [foe]], measure, [measureOfHunter, b.skill], null, [1, b.health]);
        met[b.n - 1][1]++;
        if (out.winner !== 0) break;
        met[b.n - 1][0]++;
        won++;
        ms += out.ms;
      }
      far.push(won);
      if (won === BOUTS.length) clears.push(ms);
    }
    const mean = far.reduce((a, b) => a + b, 0) / far.length;
    console.log(`${measureOfHunter.padEnd(8)}${met.map(([a, n]) => (n ? `${Math.round((a / n) * 100)}% of ${n}` : '-').padStart(13)).join('')}${mean.toFixed(1).padStart(7)}${`${Math.round((clears.length / far.length) * 100)}%`.padStart(10)}${clears.length ? `${(clears.reduce((a, b) => a + b, 0) / clears.length / 60_000).toFixed(1)} min`.padStart(18) : ''}`);
  }
}
