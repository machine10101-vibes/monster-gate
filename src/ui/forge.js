import { SETS, SLOT_LABEL, WEAPON_LABEL, armorPieces, monsterForgeGroups, weapons } from '../data/catalog.js';
import { METALS } from '../data/metals.js';
import { GOODS, HEADS_PER_BAR } from '../data/gathering.js';
import { headIdFor } from '../data/fletching.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { smithingDurationMs } from './smithingQueue.js';
import { button, el, esc, goodChip, reqPill, tabRow } from './craft.js';

/**
 * The blacksmith's forge. Two tabs, Armor and Weapons. Each shows an icon for every kind of piece; pick one and
 * every metal's version is laid out as a 3D-rendered card. Pick a card to turn it in the viewer, read what it
 * needs and forge it. Arrowheads sit under Weapons. A third tab, Monster Gear, lists the weapons and armor forged
 * from monster parts, one icon per monster; a monster's gear stays hidden until the hunter has met it.
 *
 * Only what the hunter's Smithing level can make is shown: every piece has its own level (`reqSmith`, which the
 * guild master can change in the admin Balance tool), and more pieces appear as Smithing rises. A count of what is
 * still to come, and the level of the next one, sits at the end of each list.
 */

/** Forging time of a legendary sword, in the units other pieces count their parts and bars in (36 seconds). */
const LEGEND_FORGE_UNITS = 20;
const ARMOR_TYPES = [['helm', 'Helms'], ['chest', 'Chest'], ['arms', 'Gloves'], ['legs', 'Legs'], ['boots', 'Boots'], ['shield', 'Shields']];
const WEAPON_TYPES = [['onesword', 'One-Hand Swords'], ['twosword', 'Two-Hand Swords'], ['hammer', 'One-Hand Hammers'], ['twohammer', 'Two-Hand Hammers'], ['spear', 'Spears'], ['pickaxe', 'Pickaxes'], ['heads', 'Arrowheads']];
const metalIndex = (id) => METALS.findIndex((m) => m.id === id);

const MONSTER_GROUPS = monsterForgeGroups();

/** Every smithable piece of one kind, one per metal, weakest metal first (or one monster's gear). */
function piecesOf(tab, type) {
  if (tab === 'monster') return MONSTER_GROUPS.find((x) => x.monster.id === type)?.pieces || [];
  if (type === 'heads') return METALS.map((m) => ({ id: `head:${m.id}`, head: true, metal: m, name: `${m.name} arrowheads` }));
  if (tab === 'armor') return METALS.map((m) => armorPieces(m.setId).find((g) => g.slot === type)).filter(Boolean);
  return weapons('smith').filter((g) => g.wtype === type).sort((a, b) => metalIndex(a.metal) - metalIndex(b.metal));
}

