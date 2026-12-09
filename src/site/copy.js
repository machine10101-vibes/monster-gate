/**
 * Approved landing copy (MG Social, Dec 8 2026).
 * Headline A. [CONFIRM] notes stay where the doc left them, with the
 * decided default in the live string.
 */

/** 12:00 AM PT January 1, 2027 (PST, UTC-8). [CONFIRM] launch time — decided. */
export const GATE_OPENS_ISO = '2027-01-01T08:00:00.000Z';
export const GATE_OPENS_MS = Date.parse(GATE_OPENS_ISO);

export const COPY = {
  badge: 'OPEN BETA · JANUARY 1, 2027',
  headline: 'Monsters are coming through the Gate.',
  tagline: 'A 3D pixel monster-hunting adventure, played online in your browser.',
  heroJoin: 'Create your account',
  playLabel: 'Play Monster Gate',
  playNote: 'Plays in your browser. No download.',

  world: {
    heading: 'A whole world past the Gate',
    copy: 'Start in the village of Oakhollow. Roam forests, beaches, snowfields and lava fortresses, from Brookside and the Lagoon to Snowfall, Pirate Shore, Hellspire and Dawnspire.',
  },
  monsters: {
    heading: 'Hunt what comes through',
    copy: 'From Gate Slimes to dragons, yetis and demon knights. Bring them down and take their parts.',
  },
  combat: {
    heading: 'Warrior, Ranger or Mage',
    copy: 'Pick your class and build a skill tree. Strike, block, roll out of the way, and cast with Spirit Bolt and Fury.',
  },
  crafting: {
    heading: 'Gather it. Forge it. Wear it.',
    copy: 'Mine ore, chop wood and fish. Smelt bars, then forge weapons and armor at the forge in Oakhollow, including gear made from monster parts.',
    // [CONFIRM] media: reshoot the Oakhollow forge on the launch build.
    mediaNote: 'Reshoot on the launch build (the forge in Oakhollow).',
  },
  multiplayer: {
    heading: 'Hunt together on World 1',
    copy: 'Play online with other hunters. Add friends, form a party, and fight in the Gilantre Colosseum: 1v1, 2v2 or 3v3.',
    // [CONFIRM] media: reshoot a two-player shot on World 1.
    mediaNote: 'Reshoot a two-player shot on the launch build.',
  },

  countdown: {
    heading: 'Open beta · January 1, 2027',
    labels: ['Days', 'Hours', 'Minutes', 'Seconds'],
    under: 'The Gate opens January 1.',
    open: 'The Gate is open.',
  },

  join: {
    heading: 'Create your account today',
    sub: 'Be ready for launch. Make your hunter account now and get a free 10-day Gate Pass that switches on when the Gate opens on January 1, 2027.',
    email: 'Your email',
    password: 'Password (8+ characters)',
    button: 'Create account',
    working: 'Creating your account…',
    confirm: 'Your account is ready, with a free 10-day Gate Pass that starts on launch day.',
    enter: 'Enter the Gate',
    errors: {
      'invalid-email': 'Please enter a valid email.',
      'short-password': 'Use a password of at least 8 characters.',
      exists: 'That email already has an account. Sign in instead.',
      unavailable: 'The account could not be created right now. Please try again.',
    },
    // [CONFIRM] privacy wording. Link stays hidden until /privacy exists.
    small: "We'll only email you about Monster Gate.",
    privacy: 'See our Privacy page.',
  },

  pass: {
    heading: 'Try it with a 10-day free pass code',
    copy: 'A free 10-day Gate Pass code unlocks access. After that, the existing subscription continues.',
    // [CONFIRM] keep the redeem line — decided keep.
    redeem: 'In the game, open the Gate Pass window, choose "Have a 10-day free pass code?", and enter your code. Each code works once.',
  },

  faq: [
    {
      q: 'Is Monster Gate free?',
      a: 'A free 10-day Gate Pass code unlocks access. After that, the existing subscription continues.',
    },
    {
      q: 'What do I need to play?',
      a: 'A web browser on a computer or phone. Nothing to download. On a phone, turn it sideways.',
    },
    {
      q: 'When is the open beta?',
      a: 'January 1, 2027.',
    },
    {
      q: 'How do I get ready for launch?',
      a: 'Create your account on this page now. It comes with a free 10-day Gate Pass that switches on by itself when the Gate opens on January 1, 2027.',
    },
    {
      q: 'Does my progress carry over?',
      a: 'Your progress is saved to your account when you sign in.',
    },
    {
      q: 'How do I report a bug?',
      a: "Report it in the game: open Help & Support and pick 'Bug or glitch'.",
    },
  ],

  footer: {
    privacy: 'Privacy',
    terms: 'Terms',
    xLabel: 'X @monstergatemmo',
    xHref: 'https://x.com/monstergatemmo',
    // [CONFIRM] copyright — decided 2026–2027.
    copyright: '© 2026–2027 Monster Gate',
  },
};

/** "Enter the Gate": the game's title card, with Play (which opens the login) and Create an account. */
export const PLAY_HREF = '/play/';
/** "Already have an account? Sign in": straight to the login form. */
export const SIGNIN_HREF = '/play/?signin=1';
export const HERO_POSTER = '/site/hellspire.jpg';

