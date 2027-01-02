/**
 * A group of the Group Finder on its way through an instance, as its hunters see it (World 1 tells it, server/finderRuns.js):
 * the frame under their own health with the instance, the boss and everybody in the group; the way back in when they are
 * outside; and what everybody did once the boss has fallen.
 */
import { FINDER_ROLES, FINDER_ROLE_LABEL, HELP_REACH, ROLE_SKILLS, finderInstance, finderLevel, groupOf, votesOut } from '../data/groupFinder.js';
import { monsterById } from '../data/catalog.js';
import { keyLabel } from '../engine/keybinds.js';
import { button, icon, plural } from './finderBits.js';
import { bossTip } from './finderGuide.js';
import { className, clock, el, esc, mmss, num, put, text } from './coliseumBits.js';
import { paintHunterPortrait, paintMonsterPortrait } from './hunterPortrait.js';

/** What a boss is called in a line that has little room: the name without the title after it. */
const bossName = (type) => (monsterById(type)?.name || 'The boss').split(',')[0];
/** What to know about a boss is shown to whoever has cleared its instance fewer times than this, from so near, for so long. */
const TIP_CLEARS = 3;
const TIP_NEAR = 24;
const TIP_MS = 9000;
const share = (n, of) => Math.max(0, Math.min(1, n / (of || 1)));

/** What stands under somebody's health: only what the group needs to know. */
export function memberLine(m) {
  if (m.away) return 'Lost connection';
  if (m.hp <= 0 && m.help) return m.help.done > 0 ? `${m.help.by} helps them up` : `${m.help.by} is on the way`;
  if (m.hp <= 0) return m.up_in ? `Down, back in ${m.up_in} s` : 'Down';
  if (!m.here) return 'Not in the instance';
  if (m.idle) return 'Standing idle';
  if (m.on && m.role !== 'tank') return `${plural(m.on, 'foe')} on them`;
  return `${FINDER_ROLE_LABEL[m.role]} · ${m.champion && !m.hired ? 'champion' : `level ${m.level}`}`;
}
/** How far the group has come. */
export function goalLine(run, t = clock()) {
  const { goal, boss } = run;
  if (run.done) return 'Cleared';
  if (goal.need > 1) return `${bossName(goal.type)}: ${goal.done} of ${goal.need}`;
  if (boss && !boss.up) return run.bossAt > t ? `Boss back in ${mmss(run.bossAt - t)}` : 'The boss is on its way back';
  return bossName(goal.type);
}

/** The one of the sheet who did most of something, or null when nobody did any. */
const most = (sheet, of) => sheet.reduce((a, b) => (b[of] > (a?.[of] || 0) ? b : a), null);
/** What everybody did, as rows. */
export function sheetRows(sheet) {
  const top = Math.max(1, ...sheet.map((s) => s.dealt));
  const best = { dealt: most(sheet, 'dealt'), mended: most(sheet, 'mended'), taken: most(sheet, 'taken') };
  const cell = (s, of) => `<td class="${best[of] === s ? 'best' : ''}">${num(s[of])}</td>`;
  return `<thead><tr><th></th><th>Damage</th><th>Healing</th><th>Taken</th><th>Falls</th></tr></thead><tbody>${sheet.map((s) => `<tr class="${s.you ? 'you' : ''}"><th scope="row">${icon(s.role)}<span><b>${s.you ? 'You' : esc(s.name)}</b><small>${s.hired ? 'Hired' : s.champion ? 'Champion' : className(s.cls)}</small></span><i class="gf-dealt" style="--w:${(share(s.dealt, top) * 100).toFixed(1)}%"></i></th>${cell(s, 'dealt')}${cell(s, 'mended')}${cell(s, 'taken')}<td>${s.falls || '–'}</td></tr>`).join('')}</tbody>`;
}

