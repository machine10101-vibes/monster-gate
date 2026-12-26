import { FINDER_INSTANCES, FINDER_ROLES, FINDER_ROLE_LABEL, FINDER_SIZE, FINDER_SLOTS, finderInstance, finderLevel, ladder, rolesFor } from '../data/groupFinder.js';
import { CALL_SHOWN_MS } from '../systems/groupFinder.js';
import { className, clock, el, esc, mmss, put, text } from './coliseumBits.js';
import { paintMonsterPortrait } from './hunterPortrait.js';

const ICON = {
  tank: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 8.9 8 11 4.6-2.1 8-6 8-11V5z"/></svg>',
  healer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>',
  dps: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 2h2v2L10.5 15.5l2 2-1.5 1.5-2.300-2.300L5 20.500 3.500 19l3.800-3.700L5 13l1.5-1.5 2 2z"/></svg>',
  any: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6zM3 21.5c0-5 4-8 9-8s9 3 9 8z"/></svg>',
};
const DOES = { tank: 'Stands in front and holds the boss', healer: 'Keeps the others on their feet', dps: 'Brings the boss down' };
const icon = (role) => `<i class="gf-icon ${role}">${ICON[role]}</i>`;
const button = (cls, html, on) => {
  const b = el(cls, html, 'button');
  b.type = 'button';
  b.addEventListener('click', on);
  return b;
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** The places of a full group, in order: tank, healer, damage, damage. */
const PLACES = FINDER_ROLES.flatMap((r) => Array(FINDER_SLOTS[r]).fill(r));

/** What hunters the chosen instances are for: "Level 50.", "Level 50 to 80." */
export function levels(ids) {
  const all = ids.filter(finderInstance).map(finderLevel);
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return !all.length ? '' : low === high ? `Level ${low}.` : `Level ${low} to ${high}.`;
}

/** The three role cards, any of which may be on. */
function roleCards(finder, picked, toggle) {
  const row = el('gf-roles');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Roles you can take');
  const cards = FINDER_ROLES.map((role) => {
    const b = button('gf-role', `${icon(role)}<span><b>${FINDER_ROLE_LABEL[role]}</b><small></small></span>`, () => toggle(role));
    row.append(b);
    return [role, b];
  });
  return {
    row,
    paint(off = false) {
      const can = rolesFor(finder.cls);
      const on = picked();
      for (const [role, b] of cards) {
        const able = can.includes(role);
        b.disabled = off || !able;
        b.classList.toggle('on', able && on.includes(role));
        b.setAttribute('aria-pressed', String(able && on.includes(role)));
        text(b.querySelector('small'), able ? DOES[role] : `Not for a ${className(finder.cls)}`);
      }
    },
  };
}

/** What a waiting hunter is told: how near the group is, and what it still lacks. */
export function waitLine(state, t = clock()) {
  if (state.paused) return 'Your place is kept, but nobody can call you away right now.';
  const { best } = state;
  if (state.quickAt != null) {
    const left = Math.ceil((state.quickAt - t) / 1000);
    return left > 0 ? `${plural(best?.waiting || 2, 'hunter')} so far. Leaves in ${left} s, or at once with ${FINDER_SIZE}.` : 'Your group is about to leave.';
  }
  if (!best || best.waiting <= (state.party?.length || 1)) return `${state.party?.length > 1 ? 'No other hunters for these instances yet.' : 'You are the first in line for these instances.'}${state.told ? ` ${plural(state.told, 'other hunter has', 'other hunters have')} been told.` : ''}`;
  if (!state.full) return `${plural(best.waiting, 'hunter')} waiting for ${finderInstance(best.instance)?.name || 'the same instance'}.`;
  const lacks = FINDER_ROLES.flatMap((r) => {
    const n = FINDER_SLOTS[r] - (best[r] || 0);
    return n > 0 ? [r === 'dps' ? `${n} damage` : `a ${FINDER_ROLE_LABEL[r].toLowerCase()}`] : [];
  });
  return lacks.length ? `${finderInstance(best.instance)?.name}: still looking for ${lacks.join(' and ')}.` : 'Your group is about to leave.';
}

/** What the notice that somebody is looking for a group says: who is missing, and where they are going. */
export function callLine({ instances, full, waiting, needed, roles, party }) {
  const who = waiting === 1 ? ['A hunter', 'is', 'needs'] : [`${waiting} hunters`, 'are', 'need'];
  const place = finderInstance(instances[0]);
  const more = instances.length - 1;
  const where = `${place?.name}, level ${place ? finderLevel(place.id) : 1}+${more ? `, or ${more} more` : ''}.`;
  return {
    title: full ? `${who[0]} ${who[2]} ${roles.map((r) => (r === 'dps' ? 'damage' : `a ${FINDER_ROLE_LABEL[r].toLowerCase()}`)).join(' or ')}` : `${who[0]} ${who[1]} looking for a group`,
    where,
    more: `${party ? 'Your party would join them.' : !full ? 'Join and you go together.' : needed === 1 ? 'One more and the group is full.' : `${needed} more are needed.`}`,
  };
}

/** The Group Finder tab of the Friends panel. Returns { root, paint, close }. */
export function mountFinder(game) {
  const { finder } = game.mmo;
  const root = el('gf');
  let search = '';
  let only = 'all';

  /* the queue, while in it */
  const now = el('gf-now', '<div class="gf-now-head"><i class="gf-spin"></i><b data-title></b><span data-time></span></div><div class="gf-places"></div><p data-line></p>');
  const leave = button('mg-btn quiet', 'Leave the queue', () => finder.cancel());
  now.append(leave);
  const places = PLACES.map((role) => {
    const p = el('gf-place', icon(role));
    now.querySelector('.gf-places').append(p);
    return p;
  });
  const notice = el('gf-notice', '', 'p');
  notice.setAttribute('role', 'status');

  /* choices */
  const form = el('gf-form');
  const party = el('gf-party', '', 'p');
  const roles = roleCards(finder, () => finder.chosen().roles, (role) => {
    const has = finder.chosen().roles;
    const next = has.includes(role) ? has.filter((r) => r !== role) : [...has, role];
    // One role always stays chosen: a hunter with none could not queue.
    if (next.length) finder.choose({ roles: next });
  });
  const kinds = el('gf-kinds');
  const kind = [
    [false, 'Quick group', 'Two to four hunters, any roles. Leaves half a minute after a second hunter joins.'],
    [true, 'Full group', 'One tank, one healer, two damage. Waits until every place is filled.'],
  ].map(([full, name, line]) => {
    const b = button('gf-kind', `<b>${name}</b><small>${line}</small>`, () => finder.choose({ full }));
    kinds.append(b);
    return [full, b];
  });

  const tools = el('gf-tools');
  const find = el('wg-input mg-input', '', 'input');
  Object.assign(find, { type: 'search', placeholder: 'Find an instance or boss' });
  find.setAttribute('aria-label', 'Find an instance or boss');
  find.addEventListener('input', () => { search = find.value.trim().toLowerCase(); paint(); });
  const filters = el('gf-filters');
  const filter = [['all', 'All'], ['suits', 'My level'], ['Noreldin', 'Noreldin'], ['Casindora', 'Casindora']].map(([id, name]) => {
    const b = button('gf-chip', name, () => { only = id; paint(); });
    filters.append(b);
    return [id, b];
  });
  const every = button('gf-link', '', () => {
    const ids = shown().map((r) => r.id);
    const has = finder.chosen().instances;
    finder.choose({ instances: ids.every((id) => has.includes(id)) ? has.filter((id) => !ids.includes(id)) : [...new Set([...has, ...ids])] });
  });
  tools.append(find, filters);

  const list = el('gf-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Instances');
  const rows = ladder(finder.level).map((inst) => {
    const row = button('gf-row', `<i class="gf-face"></i><span class="gf-what"><b>${esc(inst.name)}</b><small><em></em><span data-boss></span></small></span><span class="gf-busy" data-busy></span><i class="gf-tick"></i>`, () => {
      const has = finder.chosen().instances;
      finder.choose({ instances: has.includes(inst.id) ? has.filter((id) => id !== inst.id) : [...has, inst.id] });
    });
    paintMonsterPortrait(row.querySelector('.gf-face'), inst.boss);
    return { ...inst, row, words: `${inst.name} ${inst.land} ${inst.boss}`.toLowerCase() };
  });
  /** The levels as they are now, the easiest first: the guild master may set another while this is open. */
  let told = '';
  function sortRows() {
    const now = ladder(finder.level);
    const say = now.map((i) => `${i.id}${i.level}${i.suits}`).join();
    if (say === told) return;
    told = say;
    const place = new Map(now.map((i, n) => [i.id, n]));
    rows.sort((a, b) => place.get(a.id) - place.get(b.id));
    rows.forEach((r, n) => {
      const { level, suits } = now[n];
      Object.assign(r, { level, suits });
      const em = r.row.querySelector('em');
      em.textContent = `Level ${level}+`;
      em.classList.toggle('hard', !suits);
      em.title = `For hunters of level ${level} and up${suits ? '' : ', well above yours'}`;
      list.append(r.row);
    });
  }
  const none = el('mg-social-empty', 'No instance matches that.', 'p');
  const shown = () => rows.filter((r) => (only === 'all' || (only === 'suits' ? r.suits : r.land === only)) && r.words.includes(search));

  const foot = el('gf-foot');
  const count = el('gf-count');
  const go = button('mg-btn gf-go', 'Find a group', () => finder.queue());
  foot.append(count, go);
  const hears = el('gf-hears', '<input type="checkbox"> Tell me when hunters are looking for a group', 'label');
  hears.querySelector('input').addEventListener('change', (e) => finder.hear(e.target.checked));
  form.append(party, el('mg-social-h', 'Your roles'), roles.row, el('mg-social-h', 'Kind of group'), kinds, el('mg-social-h', 'Instances'), tools, el('gf-bar'), list, none, hears, foot);
  const tally = el('gf-tally', '', 'span');
  form.querySelector('.gf-bar').append(tally, every);
  const closed = el('mg-social-note', 'The Group Finder is not open on this server yet. It comes with the next update of World 1.', 'p');
  root.append(closed, notice, now, form);

  function paint() {
    const { state, board } = finder;
    const t = clock();
    closed.hidden = finder.available;
    const idle = state.status === 'idle';
    now.hidden = !finder.available || idle;
    form.hidden = !finder.available || !idle;
    notice.hidden = !finder.available || !finder.notice || t - finder.notice.at > 20_000;
    if (!notice.hidden) {
      text(notice, finder.notice.text);
      notice.classList.toggle('out', finder.notice.tone === 'out');
    }
    if (!finder.available) return;
    if (!idle) {
      text(now.querySelector('[data-title]'), { roles: 'Your party is choosing roles', queued: state.full ? 'Looking for a full group' : 'Looking for a quick group', ready: 'Your group is ready' }[state.status]);
      text(now.querySelector('[data-time]'), state.status === 'queued' ? mmss(t - state.since) : mmss(state.until - t));
      const best = state.status === 'queued' ? state.best : null;
      const seen = {};
      places.forEach((p, i) => {
        const role = PLACES[i];
        seen[role] = (seen[role] || 0) + 1;
        const slot = state.slots?.[i];
        p.classList.toggle('on', state.full ? !!best && best[role] >= seen[role] : !!best && best.waiting > i);
        if (state.status === 'ready') p.classList.toggle('on', !!slot?.ready);
        p.hidden = state.status === 'ready' ? i >= state.slots.length : false;
        put(p, icon(state.status === 'ready' ? slot?.role || role : state.full ? role : 'any'));
      });
      now.querySelector('.gf-places').hidden = state.status === 'roles';
      text(now.querySelector('[data-line]'), state.status === 'queued' ? waitLine(state, t)
        : state.status === 'ready' ? `${finderInstance(state.instance)?.name}. Answer the ready check to go.`
          : `Waiting for ${state.party.filter((m) => !m.roles).map((m) => (m.you ? 'you' : m.name)).join(', ')}.`);
      leave.hidden = state.status === 'ready';
      return;
    }
    const pick = finder.chosen();
    const mates = finder.party?.members?.length > 1 ? finder.party.members : null;
    party.hidden = !mates;
    if (mates) text(party, finder.follows ? 'Your party leader queues for the whole party. You will be asked for your roles.' : `Your party of ${mates.length} queues together. The others will be asked for their roles.`);
    roles.paint();
    hears.querySelector('input').checked = finder.hears;
    for (const [full, b] of kind) {
      b.classList.toggle('on', pick.full === full);
      b.setAttribute('aria-pressed', String(pick.full === full));
    }
    for (const [id, b] of filter) {
      b.classList.toggle('on', only === id);
      b.setAttribute('aria-pressed', String(only === id));
    }
    sortRows();
    const seen = new Set(shown());
    none.hidden = seen.size > 0;
    for (const r of rows) {
      const on = pick.instances.includes(r.id);
      r.row.hidden = !seen.has(r);
      r.row.classList.toggle('on', on);
      r.row.setAttribute('aria-pressed', String(on));
      const live = board?.rows.get(r.id);
      const back = live?.backAt ? live.backAt - t : 0;
      const boss = r.row.querySelector('[data-boss]');
      text(boss, !live || live.boss === null ? '' : live.boss || back <= 0 ? 'Boss is up' : `Boss back in ${mmss(back)}`);
      boss.className = live?.boss ? 'up' : '';
      put(r.row.querySelector('[data-busy]'), [live?.waiting ? `<b>${live.waiting} waiting</b>` : '', live?.inside ? `<small>${live.inside} inside</small>` : ''].join(''));
    }
    const all = seen.size > 0 && [...seen].every((r) => pick.instances.includes(r.id));
    text(every, all ? 'Clear these' : 'Choose all of these');
    every.hidden = !seen.size;
    text(tally, board ? (board.hunters ? `${plural(board.hunters, 'hunter')} in the queue` : 'Nobody in the queue yet') : '');
    const lock = Math.ceil((state.lockUntil - t) / 1000);
    const n = pick.instances.length;
    text(count, lock > 0 ? `You can queue again in ${lock} s` : finder.follows ? 'Only the party leader can queue' : n ? `${plural(n, 'instance')} chosen` : 'Choose at least one instance');
    go.disabled = lock > 0 || finder.follows || !n;
    text(go, mates && !finder.follows ? 'Queue the party' : 'Find a group');
  }

  const off = finder.subscribe(paint);
  const timer = setInterval(paint, 500);
  paint();
  return { root, paint, close() { off(); clearInterval(timer); } };
}

/** What follows a hunter out of the panel: the pill that says they are queued, the role check, the ready check, and the notice that others are looking for a group. */
export function mountFinderOverlay(finder) {
  if (typeof document === 'undefined' || !document.body) return null;
  const root = el('gf-over');
  root.id = 'finder-ui';
  const pill = el('gf-pill', '<button type="button" class="gf-pill-main" aria-label="Open the Group Finder"><i class="gf-spin"></i><span data-text></span></button><button type="button" class="gf-pill-off" aria-label="Leave the queue">✕</button>');
  pill.querySelector('.gf-pill-main').addEventListener('click', () => openFinder(finder.game));
  pill.querySelector('.gf-pill-off').addEventListener('click', () => finder.cancel());

  const ready = el('gf-shade', `<div class="gf-card" role="alertdialog" aria-modal="true" aria-labelledby="gf-ready-name">
    <small>Your group is ready</small><i class="gf-face big"></i><h2 id="gf-ready-name"></h2><p data-role></p><div class="gf-slots"></div><i class="gf-fuse"><em></em></i><p data-wait></p><div class="gf-acts"></div></div>`);
  /** Answered once: the buttons wait for World 1's word, and are free again if it has none (a refusal, a lost frame). */
  const answer = (accept) => {
    if (!finder.answer(accept)) return;
    yes.disabled = no.disabled = true;
    setTimeout(() => { yes.disabled = no.disabled = false; }, 1500);
  };
  const yes = button('mg-btn', 'Enter', () => answer(true));
  const no = button('mg-btn quiet', 'Not now', () => answer(false));
  ready.querySelector('.gf-acts').append(yes, no);

  const check = el('gf-shade', `<div class="gf-card" role="dialog" aria-modal="true" aria-labelledby="gf-check-name">
    <small data-who></small><h2 id="gf-check-name">Choose your roles</h2><p data-where></p><i class="gf-fuse"><em></em></i><div class="gf-acts"></div></div>`);
  let mine = null;
  const cards = roleCards(finder, () => mine || [], (role) => {
    const next = mine.includes(role) ? mine.filter((r) => r !== role) : [...mine, role];
    if (next.length) mine = next;
    paint();
  });
  check.querySelector('.gf-fuse').before(cards.row);
  check.querySelector('.gf-acts').append(
    button('mg-btn', 'Join', () => { if (finder.answerRoles(mine)) finder.choose({ roles: mine }); }),
    button('mg-btn quiet', 'No thanks', () => finder.answerRoles(null)),
  );
  // Like the Colosseum's call to arms (src/ui/coliseumNotices.js): it names nobody and takes no controls away.
  const call = el('gf-call', `<i class="gf-face"></i><div><b data-title></b><span data-line></span> <span class="gf-more"></span></div><div class="gf-acts"></div>`);
  call.setAttribute('role', 'status');
  call.querySelector('.gf-acts').append(button('mg-btn', 'Join', () => finder.joinCall()), button('mg-btn quiet', 'Not now', () => finder.dropCall()));
  call.append(button('gf-link', 'Stop telling me', () => {
    finder.hear(false);
    finder.game?.hud?.toast?.('No more notices. Turn them back on in the Group Finder.', 2800);
  }));
  root.append(pill, call, ready, check);
  document.body.append(root);

  let asked = '';
  let called = '';
  const fuse = (node, state, t) => { node.querySelector('.gf-fuse em').style.transform = `scaleX(${Math.max(0, Math.min(1, (state.until - t) / (state.span || 1))).toFixed(3)})`; };
  function paint() {
    const { state } = finder;
    const t = clock();
    const queued = state.status === 'queued';
    pill.classList.toggle('on', queued || (state.status === 'roles' && !!state.roles.length));
    // The Colosseum's own list stands in the same place (src/ui/coliseumNotices.js).
    pill.classList.toggle('low', !!finder.mmo.coliseum?.queue);
    if (pill.classList.contains('on')) {
      const have = Math.min(FINDER_SIZE, state.best?.waiting || state.party.length);
      text(pill.querySelector('[data-text]'), queued ? (state.quickAt != null && state.quickAt > t ? `Group leaves in ${Math.ceil((state.quickAt - t) / 1000)} s` : `Finding a group · ${have} of ${FINDER_SIZE} · ${mmss(t - state.since)}`) : 'Your party is choosing roles');
    }

    const offered = state.status === 'ready' && state.until > t - 3000;
    ready.classList.toggle('on', offered);
    if (offered) {
      const place = finderInstance(state.instance);
      const me = state.slots.find((s) => s.you);
      if (asked !== state.proposal_id) {
        asked = state.proposal_id;
        yes.disabled = no.disabled = false;
        paintMonsterPortrait(ready.querySelector('.gf-face'), place.boss);
      }
      text(ready.querySelector('h2'), place.name);
      text(ready.querySelector('[data-role]'), `Level ${finderLevel(place.id)}+ · you go as ${me.role === 'dps' ? 'damage' : me.role}`);
      put(ready.querySelector('.gf-slots'), state.slots.map((s) => `<div class="gf-slot${s.ready ? ' ready' : ''}${s.you ? ' you' : ''}">${icon(s.role)}<b>${s.you ? 'You' : esc(s.name || className(s.cls))}</b><small>${s.level ? `Level ${s.level | 0}` : '&nbsp;'}</small><span>${s.ready ? 'Ready' : 'Waiting'}</span></div>`).join(''));
      const left = Math.max(0, Math.ceil((state.until - t) / 1000));
      text(ready.querySelector('[data-wait]'), me.ready ? `Waiting for ${plural(state.slots.filter((s) => !s.ready).length, 'other')} · ${left} s` : `${left} s to answer`);
      ready.querySelector('.gf-acts').hidden = me.ready;
      fuse(ready, state, t);
    }

    const choosing = state.status === 'roles' && !state.roles.length;
    check.classList.toggle('on', choosing);
    if (choosing) {
      mine ||= finder.chosen().roles;
      cards.paint();
      text(check.querySelector('[data-who]'), `${state.party.find((m) => m.leader)?.name || 'Your leader'} wants to queue your party`);
      const names = state.instances.map((id) => finderInstance(id)?.name).filter(Boolean);
      text(check.querySelector('[data-where]'), `${state.full ? 'A full group' : 'A quick group'} for ${names.length === FINDER_INSTANCES.length ? 'any instance' : names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ')}. ${levels(state.instances)}`);
      fuse(check, state, t);
    } else mine = null;
    root.classList.toggle('busy', offered || choosing);

    const arena = document.getElementById('coliseum-ui');
    // The Colosseum's notices stand in the same place. This one waits its turn, and its time with it.
    const held = !!arena?.querySelector('.col-notice.on');
    if (finder.call && held) finder.call.until = t + CALL_SHOWN_MS;
    if (finder.call && t > finder.call.until) finder.call = null;
    // Never over a window the hunter has open.
    const wanted = !!finder.call && !held && !finder.game?.hud?.panelOpen;
    call.classList.toggle('on', wanted);
    if (!wanted) return;
    call.classList.toggle('low', !!arena?.querySelector('.col-pill.on'));
    const say = callLine(finder.call);
    text(call.querySelector('[data-title]'), say.title);
    text(call.querySelector('[data-line]'), say.where);
    text(call.querySelector('.gf-more'), say.more);
    if (called !== finder.call.id) {
      called = finder.call.id;
      paintMonsterPortrait(call.querySelector('.gf-face'), finderInstance(finder.call.instances[0]).boss);
    }
  }
  finder.subscribe(paint);
  setInterval(() => { if (finder.state.status !== 'idle' || finder.call) paint(); }, 250);
  return { root, paint };
}

/** Open the Friends panel at the Group Finder. */
export function openFinder(game) {
  if (!game?.hud) return;
  game.socialFinderTab = true;
  game.hud.openPanel('friends', game);
}
