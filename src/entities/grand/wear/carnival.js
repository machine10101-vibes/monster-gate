import { weapons, offhand, trails } from './carnivalArms.js';
import { regaliaOf, under, cover } from './carnivalSuits.js';
import { shields, capes, necks, rings, materials } from './carnivalTrinkets.js';

/**
 * Everything that comes out of the Midnight Carnival (src/data/midCasGear.js), put together for the wardrobe: what is
 * worn is in carnivalSuits.js, what is fought with in carnivalArms.js, the small things in carnivalTrinkets.js, and the
 * stuff that it is all made of in carnivalPaint.js.
 */
export const carnival = { regalia: regaliaOf, under, cover, weapons, offhand, trails, shields, capes, necks, rings, materials };
