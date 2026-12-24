import * as THREE from 'three';
import { clock, el, esc, put } from './coliseumBits.js';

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
 * What a fight puts over the view besides the bars: arrows to opponents who are out of sight, the calls when somebody
 * falls, the red edge when the hunter is close to it, and the evade button's wait on a touch screen.
 */
export function mountBattle(root, coliseum) {
  const low = el('col-low');
  const arrows = el('col-arrows');
  const shout = el('col-shout');
  shout.setAttribute('aria-live', 'assertive');
  root.append(low, arrows, shout);
  const pins = new Map();
  let touch = null;
  const clear = () => {
    for (const pin of pins.values()) pin.remove();
    pins.clear();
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
      if (!m || m.result || !m.begun || !g?.camera || !at) { if (pins.size) clear(); return; }
      g.camera.getWorldDirection(fwd);
      const w = window.innerWidth, h = window.innerHeight;
      for (const f of m.fighters.values()) {
        if (f.team === m.team) continue;
        const p = f.out ? null : coliseum.whereIs(f.id);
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
        pin.style.transform = `translate(${(w / 2 + e.x * Math.min(w * 0.4, 460)).toFixed(1)}px, ${(h / 2 + e.y * h * 0.3).toFixed(1)}px) translate(-50%, -50%)`;
        // Round the name, on the side they are on.
        pin.firstChild.style.transform = `translate(${(e.x * (pin.half + 17)).toFixed(1)}px, ${(e.y * 27).toFixed(1)}px) rotate(${e.turn.toFixed(3)}rad)`;
      }
      if (g.input?.touch) {
        touch ||= document.getElementById('tb-evade');
        touch?.style.setProperty('--wait', `${((1 - coliseum.evadeShare()) * 360).toFixed(0)}deg`);
      }
    },
    paint(on) {
      const m = coliseum.match;
      const me = coliseum.fighter(coliseum.me);
      low.classList.toggle('on', on && !m.result && !!me && !me.out && me.hp > 0 && me.hp / (me.maxHp || 1) < 0.3);
      const s = on && !m.result && m.shout && clock() - m.shout.at < SHOUT_MS ? m.shout : null;
      put(shout, s ? `<div class="t${s.team}" data-at="${Math.round(s.at)}"><b>${esc(s.title)}</b><span>${esc(s.line)}</span></div>` : '');
    },
  };
}
