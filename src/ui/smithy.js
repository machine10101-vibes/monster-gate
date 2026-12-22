import { GOODS, SHAFT_FROM_LOG, SHAFT_IDS, SHAFT_LOGS, SHAFTS_PER_LOG, SMELTS } from '../data/gathering.js';
import { METALS } from '../data/metals.js';
import { PRECIOUS_LIST } from '../data/preciousMetals.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { smithingDurationMs, startSmithingQueue } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill } from './craft.js';

const STOCK = [...METALS.filter((m) => m.ore).map((m) => m.oreId), 'coal', ...PRECIOUS_LIST.map((p) => p.ore), ...METALS.map((m) => m.barId), ...PRECIOUS_LIST.map((p) => p.bar)];

/** Ore and coal become bars here. Each recipe wants a Smithing level. */
export function mountSmithy(body, game) {
  // The work runs on the hunter at the forge, not in this menu: closing the menu leaves it going (Game.runStationJob).
  const queueSmelt = (rec, all, acts, controls) => {
    if (game.player?.dead || game.stationJob) return;
    const count = all ? game.progress.smeltCan(rec.id) : game.progress.smeltFits(rec.id, 1) && game.progress.smeltCan(rec.id) ? 1 : 0;
    if (!count) return;
    let done = 0;
    game.runStationJob({
      kind: 'smelt',
      spot: game._smithySpot,
      label: `Smelting ${rec.name}`,
      count,
      durationMs: smithingDurationMs(),
      buttons: controls,
      processOne: () => {
        const before = game.progress.level('smithing');
        // The rest of the batch, this bar included: a full bag can take the batch even when one bar alone would not fit.
        const made = game.progress.smelt(rec.id, false, count - done);
        if (made) done += 1;
        return made ? { made, before } : false;
      },
      onStep: (_done, _total, result) => {
        pingSmith(game, rec, result.made, result.before);
      },
      onDone: (n) => {
        if (n && body.isConnected) paint();
      },
    });
  };
  let pick = null;
  let stopView = null;
  const paint = () => {
    stopView?.();
    stopView = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('smithing');
    const recs = Object.values(SMELTS);
    if (!pick || !SMELTS[pick]) pick = (recs.find((r) => pr.smeltCan(r.id) > 0) || recs.find((r) => pr.level('smithing') >= r.level) || recs[0]).id;
    const rec = SMELTS[pick];
    const root = el('div', 'cf cf-smelt');
    root.appendChild(el('div', 'cf-head', `<div><b>The Smithy</b><span>Pick a metal to smelt its ore into bars. Steel is iron ore plus coal; silver and gold bars upgrade weapons and armor at the forge. Each metal opens at its own Smithing level.</span></div><div class="cf-lvl"><small>Smithing</small><b>${lvl}</b></div>`));

    const stock = el('div', 'cf-stock');
    for (const id of STOCK) stock.appendChild(goodChip(id, { have: pr.good(id) }));
    root.appendChild(stock);

    const strip = el('div', 'cf-types');
    for (const r of recs) {
      const can = pr.smeltCan(r.id);
      const locked = pr.smeltLocked(r.id) === `smith:${r.level}`;
      const b = el('button', `cf-type${r.id === pick ? ' on' : ''}${can ? ' ready' : ''}${locked ? ' locked' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', r.id === pick ? 'true' : 'false');
      const img = el('div', 'cf-type-img');
      img.appendChild(renderThumb({ kind: 'good', id: r.out }, 96));
      b.appendChild(img);
      b.appendChild(el('b', null, esc(r.name.replace(/ bar$/i, ''))));
      b.appendChild(el('small', 'cf-sub', locked ? `Smithing ${r.level}` : `${can} to smelt`));
      if (can) b.appendChild(el('span', 'cf-dot', String(can)));
      b.onclick = () => {
        if (game.stationJob) return;
        pick = r.id;
        game.audio?.select?.();
        paint();
      };
      strip.appendChild(b);
    }
    root.appendChild(strip);

    const can = pr.smeltCan(rec.id);
    const locked = pr.smeltLocked(rec.id) === `smith:${rec.level}`;
    const d = el('div', 'cf-detail cf-smelt-detail');
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    d.appendChild(box);
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, { kind: 'good', id: rec.out }, false);
    });
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(rec.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Smithing ${rec.level}`, !locked));
    tags.appendChild(el('span', 'cf-pill', `${rec.xp} XP each`));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', esc(rec.hint)));
    info.appendChild(el('h4', null, 'Each bar uses'));
    const flow = el('div', 'cf-flow');
    rec.ins.forEach(([id, need], i) => {
      if (i) flow.appendChild(el('div', 'cf-plus', '+'));
      flow.appendChild(goodChip(id, { need, have: pr.good(id) }));
    });
    flow.appendChild(el('div', 'cf-arrow', '&rarr;'));
    flow.appendChild(goodChip(rec.out, { label: rec.name, have: pr.good(rec.out) }));
    info.appendChild(flow);
    const acts = el('div', 'cf-acts');
    // One bar alone may not fit a full bag while a bigger batch does (its ore frees the slots the bars need).
    const oneFits = can >= 1 && pr.smeltFits(rec.id, 1);
    const noOre = pr.smeltHave(rec.id) < 1;
    const oneLabel = locked ? `Need Smithing ${rec.level}` : noOre ? 'Need ore' : !oneFits ? 'Bag full' : 'Smelt 1';
    const one = button(oneLabel, { go: oneFits, disabled: !oneFits });
    const allOk = can > 1 || (can === 1 && !oneFits);
    const all = button(allOk ? `Smelt all (${can})` : !locked && !noOre && can < 1 ? 'Bag full' : 'Smelt all', { go: allOk, disabled: !allOk });
    const controls = () => [one, all];
    one.onclick = () => queueSmelt(rec, false, acts, controls());
    all.onclick = () => queueSmelt(rec, true, acts, controls());
    acts.append(one, all);
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
    body.appendChild(root);
    flushThumbs(240);
  };
  paint();
  return () => {
    stopView?.();
    stopView = null;
  };
}

