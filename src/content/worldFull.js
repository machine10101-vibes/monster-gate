/**
 * World 1 capacity / join-queue screen. MG Social owns this copy.
 *
 * Queue title/body/position/Leave queue/Gate Pass footnote/admit: FINAL —
 * Brandon approved 2026-12-08, 4:20 AM PT.
 *
 * idle_warning, idle_kick + Rejoin, and the 2-minute hold footnote: DRAFT —
 * pending Brandon's approval.
 */

export const WORLD_FULL_DRAFT = false;
export const WORLD_FULL_APPROVED_BY = 'Brandon';
/** idle_warning, idle_kick + Rejoin, and holdFootnote are still draft. */
export const WORLD_FULL_IDLE_DRAFT = true;

export const WORLD_FULL = {
  title: 'The Gate is full',
  body: "You're in line. You'll be let in automatically as soon as a hunter steps out.",
  /** Use when etaMinutes is missing or null. `{position}` is 1-based. */
  position: "You're #{position} in line.",
  positionEta: "You're #{position} in line. About {minutes} min to go.",
  waiting: "You're in line. Updating your place…",
  /** Fallback while World 1 still closes with zone_full (no queue_status yet). */
  fallbackStatus: 'Checking for an open spot... (retries automatically)',
  retry: 'Try again',
  leaveQueue: 'Leave queue',
  footnote: 'Keep this tab open to hold your place. Your Gate Pass runs to its expiry date either way. Waiting doesn\'t use extra time.',
  /** DRAFT — pending Brandon. */
  holdFootnote: 'If you get disconnected, we hold your spot for 2 minutes.',
  admit: 'The Gate is open. Entering World 1...',
  tabAdmit: 'The Gate is open!',
  otherTab: "You're waiting in another tab",
  /** DRAFT — pending Brandon. Any input dismisses the overlay. */
  idleWarning: "Still there, hunter? You'll be sent back to the Gate in {seconds} seconds unless you move or tap anything.",
  idleHere: "I'm here",
  /** DRAFT — pending Brandon. */
  idleKick: 'You were away too long, so we sent you back to the Gate to free up a spot for another hunter. Rejoin any time.',
  idleKickBtn: 'Rejoin',
  /** Quiet extra action. Clear this string to hide the button. */
  playSolo: 'Play solo for now',
  leave: 'Leave hunt',
};
