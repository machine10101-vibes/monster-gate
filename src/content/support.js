/**
 * Help & Support copy. Limit numbers match migration 20261208130000 and the live support function.
 */

export const SUPPORT_COPY = {
  title: 'Help & Support',
  intro: 'Send a message to the guild. We read every ticket.',
  signIn: 'Sign in to your game account to open Help & Support.',
  empty: 'You have no tickets yet.',
  newTicket: 'New ticket',
  send: 'Send',
  sending: 'Sending…',
  reply: 'Reply',
  close: 'Close ticket',
  back: 'All tickets',
  loading: 'Loading your tickets…',
  loadAdmin: 'Opening the support desk…',
  subjectLabel: 'Subject',
  subjectHint: 'Short summary (up to 120 characters)',
  bodyLabel: 'Message',
  bodyHint: 'What happened? (up to 4,000 characters)',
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
  unavailable: 'Support is temporarily unavailable. Try again in a moment.',
  invalid: 'Check the subject and message, then try again.',
  unknownOp: 'That request could not be accepted.',
  timeout: 'Support took too long to respond. Try again.',
  sent: 'Ticket sent.',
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
      return SUPPORT_COPY.unavailable;
    default:
      return fallback || SUPPORT_COPY.unavailable;
  }
}
