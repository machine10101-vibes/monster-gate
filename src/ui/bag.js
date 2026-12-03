import { GEAR, MATERIAL_ORDER, MATERIALS, SLOT_LABEL, setById } from '../data/catalog.js';
import { STYLE_LABEL } from '../data/skills.js';
import { iconCanvas } from './icons.js';
import { FISH, FISHING_QUEST_TOOLS, GOODS, GOODS_ORDER, SHAFT_FROM_LOG, SHAFTS_PER_LOG, TOOLS, burnChance } from '../data/gathering.js';
import { BAG_SLOTS } from '../systems/progress.js';
import { BAG_HOLD_MS, bagHoldChoices } from '../systems/bagDrop.js';
import { splitStacks, stackMaxOf } from '../systems/stacks.js';
import { flushThumbs, renderThumb } from './catalog.js';

let askEl = null;
const pending = [];

function clearPending() {
  for (const id of pending) clearTimeout(id);
  pending.length = 0;
}

function closeBagAsk() {
  askEl?.remove();
  askEl = null;
  clearPending();
}

const TABS = [
  ['bag', 'Bag'],
  ['tools', 'Tools'],
  ['goods', 'Gathered'],
  ['gear', 'Gear'],
  ['parts', 'Parts'],
];

/** Goods, parts, and gear share one bag. Empty cells keep all 40 slots on screen. */
function slotList(groups) {
  const cells = [...groups.goods, ...groups.parts, ...groups.gear, ...groups.carried];
  while (cells.length < BAG_SLOTS) cells.push(null);
  return cells;
}

export function filterBagItems(list, query = '', sort = 'default') {
  const term = query.trim().toLowerCase();
  const items = list.filter(it => it && (!term || it.name.toLowerCase().includes(term)));
  if (sort === 'name') items.sort((a,b) => a.name.localeCompare(b.name));
  if (sort === 'quantity') items.sort((a,b) => (b.n || Number(b.badge) || 1) - (a.n || Number(a.badge) || 1));
  if (sort === 'equipped') items.sort((a,b) => Number(!!b.worn) - Number(!!a.worn));
  if (!term) while (items.length < list.length) items.push(null);
  return items;
}

