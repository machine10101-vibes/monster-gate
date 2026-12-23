import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '../ui/theme.css';
import '../ui/skin.css';
import '../ui/glass.css';
import './admin.css';
import { checkDevice, clearAccount, consumeLedgerHandoff, readAccount, signInAccount } from '../wallet/account.js';
import { adminHref, gameHref, isAdminAccount } from './gate.js';
import { clearSession } from '../wallet/klever.js';
import { clearCloudToken } from '../wallet/cloud.js';
import { clearRotationRecovery } from '../engine/rotationRecovery.js';
import { changeStaff, issuePassCode, loadLedger, loadPassCodes, loadSubscriptions, markReferralPaid } from './api.js';
import { readSnapshot, refreshQueue } from './snapshot.js';
import { present } from '../../supabase/functions/_shared/ledger.js';
import { DEFAULT_LIMIT, LIMITS, chipsHtml, drawerHtml, leadIndex, recordPage, stageHtml, toolsNote, windowsHtml } from './view.js';
import { bindFolds } from './fold.js';
import { decorateAllFrames } from '../ui/theme.js';
import { watchBuild } from './buildWatch.js';

if (typeof document !== 'undefined') document.documentElement.classList.add('ledger');

const TABS = ['ledger', 'hunters', 'coffers', 'bestiary', 'paths', 'passes', 'accounts', 'subscriptions', 'balance', 'skills', 'spawns', 'portals', 'instances', 'traffic', 'content'];
const WINDOWS = ['all', '1', '7', '30'];
const initial = {
  tab: 'ledger',
  query: '',
  dayField: 'updated',
  recordDay: null,
  previewMonster: '',
  window: 'all',
  classId: '',
  creature: '',
  band: '',
  pathId: '',
  realm: '',
  bucket: '',
  sort: 'updated',
  dir: 'desc',
  limit: DEFAULT_LIMIT,
  page: 0,
  access: '',
  selected: '',
  char: 0,
  hold: false,
  ledger: null,
  role: '',
  canPromote: false,
  passCodes: [],
  subscriptions: null,
  subscriptionsError: '',
  newPassCode: '',
  passCodeBusy: false,
  balanceFocus: '',
};

const state = { ...initial };
const restricted = ['passes', 'subscriptions', 'balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'];
const recordTabs = ['ledger', 'hunters', 'accounts', 'paths', 'bestiary', 'coffers'];
let session = null;
let checkBuild;
let timer = 0;
let seatTimer = 0;
let refreshing = false;
let lastStage = { html: '', node: null };

const $ = (id) => document.getElementById(id);

// Both layouts share the same page order, permissions and keyboard destinations.
function syncNavigation() {
  const picker = $('page-pick');
  const update = picker.dataset.role !== state.role;
  if (update) {
    picker.dataset.role = state.role;
    picker.replaceChildren();
  }
  let group;
  for (const item of $('rail').children) {
    if (!item.dataset.tab) {
      if (!update) continue;
      group = document.createElement('optgroup');
      group.label = item.textContent;
      continue;
    }
    const tab = item.dataset.tab;
    item.hidden = !state.canPromote && restricted.includes(tab);
    item.classList.toggle('on', tab === state.tab);
    if (tab === state.tab) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
    if (!item.hidden && update) {
      if (!group.parentNode) picker.append(group);
      group.append(new Option(item.children[1].textContent, tab));
    }
  }
  picker.value = state.tab;
  $('q').parentElement.hidden = !recordTabs.includes(state.tab);
}

function checkEditor() {
  const editor = $('stage').querySelector('[data-editor-version]');
  const newer = editor && state.balance?.version > Number(editor.dataset.editorVersion);
  $('editor-update').classList.toggle('hidden', !newer);
}

function model() {
  return present(state.ledger, state);
}

