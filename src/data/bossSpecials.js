/**
 * The signature attack of every instance boss: one each, on top of the attacks it has always had.
 *
 * World 1 runs them (server/world.js tickBossSpecial). The boss winds up (state `<name>wind`), then strikes (state
 * `<name>`). A strike is a set of marks on the ground, each landing at its own moment `at`, in seconds from the start of
 * the strike. Every mark is drawn from the start of the windup and fills until it lands (src/entities/bossSpecials.js),
 * so a hunter can always see what is coming and when. One attack hurts a hunter once at most.
 *
 *   wind, strike   seconds of windup and strike; an enraged boss winds up faster (SPECIAL_RAGE)
 *   rest           seconds it stands open afterwards
 *   dmg, knock     what it deals, before the boss's level is counted, and how hard it throws a hunter back
 *   range          [nearest, farthest] a hunter may be for it to start
 *   aimed          it is thrown at where the hunter stands as it begins; `keep` is how far inside the ring that must be
 *   move           it carries the boss to (ax, az) between `from` and `to` seconds of the strike; `d`: that is a run of
 *                  so many metres ahead, as far as its ring lets it
 *   marks(b)       the marks, from b = { x, z, yaw, ax, az }: where the boss stands and faces, and where it aims
 */
const TAU = Math.PI * 2;
const circle = (x, z, r, at = 0) => ({ shape: 'circle', x, z, r0: 0, r, at });
const ring = (x, z, r0, r, at = 0) => ({ shape: 'circle', x, z, r0, r, at });
const cone = (x, z, yaw, a, r0, r, at = 0) => ({ shape: 'cone', x, z, yaw, a, r0, r, at });
/** A straight strip `w` wide, from `from` to `to` metres out along `yaw`. */
const line = (x, z, yaw, w, from, to, at = 0) => ({ shape: 'line', x: x + Math.sin(yaw) * from, z: z + Math.cos(yaw) * from, yaw, w, l: to - from, at });
/** The spot `fwd` metres ahead of (x, z) and `side` metres to the left of the way `yaw` faces. */
const off = (x, z, yaw, fwd, side = 0) => [x + Math.sin(yaw) * fwd + Math.cos(yaw) * side, z + Math.cos(yaw) * fwd - Math.sin(yaw) * side];
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

export const SPECIAL_RAGE = 1.25;
/** Seconds between two of them (calm, enraged), and from the start of a fight to the first. */
export const SPECIAL_COOLDOWN = { calm: [15, 20], enraged: [11, 15], first: [7, 10] };

