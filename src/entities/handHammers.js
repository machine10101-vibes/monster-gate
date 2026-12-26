import { snoutHead } from './weaponsSobek.js';

const SOCKET_Z = 35;

/** Sobekar's: the snout of the two-handed maul (snoutHead in weaponsSobek.js) at a hand's scale. */
function snoutHammer(kit) {
  const c = kit.ctx(), theme = kit.THEMES.sobek;
  kit.haft(c, theme, -8, SOCKET_Z, 2.2);
  kit.wrapRod(c, theme, -6, 13, 2.65);
  for (const z of [-7, 14, 25, 27]) kit.ringAt(c, z, 2.9, theme.guardHi);
  kit.ball(c, 0, 0, -8, 3.3, theme.guard, false, 0.65);
  snoutHead(kit, c, SOCKET_Z + 6, 0.72, 4450);
  return c.done();
}

/** The other monsters' one-handed hammers are in forgedHammers.js, the metals' in forgedMaces.js. */
export function monsterHandHammers(kit) {
  return { sobekhammer: () => snoutHammer(kit) };
}
