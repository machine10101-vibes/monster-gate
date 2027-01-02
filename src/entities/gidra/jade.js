import brotherkettle from './bosses/brotherkettle.js';
import greatbell from './bosses/greatbell.js';
import koiempress from './bosses/koiempress.js';
import ninefold from './bosses/ninefold.js';
import oruyen from './bosses/oruyen.js';
import peachstone from './bosses/peachstone.js';
import thresholdlion from './bosses/thresholdlion.js';
import whitefeather from './bosses/whitefeather.js';
import doorguardian from './mobs/doorguardian.js';
import incensenovice from './mobs/incensenovice.js';
import jadehalberd from './mobs/jadehalberd.js';
import liondog from './mobs/liondog.js';

/** Who holds the Jade Court (src/data/gidraBosses.js): its bosses in the order they are met, then its guards. */
export const JADE = [
  thresholdlion, brotherkettle, whitefeather, greatbell, koiempress, ninefold, peachstone, oruyen,
  jadehalberd, incensenovice, liondog, doorguardian,
];
