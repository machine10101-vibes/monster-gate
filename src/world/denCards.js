import { FISHING_CHARTER, inFishingCharter } from '../data/fishingCharter.js';
import { DARKSYCLE_DEN } from '../data/darksycleDen.js';
import { VOLCANO_DEN } from '../data/volcanoDen.js';
import { ICE_DEN } from '../data/iceDen.js';
import { BUDGE_NEST } from '../data/budgeNest.js';
import { VARKARN_DEN } from '../data/varkarnDen.js';
import { MORROW_DEN } from '../data/morrowgauntDen.js';
import { BELLWARDEN_DEN } from '../data/bellwardenDen.js';
import { VELTHRA_DEN } from '../data/velthraDen.js';
import { SKYREND_DEN } from '../data/skyrendDen.js';
import { QUAGMAW_DEN } from '../data/quagmawDen.js';
import { GRIMTHRESH_DEN } from '../data/grimthreshDen.js';
import { SOBEKAR_DEN } from '../data/sobekarDen.js';
import { PIRATE_COVE } from '../data/pirateCove.js';
import { SUNLESS_COURT } from '../data/sunlessCourt.js';
import { TIDE_DEN } from '../data/tideDen.js';
import { DAWN_THRONE, HELL_THRONE } from '../data/throneHalls.js';
import { CAVE_MOUTH, CAVE_OUTSIDE } from './southford.js';

/**
 * What the open world knows of each instance before anybody has been in: its name, where its map lies, the gate that
 * leads there and what is said at it. Nothing here is drawn. The rest is made on entry (src/world/onEntry.js), and each
 * instance's own file spreads its card into what it returns, so nothing is written twice.
 */
const within = (ox, oz, w, d) => (x, z) => x >= ox && z >= oz && x < ox + w && z < oz + d;

/** A lair behind a rune gate: the map, the gate out in the world and where a hunter is put down on either side of it. */
function lair(kind, V, own = {}) {
  return {
    kind,
    name: V.name,
    banner: V.banner,
    origin: { x: V.ox, z: V.oz },
    w: V.w,
    d: V.d,
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: V.gate.z,
    gateX: V.gate.x,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    contains: within(V.ox, V.oz, V.w, V.d),
    // `area` and `areaBanner`: where a hunter is when they come back out.
    ...own,
  };
}

const D = DARKSYCLE_DEN;
const C = FISHING_CHARTER;
const onDeck = (x, z) => x > C.deck.x0 + 0.4 && x < C.deck.x1 - 0.4 && z > C.deck.z0 + 0.5 && z < C.deck.z1 - 0.5;

