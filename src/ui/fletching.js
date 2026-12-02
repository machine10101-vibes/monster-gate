import { GOODS, SHAFT_IDS } from '../data/gathering.js';
import { METALS } from '../data/metals.js';
import { arrowIdFor, arrowLevel, arrowXp, headIdFor, topArrowMetal } from '../data/fletching.js';
import { flushThumbs, renderThumb } from './catalog.js';

/**
 * The Fletching menu, opened from the Fletching tile in the Skill Tree. One row per arrow type: pick the
 * shaft wood, then make one arrow or all that the bag can make. Arrowheads are forged at Bram's forge.
 */
export function mountFletching(body, game) {
  const wood = {};
  const shaftFor = (metal, pr) => {
    const chosen = wood[metal.id];
    if (chosen && pr.good(chosen) > 0) return chosen;
    return SHAFT_IDS.find((id) => pr.good(id) > 0) || SHAFT_IDS[0];
  };

  const paint = () => {
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('fletching');
    const feathers = pr.good('feather');

    const intro = document.createElement('p');
    intro.className = 'alc-intro';
    intro.innerHTML = `<b>Fletching</b>An arrowhead, a carved shaft and a feather make one arrow. Arrowheads come from Bram's forge. Fletching ${lvl} makes arrows up to ${topArrowMetal(lvl).name}.`;
    body.appendChild(intro);

    for (const metal of METALS) {
      const head = headIdFor(metal.id);
      const arrow = arrowIdFor(metal.id);
      const locked = lvl < arrowLevel(metal);
      const pick = shaftFor(metal, pr);
      const shafts = pr.good(pick);
      const heads = pr.good(head);
      const cap = Math.min(heads, shafts, feathers);

      const row = document.createElement('div');
      row.className = 'alc-row' + (locked ? ' locked' : '');
      const holder = document.createElement('div');
      holder.className = 'mk-thumb';
      holder.appendChild(renderThumb({ kind: 'good', id: arrow }, 96));
      row.appendChild(holder);

      const info = document.createElement('div');
      info.className = 'alc-info';
      const woodName = GOODS[pick].name.replace(/ arrow shaft$/i, '').toLowerCase();
      info.innerHTML = `<b>${metal.name} arrow</b><span>${heads} ${metal.name.toLowerCase()} heads · ${shafts} ${woodName} shafts · ${feathers} feathers</span>`;
      if (locked) {
        const note = document.createElement('span');
        note.className = 'cat-muted';
        note.textContent = `Need Fletching ${arrowLevel(metal)}. ${arrowXp(metal)} experience an arrow.`;
        info.appendChild(note);
      }

      const woods = document.createElement('div');
      woods.className = 'fl-woods';
      for (const id of SHAFT_IDS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cat-btn' + (id === pick ? ' go' : '');
        b.textContent = `${GOODS[id].name.replace(/ arrow shaft$/i, '')} ${pr.good(id)}`;
        b.setAttribute('aria-pressed', id === pick ? 'true' : 'false');
        b.onclick = () => {
          wood[metal.id] = id;
          game.audio?.select?.();
          paint();
        };
        woods.appendChild(b);
      }
      info.appendChild(woods);
      row.appendChild(info);

      const acts = document.createElement('div');
      acts.className = 'smith-acts';
      const one = document.createElement('button');
      one.type = 'button';
      one.className = 'cat-btn' + (cap >= 1 && !locked ? ' go' : '');
      one.textContent = 'Make 1';
      one.disabled = locked || cap < 1;
      one.onclick = () => make(metal, pick, false);
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'cat-btn' + (cap >= 1 && !locked ? ' go' : '');
      all.textContent = cap > 1 ? `Make all (${cap})` : 'Make all';
      all.disabled = locked || cap < 1;
      all.onclick = () => make(metal, pick, true);
      acts.append(one, all);
      row.appendChild(acts);
      body.appendChild(row);
    }

    const have = document.createElement('p');
    have.className = 'alc-gold';
    have.textContent = [...SHAFT_IDS.map((id) => `${GOODS[id].name.replace(/ arrow shaft$/i, '')} shafts ${pr.good(id)}`), `Feathers ${feathers}`].join(' · ');
    body.appendChild(have);
    flushThumbs(200);
  };

  const make = (metal, shaftId, all) => {
    const before = game.progress.level('fletching');
    const n = game.progress.fletchArrows(metal.id, shaftId, all);
    if (!n) {
      game.hud.toast('Fletching needs an arrowhead, a shaft and a feather, and the Fletching level for that metal.', 2600);
      paint();
      return;
    }
    game.audio.quest();
    const load = game.progress.data.quiverLoad;
    const pocket = load?.id === arrowIdFor(metal.id) ? load.n : 0;
    game.hud.toast(pocket ? `Made ${n} ${metal.name.toLowerCase()} arrows · ${pocket} in the quiver` : `Made ${n} ${metal.name.toLowerCase()} arrows`, 1800);
    const after = game.progress.level('fletching');
    if (after > before) game.gather?.levelUp?.('fletching', after);
    paint();
  };

  paint();
  return () => {};
}