/** The hunter's bag. The Bag tab is 40 slots, with a detail card for the selection. */
export function mountBag(body, game, options = {}) {
  const { assignSlot, onAssign } = options;
  let tab = 'bag';
  let sel = null;
  let query = '';
  let sort = 'default';
  let detailOnly = false;

  const paint = () => {
    closeBagAsk();
    const groups = collect(game);
    groups.bag = slotList(groups);
    const list = filterBagItems(groups[tab], query, sort);
    const filled = list.filter(Boolean);
    if (!filled.some((it) => it.key === sel)) sel = filled[0]?.key || null;
    const previousGrid = detailOnly ? body.querySelector('.bag > .bag-stage > .bag-grid') : null;
    const previousScroll = body.scrollTop;
    detailOnly = false;
    body.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'bag';

    const gold = document.createElement('p');
    gold.className = 'bag-gold';
    gold.textContent = `Gold ${game.gold} · ${game.progress.bagSlotsUsed()} / ${BAG_SLOTS} slots`;
    root.appendChild(gold);
    const capacity = document.createElement('progress');
    capacity.max = BAG_SLOTS;
    capacity.value = game.progress.bagSlotsUsed();
    capacity.setAttribute('aria-label', 'Bag capacity');
    capacity.style.width = '100%';
    root.appendChild(capacity);
    const hint = document.createElement('p');
    hint.className = 'bag-hint';
    hint.textContent = assignSlot == null ? 'Hold an item to Use or Drop it. On desktop, right-click works too.' : `Choose an item to place in hotbar slot ${assignSlot + 1}.`;
    root.appendChild(hint);

    const tabs = document.createElement('div');
    tabs.className = 'bag-tabs';
    for (const [id, label] of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bag-tab' + (id === tab ? ' on' : '');
      const n = id === 'bag' ? game.progress.bagSlotsUsed() : groups[id].filter(Boolean).length;
      // The tab shows a picture of the first item in it.
      const first = (groups[id] || []).find(Boolean);
      if (first?.canvas) {
        const pic = first.canvas();
        pic.className = 'bag-tab-pic';
        b.appendChild(pic);
      }
      b.append(`${label} ${n}`);
      b.onclick = () => {
        tab = id;
        sel = (groups[id] || []).find((it) => it)?.key || null;
        paint();
      };
      tabs.appendChild(b);
    }
    root.appendChild(tabs);
    const controls = document.createElement('div');
    controls.className = 'bag-controls';
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Find an item…';
    search.setAttribute('aria-label', 'Search inventory');
    search.value = query;
    search.style.cssText = 'flex:1;min-width:100px;max-width:100%;font:inherit;padding:6px;color:inherit;background:#17202b;border:1px solid #657080;border-radius:5px';
    search.oninput = () => { query = search.value; };
    search.onchange = () => { query = search.value; paint(); };
    search.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); query = search.value; paint(); } };
    const order = document.createElement('select');
    order.setAttribute('aria-label', 'Sort inventory');
    order.style.cssText = 'font:inherit;padding:6px;color:inherit;background:#17202b;border:1px solid #657080;border-radius:5px';
    for (const [value,label] of [['default','Category'],['name','Name A–Z'],['quantity','Quantity'],['equipped','Equipped first']]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      order.appendChild(option);
    }
    order.value = sort;
    order.onchange = () => { sort = order.value; paint(); };
    const find = document.createElement('button');
    find.type = 'button';
    find.className = 'btn';
    find.textContent = 'Find';
    find.onclick = () => { query = search.value; paint(); };
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn';
    reset.textContent = 'Clear';
    reset.onclick = () => { query = ''; sort = 'default'; paint(); };
    controls.append(search, find, reset, order);
    root.appendChild(controls);

    const stage = document.createElement('div');
    stage.className = 'bag-stage';
    const grid = document.createElement('div');
    grid.className = 'bag-grid' + (tab === 'bag' ? ' slots' : '');
    if (!filled.length && (tab !== 'bag' || query.trim())) {
      const p = document.createElement('p');
      p.className = 'bag-empty';
      p.textContent = query.trim() ? 'No matching items.' : emptyText(tab);
      grid.appendChild(p);
    }
    if (!previousGrid) for (const it of list) {
      if (!it) {
        const empty = document.createElement('button');
        empty.type = 'button';
        empty.className = 'bag-cell empty';
        empty.disabled = true;
        empty.tabIndex = -1;
        empty.setAttribute('aria-label', 'Empty slot');
        grid.appendChild(empty);
        continue;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bag-cell' + (it.key === sel ? ' sel' : '') + (it.worn ? ' worn' : '');
      b.appendChild(it.canvas());
      b.title = it.name;
      b.dataset.itemKey = it.key;
      b.setAttribute('aria-label', it.name + (it.badge ? `, ${it.badge}` : ''));
      b.setAttribute('aria-pressed', String(it.key === sel));
      if (it.badge) {
        const i = document.createElement('i');
        i.className = it.worn ? 'bag-worn' : 'bag-n';
        i.textContent = it.badge;
        b.appendChild(i);
      }
      bindBagHold(b, {
        onSelect: () => {
          sel = it.key;
          detailOnly = true;
          paint();
        },
        onMenu: () => {
          sel = it.key;
          openBagMenu(b, it, game, paint);
        },
      });
      grid.appendChild(b);
    }
    if (previousGrid) {
      for (const cell of previousGrid.querySelectorAll('[data-item-key]')) {
        const selected = cell.dataset.itemKey === sel;
        cell.classList.toggle('sel', selected);
        cell.setAttribute('aria-pressed', String(selected));
      }
    }
    stage.appendChild(previousGrid || grid);

    const detail = document.createElement('aside');
    detail.className = 'bag-detail';
    const current = filled.find((it) => it.key === sel);
    if (!current) {
      const p = document.createElement('span');
      p.textContent = emptyText(tab);
      detail.appendChild(p);
    } else {
      detail.appendChild(current.canvas());
      const name = document.createElement('b');
      name.textContent = current.name;
      const sub = document.createElement('span');
      sub.textContent = current.sub;
      detail.append(name, sub);
      if (current.stats?.length) {
        const box = document.createElement('div');
        box.className = 'bag-stats';
        for (const [label, value] of current.stats) {
          const row = document.createElement('div');
          const k = document.createElement('small');
          k.textContent = label;
          const v = document.createElement('b');
          v.textContent = String(value);
          row.append(k, v);
          box.appendChild(row);
        }
        detail.appendChild(box);
      }
      if (current.setNote) {
        const note = document.createElement('p');
        note.className = 'bag-set';
        note.textContent = current.setNote;
        detail.appendChild(note);
      }
      if (onAssign && assignSlot != null && (current.item || current.drop || current.key)) {
        const assign = document.createElement('button');
        assign.type = 'button';
        assign.className = 'bag-act';
        assign.textContent = `Assign to hotbar slot ${assignSlot + 1}`;
        assign.onclick = () => onAssign(current.item || { id: current.drop?.id || current.key, name: current.name, icon: current.drop?.id || 'tome', kind: 'none', bagRef: current.drop || { k: 'tool', id: current.key } }, current.slotIndex);
        detail.appendChild(assign);
      }
      const held = bagHoldChoices(current);
      const actions = current.actions
        ? current.actions.slice()
        : (held.use ? [held.use] : []);
      if (held.drop) {
        actions.push({
          label: 'Drop',
          run: (done) => {
            openBagMenu(detail, current, game, done, true);
          },
        });
      }
      if (actions.length) {
        const row = document.createElement('div');
        row.className = 'bag-acts';
        for (const act of actions) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'bag-act';
          b.textContent = act.label;
          b.onclick = () => act.run(paint);
          row.appendChild(b);
        }
        detail.appendChild(row);
      }
    }
    stage.appendChild(detail);
    root.appendChild(stage);
    body.appendChild(root);
    body.scrollTop = previousScroll;
    flushThumbs(previousGrid ? 4 : 240);
  };

  paint();
  return () => closeBagAsk();
}

