import { FONT } from './houseKit.js';

/** The whole of the painted alphabet, five cells wide and seven high, with the figures: for boards that say more than the shop signs do. */
const rows = (s) => s.split(' ');
export const LETTERS = {
  ...FONT,
  B: rows('XXXX. X...X X...X XXXX. X...X X...X XXXX.'),
  C: rows('.XXX. X...X X.... X.... X.... X...X .XXX.'),
  F: rows('XXXXX X.... X.... XXXX. X.... X.... X....'),
  J: rows('..XXX ...X. ...X. ...X. ...X. X..X. .XX..'),
  K: rows('X...X X..X. X.X.. XX... X.X.. X..X. X...X'),
  M: rows('X...X XX.XX X.X.X X.X.X X...X X...X X...X'),
  O: rows('.XXX. X...X X...X X...X X...X X...X .XXX.'),
  P: rows('XXXX. X...X X...X XXXX. X.... X.... X....'),
  Q: rows('.XXX. X...X X...X X...X X.X.X X..X. .XX.X'),
  S: rows('.XXXX X.... X.... .XXX. ....X ....X XXXX.'),
  V: rows('X...X X...X X...X X...X X...X .X.X. ..X..'),
  W: rows('X...X X...X X...X X.X.X X.X.X XX.XX X...X'),
  X: rows('X...X X...X .X.X. ..X.. .X.X. X...X X...X'),
  Y: rows('X...X X...X .X.X. ..X.. ..X.. ..X.. ..X..'),
  Z: rows('XXXXX ....X ...X. ..X.. .X... X.... XXXXX'),
  0: rows('.XXX. X...X X..XX X.X.X XX..X X...X .XXX.'),
  1: rows('..X.. .XX.. ..X.. ..X.. ..X.. ..X.. .XXX.'),
  2: rows('.XXX. X...X ....X ...X. ..X.. .X... XXXXX'),
  3: rows('.XXX. X...X ....X ..XX. ....X X...X .XXX.'),
  4: rows('...X. ..XX. .X.X. X..X. XXXXX ...X. ...X.'),
  5: rows('XXXXX X.... XXXX. ....X ....X X...X .XXX.'),
  6: rows('.XXX. X.... X.... XXXX. X...X X...X .XXX.'),
  7: rows('XXXXX ....X ...X. ..X.. ..X.. .X... .X...'),
  8: rows('.XXX. X...X X...X .XXX. X...X X...X .XXX.'),
  9: rows('.XXX. X...X X...X .XXXX ....X ....X .XXX.'),
  '.': rows('. . . . . . X'),
};
