import { TEAM_NAMES } from '../data/arenas.js';
import { arenaSkill } from '../data/arenaSkills.js';
import { SKILLS } from '../data/skills.js';
import { el, esc, num } from './coliseumBits.js';
import { stateIcon, woundIcon } from './coliseumIcons.js';
import { paintSkillArt } from './skillIcons.js';

/** What World 1 calls a wound (sourceOf, server/pvp.js), in words. */
const NAMES = { weapon: 'Weapon strikes', shot: 'Plain shots', burn: 'Flames', poison: 'Poison', bleed: 'Bleeding', pet: 'Companion', thorns: 'Thorns', sudden: 'Sudden death' };
export const woundName = (k) => NAMES[k] || arenaSkill(k)?.name || 'A blow';
/** The same in the middle of a sentence. */
const FELLED_BY = { weapon: 'a plain strike', shot: 'a plain shot', burn: 'the flames', poison: 'poison', bleed: 'a bleeding wound', pet: 'a companion', thorns: 'thorns', sudden: 'sudden death' };

/** Whether a wound is one a hunter can walk away from: it falls on a place, not on them. */
const onGround = (k) => { const a = arenaSkill(k); return !!a && !a.follow && (a.on === 'zone' || a.on === 'spot'); };
const fromAfar = (k) => k === 'shot' || arenaSkill(k)?.on === 'shot';

/**
 * One thing to do otherwise next time, read from what World 1 counted: '' for whoever won, or was not in it. The
 * plainest mistake comes first. `keys` is what the hunter presses: { evade, strike, guard }.
 */
export function advice(result, id, keys = { evade: 'Space', strike: 'J', guard: 'Shift' }) {
  const f = result.fighters?.find((x) => x.id === id);
  if (!f || f.team === result.winner || f.left) return '';
  const took = f.hurt_by || [];
  const all = took.reduce((n, e) => n + e.n, 0);
  const share = (test) => (all ? took.filter((e) => test(e.k)).reduce((n, e) => n + e.n, 0) / all : 0);
  const blows = took.filter((e) => !['burn', 'poison', 'bleed', 'sudden'].includes(e.k)).reduce((n, e) => n + e.hits, 0);
  if (f.felled?.k === 'sudden') return 'After four minutes the ground wounds everybody, worse each time. Whoever is healthier by then wins, so press them earlier.';
  if (!f.strikes && !f.casts) return `You never struck back. Press ${keys.strike} whenever an opponent is within reach: the arrowheads at their feet show who you will hit.`;
  const ground = took.find((e) => onGround(e.k));
  if (ground && share(onGround) > 0.4) return `${woundName(ground.k)} did the most harm. It falls on one place, so step out of its ring as soon as you see it.`;
  if (!f.evades && blows >= 3) return `You did not evade a single blow. Press ${keys.evade} as one comes: for a moment nothing can hurt you.`;
  // Told only by a World 1 that knows a guard.
  if (f.guards === 0 && f.perfects === 0 && blows >= 4) return `You never raised your guard. Hold ${keys.guard} as a blow comes from in front: most of it is stopped, and all of it if you raise it at the last moment.`;
  if (share(fromAfar) > 0.5) return 'Most of it came from afar. Shots stop at walls and pillars, so keep one between you until you are close.';
  if (f.casts < 3) return `You used ${f.casts ? `only ${f.casts} skill${f.casts === 1 ? '' : 's'}` : 'no skills'}. They hit harder than plain strikes, so use each one again as soon as it is ready.`;
  const shrines = (team) => result.fighters.filter((x) => x.team === team).reduce((n, x) => n + (x.shrines | 0), 0);
  if (shrines(result.winner) > shrines(f.team)) return `${TEAM_NAMES[result.winner]} took more shrines. One wakes every half minute or so: be at it first.`;
  if (f.strikes >= 4 && f.hits / f.strikes < 0.5) return 'Fewer than half of your strikes landed. Strike just after they evade: they cannot do it again for over a second.';
  return 'It was close. Strike just after they evade: they cannot do it again for over a second.';
}