function bindBagHold(button, { onSelect, onMenu }) {
  let timer = 0;
  let suppress = false;
  let sx = 0;
  let sy = 0;
  const stop = () => {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    button.classList.remove('holding');
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppress = false;
    sx = e.clientX;
    sy = e.clientY;
    button.classList.add('holding');
    timer = setTimeout(() => {
      timer = 0;
      suppress = true;
      button.classList.remove('holding');
      onMenu();
    }, BAG_HOLD_MS);
    pending.push(timer);
  });
  button.addEventListener('pointermove', (e) => {
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) stop();
  });
  button.addEventListener('pointerup', stop);
  button.addEventListener('pointercancel', stop);
  button.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    stop();
    suppress = true;
    onMenu();
  });
  button.addEventListener('click', (e) => {
    if (suppress) {
      suppress = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onSelect();
  });
}

function openBagMenu(anchor, item, game, paint, immediate = false) {
  const { use, drop } = bagHoldChoices(item);
  if (!use && !drop) return;
  closeBagAsk();
  const back = document.createElement('div');
  back.className = 'stash-ask-back bag-ask-back';
  const card = document.createElement('div');
  card.className = 'stash-ask bag-ask';

  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'stash-ask-x';
  x.textContent = '×';
  x.onclick = () => closeBagAsk();

  const title = document.createElement('b');
  title.textContent = item.name;
  const hint = document.createElement('p');
  hint.textContent = drop && use ? 'Use it, or drop it on the ground.' : drop ? 'Drop it on the ground?' : `${use.label} this?`;

  const row = document.createElement('div');
  row.className = 'stash-ask-row bag-ask-row';
  if (use) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = use.label;
    b.onclick = () => {
      closeBagAsk();
      use.run(paint);
    };
    row.appendChild(b);
  }
  if (drop) {
    const max = Math.max(1, Math.floor(Number(drop.n) || 1));
    const amount = document.createElement('input');
    amount.type = 'number';
    amount.min = '1';
    amount.max = String(max);
    amount.step = '1';
    amount.value = String(max);
    amount.setAttribute('aria-label', 'Quantity to drop');
    if (max > 1) {
      row.appendChild(amount);
      // The same quick amounts as the storage box: drop 10, 20, 30 or 50 at once.
      for (const preset of [10, 20, 30, 50]) {
        if (preset >= max) continue;
        const p = document.createElement('button');
        p.type = 'button';
        p.className = 'bag-ask-drop bag-ask-preset';
        p.textContent = `Drop ${preset}`;
        p.onclick = () => {
          closeBagAsk();
          if (game.dropBagItem({ ...drop, n: preset })) paint();
        };
        row.appendChild(p);
      }
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bag-ask-drop';
    b.textContent = 'Drop';
    b.onclick = () => {
      closeBagAsk();
      const n = Math.max(1, Math.min(max, Math.floor(Number(amount.value) || 1)));
      if (game.dropBagItem({ ...drop, n })) paint();
    };
    row.appendChild(b);
  }
  card.append(x, title, hint, row);
  back.appendChild(card);
  document.body.appendChild(back);
  askEl = back;
  card.style.pointerEvents = immediate ? '' : 'none';
  const arm = () => {
    if (askEl !== back) return;
    card.style.pointerEvents = '';
    window.removeEventListener('pointerup', arm, true);
    window.removeEventListener('pointercancel', arm, true);
  };
  if (!immediate) {
    window.addEventListener('pointerup', arm, true);
    window.addEventListener('pointercancel', arm, true);
  }

  const r = anchor.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  let left = r.left + r.width / 2 - c.width / 2;
  let top = r.bottom + 8;
  left = Math.max(8, Math.min(left, window.innerWidth - c.width - 8));
  if (top + c.height > window.innerHeight - 8) top = Math.max(8, r.top - c.height - 8);
  card.style.left = left + 'px';
  card.style.top = top + 'px';

  back.addEventListener('pointerdown', (e) => {
    if (e.target === back) closeBagAsk();
  });
}

