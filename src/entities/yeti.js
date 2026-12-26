import { buildSnowYetiRig } from './snowYeti.js';
import { buildYetiKingModel } from './yetiKing.js';

/** The voxel size the King's skeleton and its animation (src/entities/yetiAI.js) are written in. */
export const YETI_S = 0.04;

/** The Ravenous Snow Yeti: src/entities/snowYetiForm.js carves it, src/entities/snowYeti.js moves it. */
export const buildSnowYeti = () => buildSnowYetiRig();

/**
 * The Ravenous Snow Yeti King: the beast grown old in the ice, crowned in it, carrying his frozen battle axe in his right
 * fist.
 */
export function buildYetiKing() {
  return buildYetiKingModel();
}