export const BOSS_SPECIALS = {
  giantrat: {
    name: 'drainburst', title: 'Drain Burst', wind: 1.3, strike: 1.6, rest: 1.6, dmg: 4, knock: 0.7, range: [0, 12], aimed: true,
    marks: (b) => [circle(b.ax, b.az, 2.6, 0.1), ring(b.ax, b.az, 2.6, 5.2, 1.15)],
  },
  // She bounds into the air and comes down flat on whoever she was looking at; the ground jumps all round her.
  giantbudgedragon: {
    name: 'bellyflop', title: 'Belly Flop', wind: 1.1, strike: 1.7, rest: 1.8, dmg: 8, knock: 1.5, range: [3, 13], aimed: true, keep: 3,
    move: { from: 0.05, to: 0.8 },
    marks: (b) => [circle(b.ax, b.az, 5, 0.8), ring(b.ax, b.az, 5, 9, 1.15)],
  },
  // A cage of dusk crystal bursts up round the hunter, then breaks inward.
  darksycledragon: {
    name: 'crystalcage', title: 'Crystal Cage', wind: 1.2, strike: 1.6, rest: 1.6, dmg: 7, knock: 0.8, range: [0, 16], aimed: true,
    marks: (b) => [ring(b.ax, b.az, 3.2, 5.4, 0.05), circle(b.ax, b.az, 3.2, 1.05)],
  },
  // The floor opens under the hunter, then in a ring round where they stood.
  volcanum: {
    name: 'lavaspouts', title: 'Lava Spouts', wind: 1.2, strike: 1.7, rest: 1.7, dmg: 15, knock: 1.2, range: [0, 18], aimed: true,
    marks: (b) => [circle(b.ax, b.az, 2.8, 0.05), ...times(6, (i) => circle(...off(b.ax, b.az, b.yaw + (i / 6) * TAU, 5.4), 2.4, 0.4 + i * 0.13))],
  },
  // Three walls of ice, one behind the other, running out from his fists.
  yetiking: {
    name: 'avalanche', title: 'Avalanche', wind: 1.25, strike: 1.3, rest: 1.8, dmg: 15, knock: 1.6, range: [0, 17],
    marks: (b) => [cone(b.x, b.z, b.yaw, 0.52, 2, 7.5, 0), cone(b.x, b.z, b.yaw, 0.52, 7.5, 13, 0.28), cone(b.x, b.z, b.yaw, 0.52, 13, 18.5, 0.56)],
  },
  // He goes under and leaps clear of the water: one great wave ahead, then the backwash on either side of it.
  grandiose: {
    name: 'tidalbreach', title: 'Tidal Breach', wind: 1.35, strike: 1.8, rest: 2, dmg: 20, knock: 2.2, range: [0, 17],
    marks: (b) => [cone(b.x, b.z, b.yaw, 0.32, 0, 21, 0.75), cone(b.x, b.z, b.yaw - 0.68, 0.32, 0, 18, 1.25), cone(b.x, b.z, b.yaw + 0.68, 0.32, 0, 18, 1.25)],
  },
  // He throws himself down and rolls the length of the basin, over and over.
  sobekar: {
    name: 'deathroll', title: 'Death Roll', wind: 1.1, strike: 1.25, rest: 1.9, dmg: 15, knock: 2, range: [2, 16],
    move: { d: 14, from: 0.05, to: 0.85 },
    marks: (b) => times(3, (i) => line(b.x, b.z, b.yaw, 5, i * 6, i * 6 + 6, 0.12 + i * 0.27)),
  },
  // The ghost of his ship fires three rows of guns across the deck.
  pirateking: {
    name: 'broadside', title: 'Ghost Broadside', wind: 1.3, strike: 1.5, rest: 1.7, dmg: 13, knock: 1.4, range: [0, 14], aimed: true, keep: 4.5,
    marks: (b) => times(12, (i) => circle(...off(b.ax, b.az, b.yaw, (((i / 4) | 0) - 1) * 4.2, ((i % 4) - 1.5) * 3.7 + (((i / 4) | 0) % 2 ? 0.9 : -0.9)), 1.75, ((i / 4) | 0) * 0.42 + (i % 4) * 0.05)),
  },
  // Five shadows of himself cut a star through the hall.
  darkprince: {
    name: 'phantomwaltz', title: 'Phantom Waltz', wind: 1.15, strike: 1.35, rest: 1.7, dmg: 14, knock: 1.2, range: [0, 13],
    marks: (b) => times(5, (i) => line(b.x, b.z, b.yaw + ((i * 2) % 5) * (TAU / 5), 2.6, 0, 13, i * 0.17)),
  },
  // The hammer goes out along the floor, and comes back.
  blackrockking: {
    name: 'hominghammer', title: 'Homing Hammer', wind: 1.1, strike: 1.7, rest: 1.7, dmg: 15, knock: 1.6, range: [2, 16],
    marks: (b) => [...times(3, (i) => line(b.x, b.z, b.yaw, 3.4, 1 + i * 5, 6 + i * 5, 0.1 + i * 0.16)), line(b.x, b.z, b.yaw, 3.4, 1, 16, 1.15)],
  },
  // Fist after fist, and then the pair of them.
  cyclopsking: {
    name: 'tantrum', title: 'Tantrum', wind: 1, strike: 1.9, rest: 2, dmg: 16, knock: 1.5, range: [0, 11],
    marks: (b) => [
      circle(...off(b.x, b.z, b.yaw, 4, 3), 3.8, 0), circle(...off(b.x, b.z, b.yaw, 4, -3), 3.8, 0.36),
      circle(...off(b.x, b.z, b.yaw, 6.5, 0), 3.8, 0.72), circle(...off(b.x, b.z, b.yaw, 4, 0), 7.6, 1.3),
    ],
  },
  // Everything in him goes out along the floor; then the heart of him goes off.
  magmalord: {
    name: 'coreburst', title: 'Core Burst', wind: 1.35, strike: 1.5, rest: 1.9, dmg: 18, knock: 1.8, range: [0, 12],
    marks: (b) => [ring(b.x, b.z, 4.6, 12.5, 0), circle(b.x, b.z, 4.6, 0.85)],
  },
  // Up on his wings, down on his prey, and a cross of hellfire from where he lands.
  pittyrant: {
    name: 'skydive', title: 'Hellfall', wind: 1.1, strike: 1.8, rest: 1.8, dmg: 19, knock: 1.8, range: [3, 17], aimed: true, keep: 3,
    move: { from: 0.1, to: 0.85 },
    marks: (b) => [circle(b.ax, b.az, 5.2, 0.85), ...times(4, (i) => line(b.ax, b.az, b.yaw + (i / 4) * TAU, 2.4, 4.8, 13, 1.25))],
  },
  // Four spokes of sunlight, and then the four between them.
  greatsphinx: {
    name: 'sunwheel', title: 'Wheel of the Sun', wind: 1.35, strike: 1.5, rest: 1.8, dmg: 18, knock: 1.2, range: [0, 14],
    marks: (b) => times(8, (i) => cone(b.x, b.z, b.yaw + (i / 8) * TAU, TAU / 16, 1.5, 15, i % 2 ? 0.85 : 0)),
  },
  // A hammer of light the size of a house, and the cross it leaves in the floor.
  holyjuggernaut: {
    name: 'heavenhammer', title: "Heaven's Hammer", wind: 1.35, strike: 1.3, rest: 1.9, dmg: 13, knock: 1.7, range: [0, 17], aimed: true,
    marks: (b) => [circle(b.ax, b.az, 5, 0.1), ...times(4, (i) => line(b.ax, b.az, b.yaw + (i / 4) * TAU, 2.6, 4.6, 12, 0.6))],
  },
  // Blades of shadow stand up out of the floor along eight lines, four at a time.
  shadowking: {
    name: 'bladestorm', title: 'Bladestorm', wind: 1.2, strike: 1.3, rest: 1.7, dmg: 13, knock: 1.1, range: [0, 13],
    marks: (b) => times(8, (i) => line(b.x, b.z, b.yaw + (i / 8) * TAU, 2.3, 1.5, 14, i % 2 ? 0.55 : 0)),
  },
  // He shakes the spines off his back, and they come down all about the hunter.
  varkarn: {
    name: 'spinerain', title: 'Rain of Spines', wind: 1.1, strike: 1.6, rest: 1.7, dmg: 16, knock: 0.9, range: [0, 18], aimed: true,
    marks: (b) => [[0, 0], [3.6, 2.4], [-1.2, 4.2], [2.2, -3.6], [-4.4, 1], [-2.8, -3.2], [6.4, -1], [0.8, 7.2], [-0.6, -7]].map(([f, s], i) => circle(...off(b.ax, b.az, b.yaw, f, s), 2.1, 0.3 + i * 0.09)),
  },
  // Three stags of cold light run down the hall, one after another.
  morrowgaunt: {
    name: 'palehunt', title: 'The Pale Hunt', wind: 1.2, strike: 1.6, rest: 1.8, dmg: 17, knock: 1.8, range: [0, 18],
    marks: (b) => [0, 5.6, -5.6].map((side, i) => line(...off(b.x, b.z, b.yaw, 0, side), b.yaw, 3.6, -2, 21, 0.2 + i * 0.38)),
  },
  // The drowned church gives up its water: a ring of brine close in, then a wider one.
  bellwarden: {
    name: 'brinegeysers', title: 'Drowned Bells', wind: 1.2, strike: 1.4, rest: 1.8, dmg: 16, knock: 1.3, range: [0, 12],
    marks: (b) => [...times(5, (i) => circle(...off(b.x, b.z, b.yaw + (i / 5) * TAU, 5), 2.2, 0)), ...times(8, (i) => circle(...off(b.x, b.z, b.yaw + ((i + 0.5) / 8) * TAU, 9.4), 2.2, 0.6))],
  },
  // Two cuts that cross over the hunter.
  velthra: {
    name: 'crossscythe', title: 'Crossing Scythes', wind: 1, strike: 1.2, rest: 1.6, dmg: 17, knock: 1.1, range: [0, 11],
    marks: (b) => [1, -1].map((side, i) => {
      const [x, z] = off(b.x, b.z, b.yaw, 5.5);
      return line(x, z, b.yaw + side * 0.8, 2.9, -7.5, 7.5, i * 0.4);
    }),
  },
  // It beats its wings and a fan of storm feathers flies.
  skyrend: {
    name: 'feathervolley', title: 'Feather Volley', wind: 1.05, strike: 1.3, rest: 1.6, dmg: 16, knock: 1, range: [0, 17],
    marks: (b) => [-2, 2, -1, 1, 0].map((k, i) => line(b.x, b.z, b.yaw + k * 0.3, 2, 1.5, 20, i * 0.12)),
  },
  // Each head has its turn: the bog's poison, the wisps' cold light, and fire.
  quagmaw: {
    name: 'triplebreath', title: 'Three Breaths', wind: 1.15, strike: 1.6, rest: 1.8, dmg: 17, knock: 1, range: [0, 14],
    marks: (b) => [-1, 1, 0].map((k, i) => cone(b.x, b.z, b.yaw + k * 0.62, 0.3, 1.5, 15, i * 0.45)),
  },
  // The scythe leaves his hands and goes round him twice, the second time wider. Close in, it passes overhead.
  grimthresh: {
    name: 'harvestmoon', title: 'Harvest Moon', wind: 1.2, strike: 1.7, rest: 1.8, dmg: 18, knock: 1.3, range: [0, 13],
    marks: (b) => [ring(b.x, b.z, 3.4, 8, 0.25), ring(b.x, b.z, 8, 12.8, 0.95)],
  },
  // The Sun Engine strikes twelve: its hand goes round the floor an hour at a time, and at the last stroke the dial goes
  // up under the Wyrm. There is room to stand between any two of the hours.
  sunwyrm: {
    name: 'twelvestrokes', title: 'The Twelve Strokes', wind: 1.3, strike: 2.1, rest: 2, dmg: 21, knock: 1.6, range: [0, 16],
    marks: (b) => [...times(12, (i) => line(b.x, b.z, b.yaw + (i / 12) * TAU, 2.4, 3.5, 16.5, 0.05 + i * 0.11)), circle(b.x, b.z, 6, 1.65)],
  },
  // He goes to pieces, and the pieces have wings. The storm of them closes on the hunter from outside, ring by ring, and
  // he is in the middle of it when it shuts.
  undyinglord: {
    name: 'nightswallow', title: 'The Night Swallows', wind: 1.2, strike: 1.9, rest: 2, dmg: 22, knock: 1.7, range: [2, 18], aimed: true, keep: 4,
    move: { from: 0.1, to: 1.2 },
    marks: (b) => [ring(b.ax, b.az, 9, 13, 0.15), ring(b.ax, b.az, 5, 9, 0.55), circle(b.ax, b.az, 5, 1.25)],
  },
  // She lets the light through her, and it comes out of the other side as what it is made of: a colour at a time, and then all of it together.
  vaelith: {
    name: 'lightapart', title: 'The Light Comes Apart', wind: 1.3, strike: 2.1, rest: 2, dmg: 48, knock: 1.6, range: [0, 20],
    marks: (b) => [...times(7, (i) => line(b.x, b.z, b.yaw + (i - 3) * 0.42, 3, 4, 24, 0.1 + i * 0.17)), ring(b.x, b.z, 5, 11, 1.65)],
  },
  // He goes round whoever he has chosen, and where he has been the river is; and when it has closed he comes down through the eye of it.
  oruyen: {
    name: 'riverturns', title: 'The River Turns Over', wind: 1.25, strike: 2.2, rest: 2, dmg: 48, knock: 1.7, range: [2, 20], aimed: true, keep: 7,
    move: { from: 0.2, to: 1.7 },
    marks: (b) => [...times(9, (i) => circle(...off(b.ax, b.az, b.yaw + (i / 9) * TAU, 7), 2.7, 0.1 + i * 0.14)), circle(b.ax, b.az, 4.6, 1.7)],
  },
  // Each of its heads has a verse of its own, and they come in one after another, all round it; and then they have all breathed out.
  karthoum: {
    name: 'fivetides', title: 'The Five Tides', wind: 1.35, strike: 2.1, rest: 2.1, dmg: 48, knock: 1.9, range: [0, 20],
    marks: (b) => [...[0, 2, 4, 1, 3].map((n, i) => cone(b.x, b.z, b.yaw + (n / 5) * TAU, 0.44, 5, 21, 0.1 + i * 0.28)), circle(b.x, b.z, 6.5, 1.7)],
  },
  // ---------------------------------------------------------------------------------- the Midnight Carnival
  // He swings for the bell: the shock runs up the lane to the end of it, and the bell rings there.
  strongman: {
    name: 'ringthebell', title: 'Ring the Bell', wind: 1.2, strike: 1.5, rest: 1.9, dmg: 18, knock: 1.8, range: [0, 17],
    marks: (b) => [...times(4, (i) => line(b.x, b.z, b.yaw, 4.4, 1 + i * 3.6, 4.6 + i * 3.6, 0.1 + i * 0.15)), circle(...off(b.x, b.z, b.yaw, 16), 5.2, 0.9)],
  },
  // The music starts, and he goes round: the floor goes round after him, an eighth at a time.
  dapplegrin: {
    name: 'roundabout', title: 'The Roundabout', wind: 1.2, strike: 1.8, rest: 1.8, dmg: 17, knock: 1.6, range: [0, 13],
    marks: (b) => times(8, (i) => cone(b.x, b.z, b.yaw + (i / 8) * TAU, TAU / 16, 0, 13.5, 0.1 + i * 0.18)),
  },
  // Three cards face down across the floor: what was nearest turns over first, and what is furthest off comes last.
  pennyseer: {
    name: 'threecards', title: 'Past, Present and Future', wind: 1.25, strike: 1.8, rest: 1.8, dmg: 17, knock: 1, range: [0, 15],
    marks: (b) => [3.6, 8, 12.4].map((d, i) => line(...off(b.x, b.z, b.yaw, d, -9), b.yaw + Math.PI / 2, 4.2, 0, 18, 0.15 + i * 0.6)),
  },
  // Tumble goes up, and comes down on whoever was looking; six clubs that went up with her come down all round.
  farrows: {
    name: 'flyingfinish', title: 'The Flying Finish', wind: 1.15, strike: 1.8, rest: 1.8, dmg: 17, knock: 1.4, range: [2, 15], aimed: true, keep: 3,
    move: { from: 0.15, to: 0.85 },
    marks: (b) => [circle(b.ax, b.az, 4.4, 0.85), ...times(6, (i) => circle(...off(b.ax, b.az, b.yaw + ((i + 0.5) / 6) * TAU, 7.4), 2.3, 1.3))],
  },
  // Hoops of fire, every other one and then the ones between, and then the tigers come through them.
  ringmaster: {
    name: 'greatestshow', title: 'The Greatest Show There Is', wind: 1.35, strike: 2.3, rest: 2.1, dmg: 20, knock: 1.5, range: [0, 16],
    marks: (b) => [ring(b.x, b.z, 6, 9.5, 0.1), ring(b.x, b.z, 13, 16.5, 0.1), ring(b.x, b.z, 2.5, 6, 0.85), ring(b.x, b.z, 9.5, 13, 0.85), ...times(6, (i) => line(b.x, b.z, b.yaw + (i / 6) * TAU, 2.6, 0, 16, 1.65))],
  },
  // ---------------------------------------------------------------------------------- the Unwritten Tale
  // He takes hold of the edge of the floor and turns it: the half in front of him, and then the half behind.
  foldedknight: {
    name: 'turnthepage', title: 'Turn the Page', wind: 1.3, strike: 1.7, rest: 1.8, dmg: 18, knock: 1.7, range: [0, 13],
    marks: (b) => [cone(b.x, b.z, b.yaw, Math.PI / 2, 0, 14, 0.2), cone(b.x, b.z, b.yaw + Math.PI, Math.PI / 2, 0, 14, 1.15)],
  },
  // A blot shut in a folded page: whatever lands on one side of the fold lands on the other. Then the fold itself.
  inkblot: {
    name: 'mirrorblot', title: 'The Mirror Blot', wind: 1.2, strike: 1.6, rest: 1.8, dmg: 18, knock: 1, range: [0, 15], aimed: true,
    marks: (b) => [...[[-4.4, 4.6, 2.9], [0, 5.2, 3.2], [4.6, 4.4, 2.8], [8, 7.2, 2.4]].flatMap(([d, side, r], i) => [-1, 1].map((s) => circle(...off(b.ax, b.az, b.yaw, d, side * s), r, 0.1 + i * 0.2))), line(...off(b.ax, b.az, b.yaw, -9), b.yaw, 4.4, 0, 18, 1.25)],
  },
  // A board of five by five is ruled about the hunter, and every black square on it is hers.
  paperqueen: {
    name: 'checkmate', title: 'Checkmate', wind: 1.35, strike: 1.3, rest: 1.8, dmg: 18, knock: 1, range: [0, 17], aimed: true, keep: 2,
    marks: (b) => times(25, (i) => i).filter((i) => i % 2 === 0).map((i) => line(...off(b.ax, b.az, b.yaw, ((i / 5) | 0) * 4 - 10, ((i % 5) - 2) * 4), b.yaw, 3.4, 0.3, 3.7, 0.15 + ((i / 5) | 0) * 0.13)),
  },
  // Cranes in their hundreds, along three lines one way and three the other.
  cranewyrm: {
    name: 'thousandcranes', title: 'A Thousand Cranes', wind: 1.2, strike: 1.7, rest: 1.8, dmg: 18, knock: 1.2, range: [0, 17], aimed: true,
    marks: (b) => [1, -1].flatMap((way, k) => [-1, 0, 1].map((n, i) => line(...off(b.ax, b.az, b.yaw + way * 0.8, 0, n * 6.4), b.yaw + way * 0.8, 2.6, -12, 12, 0.1 + k * 0.6 + i * 0.13))),
  },
  // Four lines of writing are struck out, each with a word left standing in it, and then the full stop.
  unfinished: {
    name: 'theend', title: 'The End', wind: 1.4, strike: 2.3, rest: 2.2, dmg: 21, knock: 1.7, range: [0, 18], aimed: true, keep: 2,
    marks: (b) => [
      ...[3.5, -4, 1.5, -2].flatMap((gap, i) => {
        const [x, z] = off(b.ax, b.az, b.yaw, 7.5 - i * 5, 0);
        return [line(x, z, b.yaw + Math.PI / 2, 2.8, -13, gap - 1.9, 0.1 + i * 0.3), line(x, z, b.yaw + Math.PI / 2, 2.8, gap + 1.9, 13, 0.1 + i * 0.3)];
      }),
      circle(b.ax, b.az, 5.2, 1.75),
    ],
  },
};