function pingSmith(game, rec, n, before) {
  game.audio.quest();
  game.hud.toast(`Smelted ${n === 1 ? 'a' : n} ${rec.name.toLowerCase()}${n === 1 ? '' : 's'}`, 1400);
  const after = game.progress.level('smithing');
  if (after > before) game.gather?.levelUp('smithing', after);
  spark(game);
}

function spark(game) {
  const s = game._smithySpot || game.world.smithy?.forge;
  if (!s) return;
  game.fx.burst(s.x, s.y + 1.3, s.z, [0xff8a1e, 0xffd27a, 0xffffff], 18, 3.2, 0.08, 0.8, 5, 2);
}

/** The carving knife shaves any log into arrow shafts. */
export const CARVING_DURATION_MS = 1800;

export function mountCarve(body, game) {
  let activeCancel = null;
  const paint = () => {
    body.innerHTML = '';
    // Its own wrapper, so the phone layout (style.css .alc-shop, .carve-shop) reaches this window.
    const shop = document.createElement('div');
    shop.className = 'alc-shop carve-shop';
    body.appendChild(shop);
    const pr = game.progress;
    const intro = document.createElement('p');
    intro.className = 'alc-intro';
    intro.innerHTML = `<b>Carving knife</b>One log becomes ${SHAFTS_PER_LOG} shafts of that wood. Each log takes ${(CARVING_DURATION_MS / 1000).toFixed(1)} seconds to carve. Fletch the shafts with a feather and an arrowhead in the Fletching menu (Skill Tree).`;
    shop.appendChild(intro);
    let any = false;
    for (const id of SHAFT_LOGS) {
      const n = pr.good(id);
      if (!n) continue;
      any = true;
      const row = document.createElement('div');
      row.className = 'alc-row';
      const holder = document.createElement('div');
      holder.className = 'mk-thumb';
      holder.appendChild(renderThumb({ kind: 'good', id }, 96));
      row.appendChild(holder);
      const info = document.createElement('div');
      info.className = 'alc-info';
      const shaft = GOODS[SHAFT_FROM_LOG[id]];
      info.innerHTML = `<b>${GOODS[id].name}</b><span>${n} in the bag · ${n * SHAFTS_PER_LOG} ${shaft.name.toLowerCase()}s</span>`;
      row.appendChild(info);
      const col = document.createElement('div');
      col.className = 'smith-acts';
      const one = document.createElement('button');
      one.type = 'button';
      one.className = 'cat-btn go';
      one.textContent = `Carve ${SHAFTS_PER_LOG}`;
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'cat-btn go';
      all.textContent = n > 1 ? `Carve all (${n})` : 'Carve all';
      const queue = (count) => {
        if (game.player?.dead || activeCancel || count < 1) return;
        activeCancel = game.workQueue('carve', id.replace(/_logs$/, ''), {
          container: col,
          label: `Carving ${GOODS[id].name.toLowerCase()} · ${(CARVING_DURATION_MS / 1000).toFixed(1)}s each`,
          count,
          durationMs: CARVING_DURATION_MS,
          buttons: [one, all],
          processOne: () => {
            const beforeWood = game.progress.level('woodcutting');
            const beforeFletch = game.progress.level('fletching');
            const made = game.progress.carveShafts(id, false);
            return made ? { made, beforeWood, beforeFletch } : false;
          },
          onStep: (_done, _total, result) => {
            game.audio.quest();
            game.hud.toast(`Carved ${result.made} ${shaft.name.toLowerCase()}s · XP split between Woodcutting and Fletching`, 1600);
            const wood = game.progress.level('woodcutting');
            const fletch = game.progress.level('fletching');
            if (wood > result.beforeWood) game.gather?.levelUp?.('woodcutting', wood);
            if (fletch > result.beforeFletch) game.gather?.levelUp?.('fletching', fletch);
          },
          onDone: (done) => {
            activeCancel = null;
            if (done) paint();
          },
        });
      };
      one.onclick = () => queue(1);
      all.onclick = () => queue(n);
      col.append(one, all);
      row.appendChild(col);
      shop.appendChild(row);
    }
    if (!any) {
      const note = document.createElement('p');
      note.className = 'cat-muted';
      note.textContent = 'No logs in the bag. Birch, oak and maple each make their own shafts.';
      shop.appendChild(note);
    }
    const have = document.createElement('p');
    have.className = 'alc-gold';
    have.textContent = [...SHAFT_IDS.map((id) => `${GOODS[id].name}s ${pr.good(id)}`), `Feathers ${pr.good('feather')}`].join(' · ');
    shop.appendChild(have);
    flushThumbs(200);
  };
  paint();
  return () => {
    activeCancel?.();
    activeCancel = null;
  };
}
