/**
 * What to do about the one attack of a boss that a group should know before it goes in: the answer to its signature
 * attack (src/data/bossSpecials.js), or, for those that have none there, to one they are known for. The instance guide of the
 * Group Finder shows it. Each follows from where the marks land and when; tests/finder-guide.test.js walks them.
 */
export const BOSS_TIPS = {
  giantrat: [null, 'Step out of the bubbling circle. As the first jet dies, step back in before the outer ring erupts.'],
  wraith: ['Spirit Orbs', 'It keeps its distance and throws. Close in, and step aside as an orb leaves its hand.'],
  tuskbeetle: ['The Ram', 'Its wing cases open before it runs. Step aside: it goes in a straight line.'],
  giantbudgedragon: [null, 'She lands where you stand. Run well clear: the ground jumps further out a moment later.'],
  darksycledragon: [null, 'Crystal closes round you. Wait in the middle until it has burst, then step out before it breaks inward.'],
  volcanum: [null, 'Step out of the first spout, then back to where you stood: the others come up in a ring round it.'],
  yetiking: [null, 'Three walls of ice run straight ahead of him. Get to his side.'],
  grandiose: [null, 'One wave straight ahead, then one on either side of it. Once the first has gone by, stand where it was.'],
  sobekar: [null, 'He rolls straight ahead, a long way. Step sideways, not back.'],
  pirateking: [null, 'Three rows of shot fall round you. Stand between the marked circles.'],
  darkprince: [null, 'Five cuts run out from him like the points of a star. Stand between two of them.'],
  holyjuggernaut: [null, 'Leave the circle at a slant: a cross of light runs out of it straight ahead, back and to both sides.'],
  shadowking: [null, 'Eight lines, every other one first. When those have burst, step into one of them.'],
  blackrockking: [null, 'The hammer flies straight ahead and comes back the same way. Leave the lane and stay out of it.'],
  cyclopsking: [null, 'Three blows before him, then a great one all about. Get well behind him.'],
  magmalord: [null, 'Stand right beside him while the floor burns, then get away before his heart goes off.'],
  pittyrant: [null, 'He lands where you stand. Leave at a slant: fire runs out in a cross from where he comes down.'],
  greatsphinx: [null, 'Four beams, then the four gaps between them. Stand in a gap, then step to where a beam has just gone out.'],
  varkarn: [null, 'Spines fall all round you, one after another. Step to where one has already come down.'],
  morrowgaunt: [null, 'Three stags run down three lanes, the middle one first. Stand between two lanes.'],
  velthra: [null, 'Two cuts cross in front of her. Get behind her.'],
  bellwarden: [null, 'Water bursts up in a ring round it, then in a wider one. Stand right up against it.'],
  skyrend: [null, 'Feathers fly in a fan straight ahead. Get to its side.'],
  quagmaw: [null, 'The two outer heads breathe first, the middle one last. Step to a side that has just breathed.'],
  grimthresh: [null, 'The scythe goes round him twice, the second time wider. Stand right up against him: it passes overhead.'],
  sunwyrm: [null, 'Twelve lines, one after another. Stand between two of them and away from him: the last stroke goes up right under him.'],
  sunlessduke: ['Eclipse', 'Darkness breaks out in a wide ring round him: stand right up against him. Once he is hurt, five long lines run out ahead of him: get behind him.'],
  rimejarl: ['Downdrag', 'He puts his ice fist through the floor and hauls, and everything in a wide ring is dragged in and struck: stand right up against him. The long marks are his wake: step out to the side.'],
  viperqueen: ['Tail Scythe', 'She winds herself tight and the tail goes round in a wide ring: get right in against her coil. When the mark is a full circle close about her, get away.'],
  ysmera: ['Broodburst', 'Her brood breaks out of the floor in a wide ring: stand right up against her. Once she is hurt, five long lines run out ahead of her: get behind her.'],
  undyinglord: [null, 'The storm closes in from outside. Wait in the middle, then step out through a ring that has already shut.'],
};
