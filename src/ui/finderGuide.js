/**
 * What the Group Finder knows of an instance before a hunter goes in: the boss and what to do about its great attack, who
 * lives there, what falls, how often the hunter has cleared it, and the quickest groups; and the board of who has cleared
 * the most. World 1 tells the numbers (server/finderBoard.js); the rest is the game's own data.
 */
import { BOSS_SPECIALS } from '../data/bossSpecials.js';
import { BOSS_TIPS } from '../data/bossTips.js';
import { ALL_GEAR_DROPS, SLOT_LABEL, WEAPON_LABEL, gearById, monsterById } from '../data/catalog.js';
import { FAIR_ABOVE } from '../data/finderRecord.js';
import { FINDER_INSTANCES, finderInstance, finderLevel } from '../data/groupFinder.js';
import { flushThumbs, renderThumb } from './catalog.js';
import { className, el, esc, mmss, num, put, text } from './coliseumBits.js';
import { button, plural } from './finderBits.js';
import { paintMonsterPortrait } from './hunterPortrait.js';
import { bindItemTip, gearTip } from './itemTip.js';

/** The great attack of a boss: what it is called, and what to do. */
export function bossTip(type) {
  const [title, line] = BOSS_TIPS[type] || [];
  return line ? { title: title || BOSS_SPECIALS[type]?.title || '', line } : null;
}
/** The whole pieces a boss leaves in one instance, the likeliest first: [{ gear, chance }]. */
export const dropsIn = (place) => (ALL_GEAR_DROPS[place.boss] || []).filter((d) => !d.instance || d.instance === place.id)
  .map((d) => ({ gear: gearById(d.id), chance: d.chance })).filter((d) => d.gear).sort((a, b) => b.chance - a.chance);
