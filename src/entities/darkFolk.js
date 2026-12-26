import { soon } from './beastMoves.js';
import { blowTime, strokeOf } from './blow.js';
import { buildDarkDwarfCannoneer } from './darkDwarfCannoneer.js';
import { buildDarkDwarfHunter } from './darkDwarfHunter.js';
import { buildDarkDwarfWarrior } from './darkDwarfWarrior.js';
import { buildDarkElfMage } from './darkElfMage.js';
import { buildDarkElfRogue } from './darkElfRogue.js';
import { buildDarkElfScout } from './darkElfScout.js';
import { gather, lit } from './elfRig.js';
import { fallMan, poseMan } from './man.js';
import { strokesOf } from './serverAnim.js';

/**
 * The dark elves and dark dwarves who raid the camps of Casindora beside the orcs. Their bodies are carved over the elf of
 * src/entities/elfForm.js and the dwarf of src/entities/dwarfForm.js and move the way any man does (src/entities/man.js); each
 * has a file of its own for what it does with that (src/entities/darkElfScout.js, src/entities/darkDwarfWarrior.js and the rest).
 */
export const DARK_FOLK = { darkelfscout: buildDarkElfScout, darkelfrogue: buildDarkElfRogue, darkelfmage: buildDarkElfMage, darkdwarfwarrior: buildDarkDwarfWarrior, darkdwarfcannoneer: buildDarkDwarfCannoneer, darkdwarfhunter: buildDarkDwarfHunter };
export const isDarkFolk = (type) => type in DARK_FOLK;

/** One of them this frame, on World 1 and in solo play alike: which blow it is comes from dice that every screen shares. */
export function poseDark(m, dt, { t, hk = 0, look = 0 }) {
  const { plain } = m.model.kind;
  const s = blowTime(m);
  const wind = m.blow?.wind || 0.55;
  gather(m, dt, s, wind);
  return poseMan(m, dt, { t, hk, look, s, wind, blow: plain[strokeOf(m, strokesOf(m.type)) % plain.length] });
}

/** Struck down: the light goes out of him as he falls. */
export function fallDark(m, dt, u, side) {
  m.fire = (m.fire ?? 0.9) * (1 - soon(dt, 2.2));
  lit(m.model, 0.16 + m.fire);
  return fallMan(m, dt, u, side);
}
