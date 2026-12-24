# Two grand instances on Casindora: the Starfall Orrery and Castle Sangrave

Asked for: two new instances on the second continent, the largest yet, each with nine mini bosses and one main boss.
Every boss drops an item, a weapon, armour and a trinket. Humanoid bosses drop whole finished suits and weapons made to
look like them; monster bosses drop parts that make a full suit or a full set of weapons. The instances are large,
detailed, hard to find a way through and guarded all along. Every boss has five attacks of its own with an animation for
each, all of which hit everyone in their area. Lore, quest lines and a gate on the land for each.

Branch `claude/gifted-ptolemy-eb2tua`. It stacks on the Windward Haven fishing holes, which are done and wait for a
decision to publish.

## Design

### The Starfall Orrery (kind `orrery`, map at x 4190, z 1200)

Brass, midnight blue, starlight. In the first age the elves of Sylvaranth and the dwarves of Durnhal built one thing
together: a model of the heavens the size of a town, under the high meadows. Nine Houses stand round a brass sun, each
with a Keeper to wind it. It did not show the sky, it held it: while the nine were wound, the stars kept their places.
The mainspring in the Sun Engine has cracked. The machine runs ahead of itself, stars fall before their time, and one of
its spheres has come up through the meadow and lies there broken open. That is the way in. The Keepers have been wound
with the rest and cannot stop.

Layout: a wheel. Nine round Houses on the rim in a circle, met one after another (each House's ward stands until its
Keeper falls), zig-zag galleries of turning gears between them, dead-end works on the inside of the rim, the Escapement,
and the Sun Engine in the middle with the Mainspring behind it.

| # | Boss | Type | Body | Drops |
|---|---|---|---|---|
| 1 | Ilvane, the Lantern Maiden | `lanternmaiden` | humanoid, cloth | suit `lanternset`, staff, dagger |
| 2 | Korvaus, the Brass Bull | `brassbull` | four legs | parts for `brassbullset` (metal), a finished hammer |
| 3 | Seretha Farshot, the Star Archer | `stararcher` | humanoid, leather | suit `farshotset`, longbow, dagger |
| 4 | Vaelis Twainblade | `twainblade` | humanoid, leather | suit `twainset`, daggers, greatsword |
| 5 | Brachyon, the Tide Engine | `tidecrab` | crab | parts for five weapons and a shield |
| 6 | Justicar Oramund, the Weigher | `weigher` | humanoid, plate | suit `weigherset` and shield, hammer, greatsword |
| 7 | Skathrix, the Midnight Sting | `midnightsting` | scorpion | parts for five weapons and a shield |
| 8 | Regulon, the Clockwork Lion | `clockworklion` | four legs | parts for `ninthlionset` (leather), a finished greatsword |
| 9 | Orsolen, the Mad Starwright | `starwright` | humanoid, cloth | suit `starwrightset`, staff, hammer |
| M | Auronax, the Sunwound Wyrm | `sunwyrm` | dragon | parts for `sunwyrmset` (metal), five weapons and a shield |

Mobs: Brass Sentinel `brasssentinel` (blade), Lost Star-Reader `starreader` (throws a bolt), The Winder `springwinder`
(heavy), Clockwork Hound `clockhound` (beast), Cogmite `cogmite` (scuttler).

### Castle Sangrave (kind `sangrave`, map at x 4590, z 1200)

Crimson, black, silver, candlelight. House Sangrave held the eastern woods before the elves would have them back. In the
Long Winter Lord Vorkhail made a bargain that nobody under his roof would die. Nobody has. The castle went down into the
wood in one night and only the top of its gatehouse shows. Three hundred years of the same dinner. Last month its bells
began to ring again, and the invitations started to come.

Layout: a sunken castle of square halls and bent passages: gatehouse, Barbican, a drowned ward with the kennels and the
larder on either side, a hedge maze with the chapel and the dungeon either side, the Great Hall with the ballroom and the
library either side, the Belfry, the throne room and the Blood Font behind it. A door stands until the crews of its own
tier are down.

| # | Boss | Type | Body | Drops |
|---|---|---|---|---|
| 1 | Ser Aldric Vane, the Bleeding Knight | `bleedingknight` | humanoid, plate | suit `vaneset` and shield, greatsword, hammer |
| 2 | Lupharr, the Moonbound | `moonbound` | werewolf | parts for `moonboundset` (leather), finished daggers |
| 3 | Gristle, the Stitched Larder | `larderthing` | golem | parts for five weapons and a shield |
| 4 | Rosaline Thorne, the Red Huntress | `redhuntress` | humanoid, leather | suit `thorneset`, longbow, dagger |
| 5 | Abbess Marrowen, the Blood Abbess | `bloodabbess` | humanoid, cloth | suit `marrowset`, staff, dagger |
| 6 | Mordrake, the Headsman | `headsman` | humanoid, plate | suit `headsmanset`, greatsword, hammer |
| 7 | Count Lucent Vey, the Masked Duellist | `maskedcount` | humanoid, leather | suit `veyset`, daggers, greatsword |
| 8 | Veshkara, the Chandelier Widow | `chandelierwidow` | spider | parts for `widowset` (cloth), a finished staff |
| 9 | Noctharyx, the Belfry Fiend | `belfryfiend` | gargoyle | parts for `belfryset` (metal), a finished hammer |
| M | Lord Vorkhail Sangrave, the Undying | `undyinglord` | humanoid, plate | suit `sangraveset` and shield, greatsword, staff |