/** What the hunter is told of their own record, or of why there is none this time. */
export function markLine(mark, took) {
  if (!mark) return '';
  if (!mark.ms) return 'Cleared, without a time: you joined late, or others wore the boss down.';
  if (mark.first) return 'Your first time through. That is the time to beat.';
  if (mark.best) return `Your best yet, ${mmss(Math.max(1000, mark.was - took))} quicker than before.`;
  return `Cleared ${plural(mark.n, 'time')}. Your best is ${mmss(mark.was)}.`;
}
/** Where the group could go next, one press for each. Returns { root, paint(run, t) }: hidden while there is nowhere to go. */
function onwardRow(finder) {
  const root = el('gf-onward', '<h4 data-head></h4><div class="gf-next"></div>');
  let shown = '';
  return {
    root,
    paint(run, t) {
      const { onward } = run || {};
      root.hidden = !run?.done || !onward || finder.state.status !== 'idle';
      if (root.hidden) return;
      const hunters = run.members.filter((m) => !m.champion).length;
      const left = Math.max(0, Math.ceil((run.onwardAt - t) / 1000));
      text(root.querySelector('[data-head]'), run.onwardAt ? `${onward.you ? 'Waiting for the others' : 'Your group is choosing'} · leaves in ${left} s` : hunters > 1 ? 'Go on together: where to?' : 'Go on with your champions');
      const key = `${run.run_id}${onward.options}`;
      const row = root.querySelector('.gf-next');
      if (shown !== key) {
        shown = key;
        row.replaceChildren(...onward.options.map((id) => {
          const place = finderInstance(id);
          const b = button('gf-on', `<i class="gf-face"></i><span><b>${esc(place.name)}</b><small></small></span>`, () => finder.goOn(id));
          b.dataset.id = id;
          paintMonsterPortrait(b.querySelector('.gf-face'), place.boss);
          return b;
        }));
      }
      for (const b of row.children) {
        const names = onward.votes[b.dataset.id] || [];
        b.classList.toggle('on', onward.you === b.dataset.id);
        b.setAttribute('aria-pressed', String(onward.you === b.dataset.id));
        text(b.querySelector('small'), names.length ? names.join(', ') : `Level ${finderLevel(b.dataset.id)}+`);
      }
    },
  };
}

/** A row of the frame for each of the group, kept from one frame to the next so that a tap is never lost under the finger. */
function memberRows(finder, list) {
  const rows = new Map();
  const make = (m) => {
    const row = button('gf-mate', `<span class="hunter-portrait"></span>${icon(m.role)}<span class="gf-mate-what"><b></b><span class="mg-hp" role="meter" aria-label="Health"><i></i></span><small></small></span><em class="gf-on-them"></em>`, () => {
      const g = finder.game;
      const figure = g?.remotes?.get?.(`wv:${m.id}`);
      if (figure) g.targeting?.select('hunter', figure);
      else g?.hud?.toast?.(`${m.name} is out of sight.`, 1400);
    });
    row.dataset.id = m.id;
    return row;
  };
  return (members) => {
    const others = members.filter((m) => !m.you);
    list.classList.toggle('many', others.length > 4);
    for (const [id, row] of rows) if (!others.some((m) => m.id === id && row.dataset.role === m.role)) { row.remove(); rows.delete(id); }
    others.forEach((m, n) => {
      let row = rows.get(m.id);
      if (!row) {
        row = make(m);
        row.dataset.role = m.role;
        rows.set(m.id, row);
      }
      if (list.children[n] !== row) list.insertBefore(row, list.children[n] || null);
      const hp = share(m.hp, m.max_hp);
      row.classList.toggle('down', m.hp <= 0 || !!m.away);
      row.classList.toggle('low', hp > 0 && hp < 0.35);
      row.classList.toggle('hunted', !!m.on && m.role !== 'tank' && m.hp > 0);
      text(row.querySelector('.gf-on-them'), m.on && m.hp > 0 ? String(m.on) : '');
      row.title = `Target ${m.name}, ${FINDER_ROLE_LABEL[m.role].toLowerCase()}`;
      text(row.querySelector('b'), m.name);
      text(row.querySelector('small'), memberLine(m));
      const meter = row.querySelector('.mg-hp');
      meter.setAttribute('aria-valuenow', String(Math.round(hp * 100)));
      meter.firstChild.style.width = `${(hp * 100).toFixed(0)}%`;
      const figure = finder.game?.remotes?.get?.(`wv:${m.id}`);
      if (figure || !row.dataset.seen) {
        paintHunterPortrait(row.querySelector('.hunter-portrait'), m.name, figure?.look, figure?.portraitArmor, m.cls);
        if (figure) row.dataset.seen = '1';
      }
    });
  };
}

