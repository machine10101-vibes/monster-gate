import * as THREE from 'three';
import { ARENA_STATES, SHRINE_POWERS } from '../data/arenaSkills.js';
import { GUARD } from '../data/arenaBlows.js';
import { clock, el, esc, put } from './coliseumBits.js';
import { powerColor, powerIcon, stateIcon } from './coliseumIcons.js';
import { mountCoach } from './coliseumLessons.js';

/** How long a call-out stays up. */
const SHOUT_MS = 2300;
const fwd = new THREE.Vector3();

/**
 * Where on the edge of the screen to point for somebody who is not on it: { x, y, turn } with x and y from the middle
 * as shares of the reach allowed (-1 to 1) and the turn of an arrow that points up. `dx`, `dz` is the way to them over
 * the ground and `fx`, `fz` the way the camera looks.
 */
export function edgePoint(dx, dz, fx, fz) {
  const n = Math.hypot(fx, fz) || 1;
  const ahead = (dx * fx + dz * fz) / n;
  const right = (dz * fx - dx * fz) / n;
  const turn = Math.atan2(right, ahead);
  return { x: Math.sin(turn), y: -Math.cos(turn), turn };
}

/**
 * Keep names that point the same way from lying on one another. Each is { x, y, half } with its middle and half its
 * width; along the top and bottom they stand side by side, at the sides one above the other. Changes them in place.
 */
export function spread(pins, wide, gap = 8, line = 58) {
  const side = (p) => Math.abs(p.x) > wide * 0.8;
  for (const [group, at, need] of [
    [pins.filter((p) => !side(p) && p.y < 0), 'x', (a, b) => a.half + b.half + gap],
    [pins.filter((p) => !side(p) && p.y >= 0), 'x', (a, b) => a.half + b.half + gap],
    [pins.filter((p) => side(p) && p.x < 0), 'y', () => line],
    [pins.filter((p) => side(p) && p.x >= 0), 'y', () => line],
  ]) {
    group.sort((a, b) => a[at] - b[at]);
    for (let i = 1; i < group.length; i++) {
      const short = need(group[i - 1], group[i]) - (group[i][at] - group[i - 1][at]);
      if (short <= 0) continue;
      // Both give way: those before as much as those after.
      for (let k = 0; k < group.length; k++) group[k][at] += (k < i ? -short : short) / 2;
    }
  }
  return pins;
}

/**
 * What a fight puts over the view besides the bars: arrows to opponents who are out of sight and to the shrine that is
 * awake, the calls when somebody falls, what the hunter is under and for how long, the red edge when the hunter is
 * close to it, and the evade button's wait on a touch screen.
 */
