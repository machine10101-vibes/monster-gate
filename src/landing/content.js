/**
 * All landing-page copy in one file so MG Social can swap it from the Drive
 * folder without hunting through templates. Keep placeholders tasteful.
 */
export const LANDING = {
  meta: {
    title: 'Monster Gate — Open Beta 1 Jan 2027',
    description: 'A 3D pixel monster-hunting adventure. The Gate opens 1 January 2027. Enter with a Gate Pass.',
  },
  skip: 'Skip to story',
  nav: {
    brand: 'Monster Gate',
    links: [
      { href: '#world', label: 'World' },
      { href: '#monsters', label: 'Monsters' },
      { href: '#combat', label: 'Classes' },
      { href: '#craft', label: 'Crafting' },
      { href: '#multiplayer', label: 'Multiplayer' },
      { href: '#waitlist', label: 'Waitlist' },
    ],
    play: 'Play',
    extend: 'Extend pass',
  },
  hero: {
    kicker: 'Open beta · 1 January 2027 · 00:00 PT',
    title: 'The Gate is waking.',
    lede: 'A cinematic 3D pixel hunt across cursed woods, frozen mesas, and a living village. Hold your Gate Pass. Step through.',
    play: 'Play / Enter Gate Pass',
    extend: 'Extend pass',
    hint: 'Signed-in hunters with an active pass go straight in. Everyone else reaches the code box and subscribe options — even if a pass expired, or they never had one.',
  },
  countdown: {
    kicker: 'Until the Gate opens',
    live: 'Open beta countdown',
    done: 'The Gate is open. Enter when you hold a pass.',
    units: { days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds' },
  },
  world: {
    id: 'world',
    kicker: 'The world',
    title: 'Zones beyond the threshold',
    lede: 'From Oakhollow’s lanterns to Cinderfall’s ash and the ice of Rimefang, every region is a place you walk, not a menu you pick.',
    cards: [
      { title: 'Oakhollow', body: 'The village that still believes in hunters. Quests, the Exchange, and a warm bed between deaths.' },
      { title: 'The Monster Gate', body: 'A rune-cut arch in the northern wood. Plasma in the opening. Everything else is downstream of this door.' },
      { title: 'Wilds & rifts', body: 'Forests, mesa, oasis, volcano, and instanced rifts. Travel is a journey. Portals remember who earned them.' },
    ],
  },
  monsters: {
    id: 'monsters',
    kicker: 'The hunt',
    title: 'Things that come through',
    lede: 'Slimes, boars, wraiths, dragons — silhouettes first, then teeth. Named horrors keep the woods awake after dusk.',
  },
  combat: {
    id: 'combat',
    kicker: 'Classes & combat',
    title: 'Pick a way to stand in the gate',
    lede: 'Swing, shield, evade, and spend spirit on skills. Classes are not costumes; they change the hunt.',
    cards: [
      { title: 'Steel', body: 'Blades and weight. Close the distance, keep your stamina, and make the opening count.' },
      { title: 'Ward', body: 'Shields, judgment, and the patience to let a monster spend itself on you.' },
      { title: 'Hex', body: 'Bolts, dots, and the ugly math of standing just outside a claw.' },
    ],
  },
  craft: {
    id: 'craft',
    kicker: 'The work',
    title: 'Gather, smith, enchant',
    lede: 'Ore, bone, and rare hides become the loadout you carry back through the Gate. Enchantments bind to the piece, not the mood.',
  },
  multiplayer: {
    id: 'multiplayer',
    kicker: 'World 1',
    title: 'One world. Other hunters.',
    lede: 'World 1 is live and authoritative. Parties, trades, the Exchange, and the Colosseum. You are never hunting a private copy of the woods.',
  },
  trailer: {
    id: 'trailer',
    kicker: 'See it',
    title: 'Trailer',
    pending: 'Official trailer arrives with MG Social’s media drop. Until then, the Gate itself is the picture.',
  },
  gallery: {
    id: 'gallery',
    kicker: 'Stills',
    title: 'From the hunt',
    caption: 'In-game lighting and brand frames. Final shots will replace these from the Drive folder.',
    items: [
      { src: './brand/loading-poster.jpg', alt: 'The Monster Gate glowing in a dark wood' },
      { src: './brand/og-image.jpg', alt: 'Monster Gate key art' },
      { src: './brand/logo-source.jpg', alt: 'Monster Gate crest and runes' },
    ],
  },
  waitlist: {
    id: 'waitlist',
    kicker: 'Stay close',
    title: 'Join the waitlist',
    lede: 'Leave an email and we will tell you when the Gate opens. MG Developer #2 will store these; nothing leaves this browser until then.',
    label: 'Email',
    placeholder: 'you@realm.example',
    submit: 'Request a whisper',
    success: 'You are on the list. We will not sell this address.',
    invalid: 'Enter a real email so we can find you on launch day.',
    error: 'That did not send. Try again in a moment.',
  },
  cta: {
    id: 'enter',
    kicker: 'Hold a pass',
    title: 'Enter the Gate',
    lede: 'Play loads the hunt. After you sign in, an active pass walks you in. Expired and brand-new accounts still reach the code box and the buy options.',
    play: 'Play / Enter Gate Pass',
    extend: 'Extend pass',
  },
  footer: {
    note: 'Placeholder copy for MG Social. Swap this file, not the layout.',
    legal: 'Monster Gate · monstergate.online',
  },
  reduced: {
    posterAlt: 'The Monster Gate, carved in gold and ashlar, opening onto red light',
  },
};