/** Whether what this role can do would help just now. */
export function roleWanted(run, role) {
  const others = run.members.filter((m) => m.here && !m.away);
  if (role === 'tank') return others.some((m) => m.role !== 'tank' && m.hp > 0 && m.on);
  if (role === 'healer') return others.some((m) => m.hp <= 0) || others.filter((m) => m.hp < m.max_hp * 0.6).length > 0;
  return !!run.boss?.fighting;
}
/** The skill of the hunter's role: beside their own five on a computer, among the round ones on a phone. Returns { paint(run, t) }. */
function roleButton(finder) {
  const make = (cls, home) => {
    const b = button(cls, '<span class="gf-role-face"></span><em></em><kbd></kbd>', () => {});
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); finder.useRole(); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) finder.useRole(); } });
    b.hidden = true;
    document.getElementById(home)?.append(b);
    return b;
  };
  const all = [make('gf-role-skill', 'cast-buttons'), make('gf-role-skill touch', 'touch-btns')];
  let shown = '';
  return {
    dispose() { for (const b of all) b.remove(); },
    paint(run, t) {
      const { role } = finder;
      const me = role && run.members.find((m) => m.you);
      const off = !role || !me.here;
      const skill = ROLE_SKILLS[role];
      const left = Math.max(0, finder.skillAt - t);
      const key = keyLabel(finder.game?.input?.binds?.keysFor?.('role')?.[0] || '');
      for (const b of all) {
        b.hidden = off;
        if (off) continue;
        if (shown !== role) {
          b.dataset.role = role;
          b.querySelector('.gf-role-face').innerHTML = icon(role);
        }
        b.title = `${skill.name}: ${skill.line}`;
        b.setAttribute('aria-label', `${skill.name}${left ? `, ready in ${Math.ceil(left / 1000)} seconds` : ''}`);
        b.style.setProperty('--left', `${((left / skill.rest) * 360).toFixed(0)}deg`);
        text(b.querySelector('em'), left ? String(Math.ceil(left / 1000)) : '');
        text(b.querySelector('kbd'), key);
        b.classList.toggle('rests', left > 0);
        b.classList.toggle('want', !left && me.hp > 0 && roleWanted(run, role));
      }
      if (!off) shown = role;
    },
  };
}

/** The orders of the champions, and the way out. */
function runActions(finder) {
  const row = el('gf-orders');
  const say = [['follow', 'Stay with me'], ['lead', 'Lead on']].map(([id, name]) => {
    const b = button('gf-order', name, () => finder.order(id));
    row.append(b);
    return [id, b];
  });
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'What your champions do');
  return {
    row,
    paint(run) {
      row.hidden = run.done || !run.members.some((m) => m.champion);
      for (const [id, b] of say) {
        b.classList.toggle('on', run.orders === id);
        b.setAttribute('aria-pressed', String(run.orders === id));
      }
    },
  };
}

