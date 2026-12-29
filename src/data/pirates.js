/** Tuning shared by the Pirate and the Cursed Pirate; and how many metres a unit of the swordsman's skeleton is. */
export const S = 0.019;

export const PIRATE_TIMES = {
  overhead: { wind: 0.62, strike: 0.26, recover: 0.5 },
  side: { wind: 0.4, strike: 0.22, recover: 0.4 },
  lunge: { wind: 0.5, dash: 0.3, recover: 0.7 },
};

export const CURSED_TIMES = {
  combo: { wind: 0.7, strike1: 0.26, link: 0.2, strike2: 0.28, recover: 0.8 },
  smash: { wind: 0.85, strike: 0.3, recover: 0.9 },
};
