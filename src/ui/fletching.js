import { GOODS, SHAFT_IDS, xpForLevel } from '../data/gathering.js';
import { METALS } from '../data/metals.js';
import { arrowIdFor, arrowLevel, arrowXp, headIdFor, topArrowMetal } from '../data/fletching.js';
import { GEAR, WEAPON_LABEL, monsterById } from '../data/catalog.js';
import { bowXp, isFletchedBow } from '../data/bowyer.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { smithingDurationMs } from './smithingQueue.js';
import { ARROWS_PER_STEP, FLETCH_STEP_MS } from '../systems/craftWork.js';
import { INVENTORY_FULL } from '../systems/stacks.js';
import { button, el, esc, goodChip, reqPill, tabRow } from './craft.js';

const BOW_KINDS = [['all', 'Every bow'], ['shortbow', 'Short Bows'], ['longbow', 'Long Bows']];
const BOW_SOURCES = [['all', 'Any source'], ['metal', 'Metal bars'], ['monster', 'Monster Gear']];
const BOW_SHOWS = [['can', 'All I can make'], ['ready', 'Ready to make'], ['new', 'Not made yet']];

/** Every short and long bow the Fletching menu makes, metal and monster alike. */
export function fletchedBows() {
  return GEAR.filter((g) => isFletchedBow(g) && !g.found && Object.keys(g.recipe || {}).length > 0);
}

/**
 * The Fletching menu, opened from the Fletching tile in the Skill Tree. Two tabs:
 * - Arrows: a shelf of arrows, one per metal, each shown by its 3D render. Pick one to turn it, choose the shaft
 *   wood, and make one or as many as the bag allows.
 * - Bows: every short and long bow, of metal bars or monster parts. Each needs its own Fletching level; bows at or
 *   below the hunter's level show and can be made, those above are counted with the level of the next one.
 */
