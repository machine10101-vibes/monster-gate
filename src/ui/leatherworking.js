import { GOODS } from '../data/gathering.js';
import { GEAR, MATERIALS, SLOT_LABEL, monsterById, setById } from '../data/catalog.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { BLUEPRINTS, CUTS, CUT_LIST, HIDES, TAN_LIST, blueprintById, blueprintGold, isLeatherwork, leatherOf, topLeather } from '../data/leather.js';
import { bonusText, flushThumbs, renderThumb } from './catalog.js';
import { TAN_STEP_MS } from '../systems/craftWork.js';
import { smithingDurationMs } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill, tabRow } from './craft.js';
import { bySet, firstSets, setLine } from './craftSets.js';
import { craftHead, viewBox } from './weaving.js';

const SKILL = 'leatherworking';
const SHOWS = [['all', 'Everything'], ['can', 'All I can craft'], ['ready', 'Ready to craft'], ['new', 'Not made yet']];
const KINDS = [['all', 'Every set'], ['monster', 'Monster leather sets'], ['stalker', 'Monster leather, rogue (Stalker)'], ['cape', 'Monster hide capes'], ...CUT_LIST.map((c) => [c.id, `${c.role} (${c.name})`])];
/** Everything made at the bench: the trainer's Strider and Prowler sets, and the leather sets and hide capes made from monster parts. */
const BENCH = GEAR.filter(isLeatherwork);
/** The filter a piece falls under: the cut of its blueprint, a monster's slim rogue set ('stalker'), a hide 'cape', or 'monster'. */
const kindOf = (g) => blueprintById(g.pattern)?.cut || (g.stalker ? 'stalker' : g.slot === 'cape' ? 'cape' : 'monster');
/** How many cards to draw at a time; more come with "Show more". */
const PAGE = 48;
/** The trainer's name, wherever the menu sends a hunter to them. */
export const TANNER_NAME = 'Haldor Tawney';

/**
 * The Leatherworking menu, opened from the Leatherworking tile in the Skill Tree or from the Leatherman Trainer. Two tabs:
 * - Tan: hides and skins off the hunt into leather, two hides to the piece.
 * - Craft: leather and metal plates into light armor. Strider armor for rangers and Prowler armor for rogues, each from a
 *   blueprint the trainer has taught, and the monsters' own leather sets and hide capes, which need the monster's parts
 *   instead. Every set is listed from the start, the ones above the hunter's level locked.
 */