export const DEN_CARDS = {
  darksycle: {
    kind: 'darksycle',
    name: 'Darksycle Den',
    banner: ['Dragon Cave', 'Darksycle Den'],
    enterNote: 'The cave winds down to the Darksycle Dragon\'s lair. Its brood of wraiths and void slimes waits in the hollows on the way. Walk back into the gate to leave.',
    origin: { x: D.ox, z: D.oz },
    w: D.w,
    d: D.d,
    spawn: { x: D.ox + D.spawn.x, z: D.oz + D.spawn.z },
    exitZ: D.oz + D.gate.z,
    gateX: D.ox + D.gate.x,
    /** The cave runs north from its gate, so the camera starts behind the hunter, looking into it. */
    northward: true,
    mouth: CAVE_MOUTH,
    outside: { x: CAVE_OUTSIDE.x, y: 3, z: CAVE_OUTSIDE.z },
    contains: within(D.ox, D.oz, D.w, D.d),
  },
  volcano: lair('volcano', VOLCANO_DEN, {
    enterNote: 'Lava Budge Dragons guard the long cave. Volcanum waits beyond the lava lake.',
  }),
  ice: lair('ice', ICE_DEN, {
    area: 'Rimefang Mesa',
    areaBanner: ['Home of the Yetis', 'Rimefang Mesa'],
    hint: 'The Frozen Throne — walk into the gate',
    enterNote: 'Giant Snow Wolves guard the ice cave. The Yeti King waits on his frozen throne.',
  }),
  budge: lair('budge', BUDGE_NEST, {
    /** Under the open sky: the daylight stays on. */
    outdoor: true,
    area: 'Oakhollow',
    areaBanner: ['The Monster Gate', 'Oakhollow'],
    hint: `The Budge Nest — the Giant Budge Dragon's lair. For hunters of level ${BUDGE_NEST.level} and up. Walk into the gate to enter.`,
    enterNote: 'Green Budge Dragons guard the mountain path. The Giant Budge Dragon waits in its nest on the summit.',
  }),
  varkarn: lair('varkarn', VARKARN_DEN, {
    area: 'The Oasis',
    areaBanner: ['The Monster Gate', 'The Oasis'],
    hint: `The Ironhide Hollow — the lair of Varkarn the Unbreakable. For hunters of level ${VARKARN_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Tusk Beetles nest along the burrow. Varkarn the Unbreakable stands in the vault at its end, and its plates regrow if you let it rest.',
  }),
  morrowgaunt: lair('morrowgaunt', MORROW_DEN, {
    area: 'Wyndmere Moor',
    areaBanner: ['The Monster Gate', 'Wyndmere Moor'],
    hint: `The Antlered Barrow — the lair of Morrowgaunt, the Barrow Stag. For hunters of level ${MORROW_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Gloamhounds lie up along the passage grave. Morrowgaunt, the Barrow Stag, waits in the burial chamber at its end. Watch the ground and the lanterns in its antlers.',
  }),
  bellwarden: lair('bellwarden', BELLWARDEN_DEN, {
    area: 'Greywatch Strand',
    areaBanner: ['The Monster Gate', 'Greywatch Strand'],
    hint: `The Sunken Belfry — the lair of Bellwarden, the Drowned Belfry. For hunters of level ${BELLWARDEN_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Shellscuttlers scuttle in the tide pools along the tunnel. Bellwarden waits in the drowned church at its end. When the bell rings, get clear.',
  }),
  velthra: lair('velthra', VELTHRA_DEN, {
    area: 'Elmstead Wood',
    areaBanner: ['Falenstine Marches', 'Elmstead Wood'],
    hint: `The Briarheart Hollow — the lair of Velthra, the Briar Queen. For hunters of level ${VELTHRA_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Thornlings nest among the roots. Velthra, the Briar Queen, waits in the hollow under the elm. Read the ground: her thorns come up out of it.',
  }),
  skyrend: lair('skyrend', SKYREND_DEN, {
    area: 'Highreach Downs',
    areaBanner: ['Falenstine Marches', 'Highreach Downs'],
    hint: `The Thunderhold Aerie — the lair of Skyrend, the Tempest Gryphon. For hunters of level ${SKYREND_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Stormfledglings roost in the chalk. Skyrend, the Tempest Gryphon, waits on the cliff top. When its crest glows, watch the ground: the lightning lands where it is marked.',
  }),
  quagmaw: lair('quagmaw', QUAGMAW_DEN, {
    area: 'Saltmarch Hollow',
    areaBanner: ['Falenstine Marches', 'Saltmarch Hollow'],
    hint: `The Drowned Fen — the lair of Quagmaw, the Mire Hydra. For hunters of level ${QUAGMAW_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Boglings lie in the reeds along the boardwalk. Quagmaw, the Mire Hydra, waits in the mire. Watch all three heads, and stay out of her spit.',
  }),
  grimthresh: lair('grimthresh', GRIMTHRESH_DEN, {
    area: 'Hollin Fields',
    areaBanner: ['Falenstine Marches', 'Hollin Fields'],
    hint: `The Last Sheaf — the lair of Grimthresh, the Wicker Harvester, under the burned tithe barn. For hunters of level ${GRIMTHRESH_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Strawlings stand on the threshing floors. Grimthresh, the Wicker Harvester, waits in the harvest hall. Mind his scythe: it reaps all the way round.',
  }),
  sobekar: lair('sobekar', SOBEKAR_DEN, {
    area: 'Southmead',
    areaBanner: ['Noreldin', 'Southmead Jungle'],
    hint: `The Primeval Basin — the lair of Sobekar, the River King, at the bottom of a sinkhole in the jungle. For hunters of level ${SOBEKAR_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Sickleclaw Raptors guard their nests along the gorge. Sobekar, the River King, lies in the flooded basin. Mind his tail: it sweeps all the way round.',
  }),
  piratecove: lair('piratecove', PIRATE_COVE, {
    area: 'Shellbeach',
    areaBanner: ['The Monster Gate', 'Shellbeach'],
    hint: `Blacktide Cove — the lair of Captain Blacktide, the Pirate King. For hunters of level ${PIRATE_COVE.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three caves of the Pirate King\'s crew lie ahead. A ward of black tide shuts the way out of each until every pirate in that cave is down. The King waits on the deck of his wreck beyond them.',
  }),
  sunlesscourt: lair('sunlesscourt', SUNLESS_COURT, {
    area: 'Vinecrest',
    areaBanner: ['The Monster Gate', 'Vinecrest'],
    hint: `The Sunless Court — the hall of Prince Noctyr, the Dark Prince. For hunters of level ${SUNLESS_COURT.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three halls of the Dark Prince\'s court lie ahead. A veil of shadow shuts the way out of each until every dark elf in that hall is down. The Prince waits before his throne beyond them.',
  }),
  tide: lair('tide', TIDE_DEN, {
    area: 'Mirrormere Falls',
    areaBanner: ['The Monster Gate', 'Mirrormere Falls'],
    hint: `The Drowned Grotto — Grandiose's lair. For hunters of level ${TIDE_DEN.level} and up. Walk into the gate to enter.`,
    enterNote: 'Water on every side. Grandiose waits in the pool at the end of the trail.',
  }),
  dawnthrone: lair('dawnthrone', DAWN_THRONE, {
    area: 'Dawnspire',
    areaBanner: ['The Monster Gate', 'Dawnspire'],
    hint: `${DAWN_THRONE.name}: the seat of the Holy Juggernaut, lord of the Holy Knights. For hunters of level ${DAWN_THRONE.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three halls of the White Castle lie ahead. A ward of light shuts the way out of each until every Holy Knight in that hall is down. The Holy Juggernaut waits before his throne beyond them.',
  }),
  hellthrone: lair('hellthrone', HELL_THRONE, {
    area: 'Hellspire',
    areaBanner: ['The Monster Gate', 'Hellspire'],
    hint: `${HELL_THRONE.name}: the seat of the Shadow King, lord of the Demon Knights. For hunters of level ${HELL_THRONE.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three halls of the Black Fortress lie ahead. A ward of fire shuts the way out of each until every Demon Knight in that hall is down. The Shadow King waits before his throne beyond them.',
  }),
  /** The charter's deck is known from the start: her captain stands on it, and World 1 books hunters onto it. */
  charter: {
    name: C.name,
    origin: { x: C.ox, z: C.oz },
    w: C.w,
    d: C.d,
    interior: true,
    outdoor: true,
    banner: ['Windward Sea', C.name],
    area: C.village,
    areaBanner: ['Windward Haven', C.village],
    enterNote: 'Cast from the charter vessel. Ask Captain Mera to return to Windward Haven.',
    spawn: C.spawn,
    outside: C.return,
    posts: [],
    contains: inFishingCharter,
    heightAt: (x, z) => (onDeck(x, z) ? C.deckY : C.bedY),
  },
};
