import { FINDER_INSTANCES, FINDER_ROLES, FINDER_ROLE_LABEL, ROLE_LINE, finderInstance, finderLevel, groupOf, ladder, mostOf, rolesFor } from '../data/groupFinder.js';
import { preparation, rangedPrep } from '../systems/huntPrep.js';
import { questById } from '../data/quests.js';
import { CALL_SHOWN_MS } from '../systems/groupFinder.js';
import { className, clock, el, esc, mmss, put, text } from './coliseumBits.js';
import { button, icon, plural } from './finderBits.js';
import { guidePage, recordLine, recordsPage } from './finderGuide.js';
import { mountRun, runPanel } from './finderRun.js';
import { paintMonsterPortrait } from './hunterPortrait.js';
import { hiredRow } from './finderHires.js';

const DOES = { tank: 'Stands in front and holds the boss', healer: 'Keeps the others on their feet', dps: 'Brings the boss down' };
/** The kinds of group: what they are called, and what they mean for whoever waits. */
const KINDS = [
  ['champions', 'Always a group', 'Champions take the places no hunter comes for. You leave within half a minute.'],
  ['quick', 'Hunters only', 'Two to four hunters, any roles. Leaves half a minute after a second hunter joins. A raid waits for ten.'],
  ['full', 'Full group of hunters', 'One tank, one healer, two damage. In a raid two, two and six. Waits until every place is filled.'],
];
const KIND_NAME = Object.fromEntries(KINDS);
/** The places of a full group, in order: tank, healer, damage, damage. In a raid ten of them. */
const placesOf = (instance) => FINDER_ROLES.flatMap((r) => Array(groupOf(instance).slots[r]).fill(r));
/** The most places there are: a raid's. */
const MOST = Math.max(...FINDER_INSTANCES.map((i) => groupOf(i.id).size));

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
        text(b.querySelector('small'), able ? (finder.champions ? ROLE_LINE : DOES)[role] : `Not for a ${className(finder.cls)}`);
      }
    },
  };
}