export function mountLeatherworking(body, game) {
  const view = (game._leatherView ||= { tab: 'tan', tan: null, kind: 'all', show: 'all', pick: null, limit: PAGE });
  let stopView = null;
  let cancelQueue = null;
  const keepView = (stop) => {
    stopView?.();
    stopView = stop;
  };

  const paint = () => {
    stopView?.();
    stopView = null;
    cancelQueue?.();
    cancelQueue = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level(SKILL);
    const root = el('div', 'cf cf-fletch cf-weave');
    root.appendChild(craftHead(pr, SKILL, 'Leatherworking', `Hunt beasts for their hides, tan the hides into leather, craft the leather into light armor with plates hammered at a forge. Level ${lvl} tans ${esc(topLeather(lvl).word.toLowerCase())}.`));
    const tans = TAN_LIST.reduce((n, r) => n + (pr.textileCan(r) > 0 ? 1 : 0), 0);
    const ready = BENCH.filter((g) => !pr.crafted(g.id) && !pr.craftLock(g)).length;
    root.appendChild(tabRow([
      ['tan', 'Tan', tans ? `${tans} ready to tan` : 'Hides into leather'],
      ['craft', 'Craft', ready ? `${ready} ready to craft` : 'Monster leather and more'],
    ], view.tab, (id) => {
      view.tab = id;
      game.audio?.select?.();
      paint();
    }));
    if (view.tab === 'craft') paintCraft(root, pr);
    else paintTan(root, pr);
    body.appendChild(root);
    flushThumbs(240);
  };

  /* --------------------------------------------------------------------- tan */
  const tanState = (pr, rec) => {
    const lock = pr.textileLock(rec);
    if (lock.startsWith('leather:')) return { cls: 'locked', label: `Level ${lock.slice(8)}`, note: `Need Leatherworking ${lock.slice(8)}` };
    if (lock === 'parts') return { cls: '', label: `${pr.good(rec.out)} in the bag`, note: 'Need hides' };
    if (lock === 'bag') return { cls: '', label: 'Bag full', note: 'No inventory space' };
    return { cls: 'ready', label: `${pr.good(rec.out)} in the bag`, note: '' };
  };

  const paintTan = (root, pr) => {
    const lvl = pr.level(SKILL);
    const open = TAN_LIST.filter((r) => r.level <= lvl);
    const pick = TAN_LIST.find((r) => r.id === view.tan) || TAN_LIST.find((r) => pr.textileCan(r) > 0) || open[open.length - 1] || TAN_LIST[0];
    view.tan = pick.id;
    const shelf = el('div', 'cf-grid cf-shelf');
    for (const rec of TAN_LIST) {
      const s = tanState(pr, rec);
      const card = el('button', `cf-card ${s.cls}${rec.id === pick.id ? ' sel' : ''}`);
      card.type = 'button';
      card.dataset.recipe = rec.id;
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'good', id: rec.out }, 96));
      card.appendChild(img);
      card.appendChild(el('b', null, esc(GOODS[rec.out].name)));
      card.appendChild(el('small', null, esc(s.label)));
      if (s.cls === 'ready') card.appendChild(el('span', 'cf-state', 'Can tan'));
      card.onclick = () => {
        view.tan = rec.id;
        game.audio?.select?.();
        paint();
      };
      shelf.appendChild(card);
    }
    root.appendChild(shelf);

    const s = tanState(pr, pick);
    const h = HIDES[pick.id];
    const d = el('div', 'cf-detail');
    d.appendChild(viewBox({ kind: 'good', id: pick.out }, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(GOODS[pick.out].name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Leatherworking ${pick.level}`, lvl >= pick.level));
    tags.appendChild(el('span', 'cf-pill', `${pick.xp} XP each`));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', `${esc(h.about)} ${esc(h.from)} ${esc(h.where)}.`));
    info.appendChild(el('h4', null, 'Each piece uses'));
    const chips = el('div', 'cf-recipe');
    for (const [id, need] of Object.entries(pick.parts)) chips.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
    info.appendChild(chips);
    const cap = pr.textileCan(pick);
    const acts = el('div', 'cf-acts');
    const btns = [];
    btns.push(
      button(s.note || 'Tan 1', { go: !s.note, disabled: !!s.note, onClick: () => run(pick, 1, acts, btns) }),
      button(cap > 1 ? `Tan all (${cap})` : 'Tan all', { go: !s.note && cap > 1, disabled: !!s.note || cap < 2, onClick: () => run(pick, cap, acts, btns) }),
    );
    acts.append(...btns);
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
  };

  /** Tan `count` pieces behind the timed bar, the hunter scraping hides in the world meanwhile (Game.workQueue). */
  const run = (rec, count, acts, buttons) => {
    if (game.player?.dead || cancelQueue) return;
    const pr = game.progress;
    const steps = Math.min(count, pr.textileCan(rec));
    const trouble = 'Check your hides, your Leatherworking level and the space in your bag.';
    if (steps < 1) {
      game.hud.toast(trouble, 2400);
      paint();
      return;
    }
    const before = pr.level(SKILL);
    const name = GOODS[rec.out].name.toLowerCase();
    let made = 0;
    cancelQueue = game.workQueue('tan', rec.id, {
      container: acts,
      label: `Tanning ${name}`,
      count: steps,
      durationMs: TAN_STEP_MS,
      buttons,
      processOne: () => pr.tanHide(rec.id, false, steps - made) || false,
      onStep: (_done, _total, n) => {
        made += n;
        game.audio.coin();
        game.hud.toast(`Tanned ${made} ${name}`, 1200);
      },
      onDone: () => {
        cancelQueue = null;
        if (!made) game.hud.toast(trouble, 2400);
        else game.itemsChanged?.();
        const after = pr.level(SKILL);
        if (after > before) game.gather?.levelUp?.(SKILL, after);
        paint();
      },
    });
  };

  /* ------------------------------------------------------------------- craft */
  const select = (label, defs, value, onPick) => {
    const wrap = el('label', 'cf-filter');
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

  /** The first thing a piece is short of, in a word: its monster's parts, leather or plates. */
  const short = (pr, g) => {
    const id = Object.keys(g.recipe).find((k) => pr.stockOf(k) < g.recipe[k]);
    return { leather: 'leather', plate: 'metal plates' }[GOODS[id]?.kind] || 'monster parts';
  };

  const status = (pr, g) => {
    if (pr.worn(g.id)) return { cls: 'worn', label: 'Wearing' };
    if (pr.crafted(g.id)) return { cls: 'done', label: 'Made' };
    const lock = pr.craftLock(g);
    if (!lock) return { cls: 'ready', label: 'Ready to craft' };
    if (lock.startsWith('leather:')) return { cls: 'locked', label: `Leatherworking ${lock.slice(8)}` };
    if (lock === 'pattern') return { cls: 'locked', label: 'Need the blueprint' };
    return { cls: '', label: lock === 'full' ? 'Bag full' : `Need ${short(pr, g)}` };
  };

  const paintCraft = (root, pr) => {
    const bar = el('div', 'cf-filters');
    bar.appendChild(select('For', KINDS, view.kind, (v) => { view.kind = v; view.limit = PAGE; }));
    bar.appendChild(select('Show', SHOWS, view.show, (v) => { view.show = v; view.limit = PAGE; }));
    root.appendChild(bar);

    const scope = BENCH.filter((g) => view.kind === 'all' || kindOf(g) === view.kind);
    const list = scope
      .filter((g) => (view.show === 'all' ? true : view.show === 'ready' ? status(pr, g).cls === 'ready' : view.show === 'new' ? pr.smithKnown(g) && !pr.crafted(g.id) : pr.smithKnown(g)));
    const sets = bySet(list, (g) => status(pr, g).cls);
    const { shown, left: rest } = firstSets(sets, view.limit);
    const hidden = view.show === 'all' ? [] : scope.filter((g) => !pr.smithKnown(g));
    const next = hidden.reduce((m, g) => Math.min(m, g.reqSmith | 0), Infinity);
    const pick = list.find((g) => g.id === view.pick) || sets[0]?.pieces.find((g) => status(pr, g).cls === 'ready') || sets[0]?.pieces[0];
    view.pick = pick?.id || null;

    const main = el('div', 'cf-main');
    const left = el('div', 'cf-listcol');
    left.appendChild(el('div', 'cf-count', list.length ? `${list.length} piece${list.length === 1 ? '' : 's'}` : ''));
    const grid = el('div', 'cf-grid cf-bows');
    for (const g of shown.flatMap((s) => [s, ...s.pieces])) {
      if (g.pieces) {
        grid.appendChild(el('div', 'cf-set-head', `<b>${esc(g.title)}</b><small>${esc(setLine(g, 'Leatherworking'))}</small>`));
        continue;
      }
      const s = status(pr, g);
      const card = el('button', `cf-card ${s.cls}${g.id === pick?.id ? ' sel' : ''}`);
      card.type = 'button';
      card.title = g.name;
      card.dataset.gear = g.id;
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'armor', id: g.id }, 96));
      card.appendChild(img);
      card.appendChild(el('span', 'cf-card-lvl', String(g.reqSmith || 1)));
      card.appendChild(el('b', null, esc(g.name)));
      card.appendChild(el('small', null, `${esc(SLOT_LABEL[g.slot])} · Def ${g.def}`));
      card.appendChild(el('span', 'cf-state', esc(s.label)));
      card.onclick = () => {
        view.pick = g.id;
        game.audio?.select?.();
        paint();
      };
      grid.appendChild(card);
    }
    if (rest > 0) {
      grid.appendChild(button(`Show more (${rest} left)`, { cls: 'cf-showmore', onClick: () => { view.limit += PAGE; paint(); } }));
    }
    if (hidden.length) {
      const more = el('div', 'cf-card locked cf-more');
      more.appendChild(el('div', 'cf-card-img cf-more-img', '?'));
      more.appendChild(el('b', null, `${hidden.length} more`));
      more.appendChild(el('small', null, `Next at Leatherworking ${next}`));
      more.appendChild(el('span', 'cf-state', 'Raise your Leatherworking'));
      grid.appendChild(more);
    }
    if (!list.length) {
      const d = el('div', 'cf-empty');
      d.appendChild(el('p', null, scope.some((g) => pr.smithKnown(g)) ? 'Nothing matches the filters.' : Number.isFinite(next) ? `The first of these opens at Leatherworking ${next}. Tan hides to raise it.` : 'Nothing here.'));
      d.appendChild(button('Clear filters', { onClick: () => { Object.assign(view, { kind: 'all', show: 'all', limit: PAGE }); paint(); } }));
      left.appendChild(d);
    }
    left.appendChild(grid);
    main.appendChild(left);
    if (pick) main.appendChild(pieceDetail(pr, pick));
    root.appendChild(main);
  };

  function pieceDetail(pr, g) {
    const p = blueprintById(g.pattern);
    const d = el('div', 'cf-detail');
    d.appendChild(viewBox({ kind: 'armor', id: g.id }, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(g.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(SLOT_LABEL[g.slot])));
    const of = setById(g.set);
    if (of) tags.appendChild(el('span', 'cf-pill', p ? `${CUTS[p.cut].role} set` : g.stalker ? 'Rogue set' : of.tier === 'metal' ? `${esc(of.role)} set` : 'Ranger and rogue set'));
    tags.appendChild(reqPill(`Leatherworking ${g.reqSmith}`, pr.level(SKILL) >= g.reqSmith));
    if (p) tags.appendChild(reqPill(`${p.name} blueprint`, pr.knowsPattern(p.id)));
    else tags.appendChild(el('span', 'cf-pill', `From ${esc(monsterById(g.monster)?.name || 'monsters')}`));
    if (!pr.crafted(g.id)) tags.appendChild(el('span', 'cf-pill', `${g.forgeXp} XP`));
    for (const r of gearReqs(g)) tags.appendChild(reqPill(`${r.label} ${r.level}`, (Number(pr.level(r.stat)) || 1) >= r.level));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', esc(g.desc)));
    const stats = el('div', 'cf-stats');
    stats.appendChild(el('div', null, `<small>Defense</small><b>+${g.def}</b>`));
    if (g.bonus) stats.appendChild(el('div', null, `<small>Bonus</small><b>${esc(bonusText(g.bonus))}</b>`));
    info.appendChild(stats);
    const set = g.set && setById(g.set);
    if (set) info.appendChild(el('p', 'cf-desc', `<b>${esc(set.name)}.</b> ${esc(set.bonus)}`));
    const acts = el('div', 'cf-acts');
    if (!pr.crafted(g.id)) {
      info.appendChild(el('h4', null, 'Needs'));
      const rec = el('div', 'cf-recipe');
      for (const [id, need] of Object.entries(g.recipe)) rec.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
      info.appendChild(rec);
      const lock = pr.craftLock(g);
      const b = button(lock ? status(pr, g).label : `Craft ${g.name}`, { go: !lock, disabled: !!lock });
      b.onclick = () => stitch(g, acts, b);
      acts.appendChild(b);
      if (Object.keys(g.recipe).some((id) => GOODS[id]?.kind === 'plate' && pr.stockOf(id) < g.recipe[id])) info.appendChild(el('p', 'cf-desc', 'Metal plates are hammered from bars at any forge, one bar to the plate.'));
      if (lock === 'pattern') info.appendChild(el('p', 'cf-desc', `${TANNER_NAME}, the Leatherman Trainer in Oakhollow, teaches the ${esc(p.name)} blueprint for ${blueprintGold(p)} gold.`));
    } else {
      const worn = pr.worn(g.id);
      const missing = worn ? [] : unmetReqs(g, (stat) => pr.level(stat));
      const b = button(worn ? 'Take off' : missing.length ? `Need ${reqText(g, missing)}` : 'Wear', { go: !missing.length, disabled: missing.length > 0 });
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

  /** The hide a piece is cut from, for the colour of the work in the hunter's hands. */
  const hideOf = (g) => Object.keys(g.recipe).map((id) => HIDES[id.replace(/_leather$/, '')]).find(Boolean)?.id || 'cow';

  const stitch = (g, acts, b) => {
    if (game.player?.dead || cancelQueue) return;
    const pr = game.progress;
    const before = pr.level(SKILL);
    const units = Object.values(g.recipe).reduce((n, a) => n + (a | 0), 0);
    cancelQueue = game.workQueue('sew', hideOf(g), {
      container: acts,
      label: `Stitching ${g.name}`,
      count: 1,
      durationMs: smithingDurationMs(units),
      buttons: [b],
      processOne: () => pr.craft(g.id),
      onDone: (done) => {
        cancelQueue = null;
        if (!done) {
          game.hud.toast('It could not be made. Check the leather, the plates, the blueprint, your Leatherworking level and bag space.', 3200);
          paint();
          return;
        }
        game.applyGear();
        game.audio.quest();
        game.hud.toast(`Made ${g.name}`, 1800);
        const after = pr.level(SKILL);
        if (after > before) game.gather?.levelUp?.(SKILL, after);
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

/* ------------------------------------------------------------------ trainer */

/** The Leatherman Trainer's panel: every blueprint, taught for gold once the hunter's Leatherworking reaches it. */
export function mountLeatherTrainer(body, game, opts = {}) {
  const cls = game.progress?.classId;
  const st = { tab: cls === 'rogue' ? 'prowler' : 'strider', sel: null, piece: null };
  let stopView = null;
  const keepView = (stop) => {
    stopView?.();
    stopView = stop;
  };
  const paint = () => {
    stopView?.();
    stopView = null;
    body.innerHTML = '';
    const pr = game.progress;
    const lvl = pr.level(SKILL);
    const of = (cut) => BLUEPRINTS.filter((p) => p.cut === cut);
    const list = of(st.tab);
    if (!list.some((p) => p.id === st.sel)) st.sel = (list.find((p) => !pr.knowsPattern(p.id)) || list[0]).id;
    const sel = blueprintById(st.sel);
    const pieces = leatherOf(sel.id);

    const root = el('div', 'cf en en-trainer cf-weave');
    root.appendChild(craftHead(pr, SKILL, opts.npcName || 'Leatherman Trainer', `Leatherman Trainer · Your gold: <b class="trn-gold" style="display:inline;font-size:13px">${pr.gold}</b>. Tanning needs no lesson: bring your hides to the Leatherworking menu. To cut the leather into armor, you need its blueprint.`));
    root.appendChild(tabRow(CUT_LIST.map((c) => [c.id, `${c.role} blueprints`, `${of(c.id).filter((p) => pr.knowsPattern(p.id)).length}/${of(c.id).length} learned`]), st.tab, (id) => {
      st.tab = id;
      st.sel = null;
      st.piece = null;
      game.audio?.select?.();
      paint();
    }));

    const main = el('div', 'cf-main');
    const rows = el('div', 'en-list en-teach');
    for (const p of list) {
      const knows = pr.knowsPattern(p.id);
      const row = el('button', `en-row${p.id === sel.id ? ' sel' : ''}${knows ? ' on' : lvl >= p.level ? '' : ' locked'}`);
      row.type = 'button';
      row.dataset.pattern = p.id;
      const sw = el('span', 'wv-swatch');
      sw.appendChild(renderThumb({ kind: 'good', id: p.leather }, 64));
      row.appendChild(sw);
      row.appendChild(el('span', 'en-name', `<b>${esc(p.name)}</b><small>Level ${p.level} · ${knows ? 'Learned' : `${blueprintGold(p)} gold`}</small>`));
      row.onclick = () => {
        st.sel = p.id;
        st.piece = null;
        game.audio?.select?.();
        paint();
      };
      rows.appendChild(row);
    }
    main.appendChild(rows);

    const d = el('div', 'cf-detail');
    const shown = pieces.find((g) => g.id === st.piece);
    d.appendChild(viewBox(shown ? { kind: 'armor', id: shown.id } : { kind: 'set', id: pieces[0].set }, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(sel.name)));
    info.appendChild(el('p', 'cf-desc', esc(sel.desc)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Leatherworking ${sel.level}`, lvl >= sel.level));
    tags.appendChild(reqPill(`${blueprintGold(sel)} gold to learn`, pr.gold >= blueprintGold(sel) || pr.knowsPattern(sel.id)));
    tags.appendChild(el('span', 'cf-pill', `Made of ${esc(GOODS[sel.leather].name.toLowerCase())}`));
    info.appendChild(tags);
    const h = HIDES[sel.hide];
    info.appendChild(el('p', 'cf-desc', `${esc(setById(pieces[0].set)?.bonus || '')} <b>${esc(MATERIALS[h.hide].name)}:</b> ${esc(h.from)} ${esc(h.where)}.`));
    info.appendChild(el('h4', null, 'What it makes'));
    const made = el('div', 'cat-made');
    for (const g of pieces) {
      const c = el('button', `cat-mini${pr.crafted(g.id) ? ' done' : ''}`);
      c.type = 'button';
      c.title = g.name;
      c.appendChild(renderThumb({ kind: 'armor', id: g.id }, 96));
      c.appendChild(el('span', null, `${esc(SLOT_LABEL[g.slot])} · Lv ${g.reqSmith}`));
      c.onclick = () => {
        st.piece = st.piece === g.id ? null : g.id;
        game.audio?.select?.();
        paint();
      };
      made.appendChild(c);
    }
    info.appendChild(made);
    const why = pr.learnPatternBlock(sel.id);
    const acts = el('div', 'cf-acts');
    acts.appendChild(button(why || `Learn the ${sel.name} blueprint (${blueprintGold(sel)} gold)`, { go: !why, disabled: !!why, onClick: () => learn(sel) }));
    acts.appendChild(button('Open Leatherworking', { onClick: () => game.hud.openPanel(SKILL, game) }));
    info.appendChild(acts);
    d.appendChild(info);
    main.appendChild(d);
    root.appendChild(main);
    body.appendChild(root);
    flushThumbs(240);
  };

  const learn = (p) => {
    if (game.player?.dead) {
      game.hud.toast('You cannot train while defeated.', 1400);
      return;
    }
    if (!game.progress.learnPattern(p.id)) {
      game.hud.toast(game.progress.learnPatternBlock(p.id) || 'Not yet.', 1800);
      return;
    }
    game.syncGoldFromProgress?.();
    game.audio?.quest?.();
    game.hud.toast(`${p.name} blueprint learned. Craft it at the Leatherworking window.`, 2000);
    paint();
  };

  paint();
  return () => {
    stopView?.();
    stopView = null;
  };
}
