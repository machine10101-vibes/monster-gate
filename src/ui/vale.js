import { ALL_FEATS, CAMPS, COMPANIES, FIELD, FIELD_CENTRE, FIELD_MODES, FIELD_TITLES, MASTER_FEAT, STANDINGS, WEATHER, WORKS, standingOf, titleOpen } from '../data/battlefield.js';
import { CHAMPION_SKILLS } from '../data/champions.js';
import { gearById } from '../data/catalog.js';
import { VALE_GOODS, VALE_QUARTERMASTERS, goodState } from '../data/valeGoods.js';
import { PVP_LEVEL, pvpTier, pvpTierById, tierRange } from '../data/pvpTiers.js';
import { VALE_MAP_SPAN, paintValeMap } from '../world/battlefield.js';
import { className, clock, el, esc, mmss, num, put, text } from './coliseumBits.js';
import { championMark } from './coliseumIcons.js';
import { flushThumbs, renderThumb } from './catalog.js';

/** The works in the order the tally shows them: each company's home works at its own end, the Gate in the middle. */
const ORDER = ['kilns', 'crag', 'gate', 'delve', 'saltpans'].map((id) => WORKS.find((w) => w.id === id));
const SIDE = ['t0', 't1'];
const MAP_PX = 300;

/** What a day in the vale ended on, in one line. */
export function valeEndLine(result, team) {
  const [a, b] = result.field?.score || [0, 0];
  const won = result.winner === team;
  const name = COMPANIES[result.winner]?.name || 'Nobody';
  if (result.reason === 'time') return `The day was called. ${name[0].toUpperCase()}${name.slice(1)} had brought in more gateglass.`;
  if (result.reason === 'glass') return won ? `We brought in ${num(Math.max(a, b))} gateglass before they did.` : `${name[0].toUpperCase()}${name.slice(1)} brought in ${num(Math.max(a, b))} gateglass before we did.`;
  return `${name[0].toUpperCase()}${name.slice(1)} hold the vale.`;
}

/** The rows of the vale's results: each company's fighters, by what they did for the standards and then for the fight. */
export function valeTeams(result) {
  const worth = (f) => ((f.raised | 0) + (f.defended | 0)) * 2000 + (f.kills | 0) * 1000 + (f.dealt | 0);
  return [result.winner, 1 - result.winner].map((team) => ({
    team, name: COMPANIES[team].name, won: team === result.winner, score: result.field?.score?.[team] | 0, held: result.field?.held?.[team] | 0,
    fighters: (result.fighters || []).filter((f) => f.team === team).sort((a, b) => worth(b) - worth(a)),
  }));
}

/**
 * Everything Glassfall Vale puts on the screen (src/systems/valeBattle.js keeps what it shows): the muster page of the
 * Colosseum's board with the record, the feats and the quartermasters; and, in a battle, the tally, the five works,
 * the map, the word at a standard, and how the day went.
 */
