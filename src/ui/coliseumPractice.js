import { CHAMPIONS, CHAMPION_SKILLS, championById, championSkill } from '../data/champions.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { teamUnavailable, className, esc, put, text } from './coliseumBits.js';
import { paintHunterPortrait } from './hunterPortrait.js';
import { lookOptions } from '../systems/roster.js';

const KEY = 'mg-pvp-practice';
const MODES = ['1v1', '2v2', '3v3'];
const MODE_NAMES = { '1v1': 'You alone', '2v2': 'Pairs', '3v3': 'Trios' };

/** What this hunter last practiced, kept in this browser: { mode, skill, who }. */
export function readPractice(store = globalThis.localStorage) {
  let kept = {};
  try { kept = JSON.parse(store?.getItem(KEY) || '{}') || {}; } catch { /* a browser that keeps nothing starts over */ }
  return { mode: MODES.includes(kept.mode) ? kept.mode : '1v1', skill: championSkill(kept.skill).id, who: championById(kept.who) ? kept.who : null };
}
export function writePractice(want, store = globalThis.localStorage) {
  try { store?.setItem(KEY, JSON.stringify(want)); } catch { /* as above */ }
  return want;
}

/** What pressing the button would do now: { ok, label, note }. World 1 has the last word (server/pvp.js). */
export function practiceState({ mode, who }, { me, party, queue, offer, match, connected, dead, level } = {}) {
  const label = mode === '1v1' ? `Fight ${championById(who)?.name || 'a champion'}` : 'Fight the champions';
  const no = (note) => ({ ok: false, label, note });
  if (!connected) return no('Connect to World 1 first.');
  if (level < PVP_LEVEL) return no(`The Colosseum opens at level ${PVP_LEVEL}. You are level ${level}.`);
  if (match) return no('Finish the match you are in first.');
  if (offer) return no('Answer the match you were offered first.');
  if (dead) return no('Get back on your feet first.');
  const size = Number(mode[0]);
  const n = party?.members?.length || 0;
  const kept = queue ? ` You keep your place on the ${queue.mode} list.` : '';
  if (size === 1 || n < 2) return { ok: true, label, note: `${size === 1 ? '' : size === 2 ? 'A champion fights beside you.' : 'Two champions fight beside you.'}${kept}`.trim() };
  if (n > size) return no(`Your party has ${n}. A team here holds ${size}.`);
  const note = teamUnavailable(party.members);
  if (note) return no(note);
  if (party.leader !== me) return no('Your party leader takes the team in.');
  if (queue) return no('Leave the list first: your party goes in together.');
  return { ok: true, label: 'Take your party in', note: n === size ? 'Your party is a full team.' : 'A champion fills the last place.' };
}

/** A champion's face, as every screen draws a hunter's. */
export const championLook = (c) => ({ ...lookOptions(c.look), cls: c.cls });
/** What each class of them is pictured in; on the sand they wear what suits the hunters' level. */
export const CLOTHES = { warrior: { chest: 'steelchest' }, paladin: { chest: 'holychest' }, ranger: { chest: 'tigerleatherchest' }, mage: { chest: 'darkclothrobe' }, rogue: { chest: 'darkleatherchest' } };

/** What a practice match is called. */
export const practiceName = (skill) => `Practice · ${championSkill(skill).name}`;

/** The page of the board where a hunter picks a fight with World 1's own champions (server/pvpChampions.js). */
export function mountPractice(page, coliseum, press) {
  const { mmo } = coliseum;
  let want = readPractice();
  page.innerHTML = `
    <div class="col-train">
      <div class="col-seg" role="group" aria-label="How many a side">${MODES.map((m) => `<button type="button" data-mode="${m}"><b>${m}</b>${MODE_NAMES[m]}</button>`).join('')}</div>
      <div class="col-seg" role="group" aria-label="How well they fight">${CHAMPION_SKILLS.map((s) => `<button type="button" data-skill="${s.id}"><b>${s.name}</b>${esc(s.line)}</button>`).join('')}</div>
    </div>
    <p class="col-pick" data-pick></p>
    <div class="col-champs" data-champs>${CHAMPIONS.map((c) => `<button type="button" data-who="${c.id}"><div class="col-face"></div><b>${esc(c.name)}</b><span>${esc(c.title)}</span><small>${esc(className(c.cls))}</small></button>`).join('')}</div>
    <div class="col-go"><button type="button" class="col-btn big" data-fight></button><small class="col-note" data-say></small></div>`;
  const change = (more) => {
    want = writePractice({ ...want, ...more });
    paint();
  };
  for (const b of page.querySelectorAll('[data-mode]')) press(b, () => change({ mode: b.dataset.mode }));
  for (const b of page.querySelectorAll('[data-skill]')) press(b, () => change({ skill: b.dataset.skill }));
  // Pressed again, a champion is let go, and whoever is drawn comes out.
  for (const b of page.querySelectorAll('[data-who]')) press(b, () => change({ who: want.who === b.dataset.who ? null : b.dataset.who, mode: '1v1' }));
  const go = page.querySelector('[data-fight]');
  press(go, () => {
    if (coliseum.game?.voyage) { coliseum.game.hud?.toast?.('Finish your crossing first', 1800); return; }
    mmo.sendPvp('pvp_practice', { mode: want.mode, skill: want.skill, ...(want.mode === '1v1' && want.who ? { who: want.who } : {}) });
  });
  let faces = false;
  function paint() {
    if (!faces) {
      faces = true;
      for (const c of CHAMPIONS) paintHunterPortrait(page.querySelector(`[data-who="${c.id}"] .col-face`), c.name, championLook(c), CLOTHES[c.cls], c.cls);
    }
    const solo = want.mode === '1v1';
    const mark = (list, on) => { for (const b of list) { b.classList.toggle('on', on(b)); b.setAttribute('aria-pressed', String(on(b))); } };
    mark(page.querySelectorAll('[data-mode]'), (b) => b.dataset.mode === want.mode);
    mark(page.querySelectorAll('[data-skill]'), (b) => b.dataset.skill === want.skill);
    mark(page.querySelectorAll('[data-who]'), (b) => solo && b.dataset.who === want.who);
    text(page.querySelector('[data-pick]'), !solo ? 'Champions are drawn for both sides.' : want.who ? 'Press them again to fight whoever is drawn.' : 'Whoever is drawn comes out, or pick one to fight.');
    const state = practiceState(want, { me: mmo.you?.id, party: mmo.party, queue: coliseum.queue, offer: coliseum.offer, match: coliseum.match, connected: mmo.ws?.readyState === 1, level: coliseum.level, dead: !!coliseum.game?.player?.dead });
    text(go, state.label);
    go.disabled = !state.ok;
    put(page.querySelector('[data-say]'), `${esc(state.note)}${state.note ? ' ' : ''}They fight at your level. No Combat Points are won or lost.`);
  }
  return { paint };
}