export function mountFletching(body, game) {
  const woodShort = (id) => GOODS[id].name.replace(/ arrow shaft$/i, '');
  const st = { metal: null, wood: null };
  const view = (game._fletchView ||= { tab: 'arrows', kind: 'all', source: 'all', show: 'can', pick: null });
  let stopView = null;
  let cancelQueue = null;

  const paint = () => {
    stopView?.();
    stopView = null;
    cancelQueue?.();
    cancelQueue = null;
    body.innerHTML = '';
    const pr = game.progress;
    const root = el('div', 'cf cf-fletch');
    root.appendChild(fletchHead(pr));
    const bows = fletchedBows();
    const readyBows = bows.filter((g) => pr.smithKnown(g) && !pr.crafted(g.id) && !pr.craftLock(g)).length;
    root.appendChild(tabRow([
      ['arrows', 'Arrows', 'Head, shaft and feather'],
      ['bows', 'Bows', readyBows ? `${readyBows} ready to make` : 'Short and long bows'],
    ], view.tab, (id) => {
      view.tab = id;
      game.audio?.select?.();
      paint();
    }));
    if (view.tab === 'bows') paintBows(root, pr, bows);
    else paintArrows(root, pr);
    body.appendChild(root);
    flushThumbs(240);
  };

  /** The level, its XP bar and what the level opens. */
  const fletchHead = (pr) => {
    const lvl = pr.level('fletching');
    const xp = pr.xp('fletching');
    const lo = xpForLevel(lvl, 'fletching');
    const hi = xpForLevel(lvl + 1, 'fletching');
    const pct = hi > lo ? Math.max(0, Math.min(100, ((xp - lo) / (hi - lo)) * 100)) : 100;
    return el('div', 'cf-head', `<div><b>Fletching</b><span>Arrows and bows. Level ${lvl} fletches arrows up to ${esc(topArrowMetal(lvl).name)}.</span></div>`
      + `<div class="cf-lvl"><small>Fletching</small><b>${lvl}</b><i class="cf-xp" title="${Math.floor(xp - lo)} / ${Math.floor(hi - lo)} XP to level ${lvl + 1}"><i style="width:${pct.toFixed(1)}%"></i></i></div>`);
  };

  const paintArrows = (root, pr) => {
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


    const shelf = el('div', 'cf-grid cf-shelf');
    for (const m of METALS) {
      const lock = lvl < arrowLevel(m);
      const have = pr.arrowsCarried(arrowIdFor(m.id));
      const ready = !lock && Math.min(pr.good(headIdFor(m.id)), pr.good(wood), feathers) > 0;
      const card = el('button', `cf-card${lock ? ' locked' : ''}${ready ? ' ready' : ''}${m.id === metal.id ? ' sel' : ''}`);
      card.type = 'button';
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'good', id: arrowIdFor(m.id) }, 96));
      card.appendChild(img);
      card.appendChild(el('b', null, esc(m.name)));
      card.appendChild(el('small', null, lock ? `Level ${arrowLevel(m)}` : `You have ${have}`));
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
    const btns = [];
    btns.push(
      button(note || 'Make 1', { go: !note, disabled: !!note, onClick: () => make(metal, wood, 1, acts, btns) }),
      button(`Make ${ARROWS_PER_STEP}`, { go: !note && cap >= ARROWS_PER_STEP, disabled: !!note || cap < ARROWS_PER_STEP, onClick: () => make(metal, wood, ARROWS_PER_STEP, acts, btns) }),
      button(cap > 1 ? `Make all (${cap})` : 'Make all', { go: !note && cap > 1, disabled: !!note || cap < 2, onClick: () => make(metal, wood, cap, acts, btns) }),
    );
    acts.append(...btns);
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
  };

  const select = (cls, label, defs, value, onPick) => {
    const wrap = el('label', `cf-filter ${cls}`);
    wrap.appendChild(el('small', null, esc(label)));
    const sel = document.createElement('select');
    for (const [id, text] of defs) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = text;
      if (id === value) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = () => {
      onPick(sel.value);
      game.audio?.select?.();
      paint();
    };
    wrap.appendChild(sel);
    return wrap;
  };

  const bowSource = (g) => (g.monster === 'smith' ? 'metal' : 'monster');
  const bowSourceName = (g) => (g.monster === 'smith' ? `${METALS.find((m) => m.id === g.metal)?.name || 'Metal'} bars` : monsterById(g.monster)?.name || 'Monster');
  const bowStatus = (pr, g) => {
    if (pr.worn(g.id)) return { cls: 'worn', label: 'Equipped' };
    if (pr.crafted(g.id)) return { cls: 'done', label: 'Made' };
    const lock = pr.craftLock(g);
    if (!lock) return { cls: 'ready', label: 'Ready to make' };
    if (lock.startsWith('fletch:')) return { cls: 'locked', label: `Fletching ${lock.slice(7)}` };
    return { cls: '', label: lock === 'full' ? 'Bag full' : g.monster === 'smith' ? 'Need bars' : 'Need parts and bars' };
  };

  /** The Bows tab: filters, the list of bows the hunter's Fletching can make, and the chosen bow. */
  const paintBows = (root, pr, bows) => {
    const bar = el('div', 'cf-filters');
    bar.appendChild(select('cf-kind', 'Kind', BOW_KINDS, view.kind, (v) => { view.kind = v; }));
    bar.appendChild(select('cf-source', 'Source', BOW_SOURCES, view.source, (v) => { view.source = v; }));
    bar.appendChild(select('cf-show', 'Show', BOW_SHOWS, view.show, (v) => { view.show = v; }));
    root.appendChild(bar);

    const scope = bows.filter((g) => (view.kind === 'all' || g.wtype === view.kind) && (view.source === 'all' || bowSource(g) === view.source));
    const rank = (g) => { const c = bowStatus(pr, g).cls; return c === 'ready' ? 0 : c === 'done' || c === 'worn' ? 2 : 1; };
    const list = scope.filter((g) => pr.smithKnown(g))
      .filter((g) => (view.show === 'ready' ? bowStatus(pr, g).cls === 'ready' : view.show === 'new' ? !pr.crafted(g.id) : true))
      .sort((a, b) => rank(a) - rank(b) || (b.reqSmith | 0) - (a.reqSmith | 0) || (b.item?.dmg || 0) - (a.item?.dmg || 0));
    const hidden = scope.filter((g) => !pr.smithKnown(g));
    const next = hidden.reduce((m, g) => Math.min(m, g.reqSmith | 0), Infinity);
    let pick = list.find((g) => g.id === view.pick) || list.find((g) => bowStatus(pr, g).cls === 'ready') || list[0];
    view.pick = pick?.id || null;

    const main = el('div', 'cf-main');
    const left = el('div', 'cf-listcol');
    left.appendChild(el('div', 'cf-count', list.length ? `${list.length} bow${list.length === 1 ? '' : 's'}` : ''));
    const grid = el('div', 'cf-grid cf-bows');
    for (const g of list) {
      const s = bowStatus(pr, g);
      const card = el('button', `cf-card ${s.cls}${g.id === pick?.id ? ' sel' : ''}`);
      card.type = 'button';
      card.title = g.name;
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'weapon', id: g.id }, 96));
      card.appendChild(img);
      card.appendChild(el('span', 'cf-card-lvl', String(g.reqSmith || 1)));
      card.appendChild(el('b', null, esc(g.name)));
      card.appendChild(el('small', null, `${esc(WEAPON_LABEL[g.wtype] || g.wtype)} · Dmg ${g.item.dmg}`));
      card.appendChild(el('span', 'cf-state', esc(s.label)));
      card.onclick = () => {
        view.pick = g.id;
        game.audio?.select?.();
        paint();
      };
      grid.appendChild(card);
    }
    if (hidden.length) {
      const more = el('div', 'cf-card locked cf-more');
      more.appendChild(el('div', 'cf-card-img cf-more-img', '?'));
      more.appendChild(el('b', null, `${hidden.length} more`));
      more.appendChild(el('small', null, `Next at Fletching ${next}`));
      more.appendChild(el('span', 'cf-state', 'Raise your Fletching'));
      grid.appendChild(more);
    }
    if (!list.length) {
      const d = el('div', 'cf-empty');
      d.appendChild(el('p', null, scope.some((g) => pr.smithKnown(g)) ? 'Nothing matches the filters.' : Number.isFinite(next) ? `The first of these opens at Fletching ${next}. Fletch arrows to raise it.` : 'No bows here.'));
      d.appendChild(button('Clear filters', { onClick: () => { Object.assign(view, { kind: 'all', source: 'all', show: 'can' }); paint(); } }));
      left.appendChild(d);
    }
    left.appendChild(grid);
    main.appendChild(left);
    if (pick) main.appendChild(bowDetail(pr, pick));
    root.appendChild(main);
  };

  function bowDetail(pr, g) {
    const d = el('div', 'cf-detail');
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    d.appendChild(box);
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, { kind: 'weapon', id: g.id }, false);
    });
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(g.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(WEAPON_LABEL[g.wtype] || g.wtype)));
    tags.appendChild(el('span', 'cf-pill', esc(bowSourceName(g))));
    if (g.reqSmith) tags.appendChild(reqPill(`Fletching ${g.reqSmith}`, pr.level('fletching') >= g.reqSmith));
    if (!pr.crafted(g.id)) tags.appendChild(el('span', 'cf-pill', `${bowXp(g)} XP`));
    for (const r of gearReqs(g)) tags.appendChild(reqPill(`${r.label} ${r.level}`, (Number(pr.level(r.stat)) || 1) >= r.level));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', esc(g.desc)));
    const stats = el('div', 'cf-stats');
    for (const [k, v] of g.stats || []) stats.appendChild(el('div', null, `<small>${esc(k)}</small><b>${esc(v)}</b>`));
    info.appendChild(stats);
    const acts = el('div', 'cf-acts');
    if (!pr.crafted(g.id)) {
      info.appendChild(el('h4', null, 'Needs'));
      const rec = el('div', 'cf-recipe');
      for (const [id, need] of Object.entries(g.recipe)) rec.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
      info.appendChild(rec);
      const lock = pr.craftLock(g);
      const b = button(lock ? bowStatus(pr, g).label : `Make ${g.name}`, { go: !lock, disabled: !!lock });
      b.onclick = () => {
        if (game.player?.dead || cancelQueue) return;
        const before = pr.level('fletching');
        const units = Object.values(g.recipe).reduce((n, a) => n + (a | 0), 0);
        cancelQueue = game.workQueue('string', g.id, {
          container: acts,
          label: `Stringing ${g.name}`,
          count: 1,
          durationMs: smithingDurationMs(units),
          buttons: [b],
          processOne: () => pr.craft(g.id),
          onDone: (done) => {
            cancelQueue = null;
            if (!done) {
              game.hud.toast('The bow could not be made. Check the parts, Fletching level and bag space.', 3200);
              paint();
              return;
            }
            game.applyGear();
            game.selectSlot?.(game.sel, true);
            game.audio.quest();
            game.hud.toast(`Made ${g.name}`, 1800);
            const after = pr.level('fletching');
            if (after > before) game.gather?.levelUp?.('fletching', after);
            paint();
          },
        });
      };
      acts.appendChild(b);
    } else {
      const worn = pr.worn(g.id);
      const missing = worn ? [] : unmetReqs(g, (stat) => pr.level(stat));
      const b = button(worn ? 'Unequip' : missing.length ? `Need ${reqText(g, missing)}` : 'Equip', { go: !missing.length, disabled: missing.length > 0 });
      b.onclick = () => {
        game.wearPiece(g.id);
        paint();
      };
      acts.appendChild(b);
    }
    info.appendChild(acts);
    d.appendChild(info);
    return d;
  }

  /**
   * Fletch arrows behind the timed bar, the hunter working an arrow in their hands meanwhile (Game.workQueue): one
   * bundle of 1 or ARROWS_PER_STEP arrows, or as many bundles as it takes for Make all. Each arrow uses one
   * arrowhead, one shaft and one feather.
   */
  const make = (metal, shaftId, want, acts, buttons) => {
    if (game.player?.dead || cancelQueue) return;
    const cap = Math.min(game.progress.good(headIdFor(metal.id)), game.progress.good(shaftId), game.progress.good('feather'));
    const total = Math.min(want, cap);
    const steps = Math.ceil(total / ARROWS_PER_STEP);
    if (steps < 1 || game.progress.level('fletching') < arrowLevel(metal)) {
      game.hud.toast('Fletching needs an arrowhead, a shaft and a feather, and the Fletching level for that metal.', 2600);
      paint();
      return;
    }
    const before = game.progress.level('fletching');
    let made = 0;
    const name = metal.name.toLowerCase();
    cancelQueue = game.workQueue('fletch', metal.id, {
      container: acts,
      label: `Fletching ${name} arrows${total > 1 ? ` · ${total}` : ''}`,
      count: steps,
      durationMs: FLETCH_STEP_MS,
      buttons,
      processOne: () => game.progress.fletchArrows(metal.id, shaftId, Math.min(ARROWS_PER_STEP, total - made)) || false,
      onStep: (_done, _total, n) => {
        made += n;
        game.audio.quest();
        const id = arrowIdFor(metal.id);
        const load = game.progress.data.quiverLoad;
        const pocket = load?.id === id ? load.n : 0;
        const kind = `${name} arrow${made === 1 ? '' : 's'}`;
        game.hud.toast(pocket ? `Made ${made} ${kind} · ${pocket} in the quiver, ${game.progress.good(id)} in the bag` : `Made ${made} ${kind}`, 1800);
      },
      onDone: () => {
        cancelQueue = null;
        // The parts and the level were checked before the bar started: only bag room can stop it.
        if (!made) game.hud.toast(INVENTORY_FULL, 2200);
        const after = game.progress.level('fletching');
        if (after > before) game.gather?.levelUp?.('fletching', after);
        paint();
      },
    });
  };

  paint();
  return () => {
    stopView?.();
    stopView = null;
    cancelQueue?.();
    cancelQueue = null;
  };
}
