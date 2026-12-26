import { rankProgress } from '../data/combatPoints.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { writePvpPref } from '../systems/pvpPrefs.js';
import { begunLine } from './coliseumWatch.js';
import { className, clock, el, esc, mmss, put, text } from './coliseumBits.js';
import { cupPill, cupSoonLine } from './coliseumCup.js';
import { cupIcon } from './coliseumIcons.js';
import { fillPill } from './coliseumFill.js';

/** What a call to arms says: who is waiting, and for how many. */
export function callLine({ mode, waiting, needed }) {
  if (mode === '1v1') return { title: 'A hunter is waiting for a 1v1', line: 'Sign up now and you fight them.' };
  return { title: `${waiting === 1 ? 'A hunter is' : `${waiting} hunters are`} waiting for a ${mode}`, line: needed === 1 ? 'One more and the match is on.' : `${needed} more are needed.` };
}

/**
 * What the Colosseum says to a hunter who is out in the world: that they are on the list, that somebody is waiting for
 * an opponent, that they are challenged, and that a challenge of theirs is still to be answered. None of it takes the
 * controls away.
 */
export function mountNotices(root, coliseum, press, boardOpen) {
  const { mmo } = coliseum;
  const stack = el('col-notices');
  const pill = el('col-pill', '<i class="col-spin"></i><span data-text></span><button type="button" class="go" data-practise>Practice</button><button type="button" data-off aria-label="Leave the list">✕</button>');
  const asked = el('col-pill', '<i class="col-spin"></i><span data-text></span><button type="button" aria-label="Take the challenge back">✕</button>');
  const call = el('col-notice', `<div><b data-title></b><span data-line></span></div>
    <div class="col-row"><button type="button" class="col-btn" data-join>Sign up</button><button type="button" class="col-btn quiet" data-no>Not now</button></div>
    <button type="button" class="col-link" data-mute>Stop telling me</button>`);
  const begun = el('col-notice', `<div><b data-title></b><span data-line></span></div>
    <div class="col-row"><button type="button" class="col-btn" data-see>Watch</button><button type="button" class="col-btn quiet" data-no>Not now</button></div>
    <button type="button" class="col-link" data-mute>Stop telling me</button>`);
  begun.setAttribute('role', 'status');
  const cupOn = el('col-pill', `${cupIcon()}<span data-text></span><button type="button" class="go" data-bracket>Bracket</button><button type="button" data-off aria-label="Take your name off the Cup">✕</button>`);
  const soon = el('col-notice cup', `<div>${cupIcon()}<b data-title></b><span data-line></span></div>
    <div class="col-row"><button type="button" class="col-btn" data-join>Enter</button><button type="button" class="col-btn quiet" data-no>Not now</button></div>
    <button type="button" class="col-link" data-mute>Stop telling me</button>`);
  soon.setAttribute('role', 'status');
  const calling = el('col-notice cup duel', `<div>${cupIcon()}<b>The Cup is calling</b><span data-line></span></div>
    <div class="col-row"><button type="button" class="col-btn" data-yes>I'm here</button><button type="button" class="col-btn quiet" data-no>Withdraw</button></div><i class="col-fuse"><em></em></i>`);
  calling.setAttribute('role', 'alertdialog');
  const duel = el('col-notice duel', `<small>You are challenged</small><div class="who" data-who></div><p data-terms></p>
    <div class="col-row"><button type="button" class="col-btn" data-yes>Fight</button><button type="button" class="col-btn quiet" data-no>Not now</button></div><i class="col-fuse"><em></em></i>`);
  duel.setAttribute('role', 'alertdialog');
  call.setAttribute('role', 'status');
  stack.append(pill, cupOn, asked, call, begun, soon, duel, calling);
  root.append(stack);
  press(pill.querySelector('[data-off]'), () => mmo.sendPvp('pvp_cancel'));
  press(pill.querySelector('[data-practise]'), () => mmo.showPvpPanel({ away: true, tab: 'practice' }));
  press(asked.querySelector('button'), () => mmo.sendPvp('pvp_challenge_cancel'));
  press(call.querySelector('[data-join]'), () => {
    const mode = coliseum.call?.mode;
    coliseum.dropCall();
    if (mode) mmo.queuePvp(mode);
  });
  press(call.querySelector('[data-no]'), () => coliseum.dropCall());
  press(begun.querySelector('[data-see]'), () => coliseum.spectate(coliseum.begun?.id));
  press(begun.querySelector('[data-no]'), () => coliseum.dropBegun());
  press(cupOn.querySelector('[data-bracket]'), () => mmo.showPvpPanel({ away: true, tab: 'cup' }));
  press(cupOn.querySelector('[data-off]'), () => coliseum.leaveCup());
  press(soon.querySelector('[data-join]'), () => coliseum.enterCup());
  press(soon.querySelector('[data-no]'), () => coliseum.dropCupSoon());
  press(calling.querySelector('[data-yes]'), () => coliseum.readyCup());
  press(calling.querySelector('[data-no]'), () => coliseum.leaveCup());
  for (const n of [call, begun, soon]) press(n.querySelector('[data-mute]'), () => {
    coliseum.dropCall();
    coliseum.dropBegun();
    coliseum.dropCupSoon();
    mmo.sendPvpPrefs(writePvpPref('calls', false));
    coliseum.game?.hud?.toast?.('No more calls. Turn them back on at the Colosseum board.', 2800);
  });
  press(duel.querySelector('[data-yes]'), () => coliseum.answerChallenge(true));
  press(duel.querySelector('[data-no]'), () => coliseum.answerChallenge(false));

  return {
    get busy() { return !!(coliseum.call || coliseum.cupSoon || coliseum.cup?.in || coliseum.cup?.on || coliseum.duelAsk || coliseum.begun || coliseum.challenged || coliseum.challenging); },
    paint() {
      const t = clock();
      const { queue, call: c, challenged: d, challenging: a } = coliseum;
      // Practice is not so solemn that nothing may be said through it.
      const practising = !!coliseum.match?.practice || !!coliseum.match?.watching;
      const quiet = !!(coliseum.offer || (coliseum.match && !practising));
      stack.classList.toggle('aside', practising);
      const onList = !!queue && !quiet && !boardOpen();
      pill.classList.toggle('on', onList);
      pill.querySelector('[data-practise]').hidden = practising || coliseum.level < PVP_LEVEL || !mmo.pvpPractice;
      if (onList) text(pill.querySelector('[data-text]'), `Colosseum ${queue.mode} · ${Math.min(queue.waiting || queue.size, queue.needed)} of ${queue.needed} · ${mmss(t - queue.since)}${fillPill(queue, { practising }, t)}`);
      asked.classList.toggle('on', !!a && !quiet);
      if (a) text(asked.querySelector('[data-text]'), `Waiting for ${a.name} to answer · ${mmss(a.until - t)}`);
      if (c && t > c.until) coliseum.call = null;
      // Never over a window the hunter has open.
      const wanted = !!coliseum.call && !quiet && !queue && !d && !boardOpen() && !coliseum.game?.hud?.panelOpen;
      call.classList.toggle('on', wanted);
      if (wanted) {
        const say = callLine(c);
        text(call.querySelector('[data-title]'), say.title);
        text(call.querySelector('[data-line]'), say.line);
      }
      if (coliseum.begun && t > coliseum.begun.until) coliseum.begun = null;
      const on = !!coliseum.begun && !wanted && !coliseum.match && !coliseum.offer && !d && !boardOpen() && !coliseum.game?.hud?.panelOpen;
      begun.classList.toggle('on', on);
      if (on) {
        const say = begunLine(coliseum.begun);
        text(begun.querySelector('[data-title]'), say.title);
        text(begun.querySelector('[data-line]'), say.line);
      }
      const { cup, cupSoon } = coliseum;
      // The Cup: that one is coming, that this hunter is in it, and its call, which only a match drowns out.
      if (cupSoon && t > cupSoon.until) coliseum.cupSoon = null;
      const tell = !!coliseum.cupSoon && !quiet && !d && !wanted && !on && !cup?.in && !boardOpen() && !coliseum.game?.hud?.panelOpen;
      soon.classList.toggle('on', tell);
      if (tell) {
        const say = cupSoonLine(cupSoon, t);
        text(soon.querySelector('[data-title]'), say.title);
        text(soon.querySelector('[data-line]'), say.line);
      }
      const called = !!cup?.call && !quiet;
      calling.classList.toggle('on', called);
      if (called) {
        text(calling.querySelector('[data-line]'), `It begins in ${mmss(cup.call.until - t + 999)}. Are you there?`);
        calling.querySelector('.col-fuse em').style.transform = `scaleX(${Math.max(0, Math.min(1, (cup.call.until - t) / cup.call.span)).toFixed(3)})`;
      }
      const inIt = called || quiet || boardOpen() || coliseum.match?.result ? '' : cupPill(coliseum, t);
      cupOn.classList.toggle('on', !!inIt);
      text(cupOn.querySelector('[data-text]'), inIt);
      cupOn.querySelector('[data-off]').hidden = !cup?.in;
      duel.classList.toggle('on', !!d && !quiet);
      if (d) {
        const { letter } = rankProgress(d.from.rating);
        put(duel.querySelector('[data-who]'), `<span class="col-rank mini r-${letter}">${letter}</span><div><b>${esc(d.from.name || 'A hunter')}</b><span>Level ${d.from.level | 0} ${esc(className(d.from.cls))}</span></div>`);
        text(duel.querySelector('[data-terms]'), d.even ? 'On even footing: levels and gear are set aside. No points at stake.' : 'A friendly duel, each with their own level and gear. No points at stake.');
        duel.querySelector('.col-fuse em').style.transform = `scaleX(${Math.max(0, (d.until - t) / d.span).toFixed(3)})`;
      }
    },
  };
}