function syncStatus() {
  const stamp = state.ledger?.at;
  const time = stamp ? new Date(stamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' }) : '';
  const issue = state.warning || state.refreshError || state.passCodesError || state.subscriptionsError || state.ledger?.skillsCurrent === false;
  const sync = $('sync');
  sync.dataset.state = issue ? 'warn' : state.hold ? 'held' : refreshing ? 'busy' : 'ok';
  const status = refreshing ? 'Updating' : state.refreshError ? 'Update failed' : issue ? 'Partial data' : state.hold ? 'Paused' : 'Auto · 30s';
  sync.textContent = status + (time ? ' · Accounts ' + time : ' · No snapshot yet');
  $('refresh').disabled = refreshing;
}

let listKey = '';
let shownRecord = '';
const narrowDrawer = matchMedia('(max-width: 1200px)');

function syncDrawerMode() {
  const modal = !!shownRecord && narrowDrawer.matches;
  for (const node of document.querySelectorAll('.sidebar, .main-column > :not(.work), #stage')) node.inert = modal;
  const drawer = $('drawer');
  if (modal) {
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Hunter details');
  } else {
    drawer.removeAttribute('role');
    drawer.removeAttribute('aria-modal');
    drawer.removeAttribute('aria-label');
  }
}
narrowDrawer.addEventListener('change', syncDrawerMode);

function drawRecord(view) {
  const drawer = $('drawer');
  const id = view?.selected?.id || '';
  if (!id && !shownRecord) return;
  const same = id === shownRecord;
  const top = same ? drawer.querySelector('.drawer')?.scrollTop : 0;
  const expanded = same ? drawer.querySelector('details')?.open : undefined;
  const focused = drawer.contains(document.activeElement) ? document.activeElement : null;
  const oldId = shownRecord;
  drawer.innerHTML = id ? drawerHtml(view, state) : '';
  shownRecord = id;
  syncDrawerMode();
  if (!id) {
    if (focused || narrowDrawer.matches) {
      const link = [...$('stage').querySelectorAll('button[data-player]')].find(el => el.dataset.player === oldId);
      (link || $('stage').querySelector('.list-bar'))?.focus({ preventScroll: true });
    }
    return;
  }
  if (expanded != null && drawer.querySelector('details')) drawer.querySelector('details').open = expanded;
  drawer.querySelector('.drawer').scrollTop = top;
  if (!same || focused) {
    const target = focused?.matches('summary') ? 'summary' : focused?.matches('[data-char]') ? '.char-tab.on'
      : focused?.matches('[data-inspect]') ? '[data-inspect]' : focused?.matches('[data-copy]') ? '[data-copy]' : '[data-clear]';
    drawer.querySelector(target)?.focus({ preventScroll: true });
  }
}

function syncPage(view) {
  if (state.tab !== 'accounts') state.access = '';
  const key = JSON.stringify([state.tab, state.query, state.beastQuery, state.limit, state.sort, state.dir,
    state.window, state.recordDay, state.classId, state.pathId, state.creature, state.band, state.realm, state.bucket, state.access]);
  if (listKey !== key) {
    state.page = 0;
    if (view?.selected) state.char = leadIndex(view.selected);
    listKey = key;
  }
  if (!view || !['accounts', 'hunters', 'bestiary'].includes(state.tab)) return;
  if (view.selected && state.tab !== 'bestiary') state.page = Math.floor(view.players.indexOf(view.selected) / state.limit);
  else state.page = recordPage(view, state).page;
}

function paint() {
  if (!state.canPromote && restricted.includes(state.tab)) state.tab = 'ledger';
  if (!recordTabs.includes(state.tab)) state.selected = '';
  const view = state.ledger && recordTabs.includes(state.tab) ? model() : null;
  if (!view?.selected) state.selected = '';
  syncPage(view);
  const stage = $('stage');
  if (stage && stage.dataset.page !== state.tab) {
    stage.dataset.page = state.tab;
    if (state.tab !== 'content') state.previewMonster = '';
    stage.scrollTop = 0;
    for (const tab of ['traffic', 'spawns', 'portals', 'instances', 'skills', 'content']) delete stage.dataset[tab];
    stage.replaceChildren();
  }
  const board = $('board');
  if (stage && state.tab === 'traffic' && state.canPromote) {
    // Draws itself and refreshes every minute while open, so the ledger's 30-second redraw leaves it alone.
    if (!stage.querySelector('.traffic-root')) {
      const stamp = String(Date.now());
      stage.dataset.traffic = stamp;
      import('./traffic.js').then((m) => {
        if (stage.dataset.traffic === stamp && state.tab === 'traffic') m.mountTraffic(stage, session, { paused: () => state.hold });
      });
    }
  } else if (stage && state.tab === 'spawns' && state.canPromote) {
    if (!stage.querySelector('.spawns-root')) {
      const stamp = String(Date.now());
      stage.dataset.spawns = stamp;
      import('./spawns.js').then((m) => {
        if (stage.dataset.spawns === stamp) m.mountSpawns(stage, session, stamp);
      });
    }
  } else if (stage && state.tab === 'portals' && state.canPromote) {
    // Like Spawns: draws itself on the game's world map and is never redrawn here, so an unsaved placement survives.
    if (!stage.querySelector('.portals-root')) {
      const stamp = String(Date.now());
      stage.dataset.portals = stamp;
      import('./portals.js').then((m) => {
        if (stage.dataset.portals === stamp) m.mountPortals(stage, session, stamp);
      });
    }
  } else if (stage && state.tab === 'instances' && state.canPromote) {
    // Draws itself and is never redrawn here, so a level being typed survives live refreshes.
    if (!stage.querySelector('.instances-root')) {
      const stamp = String(Date.now());
      stage.dataset.instances = stamp;
      import('./instances.js').then((m) => {
        if (stage.dataset.instances === stamp) m.mountInstances(stage, session, stamp);
      });
    }
  } else if (stage && state.tab === 'skills' && state.canPromote) {
    // Draws itself and is never redrawn here, so a number being typed survives live refreshes.
    if (!stage.querySelector('.skills-root')) {
      const stamp = String(Date.now());
      stage.dataset.skills = stamp;
      import('./skills.js').then((m) => {
        if (stage.dataset.skills === stamp) m.mountSkills(stage, session, stamp);
      });
    }
  } else if (stage && state.tab === 'content') {
    // Read-only and self-drawn like Spawns, so the ledger's refresh never resets the open group or the 3D view.
    const content = stage.querySelector('.content-root');
    if (content) content.dispatchEvent(new Event('catalog-sync'));
    else {
      const stamp = String(Date.now());
      stage.dataset.content = stamp;
      import('./content.js').then((m) => {
        if (stage.dataset.content === stamp) return m.mountContent(stage, session, stamp, {
          canBalance: () => state.canPromote, balance: () => state.balance,
          previewMonster: state.previewMonster, stale: () => !!state.refreshError || state.ledger?.skillsCurrent === false,
        });
      }).catch(() => {
        if (stage.dataset.content === stamp) stage.textContent = 'Catalog unavailable. Select Refresh to retry.';
      });
    }
  } else if (stage && state.tab === 'balance' && state.canPromote) {
    // The balance sheet draws itself and is never redrawn here, so an edit in progress survives live refreshes.
    const root = stage.querySelector('.balance-root');
    if (!root) {
      if (state.balanceFocus) stage.dataset.balanceFocus = state.balanceFocus;
      state.balanceFocus = '';
      import('./balance.js').then((m) => m.mountBalance(stage, session));
    } else if (state.balanceFocus) {
      const focus = state.balanceFocus;
      state.balanceFocus = '';
      root.dispatchEvent(new CustomEvent('bal-focus', { detail: focus }));
    }
  } else if (stage) {
    delete stage.dataset.spawns;
    delete stage.dataset.portals;
    delete stage.dataset.instances;
    delete stage.dataset.skills;
    delete stage.dataset.traffic;
    delete stage.dataset.content;
    // Only rewritten when it changed, so a refresh with nothing new keeps an open drop-down and the focus.
    const html = state.ledger ? stageHtml(view, state) : state.refreshError ? '<p class="empty">No account data available. Select Refresh to retry.</p>' : '<p class="empty">Opening the guild record…</p>';
    if (html !== lastStage.html || stage.firstElementChild !== lastStage.node || !stage.firstElementChild) {
      const top = stage.scrollTop;
      const table = stage.querySelector('.table-wrap');
      const scroll = lastStage.key === listKey && lastStage.page === state.page ? table?.scrollTop : 0;
      const activePick = stage.contains(document.activeElement) && document.activeElement.matches('select.pick')
        ? [...stage.querySelectorAll('select.pick')].indexOf(document.activeElement) : -1;
      const drafts = new Map([...stage.querySelectorAll('[data-reward-key]')].map(input =>
        [input.dataset.rewardKey, { value: input.value, focused: input === document.activeElement }]));
      stage.innerHTML = html;
      for (const input of stage.querySelectorAll('[data-reward-key]')) {
        const draft = drafts.get(input.dataset.rewardKey);
        if (draft) input.value = draft.value;
        if (draft?.focused) input.focus({ preventScroll: true });
      }
      if (scroll && stage.querySelector('.table-wrap')) stage.querySelector('.table-wrap').scrollTop = scroll;
      if (activePick >= 0) stage.querySelectorAll('select.pick')[activePick]?.focus({ preventScroll: true });
      stage.scrollTop = top;
      lastStage = { html, node: stage.firstElementChild, key: listKey, page: state.page };
    }
  }
  drawRecord(view);
  board?.classList.toggle('open', !!view?.selected);
  const windows = state.tab === 'ledger' ? '' : windowsHtml(state);
  if ($('windows').dataset.drawn !== windows) {
    $('windows').innerHTML = windows;
    $('windows').dataset.drawn = windows;
  }
  $('chips').innerHTML = chipsHtml(state);
  $('windows').hidden = state.tab === 'ledger';
  $('windows').parentElement.classList.toggle('no-filters', state.tab === 'ledger' && !$('chips').childElementCount);
  $('note').textContent = view ? toolsNote(view, state) : '';
  $('who').textContent = session?.email
    ? (state.role === 'moderator' ? `${session.email} · moderator` : session.email)
    : '';
  const pageTitles = { ledger: 'Dashboard', hunters: 'Hunters', accounts: 'Accounts', coffers: 'Coffers', bestiary: 'Bestiary', paths: 'Paths', passes: 'Free passes', subscriptions: 'Subscriptions', balance: 'Balance', skills: 'Skills', spawns: 'Spawns', portals: 'Portals', instances: 'Instances', traffic: 'Traffic', content: 'Content' };
  // Pages that the time window and filter chips do not apply to hide that row (admin.css keys on this).
  document.body.dataset.tab = state.tab;
  const pageTitle = $('page-title');
  if (pageTitle) pageTitle.textContent = pageTitles[state.tab] || 'Dashboard';
  syncNavigation();
  checkEditor();
  const hold = $('hold');
  hold.classList.toggle('on', !state.hold);
  hold.textContent = state.hold ? 'Resume' : 'Pause';
  hold.title = 'Automatic account, catalog and traffic updates';
  $('q').placeholder = state.tab === 'bestiary' ? 'Find a creature…' : 'Email, hunter or wallet…';
  const term = state.tab === 'bestiary' ? state.beastQuery || '' : state.query;
  if ($('q').value !== term) $('q').value = term;
  syncStatus();
  hold.setAttribute('aria-pressed', state.hold ? 'true' : 'false');
  const banner = $('banner');
  banner.textContent = [state.error, state.warning, state.refreshError, state.passCodesError, state.subscriptionsError,
    state.ledger?.skillsCurrent === false && 'Balance unavailable. Levels and catalog details may be outdated.'].filter(Boolean).join(' ');
  banner.classList.toggle('hidden', !banner.textContent);
  decorateAllFrames(document);
}

function showApp() {
  $('gate').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('back').href = gameHref();
  paint();
}

function showGate(message) {
  $('app').classList.add('hidden');
  $('gate').classList.remove('hidden');
  $('login-error').textContent = message || '';
  $('back').href = gameHref();
  decorateAllFrames($('gate'));
}

function clearDashboard() {
  queue.invalidate();
  session = null;
  document.querySelectorAll('.ed-overlay').forEach(el => el.remove());
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, initial);
  listKey = shownRecord = '';
  syncDrawerMode();
  $('board').classList.remove('open');
  for (const id of ['stage', 'drawer', 'who', 'sync', 'banner', 'chips', 'note']) $(id).replaceChildren();
  for (const key of Object.keys($('stage').dataset)) delete $('stage').dataset[key];
  $('q').value = '';
  lastStage = { html: '', node: null };
}