export function mountVale(root, coliseum, press, page) {
  const vale = coliseum.vale;
  const mmo = coliseum.mmo;

  /* ------------------------------------------------ the muster board ------------------------------------------------ */

  let part = 'muster';
  let side = null;
  let drill = { skill: 'even', weather: 'clear' };
  let asked = 0;
  page.innerHTML = `
    <div class="vale-intro"><div><h3>Glassfall Vale</h3><p>${esc(FIELD.line)} Raise your company's colours over the vale's five works and keep them flying: every works held brings in gateglass, and the more you hold the faster it comes.</p></div><div class="vale-purse" data-purse></div></div>
    <div class="col-chips" role="group" aria-label="The vale">${[['muster', 'Muster'], ['record', 'Record and feats'], ['stores', 'Quartermasters']].map(([id, label]) => `<button type="button" data-part="${id}">${label}</button>`).join('')}</div>
    <div class="vale-part" data-show="muster">
      <p class="vale-tier" data-vtier></p>
      <div class="vale-sides" role="group" aria-label="Which company to fight for">${COMPANIES.map((c, i) => `<button type="button" class="vale-side ${SIDE[i]}" data-side="${i}"><b>${esc(c.short)}</b><small data-standing></small><span>${esc(c.line)}</span></button>`).join('')}<button type="button" class="vale-side any" data-side=""><b>Either</b><small>Wherever a blade is wanted</small><span>The muster sends you to the company that is short.</span></button></div>
      <div class="vale-modes">${Object.values(FIELD_MODES).map((m) => `
        <article class="col-event" data-mode="${m.id}">
          <div class="col-pips" aria-hidden="true"><span class="t0">${'<i></i>'.repeat(m.size)}</span><b>vs</b><span class="t1">${'<i></i>'.repeat(m.size)}</span></div>
          <h3>${m.size}v${m.size}<em>${esc(m.name)}</em></h3>
          <p>${esc(m.line)}</p>
          <div class="col-live" data-live></div>
          <button type="button" class="col-btn" data-join="${m.id}">Join the muster</button>
          <button type="button" class="col-btn quiet" data-drill="${m.id}">Drill with the companies</button>
          <small class="col-note" data-note></small>
        </article>`).join('')}
      </div>
      <div class="vale-drill"><b>Drills</b><span>Straight in, beside and against the companies' own soldiers. A drill pays a part of a day's marks and renown and counts for no win or loss.</span>
        <label>Soldiers <select data-skill>${Object.values(CHAMPION_SKILLS).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
        <label>Weather <select data-weather>${Object.values(WEATHER).map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label></div>
      <div class="col-status" data-vstatus aria-live="polite"></div>
      <footer class="col-rules"><span data-sky></span><span>When the muster closes, the companies' own soldiers fill any place a hunter has not. Class skills work in the vale; potions and talents do not.</span></footer>
    </div>
    <div class="vale-part col-scroll" data-show="record" data-record></div>
    <div class="vale-part col-scroll" data-show="stores" data-stores></div>`;
  const q = (sel) => page.querySelector(sel);
  for (const b of page.querySelectorAll('[data-part]')) press(b, () => { part = b.dataset.part; paintPage(); });
  for (const b of page.querySelectorAll('[data-side]')) press(b, () => { side = b.dataset.side === '' ? null : Number(b.dataset.side); paintPage(); });
  for (const b of page.querySelectorAll('[data-join]')) press(b, () => vale.enqueue(b.dataset.join, side));
  for (const b of page.querySelectorAll('[data-drill]')) press(b, () => vale.drill(b.dataset.drill, { ...drill, side: side ?? 0 }));
  for (const [sel, key] of [['[data-skill]', 'skill'], ['[data-weather]', 'weather']]) {
    const box = q(sel);
    box.value = drill[key];
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => { drill = { ...drill, [key]: box.value }; });
  }
  const standingBar = (rec, team) => {
    const s = standingOf(rec.renown[team]);
    return `<div class="vale-standing ${SIDE[team]}"><b>${esc(COMPANIES[team].short)}</b><span>${esc(s.name)}</span><i class="col-bar"><em style="width:${(s.next ? (s.into / s.span) * 100 : 100).toFixed(1)}%"></em></i><small>${s.next ? `${num(s.next.at - rec.renown[team])} renown to ${esc(s.next.name)}` : 'As far as standing goes'}</small></div>`;
  };
  const paintRecord = (rec) => {
    const feats = ALL_FEATS.map((f) => `<li class="${rec.feats[f.id] ? 'done' : ''}${f === MASTER_FEAT ? ' master' : ''}"><i></i><div><b>${esc(f.name)}</b><span>${esc(f.line)}</span></div></li>`).join('');
    const titles = FIELD_TITLES.map((t) => {
      const open = titleOpen(t, rec.feats);
      return `<li class="${open ? 'done' : ''}${rec.title === t.id ? ' worn' : ''}"><div><b>${esc(t.name)}</b><span>${esc(t.line)}</span></div><button type="button" class="col-btn quiet" data-wear="${rec.title === t.id ? '' : t.id}"${open ? '' : ' disabled'}>${rec.title === t.id ? 'Take off' : open ? 'Wear' : 'Not earned'}</button></li>`;
    }).join('');
    if (put(q('[data-record]'), `
      <div class="vale-standings">${standingBar(rec, 0)}${standingBar(rec, 1)}</div>
      <div class="vale-deeds">${[['Days won', rec.wins], ['Days lost', rec.losses], ['Colours raised', rec.raised], ['Standards defended', rec.defended], ['Fells', rec.fells]].map(([label, n]) => `<div><b>${num(n)}</b><span>${label}</span></div>`).join('')}</div>
      <h4>Feats of the vale<small>${Object.keys(rec.feats).length} of ${ALL_FEATS.length}</small></h4><ul class="vale-feats">${feats}</ul>
      <h4>Titles<small>Worn after your name, where other hunters can read it</small></h4><ul class="vale-titles">${titles}</ul>`)) {
      for (const b of page.querySelectorAll('[data-wear]')) press(b, () => vale.wear(b.dataset.wear || null));
    }
  };
  const paintStores = (rec) => {
    const owned = coliseum.game?.progress?.data?.crafted || {};
    const shelf = (keeper) => `<section class="vale-store ${SIDE[keeper.company]}"><header><div><b>${esc(keeper.name)}</b><small>${esc(keeper.role)} · you stand as ${esc(standingOf(rec.renown[keeper.company]).name)}</small></div><p>“${esc(keeper.line)}”</p></header><ul>${VALE_GOODS.filter((g) => g.company === keeper.company).map((g) => {
      const gear = gearById(g.id);
      if (!gear) return '';
      const state = goodState(g, rec, !!owned[g.id]);
      return `<li class="${owned[g.id] ? 'owned' : state.ok ? 'open' : ''}"><i class="vale-thumb" data-thumb="${g.id}"></i><div><b>${esc(gear.name)}</b><span>${esc(gear.desc || '')}</span><small>${esc(STANDINGS[g.standing].name)} · ${num(g.marks)} marks${g.laurels ? ` · ${g.laurels} laurels` : ''}${state.ok || owned[g.id] ? '' : ` · ${esc(state.why)}`}</small></div><button type="button" class="col-btn${state.ok ? '' : ' quiet'}" data-buy="${g.id}"${state.ok ? '' : ' disabled'}>${owned[g.id] ? 'Owned' : 'Buy'}</button></li>`;
    }).join('')}</ul></section>`;
    const said = vale.bought && clock() - vale.bought.at < 6000 ? `<p class="vale-said${vale.bought.ok ? '' : ' no'}">${esc(vale.bought.message || '')}</p>` : '';
    if (put(q('[data-stores]'), `${said}<div class="vale-stores">${VALE_QUARTERMASTERS.map(shelf).join('')}</div>`)) {
      for (const b of page.querySelectorAll('[data-buy]')) press(b, () => vale.buy(b.dataset.buy));
      // Each piece is shown as it is worn or carried, drawn a few a frame.
      for (const box of page.querySelectorAll('[data-thumb]')) box.appendChild(renderThumb({ kind: gearById(box.dataset.thumb).type === 'weapon' ? 'weapon' : 'armor', id: box.dataset.thumb }, 96));
      let frames = 40;
      const pump = () => { flushThumbs(); if (part === 'stores' && page.isConnected && --frames > 0) requestAnimationFrame(pump); };
      pump();
    }
  };
  function paintPage() {
    const t = clock();
    if (t - asked > 3000) { asked = t; vale.ask(); }
    const rec = vale.record;
    for (const b of page.querySelectorAll('[data-part]')) b.classList.toggle('on', b.dataset.part === part);
    for (const p of page.querySelectorAll('[data-show]')) p.hidden = p.dataset.show !== part;
    put(q('[data-purse]'), `<div><b>${num(rec.marks)}</b><span>Vale Marks</span></div><div><b>${num(rec.laurels)}</b><span>Laurels</span></div>`);
    if (part === 'record') { paintRecord(rec); return; }
    if (part === 'stores') { paintStores(rec); return; }
    for (const b of page.querySelectorAll('[data-side]')) {
      const mine = b.dataset.side === '' ? side == null : Number(b.dataset.side) === side;
      b.classList.toggle('on', mine);
      b.setAttribute('aria-pressed', String(mine));
      const box = b.querySelector('[data-standing]');
      if (box) text(box, standingOf(rec.renown[Number(b.dataset.side)]).name);
    }
    const connected = mmo.ws?.readyState === 1;
    const busy = !!vale.queue || !!coliseum.queue || !!coliseum.offer;
    const dead = !!coliseum.game?.player?.dead;
    const party = mmo.party?.members?.length || 0;
    // The vale keeps the Colosseum's rule: it opens at one level, and hunters muster with others of their own ten.
    const level = coliseum.level;
    const young = level < PVP_LEVEL;
    const tier = pvpTierById(vale.queue?.tier) || pvpTier(level);
    put(q('[data-vtier]'), tier ? `You muster with hunters of <b>levels ${tierRange(tier)}</b>. A party musters in one tier, and the companies' soldiers fill the rest.` : `<b>Glassfall Vale opens at level ${PVP_LEVEL}.</b> ${level ? `You are level ${level}.` : ''}`);
    for (const m of Object.values(FIELD_MODES)) {
      const card = q(`[data-mode="${m.id}"]`);
      const waiting = vale.traffic?.waiting?.[m.id] || 0;
      const fighting = vale.traffic?.fighting?.[m.id] || 0;
      put(card.querySelector('[data-live]'), `<span${waiting ? ' class="on"' : ''}>${waiting} at the muster</span><span${fighting ? ' class="hot"' : ''}>${fighting} ${fighting === 1 ? 'battle' : 'battles'} on</span>`);
      const lead = party > 1 && mmo.party.leader !== mmo.you?.id;
      const why = !connected ? 'Connect to World 1 to muster.' : young ? `Opens at level ${PVP_LEVEL}. You are level ${level}.` : dead ? 'Get back on your feet first.' : coliseum.queue ? 'You are on a Colosseum list.' : vale.queue ? (vale.queue.mode === m.id ? 'You are at this muster.' : 'You are at the other muster.') : party > m.size ? `Your party has ${party}. A company here takes ${m.size}.` : lead ? 'Your party leader musters the party.' : party > 1 ? 'Your party goes in together.' : 'Come alone or bring a party.';
      const ok = connected && !young && !dead && !busy && party <= m.size && !lead;
      card.querySelector('[data-join]').disabled = !ok;
      card.querySelector('[data-drill]').disabled = !ok || party > 1;
      text(card.querySelector('[data-note]'), why);
      card.classList.toggle('on', vale.queue?.mode === m.id);
    }
    const sky = WEATHER[vale.traffic?.weather] || WEATHER.clear;
    text(q('[data-sky]'), `Today in the vale: ${sky.name}. ${sky.line}`);
    const status = q('[data-vstatus]');
    const queue = vale.queue;
    status.classList.toggle('waiting', !!queue);
    if (queue) {
      if (put(status, '<i class="col-spin"></i><div><b data-what></b><span data-wait></span></div><button type="button" class="col-btn quiet" data-stand-down>Stand down</button>')) press(status.querySelector('[data-stand-down]'), () => vale.cancel());
      text(status.querySelector('[data-what]'), `At the muster for a ${FIELD_MODES[queue.mode]?.name || 'battle'}${tier ? `, levels ${tierRange(tier)}` : ''}${queue.side == null ? '' : ` · ${COMPANIES[queue.side].short}`}`);
      const left = queue.startsAt - t;
      text(status.querySelector('[data-wait]'), `${queue.note ? `${queue.note} ` : ''}${queue.waiting} ${queue.waiting === 1 ? 'hunter' : 'hunters'} here · ${left > 0 ? `the horn sounds in ${mmss(left)}` : 'the companies are forming up'}`);
    } else put(status, vale.notice ? `<div><span>${esc(vale.notice)}</span></div>` : '');
  }

  /* ------------------------------------------------ the companies are drawn up ------------------------------------------------ */

  /** What the screen shows while the companies stand in camp: the vale, the day's rules and who is on each side. */
  const revealHtml = (m) => {
    const F = m.field;
    const row = (f) => `<li class="${f.id === coliseum.me ? 'me' : ''}">${championMark(f)}<b>${esc(f.name)}</b><small>${f.level | 0} ${esc(className(f.cls))}</small></li>`;
    const sideOf = (team) => `<div class="col-side ${SIDE[team]} vale-roll"><h4>${esc(COMPANIES[team].name)}${team === m.team ? ' · your company' : ''}</h4><ul>${[...m.fighters.values()].filter((f) => f.team === team).map(row).join('')}</ul></div>`;
    return `<div class="vale-back${F.weather.id === 'snow' ? ' snow' : ''}"></div>
      <div class="col-title"><small>${esc(F.mode.name)}${F.drill ? ' · a drill' : ''} · ${esc(F.weather.name)}</small><h1>${esc(FIELD.name)}</h1><p>${esc(FIELD.line)}</p>
        <ul class="vale-how"><li><b>F</b> at a standard raises your colours. A blow stops you.</li><li>Colours that fly ${Math.round(F.claimMs / 1000)} seconds take the works. Every works held brings in gateglass.</li><li>First to <b>${num(F.goal)}</b> gateglass wins the day. The fallen rise at a hearthfire you hold.</li>${F.sight ? `<li>The Long Snow: nobody sees past ${F.sight} metres.</li>` : ''}</ul></div>
      <div class="col-versus">${sideOf(0)}<b class="col-vs">VS</b>${sideOf(1)}</div>`;
  };

  /* ------------------------------------------------ the battle ------------------------------------------------ */

  const hud = el('vale-hud', `
    <div class="vale-tally t0"><b data-score="0">0</b><small>${esc(COMPANIES[0].short)}</small><i><em></em></i></div>
    <div class="vale-works">${ORDER.map((w) => `<div class="vale-work" data-work="${w.id}" title="${esc(w.name)}"><b>${esc(w.short)}</b><small></small></div>`).join('')}</div>
    <div class="vale-tally t1"><b data-score="1">0</b><small>${esc(COMPANIES[1].short)}</small><i><em></em></i></div>
    <div class="vale-under"><b data-left></b><span data-surge></span><span data-kind></span><button type="button" data-leave>Leave</button></div>`);
  const map = el('vale-map', `<canvas width="${MAP_PX}" height="${MAP_PX}" aria-label="Map of the vale"></canvas>`);
  const prompt = el('vale-prompt', '<button type="button" class="col-btn big" data-raise></button><div class="vale-raising"><b></b><i><em></em></i><small>Hold your ground. A blow stops you.</small></div><p></p>');
  const labels = el('vale-labels', ORDER.map((w) => `<div data-label="${w.id}"><b>${esc(w.name)}</b><small></small></div>`).join(''));
  root.append(labels, hud, map, prompt);
  press(prompt.querySelector('[data-raise]'), () => vale.raise());
  let sure = 0;
  press(hud.querySelector('[data-leave]'), () => {
    const m = coliseum.match;
    if (m && !m.result && clock() > sure) { sure = clock() + 4000; coliseum.game?.hud?.toast?.('Leave now and the day pays you nothing. Press Leave again to go.', 3600); return; }
    sure = 0;
    mmo.sendPvp('pvp_leave');
  });
  const ctx = map.firstChild.getContext('2d');
  let ground = null;
  let groundFor = '';
  const toMap = (lx, lz) => [(lx / VALE_MAP_SPAN + 0.5) * MAP_PX, (lz / VALE_MAP_SPAN + 0.5) * MAP_PX];
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  const tint = (team) => (team == null ? '#d8d0bc' : hex(COMPANIES[team].color));
  const paintMap = (m) => {
    const F = m.field;
    const key = `${m.id}:${F.weather.id}`;
    if (groundFor !== key) { groundFor = key; ground = paintValeMap(192, F.weather.id === 'snow'); }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ground, 0, 0, MAP_PX, MAP_PX);
    const t = clock();
    CAMPS.forEach((camp, team) => {
      const [x, y] = toMap(camp.x, camp.z);
      ctx.fillStyle = tint(team);
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });
    for (const w of WORKS) {
      const s = F.works.find((x) => x.id === w.id) || {};
      const [x, y] = toMap(w.x, w.z);
      const beat = s.claim != null && Math.floor(t / 350) % 2 === 0;
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(x - 12, y - 12, 24, 24);
      ctx.fillStyle = tint(beat ? s.claim : s.owner);
      ctx.fillRect(x - 9, y - 9, 18, 18);
      if (s.claim != null) { ctx.strokeStyle = tint(s.claim); ctx.lineWidth = 3; ctx.strokeRect(x - 14.5, y - 14.5, 29, 29); }
      ctx.fillStyle = '#0c0a12';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w.short, x, y + 0.5);
    }
    // Their own company, as World 1 last placed them; the hunter is the arrow.
    for (const [id, wx, wz, , dead] of F.mates) {
      if (id === coliseum.me) continue;
      const [x, y] = toMap(wx - FIELD_CENTRE.x, wz - FIELD_CENTRE.z);
      ctx.fillStyle = dead ? '#3a3540' : tint(m.team);
      ctx.strokeStyle = '#0c0a12';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const p = coliseum.game?.player;
    if (p?.pos) {
      const [x, y] = toMap(p.pos.x - FIELD_CENTRE.x, p.pos.z - FIELD_CENTRE.z);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-p.yaw + Math.PI);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#0c0a12';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  };
  let mapAt = 0;
  const paintHud = (on) => {
    const m = coliseum.match;
    const F = m?.field;
    const show = on && !!F;
    root.classList.toggle('vale', !!F);
    hud.classList.toggle('on', show);
    map.classList.toggle('on', show && !m.result);
    labels.classList.toggle('on', show && !m.result);
    if (!show) { prompt.className = 'vale-prompt'; return; }
    const t = clock();
    for (const team of [0, 1]) {
      const box = hud.querySelector(`.vale-tally.t${team}`);
      text(box.querySelector('b'), num(F.score[team]));
      box.querySelector('em').style.transform = `scaleX(${Math.min(1, F.score[team] / F.goal).toFixed(3)})`;
      box.classList.toggle('mine', team === m.team);
      box.classList.toggle('near', F.score[team] >= F.goal * 0.85);
    }
    for (const w of F.works) {
      const pip = hud.querySelector(`[data-work="${w.id}"]`);
      if (!pip) continue;
      pip.dataset.owner = w.owner ?? '';
      pip.dataset.claim = w.claim ?? '';
      pip.classList.toggle('sealed', w.sealedUntil > t);
      text(pip.lastChild, w.claim != null ? `${Math.max(0, Math.ceil((w.claimUntil - t) / 1000))}` : w.sealedUntil > t ? 'sealed' : '');
    }
    text(hud.querySelector('[data-left]'), m.begun ? mmss(Math.max(0, F.endsAt - t)) : 'In camp');
    const surge = F.surgeAt - t;
    const surging = hud.querySelector('[data-surge]');
    text(surging, m.begun && F.surgeAt ? `Gate surges in ${mmss(Math.max(0, surge))}` : '');
    surging.classList.toggle('hot', surge < 20000);
    text(hud.querySelector('[data-kind]'), `${F.mode.name}${F.drill ? ' drill' : ''}${F.weather.id === 'snow' ? ' · Long Snow' : ''}`);
    text(hud.querySelector('[data-leave]'), t < sure ? 'Leave anyway' : 'Leave');
    if (t - mapAt > 240 && !m.result) { mapAt = t; paintMap(m); }
    // The word at a standard, the bar while colours go up, and how long the fallen wait.
    const me = coliseum.fighter(coliseum.me);
    const mine = vale.mine();
    const at = !m.result && !me?.out ? vale.near() : null;
    const state = m.result ? '' : me?.out ? 'fallen' : mine ? 'raising' : at ? (at.does ? 'can' : 'why') : '';
    prompt.className = `vale-prompt${state ? ` on ${state}` : ''} ${SIDE[m.team]}`;
    if (state === 'fallen') text(prompt.lastChild, F.riseAt > t ? `You rise in ${Math.ceil((F.riseAt - t) / 1000)}` : 'You rise with the next wave');
    else if (state === 'raising') {
      text(prompt.querySelector('.vale-raising b'), `Raising our colours at ${mine.work.name}`);
      prompt.querySelector('.vale-raising em').style.transform = `scaleX(${Math.min(1, mine.share).toFixed(3)})`;
    } else if (state === 'can') text(prompt.querySelector('[data-raise]'), `${coliseum.game?.input?.touch ? '' : 'F · '}${at.does === 'restored' ? 'Take their colours down' : 'Raise our colours'} at ${at.work.name}`);
    else if (state === 'why') text(prompt.lastChild, at.why);
  };

  /** Every frame of a battle: the works' names stand over their standards. */
  const frame = () => {
    const m = coliseum.match;
    const g = coliseum.game;
    const F = m?.field;
    if (!F || m.result || !g?.camera || !labels.classList.contains('on')) return;
    const w = window.innerWidth, h = window.innerHeight;
    const t = clock();
    for (const work of WORKS) {
      const tag = labels.querySelector(`[data-label="${work.id}"]`);
      const x = FIELD_CENTRE.x + work.x, z = FIELD_CENTRE.z + work.z;
      const [sx, sy, vis] = g.screenOf(x, FIELD.groundAt(x, z) + 8.6, z, true);
      const seen = vis && sx > 40 && sx < w - 40 && sy > 96 && sy < h - 120;
      tag.classList.toggle('on', !!seen);
      if (!seen) continue;
      const s = F.works.find((x2) => x2.id === work.id) || {};
      tag.dataset.owner = s.owner ?? '';
      tag.dataset.claim = s.claim ?? '';
      text(tag.lastChild, s.claim != null ? `${COMPANIES[s.claim].short} colours going up · ${Math.max(0, Math.ceil((s.claimUntil - t) / 1000))}s` : s.owner != null ? `Held by ${COMPANIES[s.owner].name}` : 'Nobody holds it');
      tag.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    }
  };

  /* ------------------------------------------------ how the day went ------------------------------------------------ */

  /** The results of a day in the vale, written into the Colosseum's results box. Returns false until they are up. */
  const resultsHtml = (m) => {
    const r = m.result;
    const F = m.field;
    const pay = F.reward;
    const cell = (label, value) => `<td data-l="${label}">${value}</td>`;
    const team = (T) => `<tbody class="t${T.team}"><tr class="col-team-row"><th colspan="8"><b>${esc(T.name[0].toUpperCase() + T.name.slice(1))}</b><span>${num(T.score)} gateglass · ${T.held} ${T.held === 1 ? 'works' : 'works'} held at the end</span></th></tr>${T.fighters.map((f) => `
      <tr class="${f.id === coliseum.me ? 'me' : ''}"><th><div><b>${championMark(f)}${esc(f.name)}</b><small>Level ${f.level | 0} ${esc(className(f.cls))}${f.left ? ' · left early' : ''}</small></div></th>
      ${cell('Raised', f.raised | 0)}${cell('Defended', f.defended | 0)}${cell('Fells', f.kills | 0)}${cell('Falls', f.falls | 0)}${cell('Damage', num(f.dealt))}${cell('Taken', num(f.taken))}${cell('Healed', num(f.healed || 0))}</tr>`).join('')}</tbody>`;
    const standing = pay ? standingOf(pay.record?.renown?.[pay.team]) : null;
    const award = pay ? `<section class="vale-award ${SIDE[pay.team]}">
        <div><b>+${num(pay.marks)}</b><span>Vale Marks</span></div>${pay.laurels ? `<div><b>+${num(pay.laurels)}</b><span>Laurels</span></div>` : ''}
        <div class="wide"><b>+${num(pay.renown)} renown</b><span>${esc(standing.name)} with ${esc(COMPANIES[pay.team].name)}</span><i class="col-bar"><em style="width:${(standing.next ? (standing.into / standing.span) * 100 : 100).toFixed(1)}%"></em></i></div>
        ${(pay.feats || []).map((id) => { const f = ALL_FEATS.find((x) => x.id === id); return f ? `<div class="feat"><b>${esc(f.name)}</b><span>Feat earned · ${esc(f.line)}</span></div>` : ''; }).join('')}
      </section>` : `<p class="col-fun">${r.mine?.left ? 'You left before the day was done, and it paid you nothing.' : 'The quartermasters are counting it out.'}</p>`;
    return `<div class="col-shade"></div><div class="col-card wide vale-results ${r.won ? 'won' : 'lost'} full" role="dialog" aria-label="How the day went">
      <header class="col-verdict vale-verdict${F.weather.id === 'snow' ? ' snow' : ''}"><div><small>${esc(F.mode.name)}${F.drill ? ' drill' : ''} · ${esc(FIELD.name)} · ${mmss(r.duration_ms)}</small><h1>${r.won ? 'Victory' : 'Defeat'}</h1><p>${esc(valeEndLine(r, m.team))}</p>
        <div class="vale-final"><b class="t0">${num(r.field?.score?.[0] | 0)}</b><span>to ${num(F.goal)}</span><b class="t1">${num(r.field?.score?.[1] | 0)}</b></div></div></header>
      ${award}${F.drill ? '<p class="col-fun">A drill against the companies\' own soldiers. It counts for no win or loss, and pays a part.</p>' : ''}
      <div class="col-table"><table><thead><tr><th>Hunter</th><th>Raised</th><th>Defended</th><th>Fells</th><th>Falls</th><th>Damage</th><th>Taken</th><th>Healed</th></tr></thead>${valeTeams(r).map(team).join('')}</table></div>
      <footer class="col-row"><button type="button" class="col-btn quiet big" data-look>Look round the vale</button><button type="button" class="col-btn quiet big" data-again>${F.drill ? 'Drill again' : 'Muster again'}</button><button type="button" class="col-btn big" data-leave>Leave the vale</button></footer></div>`;
  };

  return { paintPage, revealHtml, paintHud, frame, resultsHtml, open(id = 'muster') { part = id; } };
}
