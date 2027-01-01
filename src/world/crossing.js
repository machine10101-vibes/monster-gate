import { CONTINENTS, continentAt, continentById } from './continents.js';
import { showCrossing } from '../ui/entering.js';

/**
 * A hunter's game holds the continent they are on. This makes another when they go there: during the voyage, or,
 * for any other way across (a portal, a tome, the way out of an instance, waking up), behind a page with its name. While
 * that page is up the hunt does not step, so nobody walks on ground that is not there yet.
 */

/** Which continent this device's hunter was last on: the one the page makes first, before anyone has signed in. */
const LAST = 'mg-continent';

export function lastContinent(store = globalThis.localStorage) {
  try {
    const last = store?.getItem(LAST);
    return CONTINENTS.some((c) => c.id === last) ? last : 'noreldin';
  } catch {
    return 'noreldin';
  }
}

export class Crossing {
  constructor(game, page = showCrossing) {
    this.game = game;
    this.showPage = page;
    this.page = null;
    this.jobs = new Map();
    /** A step across that waits for its ground: { id, then }. */
    this.ahead = null;
    this.last = null;
    /** Called once when the ground a waking hunter stands on is there. */
    this.onArrive = null;
  }

  ready(id) {
    const raised = this.game.world?.raised;
    return !raised || raised.has(id);
  }

  /**
   * Make a continent, once: in small pieces while the hunter watches the sea, in large ones behind the page. Then put its
   * people and World 1's edits on it.
   */
  prepare(id) {
    if (this.ready(id)) return Promise.resolve();
    if (!this.jobs.has(id)) this.jobs.set(id, this.game.world.raise(id, { slice: () => (this.page ? 200 : 10) }).then(() => this.game.continentRaised?.(id))
      // Its own kinds of surface are made ready before anyone sets foot on it.
      .then(() => this.game.prepareLook?.()));
    return this.jobs.get(id);
  }

  /** Do `then` now if the ground at `at` ({ x, z }) is there; otherwise as soon as it is, with the hunt held until that moment. */
  go(at, then) {
    const id = continentAt(at.x, at.z);
    if (this.ready(id)) {
      then();
      return true;
    }
    this.ahead = { id, then };
    return false;
  }

  /** The continent the hunter must have under them now, or null inside an instance or the coliseum. */
  needed() {
    if (this.ahead) return this.ahead.id;
    const g = this.game;
    const w = g.world;
    if (!g.started || !w || !g.player) return null;
    if (w.realm === 'over') return continentAt(g.player.pos.x, g.player.pos.z);
    // Two of the "instances" are part of a shore: the castle's floors belong to Falenstine, the charter to Windward Haven.
    if (w.realm === 'cave' && w.den === w.falenstineKeep) return 'casindora';
    if (w.realm === 'cave' && w.den === w.fishingCharter) return 'noreldin';
    return null;
  }

  /** Call once a frame, before the hunt steps. Returns true while it must not. */
  sync() {
    const id = this.needed();
    if (!id) return false;
    if (!this.ready(id)) {
      this.hold(id);
      return true;
    }
    if (this.page) this.arrive();
    if (this.ahead) {
      const { then } = this.ahead;
      this.ahead = null;
      then();
    }
    if (this.last !== id) {
      this.last = id;
      try {
        globalThis.localStorage?.setItem(LAST, id);
      } catch {
        /* private browsing: the next visit starts on Noreldin and crosses */
      }
    }
    return false;
  }

  hold(id) {
    this.page ||= this.showPage(continentById(id)?.name || '');
    this.page.set(this.game.world.raisedPart || 0);
    // Nothing reads the keys while the hunt is held: what is pressed meanwhile must not all happen at once afterwards.
    this.game.input?.pressed?.clear?.();
    if (this.asked === id) return;
    this.asked = id;
    this.prepare(id).catch((err) => {
      this.game.reportFault?.(err);
      this.page?.fail();
    });
  }

  /** The ground is there: stand the hunter on it. */
  arrive() {
    const g = this.game;
    this.page.remove();
    this.page = null;
    this.asked = null;
    g._streamX = null;
    if (this.ahead || g.world.realm !== 'over') return;
    const P = g.player.pos;
    this.onArrive?.();
    this.onArrive = null;
    P.y = g.world.heightAt(P.x, P.z);
    g.player.vel?.set(0, 0, 0);
    g.player.syncObj?.();
    g.snapCamera?.();
  }
}
