/**
 * One page-load beacon for the admin Traffic tab. A random visitor id lives in
 * localStorage (new vs returning), a session id lives in sessionStorage and ends after
 * 30 idle minutes (visits vs page views). No account id and no IP are sent or kept.
 * Never throws and never delays the page.
 */

import { loadCloudConfig } from '../wallet/cloud.js';

export const VISITOR_KEY = 'mg.visitor';
export const SESSION_KEY = 'mg.visit.session';
export const SESSION_IDLE_MS = 30 * 60 * 1000;

function uuid(cryptoApi = globalThis.crypto) {
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const b = new Uint8Array(16);
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function read(store, key) {
  try { return store?.getItem(key) || ''; } catch { return ''; }
}

function write(store, key, value) {
  try { store?.setItem(key, value); return true; } catch { return false; }
}

/** Works out the ids and whether this load starts a new visitor or a new session. */
export function visitIds({ local, session, now = Date.now(), cryptoApi } = {}) {
  let visitorId = read(local, VISITOR_KEY);
  const newVisitor = !visitorId;
  if (newVisitor) {
    visitorId = uuid(cryptoApi);
    write(local, VISITOR_KEY, visitorId);
  }
  let sessionId = '';
  let last = 0;
  try {
    const saved = JSON.parse(read(session, SESSION_KEY) || 'null');
    if (saved && typeof saved.id === 'string') { sessionId = saved.id; last = Number(saved.at) || 0; }
  } catch { /* start a new session */ }
  const newSession = !sessionId || now - last > SESSION_IDLE_MS;
  if (newSession) sessionId = uuid(cryptoApi);
  write(session, SESSION_KEY, JSON.stringify({ id: sessionId, at: now }));
  return { visitorId, sessionId, newVisitor, newSession };
}

/** The beacon body for this page load. */
export function visitPayload(ids, { location: loc, document: doc, navigator: nav, screen: scr } = {}) {
  const q = new URLSearchParams(String(loc?.search || '').replace(/^\?/, ''));
  return {
    ...ids,
    path: String(loc?.pathname || '/'),
    referrer: String(doc?.referrer || ''),
    utmSource: q.get('utm_source') || q.get('ref') || '',
    lang: String(nav?.language || ''),
    screenW: Number(scr?.width) || 0,
  };
}

let sent = false;

/** Sends one beacon per page load. Returns the body it sent, or null. */
export async function trackVisit(deps = {}) {
  if (sent && !deps.force) return null;
  sent = true;
  try {
    const g = globalThis;
    const nav = deps.navigator || g.navigator;
    if (nav?.webdriver && !deps.force) return null;
    const ids = visitIds({ local: deps.localStorage ?? g.localStorage, session: deps.sessionStorage ?? g.sessionStorage, now: deps.now });
    const body = visitPayload(ids, {
      location: deps.location || g.location,
      document: deps.document || g.document,
      navigator: nav,
      screen: deps.screen || g.screen,
    });
    const cfg = await (deps.loadConfig || loadCloudConfig)();
    if (!cfg?.url || !cfg?.key) return null;
    const send = deps.fetch || g.fetch;
    await send(`${cfg.url}/functions/v1/track`, {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json', apikey: cfg.key, authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify(body),
    }).catch(() => null);
    return body;
  } catch {
    return null;
  }
}