export function mountBattle(root, coliseum, press) {
  const low = el('col-low');
  const arrows = el('col-arrows');
  const shout = el('col-shout');
  shout.setAttribute('aria-live', 'assertive');
  const shrine = el('col-shrine');
  const boons = el('col-boons');
  // The hunter's own arms, over the hotbar: where they are in the weapon's three, and their guard.
  const arms = el('col-arms', `<div class="col-three"><i></i><i></i><i></i></div><div class="col-guard">${stateIcon('ward')}<i><em></em></i><b></b></div>`);
  const [three, held] = arms.children;
  const winds = el('col-winds');
  root.append(low, arrows, shrine, boons, arms, winds, shout);
  const coach = mountCoach(root, coliseum, press);
  /** A ring over whoever has a finisher coming at the hunter: it closes as the blow comes, and turns gold when a guard raised then would be perfect. */
  const closing = new Map();
  /** Over the name and the bar of health that stand above everybody's head. */
  const OVER_NAME = 54;
  /** From the middle of a pointer's name to the tip of its arrow, straight down. */
  const POINTER_FOOT = 46;
  const frameWinds = (g, at, w, h) => {
    const coming = coliseum.combat.coming();
    for (const [id, ring] of closing) if (!coming.some((c) => c.id === id)) { ring.remove(); closing.delete(id); }
    for (const c of coming) {
      const p = coliseum.whereIs(c.id);
      if (!p) continue;
      let ring = closing.get(c.id);
      if (!ring) {
        ring = el('col-wind', '<i></i><u></u>');
        winds.append(ring);
        closing.set(c.id, ring);
      }
      let [x, y, seen] = g.screenOf(p.x, (p.y || 0) + 2.2, p.z, true);
      y -= OVER_NAME;
      if (!seen || x < 40 || x > w - 40 || y < top + 34 || y > h - 60) {
        // Somebody behind the hunter's back is warned of all the same.
        const e = edgePoint(p.x - at.x, p.z - at.z, fwd.x, fwd.z);
        [x, y] = [w / 2 + e.x * Math.min(w * 0.3, 300), h / 2 + e.y * Math.min(h * 0.24, 190)];
      }
      ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      ring.style.setProperty('--close', (1 + 1.9 * (1 - c.k)).toFixed(3));
      ring.classList.toggle('now', c.left <= GUARD.perfectMs);
    }
  };
  const frameArms = () => {
    const { combat } = coliseum;
    const me = coliseum.fighter(coliseum.me);
    const on = combat.on && coliseum.fighting && !!me && !me.out;
    arms.classList.toggle('on', on);
    if (!on) return;
    const steps = combat.steps;
    const melee = !!combat.way()?.hits;
    three.hidden = !melee;
    if (melee) {
      three.classList.toggle('ready', combat.next() === 2);
      three.style.setProperty('--follow', combat.follow.toFixed(3));
      for (let i = 0; i < 3; i++) three.children[i].classList.toggle('on', i < steps);
    }
    const guard = combat.guard(coliseum.me);
    held.classList.toggle('up', guard.up);
    held.classList.toggle('broken', guard.broken > 0);
    held.classList.toggle('low', !guard.broken && guard.meter < 35);
    held.querySelector('em').style.transform = `scaleX(${(guard.broken ? 1 - guard.broken / guard.span : guard.meter / GUARD.full).toFixed(3)})`;
    const say = guard.broken ? `Broken ${(guard.broken / 1000).toFixed(1)}` : '';
    if (held.lastChild.textContent !== say) held.lastChild.textContent = say;
  };
  // The arrow to the shrine: always there while one is awake, over it when it is in view.
  const beacon = el('col-arrow shrine', '<i></i><b></b>');
  arrows.append(beacon);
  const pins = new Map();
  let touch = null;
  let top = 100;
  let bars = '';
  /** How far down a pointer may stand: over the hunter's guard and threes. */
  let floor = Infinity;
  const clear = () => {
    for (const pin of pins.values()) pin.remove();
    pins.clear();
    beacon.classList.remove('on');
    arms.classList.remove('on');
    for (const ring of closing.values()) ring.remove();
    closing.clear();
    low.classList.remove('on');
    if (touch) touch.style.removeProperty('--wait');
  };
  return {
    clear,
    /** Every frame: arrows follow the camera. */
    frame() {
      const m = coliseum.match;
      const g = coliseum.game;
      const at = coliseum.watching() || g?.player?.pos;
      if (!m || m.result || !m.begun || !g?.camera || !at) { if (pins.size || closing.size || arms.classList.contains('on') || beacon.classList.contains('on')) clear(); return; }
      g.camera.getWorldDirection(fwd);
      const w = window.innerWidth, h = window.innerHeight;
      frameArms();
      frameWinds(g, at, w, h);
      // Clear of the bars and the clock above, the hotbar below and, on a touch screen, the thumbs at either side.
      const wide = g.input?.touch ? w * 0.26 : Math.min(w * 0.4, 460);
      const high = Math.min(h * 0.3, h / 2 - top - 42);
      const out = [];
      for (const f of m.fighters.values()) {
        // In the vale nobody is told where the other company is: that is what the Crag and the map are for.
        if (f.team === m.team || m.field) continue;
        const p = f.out || coliseum.skills.hidden(f.id) ? null : coliseum.whereIs(f.id);
        let pin = pins.get(f.id);
        const seen = p && g.screenOf(p.x, (p.y || at.y) + 1, p.z, true);
        const hidden = p && !(seen[2] && seen[0] > 24 && seen[0] < w - 24 && seen[1] > 24 && seen[1] < h - 24);
        if (!hidden) { if (pin) pin.classList.remove('on'); continue; }
        if (!pin) {
          pin = el(`col-arrow t${f.team}`, `<i></i><b>${esc(f.name)}</b>`);
          arrows.append(pin);
          pins.set(f.id, pin);
          pin.classList.add('on');
          pin.half = pin.lastChild.offsetWidth / 2;
        }
        const e = edgePoint(p.x - at.x, p.z - at.z, fwd.x, fwd.z);
        pin.classList.add('on');
        out.push({ pin, x: e.x * wide, y: e.y * high, half: pin.half });
        // Round the name, on the side they are on.
        pin.firstChild.style.transform = `translate(${(e.x * (pin.half + 17)).toFixed(1)}px, ${(e.y * 27).toFixed(1)}px) rotate(${e.turn.toFixed(3)}rad)`;
      }
      const s = coliseum.shrineAt();
      beacon.classList.toggle('on', !!s);
      if (s) {
        if (beacon.dataset.power !== s.power) {
          beacon.dataset.power = s.power;
          beacon.lastChild.innerHTML = `${powerIcon(s.power)}<span></span>`;
          beacon.style.setProperty('--tc', powerColor(s.power));
        }
        const say = s.state === 'lit' ? 'Open' : `${Math.ceil(s.left / 1000)}`;
        const label = beacon.lastChild.lastChild;
        if (label.textContent !== say) label.textContent = say;
        beacon.classList.toggle('lit', s.state === 'lit');
        // Over the sign that hangs there, but never under the bars.
        const seen = g.screenOf(s.x, s.y + 0.6, s.z, true);
        const over = g.screenOf(s.x, s.y + 4.1, s.z, true);
        const inView = seen[2] && seen[0] > 40 && seen[0] < w - 40 && seen[1] > top + 24 && seen[1] < h - 24;
        const half = beacon.lastChild.offsetWidth / 2;
        beacon.classList.toggle('over', !!inView);
        if (inView) beacon.style.transform = `translate(${seen[0].toFixed(1)}px, ${Math.max(top + 88, over[1]).toFixed(1)}px) translate(-50%, -50%)`;
        else {
          const e = edgePoint(s.x - at.x, s.z - at.z, fwd.x, fwd.z);
          out.push({ pin: beacon, x: e.x * wide, y: e.y * high, half });
          beacon.firstChild.style.transform = `translate(${(e.x * (half + 17)).toFixed(1)}px, ${(e.y * 27).toFixed(1)}px) rotate(${e.turn.toFixed(3)}rad)`;
        }
      }
      for (const p of spread(out, wide)) p.pin.style.transform = `translate(${(w / 2 + p.x).toFixed(1)}px, ${Math.min(h / 2 + p.y, floor).toFixed(1)}px) translate(-50%, -50%)`;
      if (g.input?.touch) {
        touch ||= document.getElementById('tb-evade');
        touch?.style.setProperty('--wait', `${((1 - coliseum.evadeShare()) * 360).toFixed(0)}deg`);
      }
    },
    paint(on) {
      const m = coliseum.match;
      const me = coliseum.fighter(coliseum.me);
      document.body.classList.toggle('col-fallen', on && !m.result && !!me?.out);
      if (on) {
        top = root.querySelector('.col-hud').getBoundingClientRect().bottom;
        floor = arms.classList.contains('on') ? arms.getBoundingClientRect().top - POINTER_FOOT : Infinity;
        const foot = `${Math.round(root.querySelector('.col-team.t0').getBoundingClientRect().bottom)}px`;
        if (foot !== bars) root.style.setProperty('--under', bars = foot);
      }
      coach.paint(on);
      low.classList.toggle('on', on && !m.result && !!me && !me.out && me.hp > 0 && me.hp / (me.maxHp || 1) < 0.3);
      // The shrine that stirs, under the clock: whose it is to take, and how long there is.
      const wake = on ? coliseum.shrineAt() : null;
      shrine.classList.toggle('on', !!wake);
      if (wake) {
        const power = SHRINE_POWERS[wake.power];
        shrine.style.setProperty('--sc', powerColor(wake.power));
        shrine.style.top = `${Math.round(top + 8)}px`;
        shrine.classList.toggle('lit', wake.state === 'lit');
        put(shrine, `${powerIcon(wake.power)}<div><b>${esc(power.name)}</b><small>${m.watching ? (wake.state === 'lit' ? 'Whoever reaches it first takes its power' : 'It is waking') : wake.state === 'lit' ? esc(power.line) : 'It is waking. Be first to reach it'}</small><i><em></em></i></div>`);
        const left = wake.left / wake.span;
        shrine.querySelector('em').style.transform = `scaleX(${(wake.state === 'lit' ? left : 1 - left).toFixed(3)})`;
      }
      // What is on this hunter now, good and bad, each with its time running out.
      const under = on && !m.result && me && !me.out ? coliseum.skills.under(me.id) : [];
      put(boons, under.map((b) => `<div class="${ARENA_STATES[b.kind].good ? 'good' : 'bad'}" data-kind="${b.kind}">${stateIcon(b.kind)}<b>${esc(ARENA_STATES[b.kind].name)}</b><small></small></div>`).join(''));
      under.forEach((b, i) => {
        const chip = boons.children[i];
        const n = b.kind === 'iron' && b.n ? `${b.n} left` : b.left >= 9.95 ? `${Math.ceil(b.left)}` : b.left.toFixed(1);
        if (chip.lastChild.textContent !== n) chip.lastChild.textContent = n;
        chip.style.setProperty('--left', `${(Math.min(1, b.left / Math.max(0.1, b.span / 1000)) * 100).toFixed(1)}%`);
      });
      const s = on && !m.result && m.shout && clock() - m.shout.at < SHOUT_MS ? m.shout : null;
      // The names at the edge give way while something is called out where they stand.
      arrows.classList.toggle('quiet', !!s);
      root.classList.toggle('shouting', !!s);
      put(shout, s ? `<div class="t${s.team}"${s.power ? ` style="--tc:${powerColor(s.power)}"` : ''} data-at="${Math.round(s.at)}">${s.power ? powerIcon(s.power) : ''}<b>${esc(s.title)}</b><span>${esc(s.line)}</span></div>` : '');
    },
  };
}