Mobs: Sangrave Footman `palefootman` (blade), Crimson Handmaid `redhandmaid` (throws a bolt), Castle Halberdier
`castlehalberd` (heavy), Kennel Hound `kennelhound` (beast), Candle Crawler `candlecrawler` (scuttler).

### The attacks

Shapes (src/data/areaBoss.js): blast (a circle), line, fan (three lines), ring (round him, safe beside him), and two new
ones: star (lines out all round) and spots (several circles at once). Every one hits everyone standing in it.

| Boss | Five attacks |
|---|---|
| Ilvane | moths (fan), lampfall (spots), gutter (ring), wick (line), snuff (blast round her) |
| Korvaus | gore (blast), bullrush (line, carries him), stamp (ring), boiler (fan), backkick (blast behind him) |
| Seretha | threestars (fan), longshot (line), starfall (spots), vault (blast, leaps back), pinning (star) |
| Vaelis | crosscut (blast), passing (line, carries him), twinwheel (blast round him), bothhalves (star), bladetoss (fan) |
| Brachyon | clamp (blast), scuttle (line, carries it), blowhole (spots), lowtide (ring), bilgejet (line) |
| Oramund | verdict (blast), scalestip (spots), measure (line, broad), balance (ring), sentence (star) |
| Skathrix | sting (blast far), pincers (blast), venomfan (fan), underfloor (blast, carries it), tailsweep (ring) |
| Regulon | maul (blast), pounce (line, carries him), ninthroar (blast round him), manequills (star), sunmouth (fan) |
| Orsolen | loosegear (line), fallingsphere (blast far), gearorbit (ring), sparkgap (star), unfinished (spots) |
| Auronax | wyrmbite (blast), sunbreath (fan), tailwheel (ring), wingbeat (line, broad), fallingworks (spots) |
| Vane | redcleave (blast), tilt (line, carries him), bleedground (spots), brokenoath (ring), crescent (fan) |
| Lupharr | rake (blast), moonleap (line, carries him), howl (blast round him), frenzy (fan), brokenchain (ring) |
| Gristle | slabchop (blast), meathook (line), retch (fan), bellyflop (blast, carries it), pantry (spots) |
| Rosaline | briarshot (line), bouquet (fan), roserain (spots), thicket (ring), callthepack (star) |
| Marrowen | censer (blast round her), litany (line), communion (spots), vesperbell (ring), ninewounds (star) |
| Mordrake | thedrop (line), fullround (blast round him), gibbets (spots), dragblock (fan), rackchains (star) |
| Vey | compliment (line, carries him), flourish (fan), waltz (blast, carries him), everymask (spots), lastbow (ring) |
| Veshkara | kiss (blast), castweb (fan), chandelier (blast far), eightneedles (star), candlebrood (spots) |
| Noctharyx | belldive (line, carries it), toll (ring), talons (blast), stonegale (fan), masonry (spots) |
| Vorkhail | courtesy (blast), throughmist (line, carries him), longtable (star), letthemout (fan), drink (ring) |

The two main bosses also have a signature attack like every other instance boss (src/data/bossSpecials.js).

### Loot rules

- Humanoid bosses: no crafting parts. Each piece of the finished suit and each weapon drops whole.
- Monster bosses: parts for a full suit of five or for a full set of weapons and a shield; as well as that a small chance
  of one finished weapon, one finished piece of armour and the trinket.
- Every boss: an item of its own, a weapon, armour and a trinket. A test holds this.

### Gates

- The Orrery: a fallen brass sphere in a crater in the meadows south of the Highland Road (tile 11.7, 5.05), a trail from
  the road.
- The castle: a sunken gatehouse in the dark wood east of Sylvaranth (tile 16.75, 3.25), a trail from the Gull Road.

### Quest lines

Three quests for each: finding the gate, the Houses or halls, and the main boss. The Orrery from Hesta Coalbright of
Copperhold and Thaon Starglass of Sylvaranth; the castle from Faelar Swiftbow, Lirien Moonwhisper and Lord Aerendil.

## Progress

- 2026-12-24: design settled and written down.

## Failures

None yet.

## Release status

Not built yet. Nothing published.
