import { GOODS, SHAFT_IDS } from '../data/gathering.js';
import { METALS } from '../data/metals.js';
import { arrowIdFor, arrowLevel, arrowXp, headIdFor, topArrowMetal } from '../data/fletching.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { button, el, esc, goodChip, reqPill } from './craft.js';

/**
 * The Fletching menu, opened from the Fletching tile in the Skill Tree. A shelf of arrows, one per metal, each
 * shown by its 3D render. Pick one to turn it, choose the shaft wood, and make one or as many as the bag allows.
 */
export function mountFletching(body, game) {
  const woodShort = (id) => GOODS[id].name.replace(/ arrow shaft$/i, '');
  const st = { metal: null, wood: null };
  let stopView = null;

  const paint = () => {
    stopView?.();
    stopView = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('fletching');
    const feathers = pr.good('feather');
    if (!st.metal) st.metal = topArrowMetal(lvl).id;
    const metal = METALS.find((m) => m.id === st.metal) || METALS[0];
    const locked = lvl < arrowLevel(metal);
    const head = headIdFor(metal.id);
    const arrow = arrowIdFor(metal.id);
    // The wood: the one picked, or the first the bag has.
    let wood = st.wood && pr.good(st.wood) > 0 ? st.wood : SHAFT_IDS.find((id) => pr.good(id) > 0) || st.wood || SHAFT_IDS[0];
    st.wood = wood;
    const heads = pr.good(head);
    const shafts = pr.good(wood);
    const cap = Math.min(heads, shafts, feathers);

    const root = el('div', 'cf cf-fletch');
    root.appendChild(el('div', 'cf-head', `<div><b>Fletching</b><span>An arrowhead, a carved shaft and a feather make one arrow. Level ${lvl} fletches up to ${esc(topArrowMetal(lvl).name)}.</span></div><div class="cf-lvl"><small>Fletching</small><b>${lvl}</b></div>`));

    const shelf = el('div', 'cf-grid cf-shelf');
    for (const m of METALS) {
      const lock = lvl < arrowLevel(m);
      const have = pr.good(arrowIdFor(m.id));
      const ready = !lock && Math.min(pr.good(headIdFor(m.id)), pr.good(wood), feathers) > 0;
      const card = el('button', `cf-card${lock ? ' locked' : ''}${ready ? ' ready' : ''}${m.id === metal.id ? ' sel' : ''}`);
      card.type = 'button';
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'good', id: arrowIdFor(m.id) }, 96));
      card.appendChild(img);
      card.appendChild(el('b', null, esc(m.name)));
      card.appendChild(el('small', null, lock ? `Level ${arrowLevel(m)}` : `${have} in the bag`));
      if (ready) card.appendChild(el('span', 'cf-state', 'Can make'));
      card.onclick = () => {
        st.metal = m.id;
        game.audio?.select?.();
        paint();
      };
      shelf.appendChild(card);
    }
    root.appendChild(shelf);

    const d = el('div', 'cf-detail');
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    d.appendChild(box);
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, { kind: 'good', id: arrow }, false);
    });

    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, `${esc(metal.name)} arrow`));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Fletching ${arrowLevel(metal)}`, !locked));
    tags.appendChild(el('span', 'cf-pill', `${arrowXp(metal)} XP each`));
    info.appendChild(tags);

    info.appendChild(el('h4', null, 'Each arrow uses'));
    const rec = el('div', 'cf-recipe');
    rec.appendChild(goodChip(head, { need: 1, have: heads }));
    rec.appendChild(el('div', 'cf-plus', '+'));
    rec.appendChild(goodChip(wood, { need: 1, have: shafts, label: `${woodShort(wood)} shaft` }));
    rec.appendChild(el('div', 'cf-plus', '+'));
    rec.appendChild(goodChip('feather', { need: 1, have: feathers }));
    info.appendChild(rec);

    info.appendChild(el('h4', null, 'Shaft wood'));
    const woods = el('div', 'cf-woods');
    for (const id of SHAFT_IDS) {
      const b = el('button', `cf-wood${id === wood ? ' on' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', id === wood ? 'true' : 'false');
      const img = el('div', 'cf-wood-img');
      img.appendChild(renderThumb({ kind: 'good', id }, 64));
      b.appendChild(img);
      b.appendChild(el('span', null, `${esc(woodShort(id))}<small>${pr.good(id)}</small>`));
      b.onclick = () => {
        st.wood = id;
        game.audio?.select?.();
        paint();
      };
      woods.appendChild(b);
    }
    info.appendChild(woods);

    const acts = el('div', 'cf-acts');
    const note = locked ? `Need Fletching ${arrowLevel(metal)}` : cap < 1 ? (heads < 1 ? 'Need arrowheads (Bram\'s forge)' : shafts < 1 ? 'Need shafts (carving knife)' : 'Need feathers') : '';
    acts.append(
      button(note || 'Make 1', { go: !note, disabled: !!note, onClick: () => make(metal, wood, false) }),
      button(cap > 1 ? `Make all (${cap})` : 'Make all', { go: !note && cap > 1, disabled: !!note || cap < 2, onClick: () => make(metal, wood, true) }),
    );
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
    body.appendChild(root);
    flushThumbs(240);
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
  return () => {
    stopView?.();
    stopView = null;
  };
}
