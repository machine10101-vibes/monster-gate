import tollkeeper from './bosses/tollkeeper.js';
import lanternjaw from './bosses/lanternjaw.js';
import sisterveil from './bosses/sisterveil.js';
import bonecantor from './bosses/bonecantor.js';
import reefboxer from './bosses/reefboxer.js';
import nautilarch from './bosses/nautilarch.js';
import longmarrow from './bosses/longmarrow.js';
import karthoum from './bosses/karthoum.js';
import coralwarden from './mobs/coralwarden.js';
import drownedsinger from './mobs/drownedsinger.js';
import reefcrawler from './mobs/reefcrawler.js';
import sharkhulk from './mobs/sharkhulk.js';

/** Who holds the Bone Choir (src/data/gidraBosses.js): its bosses in the order they are met, then its guards. */
export const BONE = [
  tollkeeper, lanternjaw, sisterveil, bonecantor, reefboxer, nautilarch, longmarrow, karthoum,
  coralwarden, drownedsinger, reefcrawler, sharkhulk,
];