function failed(err) {
  if (err.code === 'denied' || err.code === 'taken') {
    const email = session?.email || '';
    clearAccount();
    clearDashboard();
    showGate(err.message);
    $('email').value = email;
    return;
  }
  state.refreshError = state.ledger ? 'Refresh failed. Showing the previous snapshot.' : 'Could not load accounts.';
  paint();
}

const queue = refreshQueue(
  () => readSnapshot(session, { loadLedger, loadPassCodes, loadSubscriptions }),
  snapshot => {
    const previous = state.ledger?.players.find(p => p.id === state.selected)?.roster[state.char]?.id;
    const balance = snapshot.ledger.balance;
    if (balance) state.balance = balance;
    Object.assign(state, snapshot);
    if (previous) {
      const next = state.ledger.players.find(p => p.id === state.selected);
      const index = next?.roster.findIndex(c => c.id === previous) ?? -1;
      if (index < 0) state.selected = '';
      else state.char = index;
    }
    if (!state.canPromote) state.newPassCode = '';
    if (state.selected && !state.ledger.players.some(player => player.id === state.selected)) state.selected = '';
    paint();
  },
  failed,
  busy => { refreshing = busy; if (session) syncStatus(); },
);

function refresh() {
  if (session) return queue.refresh();
}

function refreshAfterEdit() {
  queue.invalidate();
  return refresh();
}