/** The group in the Group Finder's own tab, in place of the choices. */
export function runPanel(finder) {
  const root = el('gf-run-panel', `<div class="gf-run-head"><i class="gf-face big"></i><div><small data-kind></small><b data-name></b><p data-goal></p></div></div><div class="gf-slots"></div><p class="gf-run-note" data-skill></p><p class="gf-run-note" data-note></p>`);
  const orders = runActions(finder);
  const acts = el('gf-acts');
  const back = button('mg-btn', 'Return to your group', () => finder.goBack());
  const leave = button('mg-btn quiet', 'Leave the group', () => finder.leaveRun());
  const call = button('mg-btn', 'Call champions', () => finder.callChampions());
  acts.append(back, call, leave);
  const onward = onwardRow(finder);
  root.append(onward.root, orders.row, acts);
  // Asked twice, like leaving: the second press within three seconds is the vote.
  let sure = null;
  root.querySelector('.gf-slots').addEventListener('click', (e) => {
    const b = e.target.closest('[data-out]');
    if (!b) return;
    if (sure?.id === b.dataset.out && clock() < sure.until) { finder.sendOut(sure.id); sure = null; } else sure = { id: b.dataset.out, until: clock() + 3000 };
    finder.changed();
  });
  /** The way to do without a hunter who is no help, where the group may. */
  const outButton = (run, m) => {
    if (!finder.keeps || run.done || m.you || m.champion) return '';
    const need = votesOut(run.members.filter((o) => !o.champion).length - 1, m.away || !m.here || m.idle);
    if (!need) return '';
    if (m.out_you) return `<small class="gf-voted">${m.out} of ${need} votes</small>`;
    return `<button type="button" class="gf-link" data-out="${esc(m.id)}">${sure?.id === m.id && clock() < sure.until ? 'Tap again' : m.out ? `Vote out (${m.out} of ${need})` : need > 1 ? 'Vote out' : 'Send out'}</button>`;
  };
  return {
    root,
    paint(run, t) {
      const place = finderInstance(run.instance);
      const me = run.members.find((m) => m.you);
      paintMonsterPortrait(root.querySelector('.gf-face'), place.boss);
      text(root.querySelector('[data-kind]'), run.done ? 'Your group is done here' : `Your group · ${mmss(t - run.startedAt)}`);
      text(root.querySelector('[data-name]'), place.name);
      text(root.querySelector('[data-goal]'), `${goalLine(run, t)}${run.done ? ` in ${mmss(run.took)}` : ''} · ${run.felled} felled`);
      put(root.querySelector('.gf-slots'), run.members.map((m) => `<div class="gf-slot${m.you ? ' you' : ''}${m.hp > 0 && !m.away ? ' ready' : ''}">${icon(m.role)}<b>${m.you ? 'You' : esc(m.name)}</b><small>${esc(memberLine(m))}</small>${outButton(run, m)}</div>`).join(''));
      const skill = ROLE_SKILLS[finder.role];
      text(root.querySelector('[data-skill]'), skill ? `${skill.name}: ${skill.line} ${finder.skillHint(finder.role, false)}` : '');
      text(root.querySelector('[data-note]'), run.done ? (run.onward ? 'Stay and loot first if you like: your group waits for you to choose.' : 'Choose where to go next below, or stay and loot.') : run.open ? 'Hunters who queue for this instance can take a champion\'s place.' : '');
      orders.paint(run);
      onward.paint(run, t);
      back.hidden = !!me?.here || run.done;
      call.hidden = !finder.keeps || run.done || run.members.length >= groupOf(run.instance).size;
    },
  };
}