const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What a waiting hunter is told: how near the group is, and what it still lacks. */
export function waitLine(state, t = clock()) {
  if (state.paused) return 'Your place is kept, but nobody can call you away right now.';
  const { best } = state;
  if (state.fillAt != null) {
    const left = Math.ceil((state.fillAt - t) / 1000);
    const mates = (best?.waiting || 1) - (state.party?.length || 1);
    return left > 0 ? `${mates > 0 ? `${plural(mates, 'other hunter')} so far.` : state.told ? `${plural(state.told, 'hunter has', 'hunters have')} been told.` : 'Looking for hunters.'} You leave in ${left} s: champions take the empty places.` : 'Your group is about to leave.';
  }
  if (state.quickAt != null) {
    const left = Math.ceil((state.quickAt - t) / 1000);
    return left > 0 ? `${plural(best?.waiting || 2, 'hunter')} so far. Leaves in ${left} s, or at once with ${groupOf(best?.instance).size}.` : 'Your group is about to leave.';
  }
  if (!best || best.waiting <= (state.party?.length || 1)) return `${state.party?.length > 1 ? 'No other hunters for these instances yet.' : 'You are the first in line for these instances.'}${state.told ? ` ${plural(state.told, 'other hunter has', 'other hunters have')} been told.` : ''}`;
  if (!state.full) return `${plural(best.waiting, 'hunter')} waiting for ${finderInstance(best.instance)?.name || 'the same instance'}.`;
  const lacks = FINDER_ROLES.flatMap((r) => {
    const n = groupOf(best.instance).slots[r] - (best[r] || 0);
    return n > 0 ? [r === 'dps' ? `${n} damage` : n > 1 ? `${n} ${FINDER_ROLE_LABEL[r].toLowerCase()}s` : `a ${FINDER_ROLE_LABEL[r].toLowerCase()}`] : [];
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

/** The bosses this hunter's quests ask for right now. Only those that rule an instance: a wraith is anywhere. */
export function questBosses(journal) {
  const out = new Set();
  for (const [id, row] of Object.entries(journal?.state?.quests || {})) {
    if (!row?.started || row.done) continue;
    const step = questById(id)?.steps[row.step];
    if (step?.kind === 'kill') for (const type of step.types || []) if (!COMMON.has(type)) out.add(type);
  }
  return out;
}
const COMMON = new Set(['wraith', 'tuskbeetle']);

/** The Group Finder tab of the Friends panel. Returns { root, paint, close }. */
export function mountFinder(game) {
  const { finder } = game.mmo;
  const root = el('gf');
  let search = '';
  let only = 'all';

  /* the queue, while in it */
  const now = el('gf-now', '<div class="gf-now-head"><i class="gf-spin"></i><b data-title></b><span data-time></span></div><div class="gf-places"></div><p data-line></p><p class="gf-mine" data-mine></p>');
  const leave = button('mg-btn quiet', 'Leave the queue', () => finder.cancel());
  now.append(leave);
  const places = Array.from({ length: MOST }, () => {
    const p = el('gf-place');
    now.querySelector('.gf-places').append(p);
    return p;
  });
  const notice = el('gf-notice', '', 'p');
  notice.setAttribute('role', 'status');
  const group = runPanel(finder);

  /* choices */
  const form = el('gf-form');
  const party = el('gf-party', '', 'p');
  const roles = roleCards(finder, () => finder.chosen().roles, (role) => {
    const has = finder.chosen().roles;
    const next = has.includes(role) ? has.filter((r) => r !== role) : [...has, role];
    // One role always stays chosen: a hunter with none could not queue.
    if (next.length) finder.choose({ roles: next });
  });
  const hint = el('gf-hint', 'Choose every role you are happy to take: you are given one of them.', 'p');
  const kinds = el('gf-kinds');
  const kind = KINDS.map(([id, name, line]) => {
    const b = button('gf-kind', `<b>${name}</b><small>${line}</small>`, () => finder.choose({ kind: id }));
    kinds.append(b);
    return [id, b];
  });

  // A phone on its side has room for the names alone: there the chosen one is explained in a line below them.
  const kindLine = el('gf-kind-line', '', 'p');

  const hired = hiredRow(finder);
  const tools = el('gf-tools');
  const find = el('wg-input mg-input', '', 'input');
  Object.assign(find, { type: 'search', placeholder: 'Find an instance or boss' });
  find.setAttribute('aria-label', 'Find an instance or boss');
  find.addEventListener('input', () => { search = find.value.trim().toLowerCase(); paint(); });
  const filters = el('gf-filters');
  const filter = [['all', 'All'], ['suits', 'My level'], ['quest', 'My quests'], ['Noreldin', 'Noreldin'], ['Casindora', 'Casindora']].map(([id, name]) => {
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
    const row = button('gf-row', `<i class="gf-face"></i><span class="gf-what"><b>${esc(inst.name)}</b><small><em></em><span data-boss></span><span class="gf-quest" hidden>For your quest</span><span class="gf-mark" data-mark></span></small></span><span class="gf-busy" data-busy></span><i class="gf-tick"></i>`, () => {
      const has = finder.chosen().instances;
      finder.choose({ instances: has.includes(inst.id) ? has.filter((id) => id !== inst.id) : [...has, inst.id] });
    });
    paintMonsterPortrait(row.querySelector('.gf-face'), inst.boss);
    const cell = el('gf-cell');
    const guide = button('gf-info', 'Guide', () => open(pages.guide, inst.id));
    guide.setAttribute('aria-label', `Guide to ${inst.name}`);
    cell.append(row, guide);
    return { ...inst, row, cell, guide, words: `${inst.name} ${inst.land} ${inst.boss}`.toLowerCase() };
  });
  /** The levels as they are now, the easiest first: the guild master may set another while this is open. */
  let told = '';
  function sortRows() {
    const now = ladder(finder.level);
    const say = now.map((i) => `${i.id}:${i.level}:${i.bossLevel}:${i.suits}`).join();
    if (say === told) return;
    told = say;
    const place = new Map(now.map((i, n) => [i.id, n]));
    rows.sort((a, b) => place.get(a.id) - place.get(b.id));
    rows.forEach((r, n) => {
      const { level, suits, bossLevel } = now[n];
      Object.assign(r, { level, suits, bossLevel });
      const em = r.row.querySelector('em');
      const raid = groupOf(r.id).size;
      em.textContent = raid > 4 ? `Raid of ${raid} · Boss ${bossLevel}` : bossLevel > level ? `Lv ${level}+ · Boss ${bossLevel}` : `Level ${level}+`;
      em.classList.toggle('hard', !suits);
      em.title = `For hunters of level ${level} and up${suits ? '' : ', well above yours'}`;
      list.append(r.cell);
    });
  }
  const none = el('mg-social-empty', 'No instance matches that.', 'p');
  const shown = () => rows.filter((r) => (only === 'all' || (only === 'suits' ? r.suits : only === 'quest' ? r.quest : r.land === only)) && r.words.includes(search));

  const relic = game.catalog?.pinned?.('relic');
  const source = relic && finderInstance(relic.instance);
  const huntRelic = button('gf-link', '', () => {
    if (source && !finder.follows) {
      search = find.value = '';
      only = 'all';
      finder.choose({ instances: [source.id] });
    }
  });
  huntRelic.hidden = !source || finder.follows;
  if (source) text(huntRelic, 'Select only ' + source.name + ' for ' + relic.name);
  const escapeSkill = () => finder.cls === 'ranger' ? 'disengage' : finder.cls === 'mage' ? 'blink' : null;
  function openSlot() {
    const id = escapeSkill();
    const slots = game.progress?.equipped?.() || [];
    if (!id || !game.progress?.hasSkill?.(id) || slots.includes(id) || game.hud?.hotbarLocked || game.mmo?.pvpMatchId) return -1;
    // Leave a Mage's implicit Spirit Bolt in place.
    return slots.findIndex((skill, i) => !skill && (i !== 0 || id !== 'blink'));
  }
  const equip = button('gf-link', '', () => {
    const slot = openSlot();
    if (slot >= 0 && game.equipSkill(slot, escapeSkill())) paint();
  });
  const kit = el('gf-hint', '', 'p');
  const ranged = el('gf-hint', '', 'p');
  const foot = el('gf-foot');
  const count = el('gf-count');
  const go = button('mg-btn gf-go', 'Join the queue', () => finder.queue());
  foot.append(count, go);
  const hears = el('gf-hears', '<input type="checkbox"> Tell me when hunters are looking for a group', 'label');
  hears.querySelector('input').addEventListener('change', (e) => finder.hear(e.target.checked));
  form.append(party, el('mg-social-h', 'Your role'), roles.row, hint, el('mg-social-h', 'Your group'), kinds, kindLine, hired.root, el('mg-social-h', 'Instances'), tools, huntRelic, el('gf-bar'), list, none, kit, ranged, equip, hears, foot);
  const tally = el('gf-tally', '', 'span');
  const board = button('gf-link', 'Most cleared', () => open(pages.records));
  form.querySelector('.gf-bar').append(tally, board, every);
  /* the pages that take the place of the choices: an instance, and who has cleared the most */
  let page = null;
  let from = 0;
  const scroller = () => { let n = root.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; return n; };
  function open(next, id) {
    const box = scroller();
    if (next && !page) from = box?.scrollTop || 0;
    const was = page;
    page = next;
    next?.show(id);
    paint();
    if (box) box.scrollTop = next ? 0 : from;
    if (next) next.root.querySelector('h3').focus({ preventScroll: true });
    else if (was === pages.guide) rows.find((r) => r.id === was.id)?.guide.focus({ preventScroll: true });
  }
  const pages = { guide: guidePage(finder, () => open(null)), records: recordsPage(finder, () => open(null)) };
  const closed = el('mg-social-note', 'The Group Finder is not open on this server yet. It comes with the next update of World 1.', 'p');
  root.append(closed, notice, group.root, now, pages.guide.root, pages.records.root, form);

  function paint() {
    const { state, board: live } = finder;
    const t = clock();
    closed.hidden = finder.available;
    const idle = state.status === 'idle';
    // While a group is under way it stands in place of the choices; once its work is done there is both.
    const { run } = finder;
    group.root.hidden = !finder.available || !run || !idle;
    if (!group.root.hidden) group.paint(run, t);
    now.hidden = !finder.available || idle;
    const choosing = finder.available && idle && !(run && !run.done);
    // Queued, or in a group: there is nothing left to choose, and whoever comes back finds the list.
    if (!choosing) page = null;
    form.hidden = !choosing || !!page;
    for (const p of Object.values(pages)) p.root.hidden = p !== page;
    page?.paint();
    if (page) group.root.hidden = true;
    board.hidden = !finder.keeps;
    notice.hidden = !finder.available || !finder.notice || t - finder.notice.at > 20_000;
    if (!notice.hidden) {
      text(notice, finder.notice.text);
      notice.classList.toggle('out', finder.notice.tone === 'out');
    }
    if (!finder.available) return;
    if (!idle) {
      text(now.querySelector('[data-title]'), { roles: 'Your party is choosing roles', queued: `${plural(state.instances?.length || 1, 'instance')} · ${state.full ? KIND_NAME.full : state.fill ? 'looking for hunters' : KIND_NAME.quick}`, ready: 'Your group is ready' }[state.status]);
      text(now.querySelector('[data-time]'), state.status === 'queued' ? mmss(t - state.since) : mmss(state.until - t));
      const best = state.status === 'queued' ? state.best : null;
      const seen = {};
      const mine = state.status === 'queued' && state.roles?.length ? `You go as ${state.roles.map((r) => FINDER_ROLE_LABEL[r].toLowerCase()).join(' or ')}${state.hires?.length ? `, with ${listed(state.hires.map((h) => h.name))}` : ''}.` : '';
      text(now.querySelector('[data-mine]'), mine);
      const wanted = placesOf(state.status === 'ready' ? state.instance : best?.instance || state.instances?.[0]);
      now.querySelector('.gf-places').classList.toggle('many', (state.status === 'ready' ? state.slots.length : wanted.length) > 4);
      places.forEach((p, i) => {
        const role = wanted[i];
        seen[role] = (seen[role] || 0) + 1;
        const slot = state.slots?.[i];
        p.classList.toggle('on', state.full ? !!best && best[role] >= seen[role] : !!best && best.waiting > i);
        if (state.status === 'ready') p.classList.toggle('on', !!slot?.ready);
        p.hidden = i >= (state.status === 'ready' ? state.slots : wanted).length;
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
    hired.paint();
    hint.hidden = rolesFor(finder.cls).length < 2;
    hears.querySelector('input').checked = finder.hears;
    for (const [id, b] of kind) {
      b.hidden = id === 'champions' && !finder.champions;
      b.classList.toggle('on', pick.kind === id);
      b.setAttribute('aria-pressed', String(pick.kind === id));
    }
    text(kindLine, KINDS.find(([id]) => id === pick.kind)?.[2] || '');
    const wanted = questBosses(game.journal);
    for (const r of rows) {
      r.quest = wanted.has(r.boss);
      r.row.querySelector('.gf-quest').hidden = !r.quest;
    }
    const quests = rows.some((r) => r.quest);
    if (!quests && only === 'quest') only = 'all';
    for (const [id, b] of filter) {
      if (id === 'quest') b.hidden = !quests;
      b.classList.toggle('on', only === id);
      b.setAttribute('aria-pressed', String(only === id));
    }
    sortRows();
    const seen = new Set(shown());
    none.hidden = seen.size > 0;
    for (const r of rows) {
      const on = pick.instances.includes(r.id);
      r.cell.hidden = !seen.has(r);
      r.guide.hidden = !finder.keeps;
      text(r.row.querySelector('[data-mark]'), recordLine(finder.groups.dens[r.id], true));
      r.row.classList.toggle('on', on);
      r.row.setAttribute('aria-pressed', String(on));
      const there = live?.rows.get(r.id);
      const back = there?.backAt ? there.backAt - t : 0;
      const boss = r.row.querySelector('[data-boss]');
      text(boss, !there || there.boss === null ? '' : there.boss || back <= 0 ? 'Boss is up' : `Boss back in ${mmss(back)}`);
      boss.className = there?.boss ? 'up' : '';
      put(r.row.querySelector('[data-busy]'), [there?.waiting ? `<b>${there.waiting} waiting</b>` : '', there?.inside ? `<small>${there.inside} inside</small>` : ''].join(''));
    }
    const all = seen.size > 0 && [...seen].every((r) => pick.instances.includes(r.id));
    text(every, all ? 'Clear these' : 'Choose all of these');
    every.hidden = !seen.size;
    text(tally, live ? (live.hunters ? `${plural(live.hunters, 'hunter')} in the queue` : 'Nobody in the queue yet') : '');
    const lock = Math.ceil((state.lockUntil - t) / 1000);
    const n = pick.instances.length;
    kit.hidden = !n;
    text(kit, preparation(game, rows.filter(r => pick.instances.includes(r.id))));
    const tip = rangedPrep(game);
    ranged.hidden = !tip || !n;
    text(ranged, tip);
    const slot = openSlot();
    equip.hidden = !n || slot < 0;
    if (slot >= 0) text(equip, 'Equip ' + (escapeSkill() === 'blink' ? 'Blink' : 'Disengage') + ' in slot ' + (slot + 1));
    huntRelic.hidden = !source || finder.follows;
    const offline = mates?.some(m => m.online === false);
    text(count, offline ? 'Wait for your party to come online' : lock > 0 ? `You can queue again in ${lock} s` : finder.follows ? 'Only the party leader can queue' : n ? `${pick.roles.map((r) => FINDER_ROLE_LABEL[r]).join(' or ')} · ${plural(n, 'instance')}${pick.hires.length ? ` · ${pick.hires.length} hired` : ''}` : 'Choose at least one instance');
    go.disabled = lock > 0 || finder.follows || !!offline || !n;
    text(go, mates && !finder.follows ? 'Queue the party' : 'Join the queue');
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
    <small data-head></small><i class="gf-face big"></i><h2 id="gf-ready-name"></h2><p data-role></p><div class="gf-slots"></div><i class="gf-fuse"><em></em></i><p data-wait></p><div class="gf-acts"></div></div>`);
  /** Answered once: the buttons wait for World 1's word, and are free again if it has none (a refusal, a lost frame). */
  let answerTimer;
  const answer = (accept) => {
    if (!finder.answer(accept)) return;
    yes.disabled = no.disabled = true;
    answerTimer = setTimeout(() => { yes.disabled = no.disabled = false; }, 1500);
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
  const near = el('gf-near', '<i class="gf-face"></i><div><b data-title></b><span data-line></span></div>');
  const nearGo = button('mg-btn', 'Find a group', () => finder.queueFor(near.dataset.id));
  near.append(nearGo);
  root.append(pill, call, near, ready, check);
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
      const size = state.best ? groupOf(state.best.instance).size : mostOf(state.instances || []);
      const have = Math.min(size, state.best?.waiting || state.party.length);
      text(pill.querySelector('[data-text]'), queued ? (state.paused ? 'Group search paused · place held' : state.fillAt != null ? (state.fillAt > t ? `${plural(state.best?.waiting || 1, 'hunter')} · leaves in ${Math.ceil((state.fillAt - t) / 1000)} s` : 'Your group is about to leave') : state.quickAt != null && state.quickAt > t ? `Group leaves in ${Math.ceil((state.quickAt - t) / 1000)} s` : `Finding a group · ${have} of ${size} · ${mmss(t - state.since)}`) : 'Your party is choosing roles');
    }

    const offered = state.status === 'ready' && state.until > t;
    ready.classList.toggle('on', offered);
    if (offered) {
      const place = finderInstance(state.instance);
      const me = state.slots.find((s) => s.you);
      if (asked !== state.proposal_id) {
        clearTimeout(answerTimer);
        asked = state.proposal_id;
        yes.disabled = no.disabled = false;
        paintMonsterPortrait(ready.querySelector('.gf-face'), place.boss);
      }
      text(ready.querySelector('[data-head]'), state.joining ? 'A group on its way has a place for you' : 'Your group is ready');
      text(ready.querySelector('h2'), place.name);
      text(ready.querySelector('[data-role]'), `Level ${finderLevel(place.id)}+ · you go as ${me.role === 'dps' ? 'damage' : me.role}`);
      ready.querySelector('.gf-slots').classList.toggle('many', state.slots.length > 4);
      put(ready.querySelector('.gf-slots'), state.slots.map((s) => `<div class="gf-slot${s.ready ? ' ready' : ''}${s.you ? ' you' : ''}">${icon(s.role)}<b>${s.you ? 'You' : esc(s.name || className(s.cls))}</b><small>${s.hired ? 'Hired' : s.champion ? 'Champion' : s.level ? `Level ${s.level | 0}` : '&nbsp;'}</small><span>${s.going ? 'Inside' : s.ready ? 'Ready' : 'Waiting'}</span></div>`).join(''));
      const left = Math.max(0, Math.ceil((state.until - t) / 1000));
      text(ready.querySelector('[data-wait]'), me.ready ? `Waiting for ${plural(state.slots.filter((s) => !s.ready).length, 'other')} · ${left} s` : `${left} s to answer`);
      ready.querySelector('.gf-acts').hidden = me.ready;
      fuse(ready, state, t);
    }

    const choosing = state.status === 'roles' && state.until > t && !state.roles.length;
    check.classList.toggle('on', choosing);
    if (choosing) {
      mine ||= finder.chosen().roles;
      cards.paint();
      text(check.querySelector('[data-who]'), `${state.party.find((m) => m.leader)?.name || 'Your leader'} wants to queue your party`);
      const names = state.instances.map((id) => finderInstance(id)?.name).filter(Boolean);
      text(check.querySelector('[data-where]'), `${state.full ? 'A full group of hunters' : state.fill ? 'A group' : 'A group of hunters only'} for ${names.length === FINDER_INSTANCES.length ? 'any instance' : names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ')}. ${levels(state.instances)}`);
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
  const group = mountRun(finder, root);
  /** At the gate of an instance the queue for it is one press away. */
  function paintNear() {
    const g = finder.game;
    const at = finder.available && finder.state.status === 'idle' && !finder.run && !finder.call && !finder.follows && g?.started && !g.hud?.panelOpen && !g.targeting?.current && g.world?.realm === 'over' && !finder.mmo.coliseum?.match && !finder.mmo.coliseum?.queue ? gateNear(g.player?.pos) : null;
    near.classList.toggle('on', !!at);
    if (!at) return;
    const as = finder.chosen().roles.map((r) => FINDER_ROLE_LABEL[r].toLowerCase()).join(' or ');
    if (near.dataset.id === at.id && near.dataset.as === as) return;
    Object.assign(near.dataset, { id: at.id, as });
    paintMonsterPortrait(near.querySelector('.gf-face'), at.boss);
    text(near.querySelector('[data-title]'), at.name);
    text(near.querySelector('[data-line]'), `Level ${finderLevel(at.id)}+ · you go as ${as}`);
  }
  const off = finder.subscribe(() => { paint(); group.paint(); });
  const timer = setInterval(() => {
    if (finder.state.status !== 'idle' || finder.call) paint();
    if (finder.run || finder.report) group.paint();
    paintNear();
  }, 250);
  return {
    root, paint,
    dispose() {
      off();
      clearTimeout(answerTimer);
      clearInterval(timer);
      group.dispose();
      root.remove();
    },
  };
}

/** The instance whose gate a hunter stands before, or null. */
export const gateNear = (pos) => (pos && FINDER_INSTANCES.find((i) => i.out && Math.hypot(i.out.x - pos.x, i.out.z - pos.z) < 9)) || null;

/** Open the Friends panel at the Group Finder. */
export function openFinder(game) {
  if (!game?.hud) return;
  game.socialFinderTab = true;
  game.hud.openPanel('friends', game);
}
