/** Short ways to write the attacks of a boss table (src/data/grandBosses.js, src/data/lowBosses.js); the shapes are in src/data/areaBoss.js. */
export const blast = (off, r, dmg, knock, wind, strike, range, more) => ({ shape: 'blast', off, r, dmg, knock, wind, strike, range, ...more });
export const line = (w, l, dmg, knock, wind, strike, range, more) => ({ shape: 'line', w, l, dmg, knock, wind, strike, range, ...more });
export const fan = (w, l, spread, dmg, knock, wind, strike, range, more) => ({ shape: 'fan', w, l, spread, dmg, knock, wind, strike, range, ...more });
export const star = (arms, w, l, dmg, knock, wind, strike, range, more) => ({ shape: 'star', arms, w, l, dmg, knock, wind, strike, range, ...more });
export const ring = (r0, r, dmg, knock, wind, strike, range, more) => ({ shape: 'ring', r0, r, dmg, knock, wind, strike, range, ...more });
export const spots = (at, dmg, knock, wind, strike, range, more) => ({ shape: 'spots', at, dmg, knock, wind, strike, range, ...more });
export const rain = (n, r, out, dmg, knock, wind, strike, range, more) => ({ shape: 'rain', n, r, out, dmg, knock, wind, strike, range, ...more });
