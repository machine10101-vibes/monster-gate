/**
 * The Game Menu (the settings button and T) and the Options window it opens.
 *
 * The Game Menu is a short list of actions: Options, Catalog, Keybindings, character select, log out
 * and back to the game. Options holds every setting, in two tabs (Game and Account) with a category
 * list down the left, a search box, a Defaults button per page and a Keybindings page where any
 * command can be given two keys. Wallet linking lives under Account → Wallet.
 */
import { QUALITIES } from '../engine/quality.js';
import { writeStrafeSetting, writeTabCamera } from '../engine/input.js';
import { CAMERA_MODES } from '../engine/cameraMode.js';
import {
  BIND_ACTIONS, RESERVED_CODES, assignKey, bindAction, cloneBindings, defaultBindings, keyLabel, unbindKey, writeBindings,
} from '../engine/keybinds.js';
import { applyWeaponCursor, setWeaponCursorEnabled, weaponCursorEnabled } from './weaponCursor.js';
import { BUILD_ID } from './buildId.js';
import { onWorldPlayClick, paintWorldModePill, paintWorldPlayButton } from '../net/worldPlay.js';
import { canCreateWorld } from '../admin/gate.js';
import { mountWalletSettings } from '../wallet/settings.js';
import { shortAddress } from '../wallet/klever.js';

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

function button(text, { id, className = 'mg-btn', onClick } = {}) {
  const b = el('button', className, text);
  b.type = 'button';
  if (id) b.id = id;
  if (onClick) b.onclick = onClick;
  return b;
}

const liveSearch = () => (typeof location !== 'undefined' ? location.search : '');

/* ------------------------------------------------------------------------------------------ */
/* Game Menu                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export function renderGameMenu(hud, game, body) {
  const list = el('nav', 'gm-list');
  list.setAttribute('aria-label', 'Game menu');
  const group = () => {
    const g = el('div', 'gm-group');
    list.appendChild(g);
    return g;
  };
  const open = (name, options) => {
    hud.openPanel(name, game, options);
    game.audio?.select?.();
  };
  const top = group();
  top.append(
    button('Options', { id: 'gm-options', className: 'gm-btn', onClick: () => open('options') }),
    button('Catalog', { id: 'gm-catalog', className: 'gm-btn', onClick: () => open('catalog') }),
    button('Help & Support', { id: 'gm-support', className: 'gm-btn', onClick: () => open('support') }),
  );
  if (game.wallet?.kind === 'email') {
    // Email accounts have a referral link: 5% of every Gate Pass a referred hunter buys.
    top.appendChild(button('Refer & Earn', { id: 'set-referral', className: 'gm-btn', onClick: () => open('referral') }));
  }
  if (canCreateWorld(game.staffRole)) {
    // Moderators only: the World Creator.
    top.appendChild(button('World Creator', { id: 'gm-world', className: 'gm-btn gm-staff', onClick: () => open('world') }));
  }
  const tools = group();
  tools.append(
    button('Keybindings', { id: 'gm-keybinds', className: 'gm-btn', onClick: () => open('options', { page: 'keybindings' }) }),
    button('Account & Wallet', { id: 'gm-account', className: 'gm-btn', onClick: () => open('options', { page: 'wallet' }) }),
    button('Fullscreen', { id: 'gm-fullscreen', className: 'gm-btn', onClick: () => game.toggleFullscreen?.() }),
  );
  const leave = group();
  if (game.returnToCharacterSelect) {
    leave.appendChild(button('Character Select', { id: 'set-character-select', className: 'gm-btn', onClick: () => game.returnToCharacterSelect() }));
  }
  if (game.wallet?.address || game.wallet?.kind === 'email') {
    leave.appendChild(button('Log Out', { id: 'set-out', className: 'gm-btn', onClick: () => game.signOut(false) }));
  }
  if (!leave.children.length) leave.remove();
  group().appendChild(button('Return to Game', { id: 'gm-return', className: 'gm-btn', onClick: () => hud.closePanel() }));
  body.appendChild(list);
  const who = el('p', 'gm-who');
  who.textContent = game.wallet?.kind === 'guest' || !game.wallet
    ? 'Playing as guest'
    : (game.wallet.email || shortAddress(game.wallet.address || ''));
  const build = el('span', 'gm-build', BUILD_ID);
  build.id = 'set-build';
  who.append(' · ', build);
  body.appendChild(who);
  list.querySelector('.gm-btn')?.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------------------------------ */
