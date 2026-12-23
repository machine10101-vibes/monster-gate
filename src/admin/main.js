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
import { present } from '../../supabase/functions/_shared/ledger.js';
import { DEFAULT_LIMIT, LIMITS, chipsHtml, drawerHtml, leadIndex, stageHtml, toolsNote, windowsHtml } from './view.js';
import { bindFolds } from './fold.js';
import { decorateAllFrames } from '../ui/theme.js';
import { watchBuild } from './buildWatch.js';

if (typeof document !== 'undefined') document.documentElement.classList.add('ledger');

const TABS = ['ledger', 'hunters', 'coffers', 'bestiary', 'paths', 'passes', 'accounts', 'subscriptions', 'balance', 'skills', 'spawns', 'portals', 'instances', 'traffic', 'content'];
const WINDOWS = ['all', '1', '7', '30'];
const state = {
  tab: 'ledger',
  query: '',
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

let session = null;
let timer = 0;
let seatTimer = 0;
let painting = false;
let lastStage = { html: '', node: null };

const $ = (id) => document.getElementById(id);

function model() {
  return present(state.ledger, state);
}

function paint() {
  const view = state.ledger ? model() : null;
  const stage = $('stage');
  const drawer = $('drawer');
  const board = $('board');
  if (stage && state.tab === 'traffic' && state.canPromote) {
    // Draws itself and refreshes every minute while open, so the ledger's 30-second redraw leaves it alone.
    if (!stage.querySelector('.traffic-root')) {
      const stamp = String(Date.now());
      stage.dataset.traffic = stamp;
      import('./traffic.js').then((m) => {
        if (stage.dataset.traffic === stamp && state.tab === 'traffic') m.mountTraffic(stage, session);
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
    if (!stage.querySelector('.content-root')) {
      const stamp = String(Date.now());
      stage.dataset.content = stamp;
      import('./content.js').then((m) => {
        if (stage.dataset.content === stamp) m.mountContent(stage, session, stamp, { canBalance: () => state.canPromote });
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
    const html = view ? stageHtml(view, state) : '<p class="empty">Opening the guild record…</p>';
    if (html !== lastStage.html || stage.firstElementChild !== lastStage.node || !stage.firstElementChild) {
      const top = stage.scrollTop;
      stage.innerHTML = html;
      stage.scrollTop = top;
      lastStage = { html, node: stage.firstElementChild };
    }
  }
  if (drawer) drawer.innerHTML = view ? drawerHtml(view, state) : '';
  board?.classList.toggle('open', !!view?.selected);
  const windows = windowsHtml(state);
  if ($('windows').dataset.drawn !== windows) {
    $('windows').innerHTML = windows;
    $('windows').dataset.drawn = windows;
  }
  $('chips').innerHTML = chipsHtml(state);
  $('note').textContent = view ? toolsNote(view) : '';
  $('who').textContent = session?.email
    ? (state.role === 'moderator' ? `${session.email} · moderator` : session.email)
    : '';
  const pageTitles = { ledger: 'Dashboard', hunters: 'Hunters', accounts: 'Accounts', coffers: 'Coffers', bestiary: 'Bestiary', paths: 'Paths', passes: 'Free passes', subscriptions: 'Subscriptions', balance: 'Balance', skills: 'Skills', spawns: 'Spawns', portals: 'Portals', instances: 'Instances', traffic: 'Traffic', content: 'Content' };
  // Pages that the time window and filter chips do not apply to hide that row (admin.css keys on this).
  document.body.dataset.tab = state.tab;
  const pageTitle = $('page-title');
  if (pageTitle) pageTitle.textContent = pageTitles[state.tab] || 'Dashboard';
  document.querySelectorAll('#rail button').forEach((button) => {
    button.classList.toggle('on', button.dataset.tab === state.tab);
  });
  const hold = $('hold');
  hold.classList.toggle('on', !state.hold);
  hold.textContent = state.hold ? 'Held' : 'Live';
  hold.setAttribute('aria-pressed', state.hold ? 'true' : 'false');
  const banner = $('banner');
  banner.textContent = state.error || '';
  banner.classList.toggle('hidden', !state.error);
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

async function refresh() {
  if (!session || painting) return;
  painting = true;
  try {
    state.ledger = await loadLedger(session);
    state.role = state.ledger.role === 'moderator' ? 'moderator' : 'master';
    state.canPromote = state.role === 'master';
    if (['balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'].includes(state.tab) && !state.canPromote) state.tab = 'ledger';
    if (state.canPromote) {
      state.passCodes = await loadPassCodes(session);
      try {
        state.subscriptions = await loadSubscriptions(session);
        state.subscriptionsError = '';
      } catch (err) {
        // The tracker is extra: the rest of the ledger still opens without it.
        state.subscriptionsError = err.message || 'The subscription record could not be loaded.';
      }
    }
    state.error = '';
    if (state.selected && !state.ledger.players.some((player) => player.id === state.selected)) {
      state.selected = '';
    }
  } catch (err) {
    state.error = err.message || 'The ledger could not be opened.';
    if (err.code === 'denied' || err.code === 'taken') {
      const email = session?.email || '';
      clearAccount();
      session = null;
      showGate(state.error);
      if (email && $('email')) $('email').value = email;
      painting = false;
      return;
    }
  } finally {
    painting = false;
  }
  paint();
}

function selectPlayer(id) {
  if (state.selected === id) {
    state.selected = '';
    return;
  }
  state.selected = id;
  const player = state.ledger?.players?.find((row) => row.id === id);
  state.char = leadIndex(player);
}

function clearFilter(key) {
  if (key === 'all') {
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
  const button = event.target.closest('button, tr');
  if (!button) return;
  if (button.dataset.tab) state.tab = button.dataset.tab;
  if (['balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'].includes(state.tab) && !state.canPromote) state.tab = 'ledger';
  if (button.dataset.window) state.window = button.dataset.window;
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
      import('./airdrop.js').then((m) => m.openAirdrop(session, accounts, { onSent: () => refresh() }));
    }
    return;
  }
  if (button.dataset.inspect) {
    if (session && state.canPromote) {
      const id = button.dataset.inspect;
      import('./editor.js').then((m) => m.openHunterEditor(session, id, { onSaved: () => refresh() }));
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
  state.payoutBusy = true;
  try {
    await markReferralPaid(session, group.rewardIds, tx, group.address);
    state.subscriptions = await loadSubscriptions(session);
    state.error = '';
  } catch (err) {
    state.error = err.message || 'The payout could not be recorded.';
    // A refused payout usually means the line changed (new wallet, already recorded): show the ledger as it is now.
    try { state.subscriptions = await loadSubscriptions(session); } catch { /* keep the error above */ }
  } finally {
    state.payoutBusy = false;
    paint();
  }
}

async function createPassCode() {
  if (!session || !state.canPromote || state.passCodeBusy) return;
  state.passCodeBusy = true;
  state.error = '';
  paint();
  try {
    const result = await issuePassCode(session);
    state.newPassCode = result.code || '';
    state.passCodes = await loadPassCodes(session);
  } catch (err) {
    state.error = err.message || 'A free pass code could not be issued.';
  } finally {
    state.passCodeBusy = false;
    paint();
  }
}

async function setStaff(op, id) {
  if (!session || !state.canPromote) return;
  const player = state.ledger?.players?.find((row) => row.id === id);
  const label = player?.name || 'this hunter';
  const ok = op === 'promote'
    ? window.confirm(`Make ${label} a moderator? They keep hunting and can open the ledger.`)
    : window.confirm(`Remove moderator from ${label}?`);
  if (!ok) return;
  try {
    state.ledger = await changeStaff(session, op, player?.userId || id);
    state.role = state.ledger.role === 'moderator' ? 'moderator' : 'master';
    state.canPromote = state.role === 'master';
    state.error = '';
  } catch (err) {
    state.error = err.message || 'The staff list could not be saved.';
  }
  paint();
}

function move(step) {
  const rows = model().players;
  if (!rows.length) return;
  const index = rows.findIndex((player) => player.id === state.selected);
  const next = rows[Math.max(0, Math.min(rows.length - 1, (index < 0 ? 0 : index + step)))];
  if (!next) return;
  state.selected = next.id;
  state.char = leadIndex(next);
  state.tab = state.tab === 'ledger' ? 'hunters' : state.tab;
  paint();
  document.querySelector('tr.on, .recent.on')?.scrollIntoView({ block: 'nearest' });
}

function onKey(event) {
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
  if (typing) return;
  if (event.key === '/') {
    event.preventDefault();
    if (balance) document.getElementById('bal-q')?.focus();
    else if (state.tab === 'content' && document.getElementById('ct-q')) document.getElementById('ct-q').focus();
    else $('q').focus();
    return;
  }
  if (event.key >= '1' && event.key <= '9') {
    state.tab = TABS[Number(event.key) - 1];
    paint();
    return;
  }
  if (event.key === 'f' || event.key === 'F') {
    const index = WINDOWS.indexOf(state.window);
    state.window = WINDOWS[(index + 1) % WINDOWS.length];
    paint();
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    refresh();
    return;
  }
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
  try {
    await checkDevice(session);
  } catch (err) {
    if (err.code !== 'taken') return;
    const email = session.email || '';
    clearAccount();
    session = null;
    state.ledger = null;
    showGate(err.message);
    if (email && $('email')) $('email').value = email;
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
  watchBuild(() => !!session);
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

$('app').addEventListener('click', onClick);
// The drop-downs that replaced chip rows: time window, rows to show, sort.
$('app').addEventListener('change', (event) => {
  const el = event.target;
  if (!el?.matches?.('select.pick')) return;
  if (el.dataset.windowPick !== undefined && WINDOWS.includes(el.value)) state.window = el.value;
  else if (el.dataset.limitPick !== undefined && LIMITS.includes(Number(el.value))) state.limit = Number(el.value);
  else if (el.dataset.sortPick !== undefined) {
    state.sort = el.value;
    state.dir = el.value === 'name' || el.value === 'class' ? 'asc' : 'desc';
  } else return;
  paint();
});
// A closed section is not drawn; opening one draws the page again with it open.
bindFolds($('stage'), () => paint());
document.addEventListener('keydown', onKey);
$('q').addEventListener('input', () => {
  state.query = $('q').value;
  paint();
});
$('refresh').addEventListener('click', () => refresh());
$('hold').addEventListener('click', () => {
  state.hold = !state.hold;
  paint();
});
$('signout').addEventListener('click', () => {
  clearInterval(timer);
  clearInterval(seatTimer);
  clearAccount();
  clearSession();
  clearCloudToken();
  clearRotationRecovery(localStorage);
  session = null;
  state.ledger = null;
  state.selected = '';
  state.role = '';
  state.canPromote = false;
  state.passCodes = [];
  state.subscriptions = null;
  $('app').classList.add('hidden');
  // Never reveal the legacy ledger login on explicit sign-out.
  const next = new URL(gameHref(), location.href);
  next.searchParams.set('signedout', String(Date.now()));
  location.replace(next.href);
});
document.addEventListener('visibilitychange', () => {
  if (!state.hold && document.visibilityState === 'visible' && session) refresh();
});

if (location.pathname.endsWith('/admin.html') || location.pathname.endsWith('/admin')) boot();

export { adminHref };