function pieceStats(g, progress) {
  if (g.type === 'weapon') return { rows: g.stats.map(([k, v]) => [k, String(v)]), note: null };
  const rows = [
    ['Slot', SLOT_LABEL[g.slot] || g.slot],
    ['Defense', '+' + (g.def || 0)],
  ];
  const set = g.set ? setById(g.set) : null;
  if (!set) return { rows, note: null };
  rows.push(['Set', set.name]);
  const active = progress.setComplete(set.id);
  return { rows, note: set.bonus + (active ? ' Active.' : '') };
}

function heldStats(it) {
  if (it.dmg == null || it.kind === 'use' || it.kind === 'light' || it.kind === 'none') return null;
  const rows = [['Damage', String(it.dmg)]];
  if (it.reach != null) rows.push(['Reach', Number(it.reach).toFixed(1)]);
  else if (it.kind === 'ranged') {
    const range = { shortbow: 'Short', longbow: 'Long', crossbow: 'Bolt', staff: 'Spell', wand: 'Spell', tome: 'Spell' };
    rows.push([it.spell ? 'Shot' : 'Range', range[it.style] || 'Short']);
  }
  if (STYLE_LABEL[it.style]) rows.push(['Style', STYLE_LABEL[it.style]]);
  return rows;
}

function emptyText(tab) {
  if (tab === 'bag') return `The bag holds ${BAG_SLOTS} slots.`;
  if (tab === 'carried') return 'Weapons and supplies on your hotbar show up here.';
  if (tab === 'tools') return 'The tinderbox lights logs you have chopped.';
  if (tab === 'goods') return 'Ore, fish, and logs are kept here. Chop birch, oak, and maple west of town.';
  if (tab === 'gear') return 'The forge by Greyrock Pit turns monster parts into weapons and armor.';
  return 'Monster parts you harvest are kept here until you forge them.';
}

