import { buildSnowYetiModel, buildYetiKingModel } from './yetiKing.js';

/** The voxel size the yeti skeleton and its animation are written in. */
export const YETI_S = 0.04;

/**
 * The Ravenous Snow Yeti: a barrel torso, a head with a hinged jaw, and arms and legs that split at the
 * elbow and knee. It shares the King's high-detail sculpt (yetiKing.js) in its wild form: thin worn
 * straps, a torn loincloth, a shaggy crest and only a few shards of ice.
 */
export function buildSnowYeti() {
  return buildSnowYetiModel();
}

/**
 * The Ravenous Snow Yeti King: the Snow Yeti grown to rule them, crowned in ice, carrying his frozen battle
 * axe in his right fist. He stands on the Snow Yeti's skeleton and parts, so he moves and fights like one.
 */
export function buildYetiKing() {
  return buildYetiKingModel();
}
