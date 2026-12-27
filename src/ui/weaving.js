import { GOODS, LEVEL_SKILLS, xpForLevel } from '../data/gathering.js';
import { GEAR, SLOT_LABEL, monsterById, setById } from '../data/catalog.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { FURS, PATTERNS, SHEEP, SPINS, WEAVE_LIST, isLoomwork, patternById, patternGold, topCloth, wovenOf } from '../data/weaving.js';
import { bonusText, flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { SPIN_STEP_MS, WEAVE_STEP_MS } from '../systems/craftWork.js';
import { smithingDurationMs } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill, tabRow } from './craft.js';
import { bySet, firstSets, setLine } from './craftSets.js';

const TAILOR_SHOWS = [['all', 'Everything'], ['can', 'All I can sew'], ['ready', 'Ready to sew'], ['new', 'Not made yet']];
const TAILOR_KINDS = [['all', 'Everything'], ['monster', 'Monster cloth sets'], ['cloth', 'Cloth'], ['fur', 'Fur'], ['cape', 'Capes and cloaks'], ['helm', 'Hats'], ['arms', 'Gloves']];
/** Everything sewn at the loom: the trainer's robes and furs, and the cloth sets made from monster parts. */
const LOOM = GEAR.filter(isLoomwork);
/** The filter a piece falls under: the kind of its pattern ('cloth' or 'fur'), or 'monster'. */
const kindOf = (g) => patternById(g.pattern)?.kind || 'monster';
/** How many cards to draw at a time; more come with "Show more". */
const PAGE = 48;

/** The level and its XP bar, as every craft menu shows them. */
export function craftHead(pr, skill, name, line) {
  const lvl = pr.level(skill);
  const xp = pr.xp(skill);
  const lo = xpForLevel(lvl, skill);
  const hi = xpForLevel(lvl + 1, skill);
  const pct = hi > lo ? Math.max(0, Math.min(100, ((xp - lo) / (hi - lo)) * 100)) : 100;
  return el('div', 'cf-head', `<div><b>${esc(name)}</b><span>${line}</span></div>`
    + `<div class="cf-lvl"><small>${esc(LEVEL_SKILLS[skill].name)}</small><b>${lvl}</b><i class="cf-xp" title="${Math.floor(xp - lo)} / ${Math.floor(hi - lo)} XP to level ${lvl + 1}"><i style="width:${pct.toFixed(1)}%"></i></i></div>`);
}

/** A big turning view of a piece or a good. Returns the box; `keep` is handed the viewer's stop function. */
export function viewBox(spec, keep) {
  const box = el('div', 'cf-view');
  const cv = document.createElement('canvas');
  box.appendChild(cv);
  box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
  requestAnimationFrame(() => {
    if (box.isConnected) keep(spinViewer(cv, spec, false));
  });
  return box;
}

/**
 * The Weaving menu, opened from the Weaving tile in the Skill Tree or from the Weaving Trainer. Three tabs:
 * - Spin: fleece into wool, one skein to the fleece.
 * - Weave: wool into cloth, and pelts with wool into fur.
 * - Tailor: robes, hats, gloves, cloaks and fur capes, each from a pattern the trainer has taught, and the cloth sets
 *   mages wear that are made from monster parts, which need the parts and cloth but no pattern. Every set is listed from
 *   the start, the ones above the hunter's level locked.
 */
