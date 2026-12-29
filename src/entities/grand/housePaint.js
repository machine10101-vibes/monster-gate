import { toneAt, vnoise } from '../giantForm.js';
import { cloth, lit, metal } from '../manForm.js';

/**
 * What the household of Castle Sangrave is dressed in, for the carving kit: the wine velvet of its livery and the silver lace on that, its black,
 * its linen, and the wax that has run down over all of it. (src/entities/grand/castleKit.js has the same for its armour and weapons.)
 */
export const WINE = [0x1a0208, 0x36060f, 0x5a0817, 0x7e0d20, 0xa81c33, 0xd0404f];
export const SILVER = [0x181c28, 0x3a4154, 0x68728c, 0x9ca6be, 0xccd4e4, 0xf8faff];
export const JET = [0x07060b, 0x121019, 0x201d2a, 0x332f41, 0x55506a, 0x8a84a4];
export const LINEN = [0x56505e, 0x8a8490, 0xbab4bc, 0xe0dbde, 0xfbf8f8];
/** The silk of its waistcoats and linings, that was white. */
export const SILK = [0x5a4c3c, 0x8e7d64, 0xc0ae90, 0xe4d6bc, 0xfaf2de];
export const WAX = [0x6a4020, 0xa8743f, 0xd2a470, 0xe8c896, 0xf6e0b8, 0xfff4da];
export const GARNET = [0x4a0412, 0x8c0a20, 0xd01c34, 0xff6a70, 0xffd0c8];

const { abs, floor } = Math;
/** 0 to 1 and back, once to each `step` of `v`. */
export const wave = (v, step = 1) => abs(v / step - floor(v / step) - 0.5) * 2;
export const velvet = (q, more = 0) => cloth(WINE, q, more, { base: 0.47, top: 0.26, front: 0.08, fold: 0.4, mottle: 0.08 });
export const jet = (q, more = 0) => cloth(JET, q, more, { base: 0.42, top: 0.34, front: 0.08, fold: 0.36, mottle: 0.08 });
export const linen = (q, more = 0) => cloth(LINEN, q, more, { base: 0.62, top: 0.2, front: 0.06, fold: 0.46, mottle: 0.05 });
export const silk = (q, more = 0) => cloth(SILK, q, more, { base: 0.6, top: 0.2, front: 0.06, fold: 0.4, mottle: 0.05 });
export const silver = (q, more = 0) => metal(SILVER, q, more);
/** Lace of silver thread: bright, and there is a pattern to it. */
export const lace = (q, more = 0) => (vnoise(q.x * 2.1, q.y * 2.1, q.z * 2.1, 1301) > 0.62 ? SILVER[2] : toneAt(SILVER, lit(q, 0.16 + more, { base: 0.6, top: 0.24, fold: 0.3 })));
export const wax = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.52, top: 0.26, front: 0.14, fold: 0.36, mottle: 0.03, size: 3 }));
export const garnet = (q, more = 0) => toneAt(GARNET, lit(q, more, { base: 0.4, top: 0.5, front: 0.16, fold: 0.2, mottle: 0.05 }));
