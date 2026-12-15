import { loadCloudConfig } from '../wallet/cloud.js';
import { applyStatOverrides, appliedStatVersion } from '../data/statOverrides.js';
import { DEFS } from '../entities/monsters.js';

/**
 * The guild master's balance overrides, for the game in the browser: stored in the database (a public,
 * read-only row; only the ledger writes it), cached on the device so solo play still has the last known
 * balance when the database cannot be reached. World 1 reads the same row on its own.
 */
const CACHE_KEY = 'mg-stat-overrides';
// Told after a new balance is applied (the game takes off gear it no longer meets and rebuilds its numbers).
let onApplied = null;
const applied = () => {
  try {
    onApplied?.();
  } catch (err) {
    console.warn('balance', err);
  }
};
const REFRESH_MS = 10 * 60 * 1000;

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : null;
  } catch {
    return null;
  }
}

function writeCache(row) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(row));
  } catch {
    /* private window: the next load simply asks again */
  }
}

/** Apply the last balance this device saw, at once and without the network. */
export function applyCachedStatOverrides() {
  const row = readCache();
  if (row) applyStatOverrides(row.data, { defs: DEFS, version: row.version });
  return !!row;
}

/** Ask the database for the current balance and apply it when it changed. Never throws. */
export async function refreshStatOverrides() {
  try {
    const cfg = await loadCloudConfig();
    if (!cfg.url || !cfg.key) return false;
    const res = await fetch(`${cfg.url}/rest/v1/stat_overrides?id=eq.1&select=data,version`, {
      headers: { apikey: cfg.key, authorization: `Bearer ${cfg.key}` },
    });
    if (!res.ok) return false;
    const rows = await res.json().catch(() => null);
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return false;
    const version = Number(row.version) || 0;
    if (version === appliedStatVersion()) return false;
    applyStatOverrides(row.data, { defs: DEFS, version });
    writeCache({ data: row.data, version });
    applied();
    return true;
  } catch {
    return false;
  }
}

/**
 * Apply the cache now, fetch the live balance, and keep checking while the game is open. World 1 also says when
 * the guild master saved a new balance (a `balance` frame), and the game then asks at once (refreshStatOverrides).
 * `onChange` runs after every new balance is applied.
 */
export function startStatOverrides(onChange = null) {
  onApplied = typeof onChange === 'function' ? onChange : null;
  applyCachedStatOverrides();
  void refreshStatOverrides();
  const timer = setInterval(() => void refreshStatOverrides(), REFRESH_MS);
  return () => clearInterval(timer);
}