/** "Cleared 3 times · best 1:12", or '' for an instance not cleared yet. */
export function recordLine(row, short = false) {
  if (!row) return '';
  const [n, best] = row;
  return `${short ? `Cleared ${n}×` : `Cleared ${n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`}`}${best ? ` · best ${mmss(best)}` : ''}`;
}

const who = (r) => `<div><b>${esc(r.name)}</b><small>${esc(className(r.cls))}${r.online ? ' · <i>online</i>' : ''}</small></div>`;
function ladderHtml(data, heads, cells) {
  const row = (r, apart = '') => `<tr class="${r.me ? 'me' : ''}${r.place <= 3 ? ` top p${r.place}` : ''}${apart}"><td class="place">${num(r.place)}</td><th>${who(r)}</th>${cells(r)}</tr>`;
  const you = data.you && !data.rows.some((r) => r.me) ? row(data.you, ' apart') : '';
  return `<table class="gf-ladder"><thead><tr><th class="place">Place</th><th>Hunter</th>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${data.rows.map((r) => row(r)).join('')}${you}</tbody></table>`;
}
export function fastestHtml(data) {
  if (!data) return '<p class="gf-note">Asking World 1.</p>';
  if (!data.rows.length) return '<p class="gf-note">Nobody has a time here yet. The first one tops the list.</p>';
  return ladderHtml(data, ['Time'], (r) => `<td class="pts">${mmss(r.ms)}</td>`);
}
export function recordsHtml(data) {
  if (!data) return '<p class="gf-note">Asking World 1.</p>';
  if (!data.rows.length) return '<p class="gf-note">Nobody has cleared an instance with a group yet. The first one tops the list.</p>';
  return ladderHtml(data, ['Instances', 'Groups'], (r) => `<td class="pts">${r.dens}<small> of ${FINDER_INSTANCES.length}</small></td><td>${num(r.n)}</td>`);
}

/** The page of one instance, in place of the choices. `close` goes back to them. */
export function guidePage(finder, close) {
  const root = el('gf-guide', `<div class="gf-guide-head"><i class="gf-face big"></i><div><small data-land></small><h3 tabindex="-1" data-name></h3><p data-boss></p><p class="gf-best" data-mine></p></div><div class="gf-guide-acts"></div></div>
    <section class="gf-tip"><h4 data-title></h4><p data-tip></p></section>
    <div class="gf-guide-cols"><section><h4>Who lives there</h4><div class="gf-foes" data-foes></div></section><section><h4>Best times</h4><div data-fast></div><p class="gf-note" data-fair></p></section></div>
    <section><h4>What the boss can leave you</h4><div class="gf-drops" data-drops></div></section>`);
  const back = button('gf-link gf-back-link', 'Back to all instances', close);
  root.prepend(back);
  let id = null;
  const go = button('mg-btn', 'Find a group', () => { if (finder.queueFor(id)) close(); });
  const pick = button('mg-btn quiet', '', () => {
    const has = finder.chosen().instances;
    finder.choose({ instances: has.includes(id) ? has.filter((i) => i !== id) : [...has, id] });
  });
  root.querySelector('.gf-guide-acts').append(go, pick);
  const $ = (name) => root.querySelector(`[data-${name}]`);
  function show(next) {
    id = next;
    const place = finderInstance(id);
    const boss = monsterById(place.boss);
    paintMonsterPortrait(root.querySelector('.gf-face'), place.boss);
    text($('land'), `${place.land} · level ${finderLevel(id)}+`);
    text($('name'), place.name);
    text($('boss'), boss?.name || '');
    const tip = bossTip(place.boss);
    root.querySelector('.gf-tip').hidden = !tip;
    if (tip) { text($('title'), tip.title); text($('tip'), tip.line); }
    const drops = $('drops');
    drops.replaceChildren(...dropsIn(place).map(({ gear, chance }) => {
      const has = finder.game?.progress?.crafted?.(gear.id);
      const tile = el(`gf-drop${has ? ' has' : ''}`, `<span><b>${esc(gear.name)}</b><small>${esc(gear.type === 'weapon' ? WEAPON_LABEL[gear.wtype] || 'Weapon' : SLOT_LABEL[gear.slot] || 'Armor')} · ${Math.round(chance * 1000) / 10}%${has ? ' · <i>yours</i>' : ''}</small></span>`);
      tile.tabIndex = 0;
      try { tile.prepend(renderThumb({ kind: gear.type === 'weapon' ? 'weapon' : 'armor', id: gear.id }, 96)); } catch { /* no picture here: the name says it */ }
      bindItemTip(tile, () => gearTip(gear, finder.game?.progress));
      return tile;
    }));
    drops.parentElement.hidden = !drops.children.length;
    // The pictures come one after another: the page is there at once.
    let frames = 90;
    const pump = () => { flushThumbs(20); if (id === next && root.isConnected && --frames > 0) requestAnimationFrame(pump); };
    requestAnimationFrame(pump);
    text($('fair'), finderLevel(id) + FAIR_ABOVE < 99 ? `Times count while nobody in the group is above level ${finderLevel(id) + FAIR_ABOVE}.` : '');
    finder.askAbout(id);
    paint();
  }
  function paint() {
    if (!id) return;
    const about = finder.about?.instance === id ? finder.about : null;
    text($('mine'), recordLine(finder.groups.dens[id]) || 'Not cleared yet');
    const chosen = finder.chosen().instances.includes(id);
    text(pick, chosen ? 'Take off my list' : 'Add to my list');
    go.disabled = finder.follows || finder.state.lockUntil > (globalThis.performance?.now?.() ?? 0);
    put($('fast'), fastestHtml(about));
    const foes = $('foes');
    const key = JSON.stringify(about?.foes || null);
    if (foes.dataset.key === key) return;
    foes.dataset.key = key;
    foes.replaceChildren(...(about?.foes?.length ? about.foes : [[finderInstance(id).boss, 0]]).map(([type, n]) => {
      const foe = el('gf-foe', `<i class="gf-face"></i><span><b>${esc(monsterById(type)?.name || type)}</b><small>${n > 1 ? plural(n, 'of them', 'of them') : type === finderInstance(id).boss ? 'The boss' : n ? 'Only one' : ''}</small></span>`);
      paintMonsterPortrait(foe.querySelector('.gf-face'), type);
      return foe;
    }));
  }
  return { root, show, paint, get id() { return id; }, clear() { id = null; } };
}

/** Who has cleared the most, in place of the choices. */
export function recordsPage(finder, close) {
  const root = el('gf-guide', '<h3 tabindex="-1">Most instances cleared</h3><p class="gf-note">With a group of the Group Finder. The more different ones, the higher you stand.</p><div data-board></div>');
  root.prepend(button('gf-link gf-back-link', 'Back to all instances', close));
  return { root, show() { finder.askRecords(); }, paint() { put(root.querySelector('[data-board]'), recordsHtml(finder.records)); } };
}
