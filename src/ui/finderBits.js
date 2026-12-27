import { el } from './coliseumBits.js';

/** The marks of the three roles, and a few small things every part of the Group Finder's screen uses. */
const MARK = {
  tank: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 8.9 8 11 4.6-2.1 8-6 8-11V5z"/></svg>',
  healer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>',
  dps: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 2h2v2L10.5 15.5l2 2-1.5 1.5-2.300-2.300L5 20.500 3.500 19l3.800-3.700L5 13l1.5-1.5 2 2z"/></svg>',
  mark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 3.500a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/></svg>',
  any: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6zM3 21.5c0-5 4-8 9-8s9 3 9 8z"/></svg>',
};
export const icon = (role) => `<i class="gf-icon ${role}">${MARK[role] || MARK.any}</i>`;
export const button = (cls, html, on) => {
  const b = el(cls, html, 'button');
  b.type = 'button';
  b.addEventListener('click', on);
  return b;
};
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