export function mountForge(body, game) {
  const pr = game.progress;
  const st = { tab: 'armor', type: { armor: 'helm', weapons: 'onesword', monster: MONSTER_GROUPS[0]?.monster.id }, pick: {} };
  let stopView = null;

  const stopAll = () => {
    stopView?.();
    stopView = null;
  };

  const status = (g) => {
    if (g.head) {
      const locked = pr.level('smithing') < g.metal.smith;
      if (locked) return { cls: 'locked', label: `Smithing ${g.metal.smith}` };
      return pr.good(g.metal.barId) >= 1 ? { cls: 'ready', label: 'Ready to forge' } : { cls: '', label: 'Need a bar' };
    }
    if (pr.worn(g.id)) return { cls: 'worn', label: 'Equipped' };
    if (pr.crafted(g.id)) return { cls: 'done', label: 'Forged' };
    if (!pr.gearSeen(g)) return { cls: 'locked', label: 'Undiscovered' };
    const lock = pr.craftLock(g);
    if (!lock) return { cls: 'ready', label: 'Ready to forge' };
    if (lock.startsWith('smith:')) return { cls: 'locked', label: `Smithing ${lock.slice(6)}` };
    return { cls: '', label: lock === 'full' ? 'Bag full' : g.monster === 'smith' ? 'Need bars' : 'Need parts and bars' };
  };

  /** Whether the hunter's Smithing lets them see a piece (or a metal's arrowheads) at all. */
  const visible = (g) => (g.head ? pr.level('smithing') >= g.metal.smith : pr.smithKnown(g));
  const needOf = (g) => (g.head ? g.metal.smith : g.reqSmith | 0);
  const shown = (tab, type) => piecesOf(tab, type).filter(visible);
  /** The lowest Smithing level among the pieces still hidden, or 0 when none are. */
  const nextLevel = (tab, type) => piecesOf(tab, type).filter((g) => !visible(g)).reduce((lo, g) => Math.min(lo || 999, needOf(g)), 0);

  const specOf = (g) => (g.head ? { kind: 'good', id: headIdFor(g.metal.id) } : { kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id });

  /** The icon for a kind of piece: the best metal the hunter can already forge. */
  const iconFor = (tab, type) => {
    const list = shown(tab, type);
    return list[list.length - 1] || piecesOf(tab, type)[0];
  };

  const readyCount = (tab, type) => shown(tab, type).filter((g) => status(g).cls === 'ready').length;

  const paint = () => {
    stopAll();
    body.innerHTML = '';
    const root = el('div', 'cf cf-forge');
    const lvl = pr.level('smithing');
    root.appendChild(el('div', 'cf-head', `<div><b>Bram the Blacksmith</b><span>${st.tab === 'monster' ? 'Monster parts and metal bars become weapons and armor. Pick a monster, then a piece. Hunt a monster to learn its recipes.' : 'Bars from the Smithy become armor, weapons and arrowheads. Pick a kind of piece, then a metal.'}</span></div><div class="cf-lvl"><small>Smithing</small><b>${lvl}</b></div>`));

    // Counts cover only what the hunter can see: a piece above their Smithing is not counted until it appears.
    const armorAll = METALS.flatMap((m) => armorPieces(m.setId)).filter((g) => ARMOR_TYPES.some(([t]) => t === g.slot) && visible(g));
    const weaponAll = weapons('smith').filter(visible);
    const monsterAll = MONSTER_GROUPS.flatMap((x) => x.pieces).filter(visible);
    const done = (list) => list.filter((g) => pr.crafted(g.id)).length;
    root.appendChild(tabRow(
      [['armor', 'Armor', `${done(armorAll)}/${armorAll.length} forged`], ['weapons', 'Weapons', `${done(weaponAll)}/${weaponAll.length} forged`], ['monster', 'Monster Gear', `${done(monsterAll)}/${monsterAll.length} forged`]],
      st.tab,
      (id) => {
        st.tab = id;
        game.audio?.select?.();
        paint();
      },
    ));

    const types = st.tab === 'armor' ? ARMOR_TYPES : st.tab === 'weapons' ? WEAPON_TYPES : MONSTER_GROUPS.map((x) => [x.monster.id, x.legend || pr.seen(x.monster.id) ? x.monster.name : '???']);
    const strip = el('div', 'cf-types');
    for (const [id, label] of types) {
      const on = st.type[st.tab] === id;
      const ready = readyCount(st.tab, id);
      // A kind with nothing the hunter can make yet shows dark, with the level that opens it.
      const none = !shown(st.tab, id).length;
      const b = el('button', `cf-type${on ? ' on' : ''}${ready ? ' ready' : ''}${none ? ' locked' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const img = el('div', 'cf-type-img');
      // The legendary group is no monster: it shows its first sword.
      const legend = st.tab === 'monster' && MONSTER_GROUPS.find((x) => x.monster.id === id)?.legend;
      img.appendChild(legend ? renderThumb(specOf(piecesOf('monster', id)[0]), 96, none) : st.tab === 'monster' ? renderThumb({ kind: 'monster', id }, 96, !pr.seen(id)) : renderThumb(specOf(iconFor(st.tab, id)), 96, none));
      b.appendChild(img);
      b.appendChild(el('b', null, esc(label)));
      if (none && nextLevel(st.tab, id)) b.appendChild(el('small', 'cf-type-lock', `Smithing ${nextLevel(st.tab, id)}`));
      if (ready) b.appendChild(el('span', 'cf-dot', String(ready)));
      b.onclick = () => {
        st.type[st.tab] = id;
        game.audio?.select?.();
        paint();
      };
      strip.appendChild(b);
    }
    root.appendChild(strip);

    const list = shown(st.tab, st.type[st.tab]);
    const hiddenCount = piecesOf(st.tab, st.type[st.tab]).length - list.length;
    const next = nextLevel(st.tab, st.type[st.tab]);
    const key = `${st.tab}:${st.type[st.tab]}`;
    let pick = list.find((g) => g.id === st.pick[key]);
    if (!pick) pick = list.find((g) => status(g).cls === 'ready') || list.find((g) => !['locked'].includes(status(g).cls)) || list[0];
    st.pick[key] = pick?.id;

    const main = el('div', 'cf-main');
    const grid = el('div', 'cf-grid');
    for (const g of list) {
      const s = status(g);
      const card = el('button', `cf-card ${s.cls}${g.id === pick?.id ? ' sel' : ''}`);
      card.type = 'button';
      const img = el('div', 'cf-card-img');
      const hidden = !g.head && !pr.gearSeen(g);
      img.appendChild(renderThumb(specOf(g), 96, hidden));
      card.appendChild(img);
      if (hidden) {
        card.appendChild(el('b', null, '???'));
        card.appendChild(el('small', null, esc(g.type === 'weapon' ? WEAPON_LABEL[g.wtype] : SLOT_LABEL[g.slot])));
        card.appendChild(el('span', 'cf-state', esc(s.label)));
        card.onclick = () => {
          st.pick[key] = g.id;
          game.audio?.select?.();
          paint();
        };
        grid.appendChild(card);
        continue;
      }
      card.appendChild(el('b', null, esc(g.head ? g.metal.name : g.name.replace(/ (Sword|Hammer|Spear|Helm|Platebody|Gauntlets|Platelegs|Boots|Shield|Greatsword|Warhammer|Maul)$/i, (m) => ` ${m.trim()}`))));
      card.appendChild(el('small', null, g.head ? `${HEADS_PER_BAR} per bar` : g.type === 'weapon' ? `Damage ${g.item.dmg}` : `Defense +${g.def}`));
      card.appendChild(el('span', 'cf-state', esc(s.label)));
      card.onclick = () => {
        st.pick[key] = g.id;
        game.audio?.select?.();
        paint();
      };
      grid.appendChild(card);
    }
    // What is still to come: how many more pieces, and the Smithing level of the next one. Nothing about them shows.
    if (hiddenCount > 0) {
      const more = el('div', 'cf-card locked cf-more');
      more.appendChild(el('div', 'cf-card-img cf-more-img', '?'));
      more.appendChild(el('b', null, `${hiddenCount} more`));
      more.appendChild(el('small', null, `Next at Smithing ${next}`));
      more.appendChild(el('span', 'cf-state', 'Raise your Smithing'));
      grid.appendChild(more);
    }
    main.appendChild(grid);
    if (pick) main.appendChild(pick.head ? headDetail(pick) : !pr.gearSeen(pick) ? unknownDetail(pick) : gearDetail(pick));
    else main.appendChild(lockedDetail(next));
    root.appendChild(main);
    body.appendChild(root);
    flushThumbs(240);
  };

  const spark = () => {
    const f = game._forgeSpot || game.world.forge;
    if (f) game.fx.burst(f.x + 0.4, f.y + 1.1, f.z, [0xff8a1e, 0xffd27a, 0xffffff], 16, 3.5, 0.09, 0.8, 6, 2);
  };

  // The work runs on the hunter at the anvil, not in this menu: closing the menu leaves it going (Game.runStationJob).
  const runQueue = (container, label, count, units, buttons, processOne, onDone) => {
    if (game.stationJob || !count) return;
    game.runStationJob({
      kind: 'smith',
      spot: game._forgeSpot || game.world.forge,
      label,
      count,
      durationMs: smithingDurationMs(units),
      buttons,
      processOne,
      onStep: spark,
      onDone: (done) => {
        if (done) onDone?.(done);
        else {
          game.hud.toast('Forging could not finish. Check bars, Smithing level and bag space.', 3200);
          paint();
        }
      },
    });
  };

  const viewer = (g) => {
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, specOf(g), false);
    });
    return box;
  };

  function gearDetail(g) {
    const d = el('div', 'cf-detail');
    d.appendChild(viewer(g));
    const info = el('div', 'cf-info');
    const lvl = pr.level('smithing');
    const set = SETS.find((s) => s.id === g.set);
    info.appendChild(el('h3', null, esc(g.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', esc(g.type === 'weapon' ? WEAPON_LABEL[g.wtype] : SLOT_LABEL[g.slot])));
    if (g.reqSmith) tags.appendChild(reqPill(`Smithing ${g.reqSmith}`, lvl >= g.reqSmith));
    for (const r of gearReqs(g)) tags.appendChild(reqPill(`${r.label} ${r.level}`, (Number(pr.level(r.stat)) || 1) >= r.level));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', esc(g.desc)));
    const stats = el('div', 'cf-stats');
    if (g.type === 'weapon') for (const [k, v] of g.stats) stats.appendChild(el('div', null, `<small>${esc(k)}</small><b>${esc(v)}</b>`));
    else {
      stats.appendChild(el('div', null, `<small>Defense</small><b>+${g.def}</b>`));
      if (set) stats.appendChild(el('div', null, `<small>Set</small><b>${esc(set.name)}</b>`));
    }
    info.appendChild(stats);
    if (!pr.crafted(g.id)) {
      info.appendChild(el('h4', null, 'Needs'));
      const rec = el('div', 'cf-recipe');
      for (const [id, need] of Object.entries(g.recipe)) rec.appendChild(goodChip(id, { need, have: pr.stockOf(id) }));
      info.appendChild(rec);
    }
    const acts = el('div', 'cf-acts');
    if (!pr.crafted(g.id)) {
      const s = status(g);
      const lock = pr.craftLock(g);
      const b = button(lock ? s.label : `Forge ${g.name}`, { go: !lock, disabled: !!lock });
      b.onclick = () => {
        if (game.stationJob) return;
        const before = pr.level('smithing');
        // A legendary sword takes a whole hoard of parts: its forging is long, but not counted out part by part.
        const bars = g.legend ? LEGEND_FORGE_UNITS : Object.values(g.recipe).reduce((n, a) => n + (a | 0), 0);
        runQueue(acts, `Forging ${g.name}`, 1, bars, [b], () => pr.craft(g.id), (done) => {
          if (!done) return;
          game.applyGear();
          if (g.type === 'weapon') game.selectSlot(game.sel, true);
          game.audio.quest();
          game.hud.toast(`Forged ${g.name}`, 1800);
          if (pr.level('smithing') > before) game.gather?.levelUp('smithing', pr.level('smithing'));
          const f = game._forgeSpot || game.world.forge;
          if (f) game.fx.ring(f.x + 0.6, f.y + 0.6, f.z, 0xffb347, 14, 2.5, 0.09, 0.5);
          paint();
        });
      };
      acts.appendChild(b);
    } else {
      const worn = pr.worn(g.id);
      const missing = worn ? [] : unmetReqs(g, (stat) => pr.level(stat));
      const b = button(worn ? 'Unequip' : missing.length ? `Need ${reqText(g, missing)}` : g.type === 'weapon' ? 'Equip' : 'Wear', { go: !missing.length, disabled: missing.length > 0 });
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

  /** A kind of piece the hunter's Smithing cannot make yet: nothing of it shows but the level that opens it. */
  function lockedDetail(level) {
    const d = el('div', 'cf-detail');
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, 'Not yet'));
    info.appendChild(el('p', 'cf-desc', level
      ? `Your Smithing is ${pr.level('smithing')}. The first of these opens at Smithing ${level}. Smelt bars and forge what you can to raise it.`
      : 'Nothing to forge here.'));
    d.appendChild(info);
    return d;
  }

  /** A piece from a monster the hunter has not met: only its kind shows until then. */
  function unknownDetail(g) {
    const d = el('div', 'cf-detail');
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, '???'));
    info.appendChild(el('p', 'cf-desc', g.bosses
      ? `A legendary two-hand sword forged from the parts of ${g.bosses.length} bosses. You have met ${g.bosses.filter((id) => pr.seen(id)).length} of them. Hunt them all to learn the recipe.`
      : `A ${esc((g.type === 'weapon' ? WEAPON_LABEL[g.wtype] : SLOT_LABEL[g.slot]).toLowerCase())} forged from the parts of a monster you have not discovered yet. Hunt it to learn the recipe.`));
    d.appendChild(info);
    return d;
  }

  function headDetail(h) {
    const d = el('div', 'cf-detail');
    d.appendChild(viewer(h));
    const info = el('div', 'cf-info');
    const bars = pr.good(h.metal.barId);
    const lvl = pr.level('smithing');
    const locked = lvl < h.metal.smith;
    info.appendChild(el('h3', null, `${esc(h.metal.name)} arrowheads`));
    const tags = el('div', 'cf-tags');
    tags.appendChild(el('span', 'cf-pill', 'Arrowheads'));
    tags.appendChild(reqPill(`Smithing ${h.metal.smith}`, !locked));
    info.appendChild(tags);
    info.appendChild(el('p', 'cf-desc', `One ${h.metal.name.toLowerCase()} bar makes ${HEADS_PER_BAR} arrowheads. Fletch them into arrows at the Fletching menu in the Skill Tree.`));
    info.appendChild(el('h4', null, 'Needs'));
    const rec = el('div', 'cf-recipe');
    rec.appendChild(goodChip(h.metal.barId, { need: 1, have: bars }));
    rec.appendChild(el('div', 'cf-arrow', '&rarr;'));
    rec.appendChild(goodChip(headIdFor(h.metal.id), { label: `${HEADS_PER_BAR} heads`, have: pr.good(headIdFor(h.metal.id)) }));
    info.appendChild(rec);
    const acts = el('div', 'cf-acts');
    const make = (all) => {
      if (game.stationJob) return;
      const count = all ? bars : Math.min(1, bars);
      runQueue(acts, `Forging ${h.metal.name.toLowerCase()} arrowheads`, count, 1, [...acts.querySelectorAll('button')], () => pr.forgeHeads(h.metal.id, false), (done) => {
        game.audio.quest();
        game.hud.toast(`Forged ${done * HEADS_PER_BAR} ${h.metal.name.toLowerCase()} arrowheads`, 1600);
        paint();
      });
    };
    const ok = !locked && bars >= 1;
    acts.append(
      button(locked ? `Need Smithing ${h.metal.smith}` : `Forge ${HEADS_PER_BAR}`, { go: ok, disabled: !ok, onClick: () => make(false) }),
      button(bars > 1 ? `Forge all (${bars})` : 'Forge all', { go: ok, disabled: !ok, onClick: () => make(true) }),
    );
    info.appendChild(acts);
    d.appendChild(info);
    void GOODS;
    return d;
  }

  paint();
  return stopAll;
}