/* Controls used on the Options pages                                                          */
/* ------------------------------------------------------------------------------------------ */

function checkbox(id, checked, onChange) {
  const box = el('input', 'opt-check');
  box.type = 'checkbox';
  box.id = id;
  box.checked = !!checked;
  box.setAttribute('aria-pressed', checked ? 'true' : 'false');
  box.onchange = () => {
    box.setAttribute('aria-pressed', box.checked ? 'true' : 'false');
    onChange(box.checked);
  };
  return box;
}

function slider(id, value, onInput, format = (v) => `${Math.round(v)}%`) {
  const wrap = el('span', 'opt-slider');
  const range = el('input');
  range.type = 'range';
  range.id = id;
  range.min = '0';
  range.max = '100';
  range.step = '1';
  range.value = String(Math.round(value));
  const out = el('output', 'opt-slider-value', format(value));
  out.htmlFor = id;
  const paint = () => {
    out.textContent = format(Number(range.value));
    range.style.setProperty('--fill', `${range.value}%`);
  };
  range.oninput = () => {
    paint();
    onInput(Number(range.value));
  };
  paint();
  wrap.append(range, out);
  return wrap;
}

function choice(className, options, current, onPick) {
  const wrap = el('span', className);
  for (const o of options) {
    const b = button(o.label, { className: o.className || 'opt-choice' });
    b.dataset.value = o.id;
    if (o.data) Object.assign(b.dataset, o.data);
    b.classList.toggle('on', o.id === current);
    b.setAttribute('aria-pressed', o.id === current ? 'true' : 'false');
    b.onclick = () => {
      onPick(o.id);
      for (const n of wrap.children) {
        const on = n.dataset.value === o.id;
        n.classList.toggle('on', on);
        n.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    };
    wrap.appendChild(b);
  }
  return wrap;
}

/* ------------------------------------------------------------------------------------------ */
/* Pages                                                                                       */
/* ------------------------------------------------------------------------------------------ */

/**
 * Each page lists rows ({ label, control, note, indent }) or draws itself (`mount`). `defaults`
 * puts the page's settings back to how the game ships; pages without it show no Defaults button.
 */
const PAGES = [
  {
    tab: 'game', group: 'System', id: 'audio', title: 'Audio',
    rows: ({ game }) => [
      { label: 'Enable sound', control: checkbox('set-snd', game.audio.enabled, (on) => { game.audio.unlock?.(); game.audio.setEnabled(on); }) },
      { label: 'Master volume', control: slider('set-volume', game.audio.volume * 100, (v) => game.audio.setVolume(v / 100)) },
    ],
    defaults: ({ game }) => { game.audio.setEnabled(true); game.audio.setVolume(1); },
  },
  {
    tab: 'game', group: 'System', id: 'graphics', title: 'Graphics',
    rows: ({ game }) => [
      {
        label: 'Graphics quality',
        control: choice('gfx-switch', QUALITIES.map((q) => ({ id: q.id, label: q.label, className: 'gfx-opt', data: { q: q.id } })), game.quality.id, (id) => game.setQuality(id)),
      },
      { label: 'Fullscreen', control: button('Toggle', { id: 'set-fs', onClick: () => game.toggleFullscreen?.() }) },
    ],
    defaults: ({ game }) => game.setQuality('high'),
  },
  {
    tab: 'game', group: 'Gameplay', id: 'controls', title: 'Controls',
    rows: ({ game }) => [
      {
        label: 'Camera',
        note: game.input?.touch
          ? 'Free orbit: swipe to turn and tilt, pinch to zoom; zoom all the way in for first person.'
          : 'Free orbit: right-drag or middle-drag to turn and tilt, wheel to zoom; zoom all the way in for first person.',
        control: choice('gfx-switch set-camera', CAMERA_MODES.map((m) => ({ id: m.id, label: m.label, className: 'gfx-opt cam-opt' })), game.cameraMode || 'classic', (id) => game.setCameraMode?.(id)),
      },
      { label: 'Strafing', note: 'Move left and right without turning.', control: checkbox('set-strafe', game.input.strafe, (on) => { game.input.strafe = writeStrafeSetting(on); }) },
      { label: 'Tab camera rotation (R)', note: 'Tab turns the camera like R.', control: checkbox('set-tab-camera', game.input.tabCamera, (on) => { game.input.tabCamera = writeTabCamera(on); }) },
    ],
    defaults: ({ game }) => { game.setCameraMode?.('classic'); game.input.strafe = writeStrafeSetting(false); game.input.tabCamera = writeTabCamera(true); },
  },
  {
    tab: 'game', group: 'Gameplay', id: 'interface', title: 'Interface',
    rows: ({ game, hud }) => [
      { label: 'Lock skill hot buttons', note: 'Stops a long press from changing a skill bubble.', className: 'set-hotbar-controls', control: checkbox('set-skill-lock', hud.hotbarLocked, (on) => hud.setSkillHotbarLocked(game, on)) },
      { label: 'Lock item hotbar', note: 'Stops a long press from changing an item slot.', control: checkbox('set-item-hotbar-lock', hud.itemHotbarLocked, (on) => hud.setItemHotbarLocked(on)) },
      ...['A', 'B'].map(slot => {
        const control = el('span');
        control.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap';
        control.append(button('Save', { onClick: () => game.itemPreset(slot, true) }),
          button('Use', { onClick: () => game.itemPreset(slot, false) }));
        return { label: 'Item layout ' + slot, note: 'This hunter on this device', control };
      }),
      { label: 'Weapon cursor', note: 'The mouse pointer shows your weapon.', control: checkbox('set-wcur', weaponCursorEnabled(), (on) => { setWeaponCursorEnabled(on); applyWeaponCursor(game); }) },
    ],
    defaults: ({ game, hud }) => {
      hud.setSkillHotbarLocked(game, false);
      hud.setItemHotbarLocked(false);
      setWeaponCursorEnabled(true);
      applyWeaponCursor(game);
    },
  },
  {
    tab: 'game', group: 'Gameplay', id: 'world', title: 'World',
    rows: ({ game }) => {
      const sw = el('span', 'world-switch');
      // The game is online only: World 1 is the one world.
      const w1 = button('World 1', { id: 'set-world1' });
      sw.append(w1);
      paintWorldPlayButton(w1, { search: liveSearch(), short: true });
      w1.addEventListener('click', () => onWorldPlayClick({ search: liveSearch(), onNeedSignIn: () => game.openSocialSignIn?.() }));
      paintWorldModePill(document.getElementById('world-mode-pill'), { search: liveSearch() });
      return [
        { label: 'World', control: sw },
      ];
    },
  },
  { tab: 'game', group: 'Gameplay', id: 'keybindings', title: 'Keybindings', mount: mountKeybindings },
  {
    tab: 'game', group: 'Testing', id: 'debug', title: 'Debug', when: ({ game }) => game.debug && !game.mmo && !game.worldView,
    rows: ({ game }) => [
      { label: 'Debug session', control: el('b', '', 'DEBUG'), id: 'set-debug-flag' },
      { label: 'Spawn monster', control: button('Spawn', { id: 'set-spawn', onClick: () => game.debugSpawn?.() }) },
      { label: 'Spawn tanky monster', control: button('Spawn tank', { id: 'set-spawn-tank', onClick: () => game.debugSpawnTank?.() }) },
      {
        label: 'Auto-attack',
        control: checkbox('set-autoatk', game.debug?.autoAttack, (on) => game.setDebugAutoAttack?.(on)),
      },
    ],
  },
  {
    tab: 'account', group: 'Account', id: 'profile', title: 'Account',
    rows: ({ game }) => {
      const kind = game.wallet?.kind;
      const who = !game.wallet || kind === 'guest' ? 'Guest (saved on this device only)' : game.wallet.email || shortAddress(game.wallet.address || '');
      const cloud = el('b', '', game.cloudStatusText?.() || '');
      cloud.id = 'set-cloud';
      const rows = [
        { label: 'Signed in as', control: el('b', 'opt-value', who) },
        { label: 'Account save', control: cloud },
        { label: 'Import old saves', note: 'Bring in hunters saved by an older version of the game.', control: button('Open', { id: 'set-import-old', onClick: () => game.importOldSaves?.() }) },
      ];
      if (!game.wallet || kind === 'guest') {
        rows.splice(1, 0, { label: 'Sign in', note: 'Sign in with email to keep your hunters on your account.', control: button('Sign in', { id: 'set-sign-in', onClick: () => game.openSocialSignIn?.() }) });
      }
      return rows;
    },
  },
  { tab: 'account', group: 'Account', id: 'wallet', title: 'Wallet', mount: mountWallet },
  {
    tab: 'account', group: 'Account', id: 'session', title: 'Session',
    rows: ({ game }) => {
      const rows = [];
      if (game.returnToCharacterSelect) rows.push({ label: 'Character selection', note: 'Pick or create another hunter.', control: button('Open', { id: 'set-character-select', onClick: () => game.returnToCharacterSelect() }) });
      if (game.wallet?.address || game.wallet?.kind === 'email') rows.push({ label: 'Log out', note: game.wallet.email || shortAddress(game.wallet.address || ''), control: button('Log out', { id: 'set-out', onClick: () => game.signOut(false) }) });
      if (!rows.length) rows.push({ label: 'Playing as guest', control: el('b', 'opt-value', 'Not signed in') });
      return rows;
    },
  },
];

export const OPTION_PAGES = PAGES.map(({ tab, group, id, title }) => ({ tab, group, id, title }));

function mountWallet(page, { game }) {
  const kind = game.wallet?.kind;
  if (kind === 'email') {
    mountWalletSettings(page, game);
    return;
  }
  const card = el('div', 'opt-note-card');
  if (game.wallet?.address && kind !== 'guest' && !String(game.wallet.address).startsWith('guest')) {
    card.append(
      el('p', '', `Signed in with Klever wallet ${shortAddress(game.wallet.address)}.`),
      el('p', 'opt-muted', 'To link this wallet to an email account, sign in with email, then connect the wallet here.'),
    );
  } else {
    card.append(
      el('p', '', 'Sign in with email to connect a Klever wallet to your account.'),
      el('p', 'opt-muted', 'One wallet per account. Your hunters and progress stay on the account.'),
      button('Sign in', { id: 'set-wallet-sign-in', onClick: () => game.openSocialSignIn?.() }),
    );
  }
  page.appendChild(card);
}

/* ------------------------------------------------------------------------------------------ */
/* Keybindings                                                                                 */
/* ------------------------------------------------------------------------------------------ */

function mountKeybindings(page, ctx) {
  const { game, hud, state } = ctx;
  // Changes stay in a draft until Okay, like the reference: Cancel or closing the window drops them.
  state.keyDraft ??= cloneBindings(game.input.binds.binds);
  const draft = state.keyDraft;
  let selected = state.keySelected || null; // { id, slot }
  let capturing = false;

  if (game.input?.touch) page.appendChild(el('p', 'opt-muted kb-touch', 'Keybindings apply to a keyboard.'));
  const table = el('div', 'kb-table');
  table.setAttribute('role', 'grid');
  const head = el('div', 'kb-row kb-head');
  head.append(el('span', '', 'Command'), el('span', '', 'Key 1'), el('span', '', 'Key 2'));
  table.appendChild(head);
  const status = el('p', 'kb-status');
  status.setAttribute('role', 'status');
  const cells = new Map();
  let group = '';
  for (const action of BIND_ACTIONS) {
    if (action.group !== group) {
      group = action.group;
      table.appendChild(el('div', 'kb-group', group));
    }
    const row = el('div', 'kb-row');
    row.appendChild(el('span', 'kb-label', action.label));
    for (const slot of [0, 1]) {
      const cell = button('', { className: 'kb-key' });
      cell.dataset.id = action.id;
      cell.dataset.slot = String(slot);
      cell.onclick = () => startCapture(action.id, slot);
      cells.set(`${action.id}:${slot}`, cell);
      row.appendChild(cell);
    }
    table.appendChild(row);
  }
  const paint = () => {
    for (const [key, cell] of cells) {
      const [id, slot] = key.split(':');
      const code = draft[id]?.[Number(slot)];
      const on = selected && selected.id === id && selected.slot === Number(slot);
      cell.textContent = on && capturing ? 'Press a key…' : code ? keyLabel(code) : 'Not Bound';
      cell.classList.toggle('unbound', !code);
      cell.classList.toggle('on', !!on);
    }
    unbind.disabled = !selected || !draft[selected.id]?.[selected.slot];
  };

  const onKey = (e) => {
    if (!capturing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      capturing = false;
      status.textContent = 'Cancelled.';
      paint();
      return;
    }
    if (RESERVED_CODES.has(e.code)) {
      status.textContent = `${keyLabel(e.code)} cannot be bound.`;
      return;
    }
    const lost = assignKey(draft, selected.id, selected.slot, e.code);
    capturing = false;
    status.textContent = lost.length
      ? `${keyLabel(e.code)} bound. It was taken from ${lost.map((l) => bindAction(l.id)?.label).join(', ')}.`
      : 'Key bound successfully.';
    status.classList.toggle('warn', lost.length > 0);
    paint();
  };
  // Captures before the game's own key handler, so the key being bound does nothing else.
  window.addEventListener('keydown', onKey, true);
  ctx.addCleanup(() => window.removeEventListener('keydown', onKey, true));

  function startCapture(id, slot) {
    selected = { id, slot };
    state.keySelected = selected;
    capturing = true;
    status.classList.remove('warn');
    status.textContent = `Press a key for ${bindAction(id)?.label} (Key ${slot + 1}). Esc cancels.`;
    paint();
  }

  const foot = el('div', 'kb-foot');
  const reset = button('Reset to Default', {
    id: 'kb-reset',
    className: 'mg-btn quiet',
    onClick: () => {
      state.keyDraft = defaultBindings();
      ctx.redraw();
      ctx.status('Default keys restored. Press Okay to keep them.');
    },
  });
  const unbind = button('Unbind Key', {
    id: 'kb-unbind',
    className: 'mg-btn quiet',
    onClick: () => {
      if (!selected) return;
      unbindKey(draft, selected.id, selected.slot);
      capturing = false;
      status.textContent = 'Key unbound.';
      paint();
    },
  });
  const okay = button('Okay', {
    id: 'kb-okay',
    onClick: () => {
      writeBindings(draft);
      game.input.setBindings(cloneBindings(draft));
      hud.paintKeyLabels?.(game);
      state.keyDraft = null;
      state.keySelected = null;
      hud.toast?.('Keybindings saved.', 1600);
      ctx.redraw();
    },
  });
  const cancel = button('Cancel', {
    id: 'kb-cancel',
    className: 'mg-btn quiet',
    onClick: () => {
      state.keyDraft = null;
      state.keySelected = null;
      ctx.redraw();
      ctx.status('Changes discarded.');
    },
  });
  foot.append(status, reset, unbind, el('span', 'kb-gap'), okay, cancel);
  page.append(table, foot);
  if (ctx.pendingStatus) {
    status.textContent = ctx.pendingStatus;
    ctx.pendingStatus = '';
  }
  paint();
}

/* ------------------------------------------------------------------------------------------ */
/* The Options window                                                                          */
/* ------------------------------------------------------------------------------------------ */

const OPTION_STATE = { tab: 'game', page: 'audio', query: '', keyDraft: null, keySelected: null };

function visiblePages(ctx) {
  return PAGES.filter((p) => !p.when || p.when(ctx));
}

function rowElement(row) {
  const r = el('div', 'panel-row opt-row' + (row.className ? ' ' + row.className : ''));
  const label = el('span', 'opt-label');
  const name = el('span', 'opt-name', row.label);
  label.appendChild(name);
  if (row.note) label.appendChild(el('small', 'opt-help', row.note));
  if (row.control?.id && row.control.tagName === 'INPUT') {
    const l = el('label', 'opt-name', row.label);
    l.htmlFor = row.control.id;
    label.replaceChild(l, name);
  }
  if (row.id && row.control) row.control.id = row.id;
  r.append(label, row.control || el('span'));
  return r;
}

export function renderOptions(hud, game, body, options = {}) {
  const state = OPTION_STATE;
  if (options.page) {
    const p = PAGES.find((x) => x.id === options.page);
    if (p) {
      state.page = p.id;
      state.tab = p.tab;
    }
  }
  // Each time the window opens: no search, and unsaved key changes from last time are dropped.
  state.query = '';
  state.keyDraft = null;
  state.keySelected = null;
  const cleanups = [];
  const ctx = {
    game,
    hud,
    state,
    pendingStatus: '',
    addCleanup: (fn) => cleanups.push(fn),
    redraw: () => draw(),
    status: (text) => {
      ctx.pendingStatus = text;
      draw();
    },
  };
  const runCleanups = () => {
    while (cleanups.length) cleanups.pop()();
  };
  hud.cleanup = runCleanups;

  const root = el('div', 'opt-window');
  body.appendChild(root);

  function draw() {
    runCleanups();
    hud.cleanup = runCleanups;
    root.replaceChildren();
    const pages = visiblePages(ctx);
    if (!pages.some((p) => p.id === state.page && p.tab === state.tab)) {
      state.page = pages.find((p) => p.tab === state.tab)?.id || pages[0].id;
    }

    // Top bar: tabs and search.
    const top = el('div', 'opt-top');
    const tabs = el('div', 'opt-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of [['game', 'Game'], ['account', 'Account']]) {
      const t = button(label, { className: 'mg-tab opt-tab' + (state.tab === id ? ' on' : '') });
      t.id = 'opt-tab-' + id;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', state.tab === id ? 'true' : 'false');
      t.onclick = () => {
        state.tab = id;
        state.query = '';
        state.page = pages.find((p) => p.tab === id)?.id;
        draw();
      };
      tabs.appendChild(t);
    }
    const search = el('input', 'opt-search');
    search.type = 'search';
    search.id = 'opt-search';
    search.placeholder = 'Search';
    search.setAttribute('aria-label', 'Search options');
    search.value = state.query;
    search.oninput = () => {
      state.query = search.value;
      paintMain();
      search.focus();
    };
    top.append(tabs, search);
    root.appendChild(top);

    const main = el('div', 'opt-main');
    root.appendChild(main);
    const nav = el('nav', 'opt-nav');
    nav.setAttribute('aria-label', 'Option categories');
    let group = '';
    for (const p of pages.filter((x) => x.tab === state.tab)) {
      if (p.group !== group) {
        group = p.group;
        nav.appendChild(el('h4', 'opt-group', group));
      }
      const item = button(p.title, { className: 'opt-item' + (p.id === state.page && !state.query ? ' on' : '') });
      item.id = 'opt-page-' + p.id;
      item.onclick = () => {
        state.page = p.id;
        state.query = '';
        draw();
      };
      nav.appendChild(item);
    }
    const pageEl = el('section', 'opt-page');
    main.append(nav, pageEl);

    function paintMain() {
      runCleanups();
      hud.cleanup = runCleanups;
      pageEl.replaceChildren();
      nav.querySelectorAll('.opt-item').forEach((n) => n.classList.toggle('on', !state.query && n.id === 'opt-page-' + state.page));
      const q = state.query.trim().toLowerCase();
      if (q) {
        // Search across every page of both tabs: matching settings, grouped by page.
        let found = 0;
        for (const p of pages) {
          const matches = [];
          if (p.rows) for (const row of p.rows(ctx)) if (`${row.label} ${row.note || ''}`.toLowerCase().includes(q)) matches.push(row);
          if (p.id === 'keybindings') {
            for (const a of BIND_ACTIONS) {
              if (a.label.toLowerCase().includes(q)) {
                const keys = (game.input.binds.binds[a.id] || []).filter(Boolean).map(keyLabel).join(', ') || 'Not Bound';
                matches.push({ label: a.label, control: button(keys, { className: 'kb-key', onClick: () => { state.page = 'keybindings'; state.tab = 'game'; state.query = ''; draw(); } }) });
              }
            }
          }
          if (!matches.length && !p.title.toLowerCase().includes(q)) continue;
          const head = el('header', 'opt-head');
          const h = button(p.title, { className: 'opt-result-title', onClick: () => { state.page = p.id; state.tab = p.tab; state.query = ''; draw(); } });
          head.appendChild(h);
          pageEl.appendChild(head);
          for (const row of matches) pageEl.appendChild(rowElement(row));
          found += matches.length || 1;
        }
        if (!found) pageEl.appendChild(el('p', 'opt-muted', `Nothing matches “${state.query}”.`));
        return;
      }
      const p = pages.find((x) => x.id === state.page);
      const head = el('header', 'opt-head');
      const h = el('h3', 'opt-title', p.title);
      head.appendChild(h);
      if (p.defaults) {
        head.appendChild(button('Defaults', {
          id: 'opt-defaults',
          className: 'mg-btn opt-defaults',
          onClick: () => {
            p.defaults(ctx);
            paintMain();
            hud.toast?.(`${p.title} set to defaults.`, 1400);
          },
        }));
      }
      pageEl.appendChild(head);
      const content = el('div', 'opt-content');
      pageEl.appendChild(content);
      if (p.mount) p.mount(content, ctx);
      else for (const row of p.rows(ctx)) content.appendChild(rowElement(row));
    }
    paintMain();

    const foot = el('div', 'opt-foot');
    foot.appendChild(button('Game Menu', { id: 'opt-back', className: 'mg-btn quiet', onClick: () => hud.openPanel('settings', game) }));
    foot.appendChild(el('span', 'kb-gap'));
    foot.appendChild(button('Close', { id: 'opt-close', onClick: () => hud.closePanel() }));
    root.appendChild(foot);
  }
  draw();
}