/** The frame, the way back in, and the report. Returns { paint }. */
export function mountRun(finder, over) {
  /* the frame, under the hunter's own */
  const frame = el('mg-frame pe', '', 'section');
  frame.id = 'run-frame';
  frame.hidden = true;
  frame.setAttribute('aria-label', 'Your group');
  frame.innerHTML = '<button type="button" class="gf-run-top" aria-expanded="true"><b data-name></b><span data-time></span></button><div class="gf-boss"><span data-goal></span><small data-left></small><i class="mg-hp"><i></i></i></div><div class="gf-mates"></div>';
  // On a computer everything is open and a click folds it away; on a phone on its side it is the other way about.
  const top = frame.querySelector('.gf-run-top');
  top.addEventListener('click', () => {
    const other = frame.classList.toggle('other');
    top.setAttribute('aria-expanded', String(!!window.matchMedia?.('(max-height: 480px)').matches === other));
  });
  const mates = memberRows(finder, frame.querySelector('.gf-mates'));
  const orders = runActions(finder);
  let leaveTimer;
  const leave = button('gf-link', 'Leave the group', () => {
    // Asked twice, and never by a window over a fight.
    if (leave.dataset.sure) { finder.leaveRun(); return; }
    leave.dataset.sure = '1';
    leave.textContent = 'Tap again to leave';
    leaveTimer = setTimeout(() => { delete leave.dataset.sure; leave.textContent = 'Leave the group'; }, 3000);
  });
  // One press, and the foe this hunter has targeted is the one everybody goes for.
  const mark = button('gf-mark-it', `${icon('mark')}<span></span>`, () => finder.markTarget());
  mark.hidden = true;
  const foot = el('gf-run-foot');
  foot.append(orders.row, leave);
  frame.append(foot);
  const dock = document.getElementById('party-dock');
  dock?.before(frame);

  /* outside, while the others are in there */
  const back = el('gf-back', '<div><b>Your group is still inside</b><span data-where></span></div>');
  back.setAttribute('role', 'status');
  back.append(button('mg-btn', 'Return', () => finder.goBack()), button('mg-btn quiet', 'Leave group', () => finder.leaveRun()));

  /* the report */
  const report = el('gf-report', '<div class="gf-report-head"><i class="gf-face big"></i><div><small>Instance cleared</small><h2></h2><p data-line></p><p class="gf-best" data-mark></p></div></div><div class="gf-sheet"><table></table></div><p data-loot></p><p data-lead></p><div class="gf-acts"></div>');
  report.setAttribute('role', 'dialog');
  report.setAttribute('aria-label', 'What your group did');
  const next = button('mg-btn', 'Find the next group', () => { if (finder.queue()) finder.read(); });
  const onward = onwardRow(finder);
  report.querySelector('.gf-acts').before(onward.root);
  report.querySelector('.gf-acts').append(next, button('mg-btn quiet', 'Close', () => finder.read()));
  over.append(back, report);

  /* the group's mark, over the foe's head, and what to know about the boss as it is met */
  const pin = el('gf-pin', `${icon('mark')}<span>Attack this</span>`);
  pin.hidden = true;
  const tip = el('gf-tip', '<i class="gf-face"></i><div><b></b><span></span></div>');
  tip.setAttribute('role', 'status');
  /* over whoever of the group has fallen: where they lie, and how far they are up again */
  const fallen = el('gf-pin gf-lift', `${icon('healer')}<span></span><i></i>`);
  fallen.hidden = true;
  const skill = roleButton(finder);
  over.append(pin, fallen, tip, mark);
  const foeOf = (id) => finder.game?.monsters?.find((m) => !m.dead && String(m.serverId) === String(id)) || null;
  let following = null;
  /** With the screen's own beat, for as long as there is a mark. */
  function follow() {
    const foe = finder.run?.target ? foeOf(finder.run.target) : null;
    const down = lying(finder.run);
    following = null;
    point(pin, foe, 'Attack this');
    point(fallen, down?.at, down && (down.m.help?.done > 0 ? `${down.m.name} is getting up` : down.near ? 'Stay beside them' : `Help ${down.m.name} up`));
    if (down) fallen.style.setProperty('--done', String(down.m.help?.done || 0));
    if (finder.run?.target || down) following = requestAnimationFrame(follow);
  }
  /** Whoever of the others lies nearest, or null. */
  function lying(run) {
    const p = finder.game?.player;
    if (!finder.skills || !run || run.done || !p || p.dead) return null;
    let best = null;
    for (const m of run.members) {
      const at = !m.you && m.here && !m.away && m.hp <= 0 && finder.figure(m.id);
      const d = at && Math.hypot(at.x - p.pos.x, at.z - p.pos.z);
      if (at && d < 60 && (!best || d < best.d)) best = { m, at, d, near: d <= HELP_REACH };
    }
    return best;
  }
  /** A sign over something in the world, or as far that way as the screen goes. */
  function point(sign, foe, what) {
    let seen = false;
    const p = finder.game?.player?.pos;
    if (foe && p) {
      const d = Math.hypot(foe.x - p.x, foe.z - p.z);
      const spot = (x, y, z) => {
        const [sx, sy, on] = finder.game.screenOf(x, y, z, true);
        return on && sx > 50 && sx < innerWidth - 50 && sy > 64 && sy < innerHeight - 90 ? [sx, sy] : null;
      };
      let at = spot(foe.x, (foe.y || 0) + (foe.height || 1.6) + 0.5, foe.z);
      const away = !at;
      // Out of sight: as far that way as the screen goes, with how far it is.
      for (let k = Math.min(d, 20); !at && k > 1; k -= 0.5) at = spot(p.x + ((foe.x - p.x) / d) * k, p.y + 1, p.z + ((foe.z - p.z) / d) * k);
      seen = !!at;
      if (at) sign.style.transform = `translate(${Math.round(at[0])}px, ${Math.round(at[1])}px) translate(-50%, -100%)`;
      text(sign.querySelector('span'), away ? `${what}, ${Math.round(d)} m` : what);
    }
    sign.hidden = !seen || !!finder.game?.hud?.panelOpen;
  }
  /** Under the frame of the hunter's own target, whatever screen it is on. */
  function paintMark(run) {
    const g = finder.game;
    const mine = g?.targeting?.monster;
    const by = mine?.serverId && document.getElementById('target-frame');
    const can = !!run && !run.done && finder.marks && !!by && !by.hidden && !g.hud?.panelOpen && finderInstance(run.instance).instance.contains(mine.x, mine.z);
    mark.hidden = !can;
    if (!can) return;
    const r = by.getBoundingClientRect();
    mark.style.left = `${Math.round(r.left)}px`;
    mark.style.top = `${Math.round(r.bottom + 6)}px`;
    text(mark.querySelector('span'), String(mine.serverId) === run.target ? 'Take the mark off' : 'Mark for the group');
  }
  let told = null;
  let tipUntil = 0;
  function paintTip(run, t) {
    const g = finder.game;
    if (run && !run.done && told !== run.run_id && (finder.groups.dens[run.instance]?.[0] || 0) < TIP_CLEARS) {
      const place = finderInstance(run.instance);
      const p = g?.player?.pos;
      const boss = p && run.members.some((m) => m.you && m.here) && g.monsters?.find((m) => !m.dead && m.type === place.boss && place.instance.contains(m.x, m.z));
      if (boss && (run.boss?.fighting || Math.hypot(boss.x - p.x, boss.z - p.z) < TIP_NEAR)) {
        told = run.run_id;
        const known = bossTip(place.boss);
        if (known) {
          tipUntil = t + TIP_MS;
          paintMonsterPortrait(tip.querySelector('.gf-face'), place.boss);
          text(tip.querySelector('b'), known.title ? `${bossName(place.boss)}: ${known.title}` : bossName(place.boss));
          text(tip.querySelector('span'), known.line);
        }
      }
    }
    tip.classList.toggle('on', !!run && !run.done && t < tipUntil && !g?.hud?.panelOpen && !g?.player?.dead);
  }

  let outSince = 0;
  let shown = '';
  return {
    dispose() {
      clearTimeout(leaveTimer);
      if (following !== null) cancelAnimationFrame(following);
      skill.dispose();
      frame.remove();
      document.body.classList.remove('in-run');
    },
    paint(t = clock()) {
      const { run } = finder;
      const g = finder.game;
      document.body.classList.toggle('in-run', !!run);
      frame.hidden = !run;
      if (run) {
        const place = finderInstance(run.instance);
        text(frame.querySelector('[data-name]'), place.name);
        text(frame.querySelector('[data-time]'), mmss(run.done ? run.took : t - run.startedAt));
        text(frame.querySelector('[data-goal]'), goalLine(run, t));
        frame.querySelector('[data-left]').title = run.ward ? 'The next ward opens when those who guard it have fallen' : '';
        text(frame.querySelector('[data-left]'), run.done ? '' : run.ward ? `Ward: ${run.ward} left` : run.left ? `${plural(run.left, 'foe')} left` : run.goal?.need > 1 ? '' : 'Boss only');
        const fight = !!run.boss?.fighting;
        frame.querySelector('.gf-boss').classList.toggle('fight', fight);
        const bar = run.goal.need > 1 ? share(run.goal.done, run.goal.need) : run.boss ? share(run.boss.hp, run.boss.max_hp) : 0;
        frame.querySelector('.gf-boss .mg-hp > i').style.width = `${(bar * 100).toFixed(1)}%`;
        frame.querySelector('.gf-boss .mg-hp').hidden = !(fight || run.goal.need > 1) || run.done;
        mates(run.members);
        orders.paint(run);
      }
      paintMark(run);
      skill.paint(run, t);
      if ((run?.target || lying(run)) && following === null) follow();
      paintTip(run, t);

      const me = run?.members.find((m) => m.you);
      const outside = !!run && !run.done && !me.here && !g?.player?.dead && !document.body.classList.contains('fainted');
      if (!outside) outSince = 0;
      else outSince ||= t;
      const call = outside && t - outSince > 2500 && !g?.hud?.panelOpen && !g?.mmo?.coliseum?.match;
      back.classList.toggle('on', call);
      if (call) text(back.querySelector('[data-where]'), finderInstance(run.instance).name);

      const { report: done } = finder;
      // The boss falls first, and its body is looted first: then what everybody did.
      const read = !!done && t - done.at > 2600 && !run?.fighting && !g?.hud?.panelOpen && !document.getElementById('loot-window') && !g?.player?.dead;
      report.classList.toggle('on', read);
      if (read) {
        const place = finderInstance(done.instance);
        const key = `${done.run_id}:${JSON.stringify(done.sheet)}`;
        if (shown !== key) {
          shown = key;
          paintMonsterPortrait(report.querySelector('.gf-face'), place.boss);
          text(report.querySelector('h2'), place.name);
          text(report.querySelector('[data-line]'), `${mmss(done.took)} · ${plural(done.felled, 'foe')} felled · level ${finderLevel(place.id)}+`);
          report.querySelector('table').innerHTML = sheetRows([...done.sheet].sort((a, b) => FINDER_ROLES.indexOf(a.role) - FINDER_ROLES.indexOf(b.role)));
          text(report.querySelector('[data-loot]'), 'Loot what you felled before you go: your group stays together for five minutes.');
        }
        const { mark } = done;
        text(report.querySelector('[data-mark]'), markLine(mark, done.took));
        report.querySelector('[data-mark]').classList.toggle('new', !!mark?.best || !!(mark?.first && mark.ms));
        onward.paint(run, t);
        // Where the group can go on as it is, that comes first, and finding another is the quiet way.
        next.classList.toggle('quiet', !onward.root.hidden);
        next.hidden = finder.follows;
        const leader = finder.follows && finder.party.members.find((m) => m.id === finder.party.leader);
        text(report.querySelector('[data-lead]'), leader && onward.root.hidden ? `${leader.name} leads your party and queues it for the next one.` : '');
      }
    },
  };
}
