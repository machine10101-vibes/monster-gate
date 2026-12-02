import { GOODS, SHAFT_FROM_LOG, SHAFT_IDS, SHAFT_LOGS, SHAFTS_PER_LOG, SMELTS } from '../data/gathering.js';
import { METALS } from '../data/metals.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { smithingDurationMs, startSmithingQueue } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill } from './craft.js';

const STOCK = [...METALS.filter((m) => m.ore).map((m) => m.oreId), 'coal', ...METALS.map((m) => m.barId)];

/** Ore and coal become bars here. Each recipe wants a Smithing level. */
export function mountSmithy(body, game) {
  let activeCancel = null;
  const queueSmelt = (rec, all, acts, controls) => {
    if (activeCancel) return;
    const count = all ? game.progress.smeltCan(rec.id) : Math.min(1, game.progress.smeltCan(rec.id));
    if (!count) return;
    activeCancel = startSmithingQueue({
      container: acts,
      label: `Smelting ${rec.name}`,
      count,
      durationMs: smithingDurationMs(),
      buttons: controls,
      processOne: () => {
        const before = game.progress.level('smithing');
        const made = game.progress.smelt(rec.id, false);
        return made ? { made, before } : false;
      },
      onStep: (_done, _total, result) => pingSmith(game, rec, result.made, result.before),
      onDone: (done) => {
        activeCancel = null;
        if (done) paint();
      },
    });
  };
  const paint = () => {
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level('smithing');
    const root = el('div', 'cf cf-smelt');
    root.appendChild(el('div', 'cf-head', `<div><b>The Smithy</b><span>Ore and coal smelt into bars. Steel is iron ore plus coal. Each metal opens at its own Smithing level.</span></div><div class="cf-lvl"><small>Smithing</small><b>${lvl}</b></div>`));

    const stock = el('div', 'cf-stock');
    for (const id of STOCK) {
      const c = goodChip(id, { have: pr.good(id) });
      stock.appendChild(c);
    }
    root.appendChild(stock);

    const list = el('div', 'cf-smelts');
    for (const rec of Object.values(SMELTS)) {
      const lock = pr.smeltLocked(rec.id);
      const can = pr.smeltCan(rec.id);
      const locked = lock === `smith:${rec.level}`;
      const row = el('div', `cf-smelt-row${locked ? ' locked' : ''}${can ? ' ready' : ''}`);
      const flow = el('div', 'cf-flow');
      rec.ins.forEach(([id, need], i) => {
        if (i) flow.appendChild(el('div', 'cf-plus', '+'));
        flow.appendChild(goodChip(id, { need, have: pr.good(id) }));
      });
      flow.appendChild(el('div', 'cf-arrow', '&rarr;'));
      flow.appendChild(goodChip(rec.out, { label: rec.name, have: pr.good(rec.out) }));
      row.appendChild(flow);
      const side = el('div', 'cf-side');
      const tags = el('div', 'cf-tags');
      tags.appendChild(reqPill(`Smithing ${rec.level}`, !locked));
      tags.appendChild(el('span', 'cf-pill', `${rec.xp} XP`));
      side.appendChild(tags);
      const acts = el('div', 'cf-acts');
      const one = button(locked ? `Need Smithing ${rec.level}` : 'Smelt 1', { go: can >= 1, disabled: can < 1 });
      one.onclick = () => queueSmelt(rec, false, acts, [...body.querySelectorAll('.cf-acts button')]);
      const all = button(can > 1 ? `Smelt all (${can})` : 'Smelt all', { go: can > 1, disabled: can < 2 });
      all.onclick = () => queueSmelt(rec, true, acts, [...body.querySelectorAll('.cf-acts button')]);
      acts.append(one, all);
      side.appendChild(acts);
      if (!locked && !can) side.appendChild(el('p', 'cf-note', esc(rec.hint)));
      row.appendChild(side);
      list.appendChild(row);
    }
    root.appendChild(list);
    body.appendChild(root);
    flushThumbs(240);
  };
  paint();
  return () => {
    activeCancel?.();
    activeCancel = null;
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
  const s = game.world.smithy;
  if (!s) return;
  game.fx.burst(s.x, s.y + 1.3, s.z, [0xff8a1e, 0xffd27a, 0xffffff], 18, 3.2, 0.08, 0.8, 5, 2);
}

/** The carving knife shaves any log into arrow shafts. */
export function mountCarve(body, game) {
  const paint = () => {
    body.innerHTML = '';
    const pr = game.progress;
    const intro = document.createElement('p');
    intro.className = 'alc-intro';
    intro.innerHTML = `<b>Carving knife</b>One log becomes ${SHAFTS_PER_LOG} shafts of that wood. Fletch them with a feather and an arrowhead in the Fletching menu (Skill Tree).`;
    body.appendChild(intro);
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
      one.onclick = () => carve(id, false);
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'cat-btn go';
      all.textContent = 'Carve all';
      all.onclick = () => carve(id, true);
      col.append(one, all);
      row.appendChild(col);
      body.appendChild(row);
    }
    if (!any) {
      const note = document.createElement('p');
      note.className = 'cat-muted';
      note.textContent = 'No logs in the bag. Birch, oak and maple each make their own shafts.';
      body.appendChild(note);
    }
    const have = document.createElement('p');
    have.className = 'alc-gold';
    have.textContent = [...SHAFT_IDS.map((id) => `${GOODS[id].name}s ${pr.good(id)}`), `Feathers ${pr.good('feather')}`].join(' · ');
    body.appendChild(have);
    flushThumbs(200);
  };
  const carve = (id, all) => {
    const n = game.progress.carveShafts(id, all);
    if (!n) return;
    game.audio.quest();
    game.hud.toast(`Carved ${n} ${GOODS[SHAFT_FROM_LOG[id]].name.toLowerCase()}s`, 1600);
    paint();
  };
  paint();
  return () => {};
}
