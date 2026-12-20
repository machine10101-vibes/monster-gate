import { FISH, GOODS, burnChance, burntGoodId, cookLevel } from '../data/gathering.js';
import { scaleHeal } from '../data/healing.js';
import { flushThumbs, renderThumb, spinViewer } from './catalog.js';
import { button, el, esc, goodChip, reqPill } from './craft.js';

/** Every catch that can go on a fire, lowest Cooking level first (then the order the fish are listed in). */
export const COOKABLE = Object.values(FISH).filter((f) => f.cooked && GOODS[f.cooked]);

const cookSession = (game) => (game.gather?.session?.kind === 'cook' ? game.gather.session : null);

/**
 * The Cooking window: pick a raw catch and cook it on the campfire beside you, one or all of it.
 * It lays out like the Smithy (shared `cf-smelt` layout, phone rules included). The cooking itself is the
 * ordinary gather session (Gather.cook), so it plays, syncs and stops exactly as cooking from the bag does.
 */
export function mountCooking(body, game) {
  let pick = null;
  let stopView = null;
  let sign = '';
  const pr = () => game.progress;
  const state = () => {
    const s = cookSession(game);
    const fire = !!game.gather?.nearestFire?.();
    const counts = COOKABLE.map((f) => `${pr().good(f.id)}:${pr().good(f.cooked)}`).join(',');
    return `${pr().level('cooking')}|${fire}|${s ? `${s.raw}:${s.ready}:${s.left}` : '-'}|${counts}`;
  };
  const start = (fish, count) => {
    if (game.player?.dead || cookSession(game) || count < 1) return;
    if (game.gather.cook(fish.id, count)) game.audio?.select?.();
    paint();
  };
  const paint = () => {
    sign = state();
    body.innerHTML = '';
    const p = pr();
    const lvl = p.level('cooking');
    const s = cookSession(game);
    const fire = game.gather?.nearestFire?.();
    if (s) pick = s.raw;
    if (!pick || !FISH[pick]) pick = (COOKABLE.find((f) => p.good(f.id) > 0 && lvl >= cookLevel(f)) || COOKABLE.find((f) => p.good(f.id) > 0) || COOKABLE[0]).id;
    const fish = FISH[pick];
    const cooked = GOODS[fish.cooked];
    const root = el('div', 'cf cf-smelt cf-cook');
    root.appendChild(el('div', 'cf-head', `<div><b>Cooking</b><span>Pick a raw catch to cook on the campfire beside you. A cooked fish heals more than it did raw. Higher Cooking burns less and cooks sooner.</span></div><div class="cf-lvl"><small>Cooking</small><b>${lvl}</b></div>`));

    const strip = el('div', 'cf-types');
    for (const f of COOKABLE) {
      const have = p.good(f.id);
      const locked = lvl < cookLevel(f);
      const b = el('button', `cf-type${f.id === pick ? ' on' : ''}${have && !locked ? ' ready' : ''}${locked ? ' locked' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', f.id === pick ? 'true' : 'false');
      const img = el('div', 'cf-type-img');
      img.appendChild(renderThumb({ kind: 'good', id: f.cooked }, 96));
      b.appendChild(img);
      b.appendChild(el('b', null, esc(f.name)));
      b.appendChild(el('small', 'cf-sub', locked ? `Cooking ${cookLevel(f)}` : `${have} to cook`));
      if (have && !locked) b.appendChild(el('span', 'cf-dot', String(have)));
      b.onclick = () => {
        if (cookSession(game)) return;
        pick = f.id;
        game.audio?.select?.();
        paint();
      };
      strip.appendChild(b);
    }
    root.appendChild(strip);

    const have = p.good(fish.id);
    const locked = lvl < cookLevel(fish);
    const burn = Math.round(burnChance(fish, lvl) * 100);
    const maxHp = game.player?.maxHp;
    const d = el('div', 'cf-detail cf-smelt-detail');
    const box = el('div', 'cf-view');
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    box.appendChild(el('span', 'cf-hint', 'Drag to turn'));
    d.appendChild(box);
    stopView?.();
    stopView = null;
    requestAnimationFrame(() => {
      if (!box.isConnected) return;
      stopView?.();
      stopView = spinViewer(cv, { kind: 'good', id: fish.cooked }, false);
    });
    const info = el('div', 'cf-info');
    info.appendChild(el('h3', null, esc(cooked.name)));
    const tags = el('div', 'cf-tags');
    tags.appendChild(reqPill(`Cooking ${cookLevel(fish)}`, !locked));
    tags.appendChild(el('span', 'cf-pill', `${fish.cookXp} XP each`));
    tags.appendChild(el('span', 'cf-pill', `${burn}% burn`));
    info.appendChild(tags);
    const heal = `Heals ${scaleHeal(cooked.heal, maxHp)} health cooked, ${scaleHeal(GOODS[fish.id]?.heal || 0, maxHp)} raw.`;
    const where = fire ? 'Your campfire is lit.' : 'No lit campfire here: light logs from your bag, then cook beside the fire.';
    info.appendChild(el('p', `cf-desc${fire ? '' : ' cf-warn'}`, esc(`${heal} ${where}`)));
    info.appendChild(el('h4', null, 'Each cook uses'));
    const flow = el('div', 'cf-flow');
    flow.appendChild(goodChip(fish.id, { need: 1, have }));
    flow.appendChild(el('div', 'cf-arrow', '&rarr;'));
    flow.appendChild(goodChip(fish.cooked, { have: p.good(fish.cooked) }));
    const burnt = burntGoodId(fish.id);
    if (GOODS[burnt]) {
      flow.appendChild(el('div', 'cf-plus', 'or'));
      flow.appendChild(goodChip(burnt, { have: p.good(burnt) }));
    }
    info.appendChild(flow);
    const acts = el('div', 'cf-acts');
    if (s) {
      const busy = button(s.ready ? `Cooking ${s.fish.name.toLowerCase()}…` : 'Walking to the fire…', { disabled: true });
      const stop = button('Stop', { onClick: () => { game.gather.cancel(false); paint(); } });
      acts.append(busy, stop);
    } else {
      const ok = !locked && have > 0 && !!fire;
      const why = locked ? `Need Cooking ${cookLevel(fish)}` : have < 1 ? `No raw ${fish.name.toLowerCase()}` : !fire ? 'Need a lit fire' : '';
      const one = button(ok ? 'Cook 1' : why, { go: ok, disabled: !ok, onClick: () => start(fish, 1) });
      const all = button(ok && have > 1 ? `Cook all (${have})` : 'Cook all', { go: ok && have > 1, disabled: !(ok && have > 1), onClick: () => start(fish, have) });
      acts.append(one, all);
    }
    info.appendChild(acts);
    d.appendChild(info);
    root.appendChild(d);
    body.appendChild(root);
    flushThumbs(240);
  };
  paint();
  // Cooking runs on the hunter, not in this window: repaint when a fish comes off the fire, the fire goes out or the level rises.
  const timer = setInterval(() => {
    if (!body.isConnected) return;
    if (state() !== sign) paint();
  }, 400);
  return () => {
    clearInterval(timer);
    stopView?.();
    stopView = null;
  };
}