function refreshVisible() {
  checkBuild?.();
  $('stage').querySelector('.traffic-root')?.dispatchEvent(new Event('traffic-refresh'));
  return refresh();
}

function selectPlayer(id) {
  if (state.selected === id) {
    state.selected = '';
    return;
  }
  state.selected = id;
  const player = model().selected;
  state.char = leadIndex(player);
}

function clearFilter(key) {
  if (key === 'all') state.access = '';
  if (key === 'day' || key === 'all') state.recordDay = null;
  if (key === 'all') {
    state.beastQuery = '';
    state.query = '';
    state.classId = '';
    state.creature = '';
    state.band = '';
    state.pathId = '';
    state.realm = '';
    state.bucket = '';
    state.window = 'all';
    $('q').value = '';
    return;
  }
  if (key === 'beast') state.beastQuery = '';
  if (key === 'query') {
    state.query = '';
    $('q').value = '';
  }
  if (key === 'class') state.classId = '';
  if (key === 'creature') state.creature = '';
  if (key === 'band') state.band = '';
  if (key === 'path') state.pathId = '';
  if (key === 'realm') state.realm = '';
  if (key === 'bucket') state.bucket = '';
  if (key === 'player') state.selected = '';
}

function onClick(event) {
  if (event.target === $('drawer') && narrowDrawer.matches) {
    state.selected = '';
    paint();
    return;
  }
  const button = event.target.closest('button, tr');
  if (!button) return;
  if (button.dataset.pageGo != null) {
    state.selected = '';
    state.page = Number(button.dataset.pageGo);
    paint();
    const bar = $('stage').querySelector('.list-bar');
    const table = $('stage').querySelector('.table-wrap');
    if (table) table.scrollTop = 0;
    bar?.focus({ preventScroll: true });
    bar?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (button.dataset.tab) {
    state.selected = '';
    state.tab = button.dataset.tab;
  }
  else if (button.closest('[data-own-folds], .content-root, [data-editor-version]') && !button.dataset.balance) return;
  if (['balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'].includes(state.tab) && !state.canPromote) state.tab = 'ledger';
  if (button.dataset.dayField) {
    state.dayField = button.dataset.dayField;
    state.recordDay = null;
  }
  if (button.dataset.recordDay) {
    state.recordDay = Number(button.dataset.recordDay);
    state.tab = 'hunters';
    state.selected = '';
  }
  if (button.dataset.previewMonster) {
    state.previewMonster = button.dataset.previewMonster;
    state.tab = 'content';
  }
  if (button.dataset.window) {
    state.recordDay = null;
    state.window = button.dataset.window;
  }
  if (button.dataset.class) {
    state.classId = state.classId === button.dataset.class ? '' : button.dataset.class;
    state.tab = 'hunters';
  }
  if (button.dataset.balance) {
    state.tab = 'balance';
    state.balanceFocus = button.dataset.balance;
  }
  if (button.dataset.creature) {
    state.creature = state.creature === button.dataset.creature ? '' : button.dataset.creature;
    state.tab = 'hunters';
  }
  if (button.dataset.band) {
    state.band = state.band === button.dataset.band ? '' : button.dataset.band;
    state.tab = 'hunters';
  }
  if (button.dataset.path) {
    state.pathId = state.pathId === button.dataset.path ? '' : button.dataset.path;
    state.tab = 'hunters';
  }
  if (button.dataset.realm) {
    state.realm = state.realm === button.dataset.realm ? '' : button.dataset.realm;
    state.tab = 'hunters';
  }
  if (button.dataset.bucket) {
    state.bucket = state.bucket === button.dataset.bucket ? '' : button.dataset.bucket;
    state.tab = 'hunters';
  }
  if (button.dataset.sort) {
    state.selected = '';
    if (state.sort === button.dataset.sort) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
    else {
      state.sort = button.dataset.sort;
      state.dir = button.dataset.sort === 'name' || button.dataset.sort === 'class' ? 'asc' : 'desc';
    }
  }
  if (button.dataset.player) selectPlayer(button.dataset.player);
  if (button.dataset.char != null) state.char = Number(button.dataset.char) || 0;
  if (button.dataset.clear) clearFilter(button.dataset.clear);
  if (button.dataset.copy) navigator.clipboard?.writeText(button.dataset.copy).catch(() => {});
  if (button.dataset.airdrop !== undefined) {
    if (session && state.canPromote) {
      const accounts = (state.ledger?.players || []).filter((row) => row.kind === 'account' && row.userId)
        .map((row) => ({ userId: row.userId, email: row.email || row.name }));
      const owner = session;
      import('./airdrop.js').then((m) => {
        if (session === owner && state.canPromote) m.openAirdrop(owner, accounts, { onSent: refreshAfterEdit });
      });
    }
    return;
  }
  if (button.dataset.inspect) {
    if (session && state.canPromote) {
      const id = button.dataset.inspect;
      const owner = session;
      import('./editor.js').then((m) => {
        if (session === owner && state.canPromote) m.openHunterEditor(owner, id, { onSaved: refreshAfterEdit });
      });
    }
    return;
  }
  if (button.dataset.promote) {
    setStaff('promote', button.dataset.promote);
    return;
  }
  if (button.dataset.demote) {
    setStaff('demote', button.dataset.demote);
    return;
  }
  if (button.dataset.issuePasscode !== undefined) {
    createPassCode();
    return;
  }
  if (button.dataset.payoutIndex !== undefined) {
    recordReferralPayout(Number(button.dataset.payoutIndex));
    return;
  }
  paint();
}

async function recordReferralPayout(index) {
  const group = state.subscriptions?.referralPayouts?.[index];
  if (!session || !state.canPromote || !group || state.payoutBusy) return;
  const input = document.querySelector(`[data-payout-tx="${index}"]`);
  const tx = String(input?.value || '').trim();
  if (tx.length < 40) {
    state.error = `Paste the ${group.symbol} payout transaction id for ${group.referrer} first.`;
    paint();
    return;
  }
  if (!group.address) {
    state.error = `${group.referrer} has no ${group.symbol} payout wallet. Nothing can be sent for this line yet.`;
    paint();
    return;
  }
  if (!window.confirm(`Mark ${group.amount} ${group.symbol} to ${group.referrer} (${group.address}) as paid?`)) return;
  const owner = session;
  state.payoutBusy = true;
  try {
    await markReferralPaid(session, group.rewardIds, tx, group.address);
    if (session === owner) state.error = '';
  } catch (err) {
    if (session === owner) state.error = err.message || 'The payout could not be recorded.';
  } finally {
    if (session === owner) {
      state.payoutBusy = false;
      state.subscriptions = null;
      queue.invalidate();
      paint();
      refresh();
    }
  }
}

async function createPassCode() {
  if (!session || !state.canPromote || state.passCodeBusy) return;
  const owner = session;
  state.passCodeBusy = true;
  state.error = '';
  paint();
  try {
    const result = await issuePassCode(session);
    if (session !== owner) return;
    state.newPassCode = result.code || '';
    queue.invalidate();
    refresh();
  } catch (err) {
    if (session === owner) state.error = err.message || 'A free pass code could not be issued.';
  } finally {
    if (session === owner) {
      state.passCodeBusy = false;
      paint();
    }
  }
}

async function setStaff(op, id) {
  if (!session || !state.canPromote) return;
  const player = state.ledger?.players?.find((row) => row.id === id);
  const label = player?.name || 'this hunter';
  const ok = op === 'promote'
    ? window.confirm(`Make ${label} a moderator? They keep hunting and gain access to World Creator.`)
    : window.confirm(`Remove moderator from ${label}?`);
  if (!ok) return;
  const owner = session;
  try {
    await changeStaff(session, op, player?.userId || id);
    if (session !== owner) return;
    state.error = '';
    queue.invalidate();
    refresh();
  } catch (err) {
    if (session !== owner) return;
    state.error = err.message || 'The staff list could not be saved.';
    paint();
  }
}

function move(step) {
  const rows = model().players;
  if (!rows.length) return;
  const index = rows.findIndex((player) => player.id === state.selected);
  const start = ['hunters', 'accounts'].includes(state.tab) ? state.page * state.limit : 0;
  const next = rows[Math.max(0, Math.min(rows.length - 1, (index < 0 ? start : index + step)))];
  if (!next) return;
  state.selected = next.id;
  state.char = leadIndex(next);
  state.tab = state.tab === 'ledger' ? 'hunters' : state.tab;
  paint();
  document.querySelector('tr.on, .recent.on')?.scrollIntoView({ block: 'nearest' });
}

function onKey(event) {
  if (!session) return;
  const typing = event.target.closest('input, textarea, select');
  const balance = state.tab === 'balance' ? document.querySelector('.balance-root') : null;
  if (event.key === 'Escape') {
    if (balance) {
      if (typing) typing.blur();
      else balance.dispatchEvent(new CustomEvent('bal-key', { detail: 'Escape' }));
      return;
    }
    if (state.selected) state.selected = '';
    else if (typing) typing.blur();
    paint();
    return;
  }
  if (typing || event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
  if (event.key === '/' && !(shownRecord && narrowDrawer.matches)) {
    event.preventDefault();
    if (balance) document.getElementById('bal-q')?.focus();
    else if (state.tab === 'content' && document.getElementById('ct-q')) document.getElementById('ct-q').focus();
    else if (recordTabs.includes(state.tab)) $('q').focus();
    return;
  }
  if (event.key >= '1' && event.key <= '9') {
    state.selected = '';
    state.tab = TABS[Number(event.key) - 1];
    paint();
    return;
  }
  if (recordTabs.includes(state.tab) && (event.key === 'f' || event.key === 'F')) {
    const index = WINDOWS.indexOf(state.window);
    state.recordDay = null;
    state.window = WINDOWS[(index + 1) % WINDOWS.length];
    paint();
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    refreshVisible();
    return;
  }
  if (!balance && !recordTabs.includes(state.tab)) return;
  if (event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown') {
    event.preventDefault();
    if (balance) balance.dispatchEvent(new CustomEvent('bal-key', { detail: event.key }));
    else if (state.tab !== 'spawns' && state.tab !== 'portals' && state.tab !== 'instances' && state.tab !== 'skills' && state.tab !== 'content') move(1);
  }
  if (event.key === 'k' || event.key === 'K' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (balance) balance.dispatchEvent(new CustomEvent('bal-key', { detail: event.key }));
    else if (state.tab !== 'spawns' && state.tab !== 'portals' && state.tab !== 'instances' && state.tab !== 'skills' && state.tab !== 'content') move(-1);
  }
}

async function watchSeat() {
  if (!session) return;
  const owner = session;
  try {
    await checkDevice(owner);
  } catch (err) {
    if (session === owner && err.code === 'taken') failed(err);
  }
}

function arm() {
  clearInterval(timer);
  clearInterval(seatTimer);
  timer = setInterval(() => {
    if (!state.hold && document.visibilityState === 'visible') refresh();
  }, 30000);
  seatTimer = setInterval(() => {
    if (document.visibilityState === 'visible') watchSeat();
  }, 4000);
}

async function boot() {
  $('back').href = gameHref();
  decorateAllFrames($('gate'));
  // The ledger never signs anyone in by itself: it takes a saved session only when the game
  // passed it here moments after the guild master typed their email and password. Any other
  // visit drops the saved session and asks for the login again.
  const seated = consumeLedgerHandoff() ? readAccount() : null;
  if (isAdminAccount(seated)) {
    session = seated;
    showApp();
    await refresh();
  } else {
    clearAccount();
  }
  arm();
  // A dashboard left open picks up newly published armor and weapon models (buildWatch.js).
  checkBuild = watchBuild(() => !!session);
}

$('login').addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = event.target.querySelector('button[type="submit"]');
  const error = $('login-error');
  error.textContent = '';
  submit.disabled = true;
  try {
    const next = await signInAccount($('email').value, $('password').value);
    if (!isAdminAccount(next)) {
      location.replace(gameHref());
      return;
    }
    session = next;
    $('password').value = '';
    showApp();
    await refresh();
  } catch (err) {
    error.textContent = err.message || 'The ledger could not be opened.';
  } finally {
    submit.disabled = false;
  }
});

