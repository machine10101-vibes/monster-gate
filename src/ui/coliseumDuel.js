import { el, esc, put } from './coliseumBits.js';

/**
 * On what terms a hunter wants to fight another they are about to challenge: with levels and gear set aside
 * (src/data/evenFooting.js), or each with their own.
 */
export function mountDuelAsk(root, coliseum, press) {
  const box = el('col-offer ask', `<div class="col-shade" data-no></div><div class="col-card small" role="dialog" aria-label="Challenge to a duel">
      <small>A friendly duel, for no Combat Points</small><h2 data-title></h2>
      <div class="col-terms"><button type="button" data-even><b>Even footing</b><span>Levels and gear are set aside. You both have the same health and hit just as hard.</span></button>
      <button type="button" data-own><b>Own strength</b><span>Each of you brings your own level and gear.</span></button></div>
      <div class="col-row"><button type="button" class="col-btn quiet" data-no>Not now</button></div></div>`);
  root.append(box);
  press(box.querySelector('[data-even]'), () => coliseum.sendDuel(true));
  press(box.querySelector('[data-own]'), () => coliseum.sendDuel(false));
  for (const b of box.querySelectorAll('[data-no]')) press(b, () => coliseum.sendDuel(null));
  return {
    paint() {
      const to = coliseum.duelAsk;
      const was = box.classList.contains('on');
      box.classList.toggle('on', !!to && !coliseum.match && !coliseum.offer);
      if (!to) return;
      put(box.querySelector('[data-title]'), `Challenge ${esc(to.name)}`);
      if (!was) box.querySelector('[data-even]').focus?.({ preventScroll: true });
    },
  };
}