/** The special a boss is in: `{ sp, phase }` with phase 'wind' or 'strike', or null. */
export function specialIn(type, state) {
  const sp = BOSS_SPECIALS[type];
  if (!sp || !state) return null;
  return state === sp.name ? { sp, phase: 'strike' } : state === `${sp.name}wind` ? { sp, phase: 'wind' } : null;
}

/** Seconds of windup. */
export const specialWind = (sp, enraged) => sp.wind / (enraged ? SPECIAL_RAGE : 1);

/** Where a boss that began at `b` stands `s` seconds into the strike: [x, z]. */
export function specialPath(sp, b, s) {
  const mv = sp.move;
  if (!mv) return [b.x, b.z];
  const k = Math.min(1, Math.max(0, (s - mv.from) / (mv.to - mv.from)));
  return [b.x + (b.ax - b.x) * k, b.z + (b.az - b.z) * k];
}

const PAD = 0.3;
/** Whether a hunter standing at (px, pz) is in a mark. */
export function inMark(k, px, pz) {
  const dx = px - k.x;
  const dz = pz - k.z;
  if (k.shape === 'line') {
    const [s, c] = [Math.sin(k.yaw), Math.cos(k.yaw)];
    const along = dx * s + dz * c;
    return along >= -PAD && along <= k.l + PAD && Math.abs(dx * c - dz * s) <= k.w / 2 + PAD;
  }
  const d = Math.hypot(dx, dz);
  if (d > k.r + PAD || d < k.r0) return false;
  if (k.shape !== 'cone' || d < 0.6) return true;
  const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - k.yaw), Math.cos(Math.atan2(dx, dz) - k.yaw)));
  return a <= k.a + Math.asin(Math.min(1, PAD / d));
}

/** Where the blow of a mark comes from, for the way it throws a hunter: back down a line or a cone, or out from a middle. */
export function markFrom(k) {
  if (k.shape === 'circle') return { x: k.x, z: k.z };
  return { x: k.x - Math.sin(k.yaw) * 3, z: k.z - Math.cos(k.yaw) * 3 };
}