$('page-pick').addEventListener('change', event => {
  if (!TABS.includes(event.target.value)) return;
  state.selected = '';
  state.tab = event.target.value;
  paint();
});
$('stage').addEventListener('editor-version', event => {
  checkEditor();
  if (Number(event.target.dataset.editorVersion) > (state.balance?.version ?? -1) && !state.hold) refreshAfterEdit();
});
$('reload-editor').addEventListener('click', () => {
  if (!confirm('Load the latest saved settings? Unsaved changes on this page will be discarded.')) return;
  $('stage').replaceChildren();
  paint();
});
$('app').addEventListener('click', onClick);
// The drop-downs that replaced chip rows: time window, rows to show, sort.
$('app').addEventListener('change', (event) => {
  const el = event.target;
  if (!el?.matches?.('select.pick')) return;
  if (el.dataset.windowPick !== undefined && WINDOWS.includes(el.value)) {
    state.recordDay = null;
    state.window = el.value;
  }
  else if (el.dataset.accessPick !== undefined) state.access = el.value;
  else if (el.dataset.limitPick !== undefined && LIMITS.includes(Number(el.value))) state.limit = Number(el.value);
  else if (el.dataset.sortPick !== undefined) {
    state.sort = el.value;
    state.dir = el.value === 'name' || el.value === 'class' ? 'asc' : 'desc';
  } else return;
  state.selected = '';
  paint();
});
// A closed section is not drawn; opening one draws the page again with it open.
bindFolds($('stage'), () => paint());
document.addEventListener('keydown', onKey);
$('q').addEventListener('input', () => {
  state.selected = '';
  if (state.tab === 'bestiary') state.beastQuery = $('q').value;
  else {
    if (!recordTabs.includes(state.tab)) state.tab = 'accounts';
    state.query = $('q').value;
  }
  paint();
});
$('refresh').addEventListener('click', refreshVisible);
$('hold').addEventListener('click', () => {
  state.hold = !state.hold;
  if (!state.hold) refreshVisible();
  paint();
});
$('signout').addEventListener('click', () => {
  clearInterval(timer);
  clearInterval(seatTimer);
  clearAccount();
  clearSession();
  clearCloudToken();
  clearRotationRecovery(localStorage);
  clearDashboard();
  $('app').classList.add('hidden');
  // Never reveal the legacy ledger login on explicit sign-out.
  const next = new URL(gameHref(), location.href);
  next.searchParams.set('signedout', String(Date.now()));
  location.replace(next.href);
});
document.addEventListener('visibilitychange', () => {
  if (!state.hold && document.visibilityState === 'visible' && session) refreshVisible();
});

if (location.pathname.endsWith('/admin.html') || location.pathname.endsWith('/admin')) boot();

export { adminHref };
