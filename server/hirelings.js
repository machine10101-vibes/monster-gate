import { gearById } from '../src/data/catalog.js';
import { HIRELINGS, HIRE_PRICE, TAVERN, hireGains, hireLevel, hireRefuses, hirelingById, lentWith, newHire, normalizeHires, slotFor, slotsOf } from '../src/data/hirelings.js';
import { xpRate } from '../src/data/statOverrides.js';
import { ProtocolError } from './protocol.js';

/**
 * The hunters for hire at Gilantre's tavern (src/data/hirelings.js), as World 1 keeps them: `session.hires`, loaded from
 * the character's own record when they come in and written back there and nowhere else, so each character of an account has
 * their own.
 *
 *   hire_take { hire }                       pays, near the tavern
 *   hire_gear { hire, slot, give, up, en }   hands a piece over and takes back what they had in that slot; no `give` only takes back
 *
 * Both are answered by a `social_result`. Every change is also told as `hire_state { hires }`, whole, so a screen that
 * missed an answer still finds out whether a piece changed hands (src/systems/hirelings.js settles its bag by it).
 *
 * A piece is the hunter's word, as it is for all they wear. What World 1's own record holds of it leaves that record in the
 * same write that puts it on the hired hunter, and comes back to it the same way, so it can never be in two places there.
 */
const SAVE_MS = 4000;
const refuse = (message) => { throw new ProtocolError('hire', message); };

