/** What a hunter wants to hear from the Colosseum. Kept in this browser and told to World 1 (server/pvpCalls.js). */
const KEYS = { calls: 'mg-pvp-calls', duels: 'mg-pvp-duels', watched: 'mg-pvp-watched' };

export function readPvpPrefs(store = globalThis.localStorage) {
  const on = (key) => { try { return store?.getItem(key) !== '0'; } catch { return true; } };
  return { calls: on(KEYS.calls), duels: on(KEYS.duels), watched: on(KEYS.watched) };
}

/** Turn one of them on or off; answers with how both stand now. */
export function writePvpPref(name, on, store = globalThis.localStorage) {
  try {
    if (on) store?.removeItem(KEYS[name]);
    else store?.setItem(KEYS[name], '0');
  } catch { /* a browser that keeps nothing asks again next time */ }
  return { ...readPvpPrefs(store), [name]: !!on };
}
