import { encode } from '../../protocol.js';
import { CHAMPIONS_MS, finderInstance } from '../../../src/data/groupFinder.js';
import { hello, open, startWorld, waitUntil } from './helpers.js';

export const until = (fn, ms = 5000) => waitUntil(fn, ms);

/** Hunters on real sockets, each keeping the last thing World 1 said about the finder and their group. */
export async function start(names, opts = {}) {
  let ahead = 0;
  const srv = await startWorld({ tickMs: 25, now: () => Date.now() + ahead, finderRandom: () => 0, ...opts });
  const join = async (name, extra = {}) => {
    const ws = await open(srv.url);
    const h = { ws, name, errors: [], notices: [], healed: [], seen: new Map(), send: (type, data = {}) => ws.send(encode(type, data)) };
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'finder_state') h.state = m;
      if (m.type === 'finder_enter') h.enter = m;
      if (m.type === 'finder_run') { h.run = m.over ? null : m; h.over = m.over || false; if (m.notice) h.notices.push(m.notice); }
      if (m.type === 'finder_about') h.about = m;
      if (m.type === 'finder_records') h.records = m;
      if (m.type === 'party_state') h.party = m.party;
      if (m.type === 'healed') h.healed.push(m);
      if (m.type === 'error') h.errors.push(m);
      if (m.type === 'delta' || m.type === 'snapshot') {
        for (const p of [...(m.players || []), ...(m.upsert || [])]) h.seen.set(p.id, { ...h.seen.get(p.id), ...p });
        for (const id of m.remove || []) h.seen.delete(id);
      }
    });
    h.welcome = await hello(ws, name, { name: name[0].toUpperCase() + name.slice(1), ...extra });
    h.id = h.welcome.you.id;
    h.session = () => srv.world.players.get(h.id);
    await until(() => h.state);
    return h;
  };
  const all = [];
  for (const n of names) all.push(await join(n));
  const w = {
    srv, all, join, skip: (ms) => { ahead += ms; },
    queue: (h, roles, extra = {}) => h.send('finder_queue', { roles, instances: ['budge'], fill: true, ...extra }),
    accept: (...hs) => { for (const h of hs) h.send('finder_confirm', { proposal_id: h.state.proposal_id, accept: true }); },
    /** Their own game puts them inside the gate. */
    arrive: async (...hs) => {
      for (const h of hs) h.send('move', { x: h.enter.x, y: 0, z: h.enter.z, yaw: 0, move: 0, zone: 'cave' });
      await until(() => hs.every((h) => finderInstance(h.enter.instance).instance.contains(h.session().x, h.session().z)));
    },
    /** Through the wait and the ready check, and in. */
    group: async (h, roles, extra) => {
      w.queue(h, roles, extra);
      await until(() => h.state.status === 'queued');
      w.skip(CHAMPIONS_MS + 1000);
      await until(() => h.state.status === 'ready');
      w.accept(h);
      await until(() => h.run && h.enter);
      await w.arrive(h);
      return srv.world.runs.runOf(h.id);
    },
  };
  return w;
}
