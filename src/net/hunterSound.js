// What this screen hears of things happening elsewhere in World 1: another hunter's swings, hits, skills, strokes,
// steps and drinks, and the blows monsters take. The very same sound calls the hunter's own screen makes play here
// through a voice of this screen's Audio8 (src/engine/audio.js voiceOf), only quieter with distance from this
// screen's hunter, and not at all beyond HEAR_NONE. Never louder than one's own sounds.
import { heardAgo, voiceOf } from '../engine/audio.js';

/** Full loudness within this distance of the listening hunter... */
export const HEAR_FULL = 3;
/** ...fading to silence here. */
export const HEAR_NONE = 30;
/** A server-told blow on a monster within this long (ms) of the striker's own hit sound is already heard. */
export const BLOW_HEARD_MS = 700;

/** Loudness (0..1) of a sound `dist` units from the listener: full up close, easing out to nothing at HEAR_NONE. */
export function hearGain(dist) {
  if (!Number.isFinite(dist)) return 0;
  if (dist <= HEAR_FULL) return 1;
  if (dist >= HEAR_NONE) return 0;
  const u = 1 - (dist - HEAR_FULL) / (HEAR_NONE - HEAR_FULL);
  return u * u;
}

/** Where this screen listens from: its own hunter (the camera when there is none yet). */
export function listenerOf(game) {
  const p = game?.player?.pos;
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return p;
  const c = game?.camera?.position;
  return c && Number.isFinite(c.x) && Number.isFinite(c.z) ? c : null;
}

/** Loudness here of a sound made at (x, z). Silent before the hunt starts. */
export function gainAt(game, x, z) {
  if (!game || game.started === false) return 0;
  const ear = listenerOf(game);
  if (!ear || !Number.isFinite(x) || !Number.isFinite(z)) return 0;
  return hearGain(Math.hypot(x - ear.x, z - ear.z));
}

/** A voice of this screen's sound for something at `where()` ({ x, z }, read when each sound plays). */
export function voiceAt(game, where) {
  return voiceOf(() => game?.audio, () => {
    const p = where();
    return p ? gainAt(game, p.x, p.z) : 0;
  });
}

/** Another hunter's voice: one per figure, shared by its body (steps, drinks) and its skill and swing effects. */
export function hunterVoice(game, remote) {
  if (!remote) return voiceAt(game, () => null);
  if (!remote.voice) {
    remote.voice = voiceAt(game, () => {
      if (remote.ready === false) return null;
      const p = remote.body?.pos;
      return p && Number.isFinite(p.x) ? p : remote;
    });
  }
  return remote.voice;
}

/** A monster's voice: the blows it takes and its fall, heard by distance on every screen. */
export function monsterVoice(game, monster) {
  if (!monster) return voiceAt(game, () => null);
  if (!monster.ownVoice || monster.ownVoiceGame !== game) {
    monster.ownVoiceGame = game;
    monster.ownVoice = voiceAt(game, () => monster);
  }
  return monster.ownVoice;
}

/**
 * Whether the hunter who struck (World 1 id) already made the blow's hit sound on this screen: the local hunter at
 * their own contact frame (Player.doAttackHit, a shot landing), another hunter's figure at theirs (remoteFx.js).
 * Then the server's word of the same blow plays no second one.
 */
export function blowHeard(game, attackerId, ms = BLOW_HEARD_MS) {
  const who = attackerId != null ? String(attackerId) : '';
  if (!who || !game) return false;
  const mine = who === String(game.mmo?.you?.id ?? '');
  const audio = mine ? game.audio : game.remotes?.get?.('wv:' + who)?.voice;
  return heardAgo(audio, 'hit') < ms;
}
