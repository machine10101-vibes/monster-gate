import { MOUNTS, mountFacts } from '../data/mounts.js';
import { boundLine } from '../data/market.js';
import { GEAR, MATERIAL_ORDER, MATERIALS, SLOT_LABEL, isMountGear, isToolGear, setById } from '../data/catalog.js';
import { buryXp } from '../data/skillXp.js';
import { STYLE_LABEL } from '../data/skills.js';
import { iconCanvas } from './icons.js';
import { FISH, GOODS, GOODS_ORDER, SHAFT_FROM_LOG, SHAFTS_PER_LOG, burnChance, cookLevel } from '../data/gathering.js';
import { bagTools, carriedKit } from '../systems/bagKit.js';
import { BAG_SLOTS } from '../systems/progress.js';
import { scaleHeal } from '../data/healing.js';
import { BAG_HOLD_MS, bagHoldChoices } from '../systems/bagDrop.js';
import { splitStacks, stackMaxOf } from '../systems/stacks.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { bindItemTip, gearTip, hideItemTip, itemTipOpen, plainTip, showItemTip, tipCard } from './itemTip.js';
import { pressHeld, watchBag } from './liveBag.js';
import { disenchantText, disenchantXp, gearLevel } from '../data/disenchant.js';
import { UPGRADE_CRIT, UPGRADE_EVADE, upgradedName } from '../data/preciousMetals.js';
import { boneOf } from '../data/bones.js';

const tipOf = (it, game) => (it.gear ? gearTip(it.gear, game.progress) : plainTip(it));

let askEl = null;
/** Brings the open item menu up to date with the bag: null when no menu is open. */
let askSync = null;
const pending = [];

function clearPending() {
  for (const id of pending) clearTimeout(id);
  pending.length = 0;
}

function closeBagAsk() {
  hideItemTip();
  askEl?.remove();
  askEl = null;
  askSync = null;
  clearPending();
}

const TABS = [
  ['bag', 'Bag'],
  ['tools', 'Tools'],
  ['goods', 'Gathered'],
  ['gear', 'Gear'],
  ['parts', 'Parts'],
];

/**
 * Goods, parts, and gear share one bag. Empty cells keep all 40 slots on screen. Worn gear is on the hunter, not
 * in the bag: it takes no slot and is listed in the Gear tab.
 */
