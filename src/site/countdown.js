import { COPY, GATE_OPENS_MS } from './copy.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function remainingParts(now = Date.now(), opens = GATE_OPENS_MS) {
  const left = Math.max(0, opens - now);
  return {
    done: left <= 0,
    days: Math.floor(left / DAY),
    hours: Math.floor((left % DAY) / HOUR),
    minutes: Math.floor((left % HOUR) / MINUTE),
    seconds: Math.floor((left % MINUTE) / 1000),
  };
}

export function pad2(n) {
  return String(Math.max(0, Number(n) || 0)).padStart(2, '0');
}

export function mountCountdown(root = typeof document !== 'undefined' ? document : null, { nowFn = Date.now } = {}) {
  if (!root?.getElementById) return null;
  const days = root.getElementById('cd-days');
  const hours = root.getElementById('cd-hours');
  const minutes = root.getElementById('cd-minutes');
  const seconds = root.getElementById('cd-seconds');
  const under = root.getElementById('cd-under');
  if (!days || !hours || !minutes || !seconds) return null;

  const paint = () => {
    const parts = remainingParts(nowFn());
    days.textContent = String(parts.days);
    hours.textContent = pad2(parts.hours);
    minutes.textContent = pad2(parts.minutes);
    seconds.textContent = pad2(parts.seconds);
    if (under) under.textContent = parts.done ? COPY.countdown.open : COPY.countdown.under;
  };

  paint();
  const id = setInterval(paint, 1000);
  return () => clearInterval(id);
}
