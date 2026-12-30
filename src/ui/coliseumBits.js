/** Small things every part of the Colosseum's screen uses. */
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());
export const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
/** 0:07, 1:32 */
export const mmss = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const CLASS_NAMES = { warrior: 'Warrior', mage: 'Mage', paladin: 'Paladin', ranger: 'Ranger', rogue: 'Rogue' };
export const className = (cls) => CLASS_NAMES[cls] || 'Hunter';
export const picture = (id) => `${(import.meta.env && import.meta.env.BASE_URL) || '/'}coliseums/${id}.jpg`;

export function el(cls, html = '', tag = 'div') {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (html) d.innerHTML = html;
  return d;
}
/** Set markup only when it changed, so a hover or an animation is not cut short ten times a second. */
export function put(node, html) {
  if (node.dataset.h === html) return false;
  node.dataset.h = html;
  node.innerHTML = html;
  return true;
}
export const text = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };

/** Whether a party member needs to return before a team signup. Solo entries ignore this. */
export function teamUnavailable(members) {
  if (members.some(m => m?.online === false)) return 'Wait for your teammates to come online.';
  if (members.some(m => m?.hp === 0)) return 'Wait for your teammates to recover.';
  return '';
}
