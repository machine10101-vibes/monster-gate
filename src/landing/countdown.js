import { OPEN_BETA_AT } from '../prelaunch.js';

export function remainingParts(now = Date.now(), target = OPEN_BETA_AT) {
  const ms = Math.max(0, target - now);
  const totalSec = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor(totalSec / 3600) % 24,
    minutes: Math.floor(totalSec / 60) % 60,
    seconds: totalSec % 60,
    done: ms <= 0,
    target,
  };
}

export function formatPart(n) {
  return String(Math.max(0, n | 0)).padStart(2, '0');
}

export function mountCountdown(root, { copy, now = Date.now } = {}) {
  if (!root) return () => {};
  const units = copy?.units || { days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds' };
  const slots = ['days', 'hours', 'minutes', 'seconds'].map((key) => {
    const cell = document.createElement('div');
    cell.className = 'mg-count-cell';
    const value = document.createElement('b');
    value.dataset.unit = key;
    const label = document.createElement('span');
    label.textContent = units[key];
    cell.append(value, label);
    return { key, value };
  });
  const live = document.createElement('p');
  live.className = 'mg-count-live';
  live.setAttribute('aria-live', 'polite');
  root.replaceChildren(...slots.map((s) => s.value.parentNode), live);

  const paint = () => {
    const parts = remainingParts(typeof now === 'function' ? now() : now);
    for (const slot of slots) {
      slot.value.textContent = slot.key === 'days' ? String(parts.days) : formatPart(parts[slot.key]);
    }
    live.textContent = parts.done ? (copy?.done || 'The Gate is open.') : (copy?.live || 'Open beta countdown');
    root.classList.toggle('is-open', parts.done);
  };
  paint();
  const id = setInterval(paint, 1000);
  return () => clearInterval(id);
}