export function mountWeaving(body, game) {
  const view = (game._weaveView ||= { tab: 'spin', spin: null, weave: null, kind: 'all', show: 'all', pick: null, limit: PAGE });
  view.limit ||= PAGE;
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
    const lvl = pr.level('weaving');
    const root = el('div', 'cf cf-fletch cf-weave');
    root.appendChild(craftHead(pr, 'weaving', 'Weaving', `Shear sheep for fleece, spin it into wool, weave the wool into cloth. Level ${lvl} works ${esc(topCloth(lvl).word.toLowerCase())} wool.`));
    const spins = Object.values(SPINS).reduce((n, r) => n + (pr.textileCan(r) > 0 ? 1 : 0), 0);
    const weaves = WEAVE_LIST.reduce((n, r) => n + (pr.textileCan(r) > 0 ? 1 : 0), 0);
    const ready = LOOM.filter((g) => !pr.crafted(g.id) && !pr.craftLock(g)).length;
    root.appendChild(tabRow([
      ['spin', 'Spin', spins ? 'Fleece ready to spin' : 'Fleece into wool'],
      ['weave', 'Weave', weaves ? `${weaves} ready to weave` : 'Cloth and fur'],
      ['tailor', 'Tailor', ready ? `${ready} ready to sew` : 'Monster cloth, robes, capes'],
    ], view.tab, (id) => {
      view.tab = id;
      game.audio?.select?.();
      paint();
    }));
    if (view.tab === 'tailor') paintTailor(root, pr);
    else if (view.tab === 'weave') paintRecipes(root, pr, 'weave', WEAVE_LIST);
    else paintRecipes(root, pr, 'spin', Object.values(SPINS));
    body.appendChild(root);
    flushThumbs(240);
  };

  /* ---------------------------------------------------------- spin and weave */
  const whereFrom = (rec) => {
    if (rec.kind === 'fur') {
      const f = FURS[rec.id];
      return `Needs ${GOODS[Object.keys(rec.goods)[0]]?.name.toLowerCase()} as its backing. ${f.word} pelts come from the hunt.`;
    }
    const s = SHEEP[rec.id];
    return rec.kind === 'spin' ? `${s.name}s graze ${s.where}.` : `Cloth for the ${s.word} robes, hat, gloves and cloak.`;
  };

  const recipeState = (pr, rec) => {
    const lock = pr.textileLock(rec);
    if (lock.startsWith('weave:')) return { cls: 'locked', label: `Level ${lock.slice(6)}`, note: `Need Weaving ${lock.slice(6)}` };
    if (lock === 'parts') return { cls: '', label: `${pr.good(rec.out)} in the bag`, note: rec.kind === 'spin' ? 'Need fleece' : rec.kind === 'fur' ? 'Need pelts and wool' : 'Need wool' };
    if (lock === 'bag') return { cls: '', label: 'Bag full', note: 'No inventory space' };
    return { cls: 'ready', label: `${pr.good(rec.out)} in the bag`, note: '' };
  };

  const paintRecipes = (root, pr, tab, list) => {
    const lvl = pr.level('weaving');
    const open = list.filter((r) => r.level <= lvl);
    const pick = list.find((r) => r.id === view[tab]) || list.find((r) => pr.textileCan(r) > 0) || open[open.length - 1] || list[0];
    view[tab] = pick.id;
    const shelf = el('div', 'cf-grid cf-shelf');
    for (const rec of list) {
      const s = recipeState(pr, rec);
      const card = el('button', `cf-card ${s.cls}${rec.id === pick.id ? ' sel' : ''}`);
      card.type = 'button';
      card.dataset.recipe = rec.id;
      const img = el('div', 'cf-card-img');
      img.appendChild(renderThumb({ kind: 'good', id: rec.out }, 96));
      card.appendChild(img);
      card.appendChild(el('b', null, esc(GOODS[rec.out].name)));
      card.appendChild(el('small', null, esc(s.label)));
      if (s.cls === 'ready') card.appendChild(el('span', 'cf-state', rec.kind === 'spin' ? 'Can spin' : 'Can weave'));
      card.onclick = () => {
        view[tab] = rec.id;
        game.audio?.select?.();
        paint();
      };
      shelf.appendChild(card);
    }
    root.appendChild(shelf);

    const s = recipeState(pr, pick);
    const d = el('div', 'cf-detail');
    d.appendChild(viewBox({ kind: 'good', id: pick.out }, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(GOODS[pick.out].name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Weaving ${pick.level}`, lvl >= pick.level));
    tags.appendChild(el('span', 'cf-pill', `${pick.xp} XP each`));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', `${esc(GOODS[pick.out].desc || '')} ${esc(whereFrom(pick))}`));
    info.appendChild(el('h4', null, pick.kind === 'spin' ? 'Each skein uses' : 'Each bolt uses'));
    const chips = el('div', 'cf-recipe');
    [...Object.entries(pick.parts), ...Object.entries(pick.goods)].forEach(([id, need], i) => {
      if (i) chips.appendChild(el('div', 'cf-plus', '+'));
      chips.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
    });
    info.appendChild(chips);
    const cap = pr.textileCan(pick);
    const verb = pick.kind === 'spin' ? 'Spin' : 'Weave';
    const acts = el('div', 'cf-acts');
    const btns = [];
    btns.push(
      button(s.note || `${verb} 1`, { go: !s.note, disabled: !!s.note, onClick: () => run(pick, 1, acts, btns) }),
      button(cap > 1 ? `${verb} all (${cap})` : `${verb} all`, { go: !s.note && cap > 1, disabled: !!s.note || cap < 2, onClick: () => run(pick, cap, acts, btns) }),
    );
    acts.append(...btns);
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
  };

  /** Spin or weave `count` behind the timed bar, the hunter working at it in the world meanwhile (Game.workQueue). */
  const run = (rec, count, acts, buttons) => {
    if (game.player?.dead || cancelQueue) return;
    const pr = game.progress;
    const steps = Math.min(count, pr.textileCan(rec));
    if (steps < 1) {
      game.hud.toast('Check the materials, your Weaving level and the space in your bag.', 2400);
      paint();
      return;
    }
    const before = pr.level('weaving');
    const spin = rec.kind === 'spin';
    const name = GOODS[rec.out].name.toLowerCase();
    let made = 0;
    cancelQueue = game.workQueue(spin ? 'spin' : 'weave', rec.id, {
      container: acts,
      label: `${spin ? 'Spinning' : 'Weaving'} ${name}`,
      count: steps,
      durationMs: spin ? SPIN_STEP_MS : WEAVE_STEP_MS,
      buttons,
      processOne: () => (spin ? pr.spinWool(rec.id, false, steps - made) : pr.weaveCloth(rec.id, false, steps - made)) || false,
      onStep: (_done, _total, n) => {
        made += n;
        game.audio.coin();
        game.hud.toast(`${spin ? 'Spun' : 'Wove'} ${made} ${name}`, 1200);
      },
      onDone: () => {
        cancelQueue = null;
        if (!made) game.hud.toast('Check the materials, your Weaving level and the space in your bag.', 2400);
        else game.itemsChanged?.();
        const after = pr.level('weaving');
        if (after > before) game.gather?.levelUp?.('weaving', after);
        paint();
      },
    });
  };

  /* ------------------------------------------------------------------ tailor */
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

  const status = (pr, g) => {
    if (pr.worn(g.id)) return { cls: 'worn', label: 'Wearing' };
    if (pr.crafted(g.id)) return { cls: 'done', label: 'Made' };
    const lock = pr.craftLock(g);
    if (!lock) return { cls: 'ready', label: 'Ready to sew' };
    if (lock.startsWith('weave:')) return { cls: 'locked', label: `Weaving ${lock.slice(6)}` };
    if (lock === 'pattern') return { cls: 'locked', label: 'Need the pattern' };
    if (lock === 'full') return { cls: '', label: 'Bag full' };
    // The first thing a piece is short of: a monster's parts, or the cloth or fur.
    const lack = Object.keys(g.recipe).find((k) => pr.stockOf(k) < g.recipe[k]);
    return { cls: '', label: `Need ${GOODS[lack]?.kind !== 'textile' ? 'monster parts' : kindOf(g) === 'fur' ? 'fur' : 'cloth'}` };
  };

  const paintTailor = (root, pr) => {
    const bar = el('div', 'cf-filters');
    bar.appendChild(select('Kind', TAILOR_KINDS, view.kind, (v) => { view.kind = v; view.limit = PAGE; }));
    bar.appendChild(select('Show', TAILOR_SHOWS, view.show, (v) => { view.show = v; view.limit = PAGE; }));
    root.appendChild(bar);

    const inKind = (g) => view.kind === 'all' || g.slot === view.kind || kindOf(g) === view.kind;
    const scope = LOOM.filter(inKind);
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
        grid.appendChild(el('div', 'cf-set-head', `<b>${esc(g.title)}</b><small>${esc(setLine(g, 'Weaving'))}</small>`));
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
      more.appendChild(el('small', null, `Next at Weaving ${next}`));
      more.appendChild(el('span', 'cf-state', 'Raise your Weaving'));
      grid.appendChild(more);
    }
    if (!list.length) {
      const d = el('div', 'cf-empty');
      d.appendChild(el('p', null, scope.some((g) => pr.smithKnown(g)) ? 'Nothing matches the filters.' : Number.isFinite(next) ? `The first of these opens at Weaving ${next}. Spin and weave to raise it.` : 'Nothing here.'));
      d.appendChild(button('Clear filters', { onClick: () => { Object.assign(view, { kind: 'all', show: 'all', limit: PAGE }); paint(); } }));
      left.appendChild(d);
    }
    left.appendChild(grid);
    main.appendChild(left);
    if (pick) main.appendChild(pieceDetail(pr, pick));
    root.appendChild(main);
  };

  function pieceDetail(pr, g) {
    const p = patternById(g.pattern);
    const d = el('div', 'cf-detail');
    d.appendChild(viewBox({ kind: 'armor', id: g.id }, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(g.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(SLOT_LABEL[g.slot])));
    tags.appendChild(reqPill(`Weaving ${g.reqSmith}`, pr.level('weaving') >= g.reqSmith));
    if (p) tags.appendChild(reqPill(p.name, pr.knowsPattern(p.id)));
    else {
      tags.appendChild(el('span', 'cf-pill', 'Mage set'));
      tags.appendChild(el('span', 'cf-pill', `From ${esc(monsterById(g.monster)?.name || 'monsters')}`));
    }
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
      const b = button(lock ? status(pr, g).label : `Sew ${g.name}`, { go: !lock, disabled: !!lock });
      b.onclick = () => sew(g, acts, b);
      acts.appendChild(b);
      if (lock === 'pattern') info.appendChild(el('p', 'cf-desc', `Wilhelmina Weftwood, the Weaving Trainer in Oakhollow, teaches the ${esc(p.name)} for ${patternGold(p)} gold.`));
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

  /** The cloth a monster's piece is sewn from, for the colour of the work in the hunter's hands. */
  const clothOf = (g) => Object.keys(g.recipe).map((id) => id.replace(/_cloth$/, '')).find((id) => SHEEP[id]) || 'meadow';

  const sew = (g, acts, b) => {
    if (game.player?.dead || cancelQueue) return;
    const pr = game.progress;
    const before = pr.level('weaving');
    const units = Object.values(g.recipe).reduce((n, a) => n + (a | 0), 0);
    const p = patternById(g.pattern);
    cancelQueue = game.workQueue('sew', p?.id || clothOf(g), {
      container: acts,
      label: `Sewing ${g.name}`,
      count: 1,
      durationMs: smithingDurationMs(units),
      buttons: [b],
      processOne: () => pr.craft(g.id),
      onDone: (done) => {
        cancelQueue = null;
        if (!done) {
          game.hud.toast('It could not be sewn. Check the cloth, the pattern, your Weaving level and bag space.', 3200);
          paint();
          return;
        }
        game.applyGear();
        game.audio.quest();
        game.hud.toast(`Sewed ${g.name}`, 1800);
        const after = pr.level('weaving');
        if (after > before) game.gather?.levelUp?.('weaving', after);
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

/** The Weaving Trainer's panel: every pattern, taught for gold once the hunter's Weaving level reaches it. */
export function mountWeaveTrainer(body, game, opts = {}) {
  const st = { tab: 'cloth', sel: null, piece: null };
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
    const lvl = pr.level('weaving');
    const of = (kind) => PATTERNS.filter((p) => p.kind === kind);
    const list = of(st.tab);
    if (!list.some((p) => p.id === st.sel)) st.sel = (list.find((p) => !pr.knowsPattern(p.id)) || list[0]).id;
    const sel = patternById(st.sel);
    const pieces = wovenOf(sel.id);

    const root = el('div', 'cf en en-trainer cf-weave');
    root.appendChild(craftHead(pr, 'weaving', opts.npcName || 'Weaving Trainer', `Weaving Trainer · Your gold: <b class="trn-gold" style="display:inline;font-size:13px">${pr.gold}</b>. Spinning and weaving need no lesson. To cut the cloth into something you can wear, you need its pattern.`));
    root.appendChild(tabRow([['cloth', 'Mage robes'], ['fur', 'Furs']].map(([id, label]) => [id, label, `${of(id).filter((p) => pr.knowsPattern(p.id)).length}/${of(id).length} learned`]), st.tab, (id) => {
      st.tab = id;
      st.sel = null;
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
      sw.appendChild(renderThumb({ kind: 'good', id: p.cloth }, 64));
      row.appendChild(sw);
      row.appendChild(el('span', 'en-name', `<b>${esc(p.name)}</b><small>Level ${p.level} · ${knows ? 'Learned' : `${patternGold(p)} gold`}</small>`));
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
    const whole = sel.kind === 'cloth' ? { kind: 'set', id: pieces[0].set } : { kind: 'armor', id: pieces[pieces.length - 1].id };
    d.appendChild(viewBox(shown ? { kind: 'armor', id: shown.id } : whole, keepView));
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(sel.name)));
    info.appendChild(el('p', 'cf-desc', esc(sel.desc)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Weaving ${sel.level}`, lvl >= sel.level));
    tags.appendChild(reqPill(`${patternGold(sel)} gold to learn`, pr.gold >= patternGold(sel) || pr.knowsPattern(sel.id)));
    tags.appendChild(el('span', 'cf-pill', `Sewn from ${esc(GOODS[sel.cloth].name.toLowerCase())}`));
    info.appendChild(tags);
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
    acts.appendChild(button(why || `Learn the ${sel.name} (${patternGold(sel)} gold)`, { go: !why, disabled: !!why, onClick: () => learn(sel) }));
    acts.appendChild(button('Open Weaving', { onClick: () => game.hud.openPanel('weaving', game) }));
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
    game.hud.toast(`${p.name} learned. Sew it at the Weaving window.`, 2000);
    paint();
  };

  paint();
  return () => {
    stopView?.();
    stopView = null;
  };
}