export function createHirelings(hooks) {
  const { now, send, persist, serial, levelOf } = hooks;
  const recordOf = (session) => session.charId || session.userId;
  const tell = (session, extra = {}) => { if (!session.gone) send(session, 'hire_state', { hires: session.hires, ...extra }); };

  /** account -> the write still under way for them: a hunter who comes straight back is read after it. */
  const writing = new Map();

  /** One thing at a time for a hunter, and only for one who has a record to keep it in. */
  async function busy(session, work) {
    if (session.guest || !session.userId || !persist()?.amend) refuse('Sign in to hire hunters in World 1.');
    if (session.hireBusy) refuse('One moment. The last thing you asked for is still being done.');
    if (session.hp <= 0 || session.pvpMatchId || session.riftRunId) refuse('You cannot do that right now.');
    session.hireBusy = true;
    // In line with the Exchange, the trades and the purse updates sent just before it.
    try { return await serial(work); } finally { session.hireBusy = false; }
  }
  const specOf = (id) => hirelingById(id) || refuse('Nobody of that name is for hire.');

  async function take(session, msg) {
    const spec = specOf(msg.hire);
    return busy(session, async () => {
      if (session.hires?.[spec.id]) return { paid: 0 };
      if (session.zone === 'cave' || Math.hypot(session.x - TAVERN.x, session.z - TAVERN.z) > TAVERN.reach) refuse(`Come to ${TAVERN.name} in Gilantre to hire ${spec.name}.`);
      let paid = 0;
      const record = newHire(levelOf(session), now());
      const saved = await persist().amend(recordOf(session), (state) => {
        state.hires = normalizeHires(state.hires);
        paid = 0;
        if (state.hires[spec.id]) return;
        const gold = Number(state.gold) || 0;
        if (gold < HIRE_PRICE) refuse(`${spec.name} asks ${HIRE_PRICE} gold.`);
        state.gold = gold - HIRE_PRICE;
        state.hires[spec.id] = record;
        paid = HIRE_PRICE;
      });
      session.hires = { ...session.hires, [spec.id]: saved.hires[spec.id] };
      tell(session);
      return { paid };
    });
  }

  async function gear(session, msg) {
    const spec = specOf(msg.hire);
    const slot = String(msg.slot || '');
    if (!slotsOf(spec).includes(slot)) refuse(`${spec.name} has no use for that.`);
    const give = msg.give ? String(msg.give) : null;
    return busy(session, async () => {
      const mine = session.hires?.[spec.id];
      if (!mine) refuse(`You have not hired ${spec.name}.`);
      if (hooks.out(session, spec.id)) refuse(`${spec.name} is out with you. Change their gear once you are back.`);
      const had = mine.gear[slot] || null;
      if ((had?.id || null) === give) return { back: null };
      if (give) {
        const piece = gearById(give);
        if (!piece || slotFor(piece) !== slot) refuse('That does not go there.');
        const why = hireRefuses(spec, piece, hireLevel(mine));
        if (why) refuse(why);
        // A piece exists once for each hunter.
        if (HIRELINGS.some((h) => Object.values(session.hires[h.id]?.gear || {}).some((g) => g.id === give))) refuse('One of your hired hunters has that already.');
      }
      let set = null;
      const saved = await persist().amend(recordOf(session), (state) => {
        state.hires = normalizeHires(state.hires);
        const h = state.hires[spec.id];
        if (!h) refuse(`You have not hired ${spec.name}.`);
        state.crafted = { ...(state.crafted || {}) };
        if (h.gear[slot]?.rec) state.crafted[h.gear[slot].id] = true;
        delete h.gear[slot];
        if (!give) { set = null; return; }
        const rec = !!state.crafted[give];
        delete state.crafted[give];
        h.gear[slot] = set = { id: give, ...lentWith(msg), ...(rec ? { rec: true } : {}) };
      });
      if (!saved) refuse('That could not be done. Try again.');
      const { [slot]: _old, ...rest } = session.hires[spec.id].gear;
      session.hires = { ...session.hires, [spec.id]: { ...session.hires[spec.id], gear: set ? { ...rest, [slot]: set } : rest } };
      tell(session);
      return { back: had ? { id: had.id, ...lentWith(had) } : null };
    });
  }

  /** XP is written a little later, many kills at once, and always when the hunter goes. */
  function save(session, soon = false) {
    if (!session.hiresDirty || (!soon && (session.hireBusy || now() - session.hiresDirty < SAVE_MS))) return null;
    session.hiresDirty = 0;
    // Only the XP: their gear is written by the exchange that changed it.
    // Their hunter's screen hears of it as often as it is written, and at once of a level (learn).
    if (!soon) tell(session);
    const xp = Object.fromEntries(Object.entries(session.hires).map(([id, h]) => [id, h.xp]));
    const write = () => persist()?.amend?.(recordOf(session), (state) => {
      state.hires = normalizeHires(state.hires);
      for (const [id, n] of Object.entries(xp)) if (state.hires[id]) state.hires[id].xp = Math.max(state.hires[id].xp, n);
    });
    const done = serial(write).catch((err) => {
      console.warn('hired hunters save', err?.message || err);
      session.hiresDirty ||= now();
    }).finally(() => { if (writing.get(session.userId) === done) writing.delete(session.userId); });
    writing.set(session.userId, done);
    return done;
  }

  return {
    take, gear, save,
    /** Everything still to be written, before the world stops. */
    saveAll: (sessions) => { for (const s of sessions) void save(s, true); return Promise.all(writing.values()); },
    settled: (userId) => writing.get(userId) || null,
    /** What a hunter's record holds of them. */
    load: (session, row) => { session.hires = session.guest ? {} : normalizeHires(row?.state?.hires); session.hiresDirty = 0; },
    of: (session, id) => session?.hires?.[id] || null,
    /** One who was hired had this share in a kill. */
    learn(session, c, share) {
      const before = session?.hires?.[c.hire];
      if (!before || !(share > 0)) return;
      const after = hireGains(before, share * xpRate(), levelOf(session));
      if (after.xp === before.xp) return;
      session.hires = { ...session.hires, [c.hire]: after };
      session.hiresDirty ||= now();
      if (hireLevel(after) > hireLevel(before)) {
        hooks.refit(c, after);
        tell(session, { up: { hire: c.hire, level: hireLevel(after) } });
        void save(session, true);
      }
    },
    tell,
  };
}