export function slotList(groups) {
  const cells = [...groups.goods, ...groups.parts, ...groups.gear.filter((it) => !it?.worn), ...groups.carried];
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

/** The hunter's bag. The Bag tab is 40 slots; hovering an item shows its card, clicking it opens its actions. */
export function mountBag(body, game, options = {}) {
  const { assignSlot, onAssign } = options;
  let tab = 'bag';
  let sel = null;
  const query = '';
  let sort = 'default';
  let detailOnly = false;
  let live = null;

  /** `fresh`: the bag changed under an open window, so only what changed is swapped and the item menu stays open. */
  const paint = (fresh = false) => {
    fresh = fresh === true;
    const tipKey = fresh && !askEl && itemTipOpen() ? body.querySelector('.bag-cell:hover, .bag-cell:focus-visible')?.dataset.itemKey : null;
    const focused = fresh && body.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused?.dataset.itemKey;
    const focusTab = focused?.dataset.bagTab;
    if (fresh) hideItemTip();
    else closeBagAsk();
    live?.drawn();
    const groups = collect(game);
    groups.bag = slotList(groups);
    const list = filterBagItems(groups[tab], query, sort);
    const filled = list.filter(Boolean);
    if (!filled.some((it) => it.key === sel)) sel = filled[0]?.key || null;
    const previousGrid = detailOnly ? body.querySelector('.bag > .bag-stage > .bag-grid') : null;
    const previousScroll = body.scrollTop;
    detailOnly = false;
    const oldRoot = fresh ? body.querySelector(':scope > .bag') : null;
    if (!oldRoot) body.innerHTML = '';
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
    const over = game.progress.bagSlotsUsed() - BAG_SLOTS;
    if (over > 0) {
      // An airdrop from the guild master lands even in a full bag; the bag stays 40 slots and fills again as room is made.
      const note = document.createElement('p');
      note.className = 'bag-over';
      note.setAttribute('role', 'status');
      note.textContent = `${over} slot${over === 1 ? '' : 's'} over the bag's ${BAG_SLOTS}. Nothing is lost: put items away or use them to pick up anything new.`;
      root.appendChild(note);
    }
    const hint = document.createElement('p');
    hint.className = 'bag-hint' + (assignSlot == null ? '' : ' assign');
    hint.textContent = assignSlot == null ? 'Click an item to use, equip or drop it. Hover over it to read its details.' : `Choose an item to place in hotbar slot ${assignSlot + 1}.`;
    root.appendChild(hint);

    const tabs = document.createElement('div');
    tabs.className = 'bag-tabs';
    for (const [id, label] of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bag-tab' + (id === tab ? ' on' : '');
      b.dataset.bagTab = id;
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
    controls.append(order);
    root.appendChild(controls);

    const stage = document.createElement('div');
    stage.className = 'bag-stage solo';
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
      bindItemTip(b, () => tipOf(it, game));
      b.dataset.itemKey = it.key;
      b.setAttribute('aria-label', it.name + (it.badge ? `, ${it.badge}` : ''));
      b.setAttribute('aria-pressed', String(it.key === sel));
      if (it.badge) {
        const i = document.createElement('i');
        i.className = it.worn ? 'bag-worn' : 'bag-n';
        i.textContent = it.badge;
        b.appendChild(i);
      }
      const assignable = onAssign && assignSlot != null && (it.item || it.drop || it.key);
      const menu = () => {
        sel = it.key;
        for (const cell of grid.querySelectorAll('[data-item-key]')) cell.classList.toggle('sel', cell.dataset.itemKey === sel);
        openBagMenu(b, it, game, paint);
      };
      bindBagHold(b, {
        // A click places the item when a hotbar slot is waiting for one; otherwise it opens the item's actions.
        onSelect: () => {
          if (assignable) onAssign(it.item || { id: it.drop?.id || it.key, name: it.name, icon: it.drop?.id || 'tome', kind: 'none', bagRef: it.drop || { k: 'tool', id: it.key } }, it.slotIndex);
          else menu();
        },
        onMenu: menu,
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

    root.appendChild(stage);
    if (oldRoot) {
      // The sort menu may be open, so its row stays where it is and everything around it is swapped.
      const kept = oldRoot.querySelector(':scope > .bag-controls');
      for (const el of [...oldRoot.children]) if (el !== kept) el.remove();
      let above = true;
      for (const el of [...root.children]) {
        if (el === controls) above = false;
        else if (above) kept.before(el);
        else oldRoot.append(el);
      }
    } else body.appendChild(root);
    if (body.scrollTop !== previousScroll) body.scrollTop = previousScroll;
    flushThumbs(previousGrid ? 4 : 240);
    if (!fresh) return;
    const cellOf = (key) => [...grid.querySelectorAll('[data-item-key]')].find((el) => el.dataset.itemKey === key);
    if (focusKey) cellOf(focusKey)?.focus({ preventScroll: true });
    if (focusTab) tabs.querySelector(`[data-bag-tab="${focusTab}"]`)?.focus({ preventScroll: true });
    const under = tipKey && cellOf(tipKey);
    if (under) showItemTip(under, tipOf(filled.find((it) => it.key === tipKey), game));
    askSync?.(filled);
  };

  paint();
  live = watchBag(game, () => paint(true));
  return () => {
    live.stop();
    closeBagAsk();
  };
}

/**
 * Right-click > Disenchant on a piece of gear: it asks once (the piece is destroyed), then the hunter kneels and
 * breaks it down behind the action bar (Game.disenchantPiece). Worn gear shows the button greyed with the reason.
 */
function disenchantAction(g, game) {
  const pr = game.progress;
  if (!pr?.disenchantBlock || typeof game.disenchantPiece !== 'function') return null;
  const block = pr.disenchantBlock(g.id);
  if (block && block !== 'Take it off first.') return null;
  const lv = gearLevel(g);
  return {
    label: 'Disenchant',
    disabled: block || '',
    confirm: `Destroy ${g.name}`,
    confirmHint: `Level ${lv} gear. Disenchanting destroys it${pr.enchantOf?.(g.id) ? ' and its enchantment' : ''} for ${disenchantText(lv)}, and ${disenchantXp(lv)} Enchanting XP.`,
    run: () => {
      if (game.disenchantPiece(g.id)) game.hud.closePanel?.();
    },
  };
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

const usesOf = (item) => (item.actions || (item.action ? [{ label: item.action, run: item.run }] : [])).filter((a) => a && a.label && a.run);

function openBagMenu(anchor, item, game, paint, immediate = false) {
  let { drop } = bagHoldChoices(item);
  const uses = usesOf(item);
  const use = uses[0] || null;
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

  // The item's card heads the menu, so touch players read the same thing a mouse hover shows.
  let title = tipCard(tipOf(item, game));
  const hint = document.createElement('p');
  hint.textContent = drop && use ? 'Use it, or drop it on the ground.' : drop ? 'Drop it on the ground?' : use ? `${use.label} this?` : '';

  const row = document.createElement('div');
  row.className = 'stash-ask-row bag-ask-row';
  for (const act of uses) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = act.label;
    if (act.disabled) {
      b.disabled = true;
      b.title = act.disabled;
      b.textContent = `${act.label} (${act.disabled.replace(/\.$/, '').toLowerCase()})`;
    }
    let asked = false;
    b.onclick = () => {
      if (act.disabled) return;
      // A destructive choice asks once: the button turns into the confirm, and the hint says what it gives.
      if (act.confirm && !asked) {
        asked = true;
        b.textContent = act.confirm;
        b.classList.add('bag-ask-confirm');
        if (act.confirmHint) hint.textContent = act.confirmHint;
        return;
      }
      const run = usesOf(item).find((a) => a.label === act.label)?.run || act.run;
      closeBagAsk();
      run(paint);
    };
    row.appendChild(b);
  }
  const most = () => Math.max(1, Math.floor(Number(drop?.n) || 1));
  let amount = null;
  if (drop) {
    const max = most();
    amount = document.createElement('input');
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
          if (game.dropBagItem({ ...drop, n: Math.min(preset, most()) })) paint();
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
      const n = Math.max(1, Math.min(most(), Math.floor(Number(amount.value) || 1)));
      if (game.dropBagItem({ ...drop, n })) paint();
    };
    row.appendChild(b);
  }
  card.append(x, title, hint, row);
  back.appendChild(card);
  document.body.appendChild(back);
  askEl = back;
  // The bag changed while the menu is open: its card and amounts follow the stack, and it closes with the last of it.
  const labels = uses.map((a) => `${a.label}|${a.disabled || ''}`).join();
  askSync = (items) => {
    const now = items.find((it) => it.key === item.key);
    if (!now || usesOf(now).map((a) => `${a.label}|${a.disabled || ''}`).join() !== labels) {
      closeBagAsk();
      return;
    }
    const whole = amount && Number(amount.value) === most();
    item = now;
    drop = bagHoldChoices(now).drop;
    const card2 = tipCard(tipOf(now, game));
    title.replaceWith(card2);
    title = card2;
    if (amount) {
      amount.max = String(most());
      if (whole || Number(amount.value) > most()) amount.value = String(most());
    }
  };
  // A press-and-hold opens the menu while the finger is still down; its buttons wait for that release so the same
  // touch cannot pick one. A right-click (or a tap) opens it with no button held, so it is live at once: on Windows
  // the context menu comes after the mouse is released, and a menu waiting for a release swallowed the first click.
  const held = !immediate && pressHeld();
  card.style.pointerEvents = held ? 'none' : '';
  const arm = () => {
    if (askEl !== back) return;
    card.style.pointerEvents = '';
    window.removeEventListener('pointerup', arm, true);
    window.removeEventListener('pointercancel', arm, true);
  };
  if (held) {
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
  // A silver or gold upgrade shows with what it adds.
  const up = progress.upgradeOf?.(g.id) || 0;
  if (g.type === 'weapon') {
    const rows = g.stats.map(([k, v]) => [k, String(v)]);
    if (up) rows.push(['Upgrade', `+${up} (+${(up * UPGRADE_CRIT * 100).toFixed(1)}% crit)`]);
    return { rows, note: null };
  }
  if (g.mount) return { rows: [['Slot', SLOT_LABEL[g.slot]], ...mountFacts(g.mount)], note: [boundLine('gear', g.id), 'A mount is never sold or dropped.'].filter(Boolean).join(' ') };
  const rows = [
    ['Slot', SLOT_LABEL[g.slot] || g.slot],
    ['Defense', '+' + (g.def || 0)],
  ];
  if (up) rows.push(['Upgrade', `+${up} (+${Math.round(up * UPGRADE_EVADE * 100)}% evade)`]);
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
  const carried = [];
  carriedKit(game.baseItems || game.items).forEach(({ item: it, index: i }) => {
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

  const TOOL_INFO = {
    tome: { sub: 'Opens a path back to Oakhollow.', action: 'Open', run: () => game.openTome() },
    ...Object.fromEntries(bagTools(game).filter((t) => t.gear).map((t) => [t.id, {
      sub: `${t.gear.wtype === 'pickaxe' ? 'Mining' : 'Woodcutting'} tool. ${t.gear.item?.desc || t.gear.desc || ''}`.trim(),
      action: null,
      run: null,
    }])),
    knife: {
      sub: 'Shaves a log into 15 shafts of that wood. A feather and an arrowhead fletch each shaft in the Fletching menu.',
      action: 'Carve',
      run: () => game.openCarve(),
    },
  };
  const tools = bagTools(game).map((t) => {
    const info = TOOL_INFO[t.id] || {
      sub: t.id === 'tinderbox' ? 'Light a log from Gathered.' : t.tool.desc,
      action: t.id === 'tinderbox' ? 'Light logs' : null,
      run: () => {
        if (game.lightLog()) game.hud.closePanel();
      },
    };
    return {
      key: t.id === 'tome' ? 'tome' : t.id === 'knife' ? 'tkife' : 't' + t.id,
      name: t.name,
      sub: info.sub,
      canvas: t.icon
        ? () => {
          const c = document.createElement('canvas');
          c.width = 96;
          c.height = 96;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(iconCanvas(t.icon), 16, 16, 64, 64);
          return c;
        }
        : t.gear ? () => renderThumb({ kind: 'weapon', id: t.id }, 96) : () => renderThumb({ kind: 'held', id: t.held }, 96),
      action: info.action,
      run: info.run,
    };
  });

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
      const maxHp = game.player?.maxHp;
      const needs = cookLevel(fish) > game.progress.level('cooking') ? ` Cooking it needs Cooking level ${cookLevel(fish)}.` : '';
      sub = `Eat for ${scaleHeal(g.heal, maxHp)} health. Cook on a fire for ${scaleHeal(cooked.heal, maxHp)} health, with a ${burn}% chance to burn.${needs} You have ${total}.`;
      actions = [
        { label: 'Eat', run: (paint) => { if (game.eatGood(id)) paint(); } },
        { label: 'Cook', run: (paint) => { if (game.cookFish(id)) game.hud.closePanel(); else paint(); } },
      ];
    } else if (g.mount) {
      // A mount whistle: blowing it spends it and puts the mount it calls in the hunter's gear.
      sub = game.progress.ownsMount(g.mount) ? `You have the ${MOUNTS[g.mount].name} already. This whistle can go to another hunter.` : g.desc;
      if (!game.progress.ownsMount(g.mount)) {
        action = 'Blow whistle';
        run = (paint) => {
          if (game.blowMountWhistle(id)) paint();
        };
      }
    } else if (g.bury) {
      sub = `Bury bones to train Spirit: ${buryXp(game.progress?.level?.('spirit'))} experience each at your Spirit level. You have ${total}.`;
      actions = [
        { label: 'Bury', run: (paint) => { game.buryBones(1, () => { if (game.hud.panelId === 'bag') paint(); }); } },
        { label: 'Bury all', run: (paint) => { game.buryBones(total, () => { if (game.hud.panelId === 'bag') paint(); }); } },
      ];
    } else if (g.heal) {
      sub = `${g.drink ? 'Drink' : 'Eat'} to restore ${scaleHeal(g.heal, game.player?.maxHp)} health. You have ${total}.`;
      action = g.drink ? 'Drink' : 'Eat';
      run = (paint) => { if (game.eatGood(id)) paint(); };
    } else if (g.burnt) {
      sub = `${g.desc} You have ${total}.`;
    } else if (g.kind === 'bar' || g.kind === 'plate' || g.kind === 'part' || g.kind === 'arrow' || g.kind === 'essence') {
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
          run: () => {
            // All shaft carving uses the timed Carving Knife queue.
            game.openCarve();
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

  const gear = GEAR.filter((g) => game.progress.crafted(g.id) && !game.progress.storedGear(g.id) && !isToolGear(g)).map((g) => {
    const worn = game.progress.worn(g.id);
    const sheet = pieceStats(g, game.progress);
    return {
      key: 'w' + g.id,
      gear: g,
      item: g.type === 'weapon' ? { ...g.item } : null,
      name: upgradedName(g.name, game.progress.upgradeOf?.(g.id)),
      sub: g.mount
        ? (worn ? 'In your Mount slot: the Mount key calls this one. Worn gear takes no bag slot.' : 'In the bag. Equip it to ride it.')
        : worn ? 'Equipped. Worn gear takes no bag slot.' : 'In the bag.',
      badge: worn ? 'Worn' : null,
      worn,
      stats: sheet.rows,
      setNote: sheet.note,
      canvas: () => renderThumb({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, 96),
      drop: { k: 'gear', id: g.id, n: 1, name: g.name },
      // A mount cannot be dropped: the hold menu offers no Drop for it.
      keep: isMountGear(g),
      actions: [
        {
          label: worn ? 'Unequip' : 'Equip',
          run: (paint) => {
            game.wearPiece(g.id);
            paint();
          },
        },
        disenchantAction(g, game),
      ].filter(Boolean),
    };
  });

  const parts = [];
  for (const id of MATERIAL_ORDER) {
    const total = game.progress.count(id);
    if (!total) continue;
    // Bone parts (Pirate Bones, Rex Bone, Grave Bone) are forge materials that can also be buried for Spirit.
    const bone = boneOf(id);
    const actions = bone ? [
      { label: 'Bury', run: (paint) => { game.buryBones(1, () => { if (game.hud.panelId === 'bag') paint(); }, id); } },
      { label: 'Bury all', run: (paint) => { game.buryBones(total, () => { if (game.hud.panelId === 'bag') paint(); }, id); } },
    ] : null;
    const sub = bone
      ? `${MATERIALS[id].desc} Bury for ${buryXp(game.progress?.level?.('spirit'), bone.xp)} Spirit experience each at your Spirit level, or keep for the forge. You have ${total}.`
      : `${MATERIALS[id].desc} You have ${total}.`;
    splitStacks(total).forEach((n, i) => {
      parts.push({
        key: 'p' + id + ':' + i,
        name: MATERIALS[id].name,
        sub,
        badge: String(n),
        n,
        canvas: () => renderThumb({ kind: 'material', id }, 96),
        actions,
        drop: { k: 'part', id, n, name: MATERIALS[id].name },
      });
    });
  }

  return { carried, tools, goods, gear, parts };
}

