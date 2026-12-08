/**
 * Pre-launch landing + Gate Pass. Flip PRELAUNCH_GATE to false on open-beta day
 * (1 Jan 2027 00:00 PT) so the site boots straight into the game.
 *
 * World 1 already refuses joins without memberships.expires_at in the future.
 * This flag only controls whether the marketing page is shown first.
 */
export const PRELAUNCH_GATE = true;

/** 1 January 2027 00:00 Pacific Time (PST, UTC−8). */
export const OPEN_BETA_AT = Date.parse('2027-01-01T00:00:00-08:00');

export const ENTER_GAME_KEY = 'mg-enter-game';
export const GATE_INTENT_KEY = 'mg-gate-intent';

function readSearch(search) {
  if (search instanceof URLSearchParams) return search;
  const raw = search ?? (typeof location !== 'undefined' ? location.search : '');
  return new URLSearchParams(String(raw || '').replace(/^\?/, ''));
}

function readStorage(storage) {
  return storage
    || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
}

/**
 * True when the cinematic landing should boot instead of the game bundle.
 * `?play=1` and a session "already entered" flag skip it so Play can lazy-load
 * src/main.js without a full reload loop.
 */
export function shouldShowLanding({
  search,
  storage,
  flag = PRELAUNCH_GATE,
} = {}) {
  if (!flag) return false;
  const params = readSearch(search);
  if (params.get('play') === '1') return false;
  if (params.get('mg-preview')?.startsWith('gate-')) return true;
  try {
    if (readStorage(storage)?.getItem?.(ENTER_GAME_KEY) === '1') return false;
  } catch {
    /* private mode */
  }
  return true;
}

export function rememberEnter(intent = 'play', storage) {
  const store = readStorage(storage);
  try {
    store?.setItem?.(ENTER_GAME_KEY, '1');
    store?.setItem?.(GATE_INTENT_KEY, intent === 'extend' ? 'extend' : 'play');
  } catch {
    /* private mode */
  }
}

export function consumeGateIntent(storage) {
  const store = readStorage(storage);
  try {
    const value = store?.getItem?.(GATE_INTENT_KEY) || 'play';
    store?.removeItem?.(GATE_INTENT_KEY);
    return value === 'extend' ? 'extend' : 'play';
  } catch {
    return 'play';
  }
}

/** Drop the landing overlay and lazy-load the game. Never imported by the landing chunk graph from main. */
export async function enterGame(intent = 'play') {
  rememberEnter(intent);
  if (typeof document !== 'undefined') {
    document.getElementById('mg-landing')?.remove();
    document.documentElement.classList.remove('mg-prelaunch');
    document.body?.classList.remove('mg-prelaunch');
  }
  await import('./main.js');
}

export function previewKindFromSearch(search) {
  const kind = readSearch(search).get('mg-preview');
  if (kind === 'gate-active' || kind === 'gate-expired' || kind === 'gate-never') return kind;
  return '';
}
