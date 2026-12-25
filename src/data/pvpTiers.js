import { MAX_LEVEL } from './gathering.js';

/** The hunter level at which the Colosseum opens: matches, duels and practice alike. */
export const PVP_LEVEL = 20;
const SPAN = 10;

/** Hunters sign up among others of about their own level: { id, from, to }, ten levels each, up to the highest there is. */
export const PVP_TIERS = Array.from({ length: Math.ceil((MAX_LEVEL + 1 - PVP_LEVEL) / SPAN) }, (_, i) => {
  const from = PVP_LEVEL + i * SPAN;
  return { id: from, from, to: Math.min(MAX_LEVEL, from + SPAN - 1) };
});

/** The tier a hunter of this level fights in, or null when they are too young for the Colosseum. */
export const pvpTier = (level) => PVP_TIERS.findLast((t) => level >= t.from) || null;
export const pvpTierById = (id) => PVP_TIERS.find((t) => t.id === id) || null;
/** "20–29", as every screen writes it. */
export const tierRange = (t) => `${t.from}–${t.to}`;
