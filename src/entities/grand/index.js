import { GIDRA_FAMILIES } from '../gidra/index.js';
import lanternmaiden from './bosses/lanternmaiden.js';
import brassbull from './bosses/brassbull.js';
import stararcher from './bosses/stararcher.js';
import twainblade from './bosses/twainblade.js';
import tidecrab from './bosses/tidecrab.js';
import weigher from './bosses/weigher.js';
import midnightsting from './bosses/midnightsting.js';
import clockworklion from './bosses/clockworklion.js';
import starwright from './bosses/starwright.js';
import sunwyrm from './bosses/sunwyrm.js';
import bleedingknight from './bosses/bleedingknight.js';
import moonbound from './bosses/moonbound.js';
import larderthing from './bosses/larderthing.js';
import redhuntress from './bosses/redhuntress.js';
import bloodabbess from './bosses/bloodabbess.js';
import headsman from './bosses/headsman.js';
import maskedcount from './bosses/maskedcount.js';
import chandelierwidow from './bosses/chandelierwidow.js';
import belfryfiend from './bosses/belfryfiend.js';
import undyinglord from './bosses/undyinglord.js';
import sigrunn from './bosses/sigrunn.js';
import brineback from './bosses/brineback.js';
import rimejarl from './bosses/rimejarl.js';
import wellbreaker from './bosses/wellbreaker.js';
import urnback from './bosses/urnback.js';
import viperqueen from './bosses/viperqueen.js';
import puffgut from './bosses/puffgut.js';
import bangbottle from './bosses/bangbottle.js';
import kegtusk from './bosses/kegtusk.js';
import madamsquib from './bosses/madamsquib.js';
import amanita from './bosses/amanita.js';
import bolete from './bosses/bolete.js';
import inkblot from './bosses/inkblot.js';
import farrows from './bosses/farrows.js';
import cranewyrm from './bosses/cranewyrm.js';
import unfinished from './bosses/unfinished.js';
import strongman from './bosses/strongman.js';
import foldedknight from './bosses/foldedknight.js';
import paperqueen from './bosses/paperqueen.js';
import ringmaster from './bosses/ringmaster.js';
import dapplegrin from './bosses/dapplegrin.js';
import pennyseer from './bosses/pennyseer.js';
import clockhound from './mobs/clockhound.js';
import cogmite from './mobs/cogmite.js';
import kennelhound from './mobs/kennelhound.js';
import candlecrawler from './mobs/candlecrawler.js';

/**
 * The creatures of the Starfall Orrery and Castle Sangrave that have bodies of their own, as src/entities/mobFamilies.js
 * takes them. The sentinels, readers, footmen and halberdiers are built on the ship's crew (src/entities/pirateAI.js).
 */
export const GRAND_FAMILIES = [
  lanternmaiden, brassbull, stararcher, twainblade, tidecrab, weigher, midnightsting, clockworklion, starwright, sunwyrm,
  bleedingknight, moonbound, larderthing, redhuntress, bloodabbess, headsman, maskedcount, chandelierwidow, belfryfiend, undyinglord, wellbreaker, urnback, viperqueen,
  sigrunn, brineback, rimejarl,
  puffgut, amanita, bolete,
  kegtusk, madamsquib, bangbottle,
  strongman,
  farrows,
  inkblot, cranewyrm, unfinished,
  foldedknight, paperqueen,
  ringmaster, dapplegrin, pennyseer,
  clockhound, cogmite, kennelhound, candlecrawler,
  ...GIDRA_FAMILIES,
].filter(Boolean);