const wound = (e, most, name) => `<li><canvas data-art="${esc(e.k)}" width="48" height="48" hidden></canvas>${woundIcon(e.k) || stateIcon(e.k)}<div><span><b>${esc(woundName(e.k))}</b><small>${name ? `${esc(name)} · ` : ''}${e.hits} ${e.hits === 1 ? 'hit' : 'hits'}</small></span><i><em style="width:${Math.max(3, (e.n / most) * 100).toFixed(1)}%"></em></i></div><strong>${num(e.n)}</strong></li>`;

/** What one fighter dealt and took, and what felled them. */
export function storyHtml(result, id, { me = null } = {}) {
  const f = result.fighters?.find((x) => x.id === id);
  if (!f || !f.dealt_by || !f.hurt_by) return '';
  const names = new Map(result.fighters.map((x) => [x.id, x.name]));
  const you = f.id === me;
  // With one opponent nobody needs telling whose blow it was.
  const several = result.fighters.length > 2;
  const list = (rows, who) => {
    const most = Math.max(1, ...rows.map((e) => e.n));
    return rows.length ? `<ul>${rows.slice(0, 5).map((e) => wound(e, most, who(e))).join('')}</ul>` : '<p>Nothing</p>';
  };
  const last = f.felled;
  const fell = !last ? '' : `<p class="col-felled">${you ? 'You fell' : `${esc(f.name)} fell`} to ${last.by ? `${esc(names.get(last.by) || 'an opponent')}'s ${esc(FELLED_BY[last.k]?.replace(/^(a|the) /, '') || woundName(last.k))}` : esc(FELLED_BY[last.k] || 'a blow')}, for ${num(last.n)}.</p>`;
  return `<div class="col-made"><section><h5>${you ? 'What hit you' : `What hit ${esc(f.name)}`}<span>${num(f.taken)}</span></h5>${list(f.hurt_by, (e) => (several && e.by ? names.get(e.by) || '' : ''))}</section>
    <section class="t${f.team}"><h5>${you ? 'What you dealt' : `What ${esc(f.name)} dealt`}<span>${num(f.dealt)}</span></h5>${list(f.dealt_by, () => '')}</section></div>${fell}`;
}

/** The one line worth reading, which stands above all the numbers. */
export const tipHtml = (tip) => (tip ? `<p class="col-tip"><b>Next time</b>${esc(tip)}</p>` : '');

/** The results' own page on what the damage was made of: one fighter at a time, the hunter's own first. */
export function mountStory(result, { me, press }) {
  const rows = result.fighters || [];
  if (!rows.some((f) => f.dealt_by?.length || f.hurt_by?.length)) return null;
  const root = el('col-story', '<div class="col-chips" role="group" aria-label="Whose fight"></div><div data-made></div>', 'section');
  const chips = root.firstChild;
  const made = root.lastChild;
  const show = (id) => {
    for (const b of chips.children) { b.classList.toggle('on', b.dataset.of === id); b.setAttribute('aria-pressed', String(b.dataset.of === id)); }
    made.innerHTML = storyHtml(result, id, { me });
    for (const c of made.querySelectorAll('canvas[data-art]')) if (SKILLS[c.dataset.art] && paintSkillArt(c, SKILLS[c.dataset.art])) c.hidden = false;
  };
  const first = rows.find((f) => f.id === me) || rows.find((f) => f.mvp) || rows.find((f) => f.team === result.winner) || rows[0];
  const order = [first, ...rows.filter((f) => f !== first)];
  chips.innerHTML = order.map((f) => `<button type="button" class="t${f.team}" data-of="${esc(f.id)}">${esc(f.id === me ? 'You' : f.name)}</button>`).join('');
  for (const b of chips.children) press(b, () => show(b.dataset.of));
  show(first.id);
  return root;
}