function collect(game) {
  const forged = new Set(GEAR.map((g) => g.id));
  const carried = [];
  (game.baseItems || game.items).forEach((it, i) => {
    if (!it || it.id === 'empty' || !it.held || forged.has(it.id)) return;
    const count = it.count !== undefined ? `Carried ${it.count}` : i === game.sel ? 'In hand' : 'On the hotbar';
    const held = heldStats(it);
    carried.push({
      key: 'c' + i,
      slotIndex: i,
      item: it,
      name: it.name,
      sub: it.desc ? `${count}. ${it.desc}` : count,
      stats: held,
      badge: it.count !== undefined ? String(it.count) : null,
      canvas: () => renderThumb({ kind: 'held', id: it.held }, 96),
      action: it.kind === 'use' ? 'Use' : 'Hold',
      drop: it.count != null && it.count > 0 ? { k: 'held', id: it.id, n: 1, name: it.name } : null,
      run: (paint) => {
        if (it.kind === 'use') game.player?.tryAttack(it);
        else { const slot = game.items.findIndex(x => x.id === it.id); if (slot >= 0) game.selectSlot(slot); else game.hud.toast('Assign this item to a hotbar slot first.'); }
        paint();
      },
    });
  });

  const tools = [{
    key: 'tome',
    name: 'Teleportation Tome',
    sub: 'Opens a path back to Oakhollow, and to every portal you have attuned.',
    canvas: () => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(iconCanvas('warp'), 16, 16, 64, 64);
      return c;
    },
    action: 'Open',
    run: () => game.openTome(),
  }].concat(game.progress.crafted('knife') ? [{
    key: 'tkife',
    name: 'Carving knife',
    sub: 'Shaves a log into 15 shafts of that wood. A feather and an arrowhead fletch each shaft in the Fletching menu.',
    canvas: () => renderThumb({ kind: 'held', id: 'knife' }, 96),
    action: 'Carve',
    run: () => game.openCarve(),
  }] : []).concat(TOOLS.filter(({ id }) => id !== 'pickaxe' && (!FISHING_QUEST_TOOLS.includes(id) || game.journal?.hasTool(id))).map((t) => ({
    key: 't' + t.id,
    name: t.name,
    sub: t.id === 'tinderbox' ? 'Light a log from Gathered.' : t.desc,
    canvas: () => renderThumb({ kind: 'held', id: t.held }, 96),
    action: t.id === 'tinderbox' ? 'Light logs' : null,
    run: () => {
      if (game.lightLog()) game.hud.closePanel();
    },
  })));

  const goods = [];
  const seenGoods = new Set();
  const sessionIds = Object.keys(game.progress.data?.goods || {}).filter((id) => GOODS[id]?.session);
  for (const id of [...sessionIds, ...GOODS_ORDER]) {
    if (seenGoods.has(id)) continue;
    seenGoods.add(id);
    const total = game.progress.good(id);
    if (!total) continue;
    const g = GOODS[id];
    const fish = FISH[id];
    let sub;
    let actions = null;
    let action = null;
    let run = null;
    if (fish) {
      const cooked = GOODS[fish.cooked];
      const burn = Math.round(burnChance(fish, game.progress.level('cooking')) * 100);
      sub = `Eat for ${g.heal} health. Cook on a fire for ${cooked.heal} health, with a ${burn}% chance to burn. You have ${total}.`;
      actions = [
        { label: 'Eat', run: (paint) => { if (game.eatGood(id)) paint(); } },
        { label: 'Cook', run: (paint) => { if (game.cookFish(id)) game.hud.closePanel(); else paint(); } },
      ];
    } else if (g.bury) {
      sub = `Bury bones to train Spirit: ${g.bury} experience each. You have ${total}.`;
      actions = [
        { label: 'Bury', run: (paint) => { game.buryBones(1, () => { if (game.hud.panelId === 'bag') paint(); }); } },
        { label: 'Bury all', run: (paint) => { game.buryBones(total, () => { if (game.hud.panelId === 'bag') paint(); }); } },
      ];
    } else if (g.heal) {
      sub = `${g.drink ? 'Drink' : 'Eat'} to restore ${g.heal} health. You have ${total}.`;
      action = g.drink ? 'Drink' : 'Eat';
      run = (paint) => { if (game.eatGood(id)) paint(); };
    } else if (g.burnt) {
      sub = `${g.desc} You have ${total}.`;
    } else if (g.kind === 'bar' || g.kind === 'part' || g.kind === 'arrow') {
      sub = `${g.desc} You have ${total}.`;
    } else if (g.kind === 'log') {
      const shaft = GOODS[SHAFT_FROM_LOG[id]];
      sub = shaft
        ? `Light it, or carve ${SHAFTS_PER_LOG} ${shaft.name.toLowerCase()}s. You have ${total}.`
        : `Light with the tinderbox. You have ${total}.`;
      actions = [
        { label: 'Light', run: (paint) => { if (game.lightLog(id)) game.hud.closePanel(); else paint(); } },
      ];
      if (shaft) {
        actions.push({
          label: 'Carve',
          run: (paint) => {
            const made = game.progress.carveShafts(id, false);
            if (!made) return;
            game.audio.quest();
            game.hud.toast(`Carved ${made} ${shaft.name.toLowerCase()}s`, 1600);
            paint();
          },
        });
      }
    } else sub = `Sells for ${g.price} gold each. You have ${total}.`;
    splitStacks(total, stackMaxOf(id)).forEach((n, i) => {
      goods.push({
        key: 'g' + id + ':' + i,
        name: g.name,
        sub,
        badge: String(n),
        n,
        canvas: () => renderThumb({ kind: 'good', id }, 96),
        action,
        actions,
        drop: { k: 'good', id, n, name: g.name },
        run,
      });
    });
  }

  const gear = GEAR.filter((g) => game.progress.crafted(g.id) && !game.progress.storedGear(g.id)).map((g) => {
    const worn = game.progress.worn(g.id);
    const sheet = pieceStats(g, game.progress);
    return {
      key: 'w' + g.id,
      item: g.type === 'weapon' ? { ...g.item } : null,
      name: g.name,
      sub: worn ? 'Equipped.' : 'In the bag.',
      badge: worn ? 'Worn' : null,
      worn,
      stats: sheet.rows,
      setNote: sheet.note,
      canvas: () => renderThumb({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, 96),
      action: worn ? 'Unequip' : 'Equip',
      drop: { k: 'gear', id: g.id, n: 1, name: g.name },
      run: (paint) => {
        game.wearPiece(g.id);
        paint();
      },
    };
  });

  const parts = [];
  for (const id of MATERIAL_ORDER) {
    const total = game.progress.count(id);
    if (!total) continue;
    splitStacks(total).forEach((n, i) => {
      parts.push({
        key: 'p' + id + ':' + i,
        name: MATERIALS[id].name,
        sub: `${MATERIALS[id].desc} You have ${total}.`,
        badge: String(n),
        n,
        canvas: () => renderThumb({ kind: 'material', id }, 96),
        drop: { k: 'part', id, n, name: MATERIALS[id].name },
      });
    });
  }

  return { carried, tools, goods, gear, parts };
}
