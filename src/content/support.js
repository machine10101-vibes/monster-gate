/**
 * Help & Support copy. Limit numbers match migration 20261208130000 and the live support function.
 */

export const SUPPORT_COPY = {
  title: 'Help & Support',
  intro: 'Stuck, found a bug, or having trouble with your account? Tell us what happened and a staff member will get back to you here in the game.',
  signIn: 'Sign in to your game account to open Help & Support.',
  empty: 'No requests yet. If something goes wrong, we\'re here.',
  newTicket: 'New ticket',
  send: 'Send to support',
  sending: 'Sending…',
  reply: 'Reply',
  close: 'Close ticket',
  back: 'All tickets',
  loading: 'Loading your tickets…',
  loadAdmin: 'Opening the support desk…',
  subjectLabel: 'Subject',
  // MG Social draft; live as placeholder pending Brandon's OK.
  subjectHint: "Short summary, like 'Can't equip sword'.",
  bodyLabel: 'Message',
  bodyHint: 'What happened? Include where you were and what you were doing.',
  categoryLabel: 'Topic',
  rateLimited: 'You can open 5 tickets a day. Try again tomorrow.',
  tooManyOpen: 'You can have 3 open tickets at a time. Close one, or wait for a reply.',
  tooManyMessages: 'You can send 30 messages an hour. Wait a bit, then try again.',
  tooLarge: 'Keep each message under 4,000 characters, and extra details under 16 KB.',
  bodyTooLong: 'Keep each message under 4,000 characters.',
  subjectTooLong: 'Keep the subject under 120 characters.',
  contextTooLarge: 'Extra details must stay under 16 KB.',
  closed: 'This ticket is closed.',
  notFound: 'That ticket could not be found.',
  unauthorized: 'Sign in to your game account again.',
  forbidden: 'This desk is for support staff.',
  unavailable: 'That didn\'t go through. Check your connection and try again.',
  invalid: 'Check the subject and message, then try again.',
  unknownOp: 'That request could not be accepted.',
  timeout: 'That didn\'t go through. Check your connection and try again.',
  sent: 'Got it. Your request is in, and you\'ll see staff replies right here.',
  replied: 'Reply sent.',
  ticketClosed: 'Ticket closed.',
  you: 'You',
  staff: 'Support',
  unread: 'New reply',
  adminTitle: 'Help & Support desk',
  adminLede: 'Sign in with a game account on the support staff list. The live API checks membership.',
  adminOpen: 'Open the desk',
  adminSignOut: 'Sign out',
  adminEmpty: 'No tickets match.',
  adminSearch: 'Search subject, email, or hunter',
  adminApply: 'Apply',
  adminReply: 'Reply as staff',
  adminStatus: 'Status',
  adminPriority: 'Priority',
  adminPlayer: 'Player',
  adminHunter: 'Hunter',
  adminPass: 'Gate Pass',
  adminReported: 'Reported hunter',
  adminBack: 'Queue',
};

export const CATEGORY_LABELS = Object.freeze({
  bug: 'Bug',
  account: 'Account',
  payment: 'Payment',
  gate_pass: 'Gate Pass',
  report_player: 'Report a hunter',
  feedback: 'Feedback',
  other: 'Other',
});

export const STATUS_LABELS = Object.freeze({
  open: 'Open',
  pending_player: 'Waiting on you',
  resolved: 'Resolved',
  closed: 'Closed',
});

export const STAFF_STATUS_LABELS = Object.freeze({
  open: 'Open',
  pending_player: 'Waiting on player',
  resolved: 'Resolved',
  closed: 'Closed',
});

export const PRIORITY_LABELS = Object.freeze({
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
});

export function friendlySupportMessage(code, fallback = '') {
  switch (String(code || '')) {
    case 'rate_limited':
      return SUPPORT_COPY.rateLimited;
    case 'too_many_open':
      return SUPPORT_COPY.tooManyOpen;
    case 'too_many_messages':
      return SUPPORT_COPY.tooManyMessages;
    case 'too_large':
      return SUPPORT_COPY.tooLarge;
    case 'closed':
      return SUPPORT_COPY.closed;
    case 'not_found':
      return SUPPORT_COPY.notFound;
    case 'unauthorized':
      return SUPPORT_COPY.unauthorized;
    case 'forbidden':
      return SUPPORT_COPY.forbidden;
    case 'invalid':
      return SUPPORT_COPY.invalid;
    case 'unknown_op':
      return SUPPORT_COPY.unknownOp;
    case 'unavailable':
    case 'timeout':
      return SUPPORT_COPY.unavailable;
    default:
      return SUPPORT_COPY.unavailable;
  }
}

/**
 * Player-facing topic picker. The live API rejects any other `category`.
 * "Gate Pass and payments" is always `gate_pass`, never `payment`.
 * `payment` and `feedback` stay on the server for staff / World 1 reports.
 */
export const PLAYER_TOPICS = Object.freeze([
  { value: 'account', label: 'Account and login' },
  { value: 'gate_pass', label: 'Gate Pass and payments' },
  { value: 'bug', label: 'Bug or glitch' },
  { value: 'report_player', label: 'Report a player' },
  { value: 'other', label: 'Something else' },
]);

export function playerCategoryLabel(id) {
  const topic = PLAYER_TOPICS.find((row) => row.value === id);
  if (topic) return topic.label;
  return CATEGORY_LABELS[id] || id;
}

export function categoryForPlayerTopic(label) {
  return PLAYER_TOPICS.find((row) => row.label === label)?.value || '';
}

export function isPlayerCreateCategory(value) {
  return PLAYER_TOPICS.some((row) => row.value === value);
}

/**
 * Off until Brandon approves the login-help copy.
 * Do not show "Can't sign in?" or the password-safety line while this is false.
 */
export const SUPPORT_LOGIN_HELP_ENABLED = false;

/** Single address for login-help copy. Change here if Brandon picks another. */
export const SUPPORT_EMAIL = 'monstergateonline@gmail.com';

export const SUPPORT_DRAFT_COPY = Object.freeze({
  cantSignIn: "Can't sign in?",
  staffNeverPassword: 'Staff will never ask for your password.',
});

export function cantSignInHelpMessage(email = SUPPORT_EMAIL) {
  const address = String(email || '').trim();
  return `Try 'Forgot password?' first. Still stuck? Email us at ${address} from the address on your account, and we'll help you get back in.`;
}

export function loginSupportHelpEnabled({
  enabled = SUPPORT_LOGIN_HELP_ENABLED,
  email = SUPPORT_EMAIL,
} = {}) {
  return !!enabled && !!String(email || '').trim();
}

export function helpPasswordSafetyLine(enabled = SUPPORT_LOGIN_HELP_ENABLED) {
  return enabled ? SUPPORT_DRAFT_COPY.staffNeverPassword : '';
}

/** is_staff only marks who wrote. There is no internal-notes column. */
export function messageIsStaff(msg) {
  return !!(msg && (msg.isStaff ?? msg.is_staff));
}

export function playerVisibleMessages(messages) {
  return (Array.isArray(messages) ? messages : []).map((msg) => ({
    ...msg,
    isStaff: messageIsStaff(msg),
  }));
}
