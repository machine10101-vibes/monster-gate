import { RAT } from './giantRat.js';
/** Everything the Hunter Catalog knows about: monsters, their parts, and what the parts make. */
import { GREAT_MONSTERS } from './greatBestiary.js';
import { KNIGHT_LORE, GEAR_DROPS } from './knights.js';
import { procLine, PROC_MONSTER } from './rareProcs.js';
import { CAPE_GEAR } from './capes.js';
import { METALS, forgeXpFor, metalArmorPieces, metalSetDef, metalWeapons } from './metals.js';
import { isFletchedBow } from './bowyer.js';
import { WEAVER, WOVEN_GEAR, WOVEN_SETS, robeRecipe, robeXp } from './weaving.js';
import { LEATHER_GEAR, LEATHER_SETS, TANNER, lightRecipe, lightXp } from './leather.js';
import { stalkerGear } from './rogueSets.js';
import { LEGEND_SWORDS, LEGEND_GROUP } from './legendSwords.js';
import { COURT_DELVE_WEAPONS, COURT_DELVE_SETS } from './courtDelveGear.js';
import { PIT_SPHINX_WEAPONS } from './pitSphinxGear.js';
import { RELIC_DROPS, RELIC_GEAR } from './instanceRelics.js';
import { THRONE_GEAR } from './throneGear.js';
import { valeGear } from './valeGear.js';
import {
  GRAND_PARTS, GRAND_DROPS, GRAND_WEAPONS, GRAND_FOUND_ARMOR, GRAND_FORGED_WEAPONS, GRAND_FORGED_SUITS, GRAND_SUITS, GRAND_SMITH,
} from './grandGear.js';
import { GRAND_PAGES } from './grandBestiary.js';
import { GREAT_MATERIALS, GREAT_MATERIAL_ORDER, GREAT_PART_DROPS, GREAT_WEAPONS, GREAT_SETS, GREAT_TRINKETS } from './greatGear.js';
export { GEAR_DROPS };
// Discovery views also show room-specific trophies. Only the base list rolls unconditionally.
export const ALL_GEAR_DROPS = { ...GEAR_DROPS };
for (const [type, rows] of Object.entries(RELIC_DROPS)) ALL_GEAR_DROPS[type] = [...(GEAR_DROPS[type] || []), ...rows];

export const MATERIALS = {
  cowhide: { name: 'Cowhide', desc: 'A raw hide off a farm cow, short-haired and heavy. Two of them tan into a piece of cowhide leather.' },
  boarhide: { name: 'Boar Hide', desc: 'Thick bristled hide off a Thorn Boar. A good leatherworker can make it bend.' },
  budgescale: { name: 'Budge Scale', desc: 'Overlapping green plate. Tougher than boiled leather.' },
  budgefang: { name: 'Budge Fang', desc: 'A cream-white fang with a wicked curve.' },
  budgeclaw: { name: 'Budge Claw', desc: 'Hooked, sharp, and still warm.' },
  budgehorn: { name: 'Budge Horn', desc: 'Ridged horn. Rings like a bell when struck.' },
  budgehide: { name: 'Budge Hide', desc: 'Thick scaled hide, supple enough to stitch.' },
  budgemembrane: { name: 'Budge Wing Membrane', desc: 'Warm green wing skin. Light as silk and nearly as soft.' },
  giantbudgehorn: { name: 'Giant Budge Horn', desc: 'A great ridged horn, green at the root and mossed over, from the Giant Budge Dragon of the Budge Nest. Every piece of Budge gear needs one.' },
  duskscale: { name: 'Dusk Scale', desc: 'Indigo plate that drinks the light. Cold to the touch.' },
  duskclaw: { name: 'Dusk Talon', desc: 'A silver-tipped talon, curved like a new moon.' },
  scythehorn: { name: 'Scythe Horn', desc: 'A sickle-bladed horn. It is sharp enough to part a shadow.' },
  gloommembrane: { name: 'Gloom Membrane', desc: 'Wing skin the colour of dusk, laced with violet veins.' },
  duskhide: { name: 'Dusk Hide', desc: 'Supple indigo hide with a faint violet sheen. It takes a stitch well.' },
  gloomcore: { name: 'Gloom Core', desc: 'A fist-sized crystal of condensed dusk. It hums when it is near its owner.' },
  cinderscale: { name: 'Cinder Scale', desc: 'Obsidian plate split by a thread of cooling lava. Still warm.' },
  lavavein: { name: 'Lava Vein', desc: 'A ribbon of stone with liquid fire running through it. It never quite hardens.' },
  ashmembrane: { name: 'Ash Membrane', desc: 'Purple wing skin veined with ember. Light, and hot along the seams.' },
  obsidianclaw: { name: 'Obsidian Talon', desc: 'A pale claw the length of a forearm, blackened at the root.' },
  spirehorn: { name: 'Spire Horn', desc: 'A horn like an obsidian spire, purple at the base and knife-sharp at the tip.' },
  hearthcore: { name: 'Hearth Core', desc: 'The heart of the mountain, still beating. It throws heat you can see.' },
  cinderhide: { name: 'Cinder Hide', desc: 'Black scaled hide, supple once the ash is beaten out of it.' },
  tidescale: { name: 'Tide Scale', desc: 'A deep-sea scale, teal at the heart and silver at the edge. It is always wet.' },
  abyssalhide: { name: 'Abyssal Hide', desc: 'Slick blue-black hide from the deep. It sheds water like oil.' },
  finmembrane: { name: 'Fin Membrane', desc: 'Translucent sea-green fin, ribbed with fine bone. It ripples when held.' },
  coralclaw: { name: 'Coral Claw', desc: 'A hooked claw grown over with living coral, pink at the tip.' },
  crownspike: { name: 'Crown Spike', desc: 'One of the great spikes from Grandiose\'s back: a ridged blade of nacre, sharp as glass.' },
  abyssalpearl: { name: 'Abyssal Pearl', desc: 'A pearl the size of a fist with a slow tide moving inside it. It hums like the sea in a shell.' },
  rimefur: { name: 'Rime Fur', desc: 'Shaggy blue-white fur stiff with frost. It crackles when you bend it.' },
  yetihide: { name: 'Yeti Hide', desc: 'Thick hide matted with ice. Warm on the inside, tough as a drum on the outside.' },
  glacierclaw: { name: 'Glacier Claw', desc: 'A curved claw the length of a forearm, cold enough to numb the hand that holds it.' },
  yetifang: { name: 'Yeti Fang', desc: 'A cream-white fang with a rime of frost along the root.' },
  frostshard: { name: 'Frost Shard', desc: 'A spike of living ice from a yeti\'s back. It never melts.' },
  frostheart: { name: 'Frostheart', desc: 'A palm-sized crystal that beats once a minute, long after its owner is gone.' },
  tigerskin: { name: 'Tiger Skin', desc: 'Orange hide banded in black, with a white belly. Heavy, warm and unmistakable.' },
  tigerclaw: { name: 'Tiger Claw', desc: 'A hooked claw as long as a finger, still sharp enough to scratch steel.' },
  raptorskin: { name: 'Raptor Skin', desc: 'Olive and tan scaled hide in a mosaic pattern. Tougher than it looks.' },
  raptorclaw: { name: 'Raptor Claw', desc: 'A curved sickle claw from a raptor\'s foot.' },
  scimitar: { name: 'Pirate Scimitar', desc: 'A curved cutlass blade with a brass guard. Salt-stained but sharp.' },
  pirategold: { name: 'Pirate Gold', desc: 'A fistful of doubloons and gold buttons. Spends the same on land.' },
  holydust: { name: 'Holy Dust', desc: 'A pinch of pale gold dust that the Holy Knight sheds as it falls. It glows faintly in the dark.' },
  demonash: { name: 'Demon Ash', desc: 'Black ash that still smoulders, shaken from a Demon Knight as it falls apart.' },
  // Demon parts: the Lesser Demon (level 12) and the Greater Demon (level 160) of the volcanic wastes.
  demonclaw: { name: 'Demon Claw', desc: 'A black claw as long as a hand, hooked and pale at the point. It is warm, and it stays warm.' },
  demonfang: { name: 'Demon Fang', desc: 'A long ivory fang from a demon\'s upper jaw, the kind that hangs down over the lip. Hollow, like a viper\'s.' },
  greaterhorn: { name: 'Greater Demon Horn', desc: 'A ridged black horn as long as an arm, pale toward the point, sawn from the skull of a Greater Demon.' },
  hellshackle: { name: 'Hellforged Shackle', desc: 'A riveted iron wrist shackle with three links of broken chain still on the staple. Nobody knows who put the demons in irons, or what the other end of the chain was fixed to.' },
  piratebone: { name: 'Pirate Bones', desc: 'Yellowed bones from a pirate who never made port.', bury: 30 },
  sandspine: { name: 'Sand Spine', desc: 'A pale bone spike from a sand worm\'s ridge. It is still warm from the dune.' },
  wormplate: { name: 'Worm Plate', desc: 'A curved plate of sand-coloured hide, ridged like a dune.' },
  scorpchitin: { name: 'Scorpion Chitin', desc: 'A plate of gold-brown shell. Light, and harder than it looks.' },
  scorpsting: { name: 'Scorpion Sting', desc: 'The hooked tip of a desert scorpion\'s tail. The point is still sharp.' },
  rexhide: { name: 'Rex Hide', desc: 'A slab of olive-green hide raked with dark red stripes. Thick as a door.' },
  rexfang: { name: 'Rex Fang', desc: 'A serrated cream fang as long as a forearm.' },
  rexclaw: { name: 'Rex Claw', desc: 'A heavy grey toe claw that has carried a mountain of meat.' },
  rexbone: { name: 'Rex Bone', desc: 'A thick, dense bone from a Tyrant Rex. It rings like stone.', bury: 120 },
  // Oasis Crocodile parts (level 80).
  crochide: { name: 'Oasis Croc Hide', desc: 'Olive hide tiled with square scales and blotched brown. It turns a blade like boiled leather twice over.' },
  croctooth: { name: 'Croc Tooth', desc: 'A pale conical tooth as long as a thumb. Crocodiles grow new ones all their lives; this one never got the chance.' },
  crocscute: { name: 'Croc Back Plate', desc: 'A ridged bony plate from a crocodile\'s back. Bone under the skin, hard as a shield boss.' },
  crocamber: { name: 'Amber Croc Eye', desc: 'A crocodile\'s eye gone hard and clear as amber. It still seems to follow you.' },
  // Timberfang Wolf parts (level 8).
  wolfpelt: { name: 'Timberfang Pelt', desc: 'A grey wolf pelt with a charcoal saddle and a cream belly. Thick enough to sleep on snow.' },
  // Grizzly Bear parts (level 10).
  bearpelt: { name: 'Grizzly Pelt', desc: 'A heavy brown bearskin, the long hairs over the shoulders tipped silver. It takes two hunters to carry one out of the woods.' },
  bearclaw: { name: 'Grizzly Claw', desc: 'A pale curved claw as long as a finger, worn blunt from digging. One blow from the paw it came off can break a neck.' },
  // Varkarn the Unbreakable (level 340) and the Tusk Beetles that guard its burrow (level 160).
  ironhideplate: { name: 'Ironhide Plate', desc: 'A slab of deep maroon chitin as thick as a shield, edged all round in a band of old gold. Blades skate off it.' },
  colossusfur: { name: 'Colossus Fur', desc: 'Shaggy tan mammoth fur from under Varkarn\'s plates, coarse as rope and warm as a hearth.' },
  varkarntusk: { name: 'Varkarn Tusk', desc: 'A length of ringed ivory tusk, heavy as a log and worn smooth at the point.' },
  rubyfacet: { name: 'Ruby Eye Facet', desc: 'One facet of a compound eye: a dark ruby lens in a rim of gold, with a hot glint that follows the light.' },
  veincrystal: { name: 'Vein Crystal', desc: 'An amber shard of the living crystal vein Varkarn was born in. It glows from inside and hums against chitin.' },
  beetleshell: { name: 'Beetle Shell', desc: 'A curved wing case of maroon chitin with a thin gold rim. Light, stiff and hard to crack.' },
  beetletusk: { name: 'Beetle Tusk', desc: 'A short ivory tusk from a Tusk Beetle\'s jaw, hooked at the tip.' },
  // Morrowgaunt, the Barrow Stag (level 360) and the Gloamhounds that run the passage grave to it (level 170).
  morrowantler: { name: 'Barrow Antler', desc: 'A forked tine of Morrowgaunt\'s crown: old bone ringed with growth lines, with moss in the crotch. It is cold to hold, and it never warms.' },
  gravebone: { name: 'Grave Bone', desc: 'A long bone from the Barrow Stag\'s frame, stained with peat and harder than iron.', bury: 90 },
  peathide: { name: 'Peat-Black Hide', desc: 'Hide stretched thin over Morrowgaunt\'s ribs, black as the bog it was buried in and greying where it has worn.' },
  barrowbronze: { name: 'Barrow Bronze', desc: 'A cracked plate of bronze from a burial hoof, green with verdigris. Grave-fire glows faintly in the cracks.' },
  shroudcloth: { name: 'Funeral Shroud', desc: 'A length of grey grave linen from the shrouds hung on its antlers, rotting at the hem, a green thread of corpse-light still in the weave.' },
  gravelight: { name: 'Gravelight Ember', desc: 'A coal of the grave-green spirit fire that burns in Morrowgaunt\'s ribs, caught in a cage of rib bone. It gives light and no heat.' },
  houndfang: { name: 'Gloamhound Fang', desc: 'A long curved fang from a Gloamhound\'s jaw, yellowed bone darkening to black at the root.' },
  gloamchain: { name: 'Gloam Chain', desc: 'A few links of the burial chain the Gloamhounds wear for collars, with a little bronze lantern bell that still burns green.' },
  // Bellwarden, the Drowned Belfry (level 380), and the Shellscuttlers of its sea cave (level 180).
  coralplate: { name: 'Coral Plate', desc: 'A plate of crab armour off one of Bellwarden\'s legs, coral red with a bone-white rim. It still smells of the tide.' },
  belfrystone: { name: 'Belfry Stone', desc: 'A block of the drowned tower\'s ashlar, sea-worn smooth, crusted with barnacles on top and green with weed at the foot.' },
  bellclaw: { name: 'Bellwarden Claw', desc: 'A finger of its great claws: coral red at the root, bone white and sharp as a saw at the tip.' },
  bellbronze: { name: 'Bell Bronze', desc: 'A curved shard of the great bell, green with verdigris, bright old bronze at the broken edge. Tap it and it rings for a long time.' },
  tidelight: { name: 'Tidelight Glass', desc: 'A lancet pane of the belfry\'s windows in its lead frame. It glows sea-green on its own, even in the dark.' },
  scuttlershell: { name: 'Scuttler Shell', desc: 'A ship\'s lantern, a helmet or a jar a Shellscuttler lived in. The glass in this one is still lit.' },
  brinegland: { name: 'Brine Gland', desc: 'The sac a Shellscuttler spits from: pale, cold and full of glowing brine.' },
  // Velthra, the Briar Queen (level 380) and the Thornlings that nest along her root tunnel (level 180).
  briarbark: { name: 'Briarheart Bark', desc: 'A slab of Velthra\'s armoured bark, dark elm grown in lapped plates with a skin of moss in the seams. It bends like green wood and turns a blade like oak.' },
  blackthorn: { name: 'Blackthorn Scythe', desc: 'A long hooked blade of black thorn from one of Velthra\'s forearms, red at the root and keen as glass along the inner curve.' },
  queenwing: { name: 'Queenwing Leaf', desc: 'A wing-leaf from the Briar Queen\'s back, thin as paper and veined with gold sap. It hums when the wind takes it.' },
  crimsonbloom: { name: 'Crimson Bloom', desc: 'A rose the size of a fist from Velthra\'s crown. Its petals are blood-red and never wilt; it smells of iron and honey.' },
  heartsap: { name: 'Heartsap Amber', desc: 'A bead of the glowing amber sap that runs in Velthra\'s veins, warm in the hand and bright enough to read by.' },
  thornlingcane: { name: 'Thornling Cane', desc: 'A twisted cane of living briar from a Thornling\'s body, studded with red thorns.' },
  thornlingseed: { name: 'Thornling Seed', desc: 'The glowing seed at a Thornling\'s heart. It still pulses faintly, as if it would sprout given half a chance.' },
  // Skyrend, the Tempest Gryphon (level 400) and the Stormfledglings that roost in its aerie (level 190).
  tempesthide: { name: 'Tempest Hide', desc: 'A pelt from Skyrend\'s lion half, silver-grey dappled with slate, the hair standing on end. It crackles when you fold it and never quite lies flat.' },
  stormplume: { name: 'Stormplume Pinion', desc: 'A flight feather from Skyrend\'s wing as long as a spear, slate-blue barred in white. Static runs along its shaft in the dark.' },
  skyrtalon: { name: 'Skyrend Talon', desc: 'A hooked gold talon from one of the Tempest Gryphon\'s eagle feet, as long as a forearm and sharp enough to split chalk.' },
  stormquill: { name: 'Copper Stormquill', desc: 'One of the copper lightning-rod quills from Skyrend\'s crest, green with verdigris at the root and scorched at the tip where the lightning came down it.' },
  stormeye: { name: 'Storm Eye', desc: 'A stone of storm-gold from the Tempest Gryphon\'s skull, clouds turning slowly inside it. Hold it up and you can hear thunder a long way off.' },
  fledgedown: { name: 'Fledgling Down', desc: 'A handful of grey down from a Stormfledgling, light as smoke and full of static. It clings to everything.' },
  staticpin: { name: 'Static Pinfeather', desc: 'A Stormfledgling\'s pin feather still in its copper-red sheath, with a spark of static caught at the tip.' },
  // Quagmaw, the Mire Hydra (level 420) and the Boglings that lie in the reeds of the Drowned Fen (level 200).
  quaghide: { name: 'Mirehide', desc: 'A flap of Quagmaw\'s hide: overlapping olive scales slick with moss and bog water, stiff as horn at the crowns and supple as leather in the creases. It never quite dries.' },
  quagfang: { name: 'Gator Fang', desc: 'A hooked tooth from the hydra\'s gator head, yellowed with age and as long as a hand, still keen enough to shave reed.' },
  quagreed: { name: 'Grave Reed', desc: 'A bundle of the reeds that grow out of Quagmaw\'s back, rooted in the peat on her hide. Green-gold, tough as wire and tipped with brown cattails.' },
  quaglantern: { name: 'Drowned Lantern', desc: 'One of the drowned lanterns caught in Quagmaw\'s hide: a cage of rusted bog iron, its glass green with age, a candle of wisp-light still burning in it after who knows how long under the water.' },
  quagwisp: { name: 'Wisp Bladder', desc: 'A gas bladder from behind one of the hydra\'s gills, swollen with glowing marsh gas. Carry it carefully: it lights a room, and near a flame it lights everything else.' },
  boglingclay: { name: 'Bog Clay', desc: 'A cake of black peat and grey-green clay pressed in layers off a Bogling\'s back, a reed stem and a snail shell caught in it.' },
  boglinglure: { name: 'Bogling Lure', desc: 'The glowing bulb off a Bogling\'s antenna. It still gives a soft lantern light, the same light they wave in the reeds to bring prey close.' },
  // Grimthresh, the Wicker Harvester (level 440) and the Strawlings on the threshing floors before him (level 210).
  grimwicker: { name: 'Wicker Rib', desc: 'A rib of Grimthresh\'s cage, withies woven tight as a basket round a core of green ash and scorched black on the inside curve. It springs back from a blow like a bough.' },
  grimiron: { name: 'Reaper\'s Iron', desc: 'A hooked shard of the rusted iron bristling from Grimthresh\'s arms: sickle, scythe or pitchfork tine. Rust blooms on the flat, but the inner edge is honed bright and keen.' },
  grimrag: { name: 'Threshcoat Rag', desc: 'A strip of the harvester\'s long coat, oiled canvas gone grey-brown and patched in rust red, a bone button still sewn on. It smells of smoke and wet straw.' },
  grimplume: { name: 'Carrion Plume', desc: 'A long black feather from one of the crows that nest in Grimthresh, with a violet sheen along the vane. Crows follow whoever carries it.' },
  grimember: { name: 'Wickerheart Ember', desc: 'A coal from the fire in Grimthresh\'s ribcage. It never quite goes out: under its skin of ash it glows like the last evening of harvest.' },
  grimsheaf: { name: 'Strawling Sheaf', desc: 'A bound sheaf of straw from a Strawling\'s body, ears of grain still at its head and twine knotted round its waist.' },
  grimsack: { name: 'Sackcloth Face', desc: 'The stitched sackcloth face of a Strawling, two bone buttons for eyes and a grin sewn shut. It is warm, as if something were still behind it.' },
  sobekhide: { name: 'River King\'s Hide', desc: 'A slab of Sobekar\'s hide as thick as a thumb: river-slate scales banded in black, each one keeled like a pebble worn by current, going to pale ochre where it ran under the belly. Water beads on it and runs off.' },
  sobekspine: { name: 'Sail Spine', desc: 'One of the long spines that held up the River King\'s sail, a blade of grey bone taller than a hunter, flat as an oar and still ragged along one edge where the membrane tore away.' },
  sobekfang: { name: 'River Fang', desc: 'A conical tooth from Sobekar\'s long snout, bone-white and smooth, with no saw edge at all: a fish hook, not a knife. He grew new ones all his life and shed the old in the shallows.' },
  sobeksail: { name: 'Sail Membrane', desc: 'A sheet of skin cut from between two spines of the sail. It flushes from orange to blood red at the rim, barred in dark blue, with a pale eyespot the size of a palm. Held to the sun it glows like a lantern.' },
  sobekclaw: { name: 'Hooked Thumb Claw', desc: 'The great black claw from Sobekar\'s thumb, hooked like a gaff and as long as a short sword. He hauled fish as big as boats out of the river with it.' },
  sickleclaw: { name: 'Sickle Claw', desc: 'The raised killing claw from a Sickleclaw Raptor\'s second toe, a dark crescent with a pale edge. It never touched the ground, so it never dulled.' },
  sicklequill: { name: 'Barred Quill', desc: 'A stiff russet feather barred in black from a Sickleclaw Raptor\'s arm, tipped cream. A few teal crest feathers come away in the same handful.' },
  moonsilver: { name: 'Sunless Silver', desc: 'A cloak clasp of the dark elves\' pale silver, worked into a crescent moon with a violet stone in its hollow. It has never been in daylight, and it is cold to hold.' },
  shadowsilk: { name: 'Shadowsilk', desc: 'A folded length of black cloth from a hexer\'s robe, lighter than it looks and edged in violet. Hold it up to a lamp and the light does not come through.' },
  eclipseshard: { name: 'Eclipse Shard', desc: 'A splinter of the black sun the Dark Prince wore on his brow: glass with no shine in it at all, and a thin violet fire running round its edge that does not go out.' },
  blackiron: { name: 'Blackrock Iron', desc: 'A short bar of the dark dwarfs\' iron, black right through, with their hammer struck into the top. The mark is still warm. Durnhal smiths say it is good iron and will not say it twice.' },
  slagglass: { name: 'Slagglass', desc: 'A lump of black glass run off the smelters of the Slag Halls, with a coal caught alive in the middle of it. It glows through its own cracks and warms the bag it is carried in.' },
  heartcoal: { name: 'Heartcoal', desc: 'A cut coal the size of a fist, banded in black iron, from the crown of Black Rock. It burns and does not burn down. The dark dwarfs say their King lit it from the mountain itself.' },
  gianthide: { name: "Giant's Hide", desc: 'A square of one-eyed giant\'s hide as thick as a thumb, sun-browned on one side and scraped pale on the other. It takes a good knife and a long afternoon to cut.' },
  giantknuckle: { name: "Giant's Knucklebone", desc: 'A knucklebone the size of a fist, yellowed and polished from being rolled. The giants of the Fold throw them for who eats first.' },
  urgothtusk: { name: "King's Tusk", desc: 'A tusk from the jaw of a great cyclops, as long as a forearm, banded in hammered copper near the root and notched once for every year its owner ruled.' },
  cinderstone: { name: 'Cinderstone', desc: 'A lump of black crust broken off a cinder thrall, light as pumice and still warm. Deep in its cracks something glows when it is breathed on.' },
  livingember: { name: 'Living Ember', desc: 'A coal that does not go out, in a cage of its own cooled rock. It brightens when it is carried toward the caldera and dims when it is carried away.' },
  magmaheart: { name: 'Magma Heart', desc: 'A knot of molten rock the size of two fists that never cools, turning slowly inside a shell of black glass. It beats, very slowly, like something asleep.' },
  hellhide: { name: 'Hellhide', desc: 'A square of demon\'s hide, blood red and as thick as boot sole, with old brands in it. It does not burn, and it does not quite lie still.' },
  ravagerclaw: { name: 'Ravager\'s Claw', desc: 'A black hooked claw as long as a hand, off one of the Hellmaw\'s Ravagers. It is warm at the root and leaves a scorched line on anything it is dragged along.' },
  tyranthorn: { name: 'Pit Tyrant\'s Horn', desc: 'A length of ridged black horn as thick as a wrist, with a thread of hellfire burning up the core of it. Put an ear to the broken end and there is shouting, a long way down.' },
  gravelinen: { name: 'Grave Linen', desc: 'A roll of tomb bandage, brown with resin and written on in small neat letters from one end to the other. It smells of cedar and will not rot.' },
  jackalfang: { name: 'Jackal\'s Fang', desc: 'A tomb jackal\'s eye tooth, capped in gold where it met the jaw. The dead guard were buried with better teeth than they lived with.' },
  sunplume: { name: 'Sphinx Plume', desc: 'A flight feather from the wing of the Great Sphinx, gold to the tip and barred in lapis, as long as an arm. It weighs almost nothing and it is always a little warm, like a stone in the sun.' },
  // The parts of the two grand instances' engines and beasts (src/data/orreryGear.js, src/data/sangraveGear.js).
  ...GRAND_PARTS,
  wolffang: { name: 'Timberfang Fang', desc: 'A long cream fang, yellowed at the root. Packs leave these in the bark of trees they have marked.' },
  // Castle Hollowmere and the Loomdeep (src/data/greatGear.js).
  ...GREAT_MATERIALS,
};

export const MATERIAL_ORDER = ['cowhide', 'boarhide', 'budgescale', 'budgefang', 'budgeclaw', 'budgehorn', 'budgehide', 'budgemembrane', 'giantbudgehorn', 'duskscale', 'duskclaw', 'scythehorn', 'gloommembrane', 'duskhide', 'gloomcore', 'cinderscale', 'lavavein', 'ashmembrane', 'obsidianclaw', 'spirehorn', 'hearthcore', 'cinderhide', 'tidescale', 'abyssalhide', 'finmembrane', 'coralclaw', 'crownspike', 'abyssalpearl', 'rimefur', 'yetihide', 'glacierclaw', 'yetifang', 'frostshard', 'frostheart', 'tigerskin', 'tigerclaw', 'raptorskin', 'raptorclaw', 'scimitar', 'pirategold', 'piratebone', 'sandspine', 'wormplate', 'scorpchitin', 'scorpsting', 'rexhide', 'rexfang', 'rexclaw', 'rexbone', 'sobekhide', 'sobekfang', 'sobekspine', 'sobeksail', 'sobekclaw', 'sicklequill', 'sickleclaw', 'crochide', 'croctooth', 'crocscute', 'crocamber', 'wolfpelt', 'wolffang', 'bearpelt', 'bearclaw', 'demonclaw', 'demonfang', 'greaterhorn', 'hellshackle', 'ironhideplate', 'colossusfur', 'varkarntusk', 'rubyfacet', 'veincrystal', 'beetleshell', 'beetletusk', 'morrowantler', 'gravebone', 'peathide', 'barrowbronze', 'shroudcloth', 'gravelight', 'houndfang', 'gloamchain', 'coralplate', 'belfrystone', 'bellclaw', 'bellbronze', 'tidelight', 'scuttlershell', 'brinegland', 'briarbark', 'blackthorn', 'queenwing', 'crimsonbloom', 'heartsap', 'thornlingcane', 'thornlingseed', 'tempesthide', 'stormplume', 'skyrtalon', 'stormquill', 'stormeye', 'fledgedown', 'staticpin', 'quaghide', 'quagfang', 'quagreed', 'quaglantern', 'quagwisp', 'boglingclay', 'boglinglure', 'grimwicker', 'grimiron', 'grimrag', 'grimplume', 'grimember', 'grimsheaf', 'grimsack', 'holydust', 'demonash', 'moonsilver', 'shadowsilk', 'eclipseshard', 'blackiron', 'slagglass', 'heartcoal', 'gianthide', 'giantknuckle', 'urgothtusk', 'cinderstone', 'livingember', 'magmaheart', 'gravelinen', 'jackalfang', 'sunplume', 'hellhide', 'ravagerclaw', 'tyranthorn', ...Object.keys(GRAND_PARTS), ...GREAT_MATERIAL_ORDER];

/** chance is 0..1 per kill, qty is [min, max]. */
export const DROPS = {
  giantrat: [
    { id: 'essence_faint', chance: 1, qty: [1, 2], rate: 'Common' },
    { id: 'iron_ore', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
  ],
  darkelfscout: [
    { id: 'essence_faint', chance: 0.5, qty: [1, 2], rate: 'Common' },
    { id: 'essence_lesser', chance: 0.08, qty: [1, 1], rate: 'Rare' },
  ],
  darkelfmage: [
    { id: 'essence_faint', chance: 0.55, qty: [1, 2], rate: 'Common' },
    { id: 'essence_lesser', chance: 0.12, qty: [1, 1], rate: 'Rare' },
  ],
  darkdwarfwarrior: [
    { id: 'coal', chance: 0.55, qty: [1, 2], rate: 'Common' },
    { id: 'iron_bar', chance: 0.15, qty: [1, 1], rate: 'Rare' },
  ],
  darkelfrogue: [
    { id: 'essence_faint', chance: 0.5, qty: [1, 2], rate: 'Common' },
    { id: 'essence_lesser', chance: 0.08, qty: [1, 1], rate: 'Rare' },
  ],
  darkdwarfcannoneer: [
    { id: 'coal', chance: 0.6, qty: [1, 2], rate: 'Common' },
    { id: 'iron_bar', chance: 0.12, qty: [1, 1], rate: 'Rare' },
  ],
  darkdwarfhunter: [
    { id: 'coal', chance: 0.6, qty: [1, 2], rate: 'Common' },
    { id: 'iron_bar', chance: 0.12, qty: [1, 1], rate: 'Rare' },
  ],
  chicken: [
    { id: 'feather', chance: 1, qty: [5, 12], rate: 'Common' },
  ],
  // The farm cows (src/data/cows.js): the first hide a leatherworker tans.
  cow: [
    { id: 'cowhide', chance: 1, qty: [1, 2], rate: 'Common' },
  ],
  boar: [
    { id: 'boarhide', chance: 1, qty: [1, 2], rate: 'Common' },
  ],
  // The orc warband carries what a raiding camp would: the warrior iron and forge coal, the warlock bottled essence.
  // The warrior's great axe and the warlock's staff are separate 1% drops (GEAR_DROPS).
  orcwarrior: [
    { id: 'iron_ore', chance: 0.55, qty: [1, 2], rate: 'Common' },
    { id: 'coal', chance: 0.3, qty: [1, 2], rate: 'Uncommon' },
    { id: 'iron_bar', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  orcwarlock: [
    { id: 'essence_faint', chance: 0.5, qty: [1, 2], rate: 'Common' },
    { id: 'coal', chance: 0.25, qty: [1, 1], rate: 'Uncommon' },
    { id: 'essence_lesser', chance: 0.08, qty: [1, 1], rate: 'Rare' },
  ],
  budgedragon: [
    { id: 'budgescale', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'budgehide', chance: 0.6, qty: [1, 1], rate: 'Common' },
    { id: 'budgeclaw', chance: 0.5, qty: [1, 2], rate: 'Uncommon' },
    { id: 'budgefang', chance: 0.55, qty: [1, 1], rate: 'Uncommon' },
    { id: 'budgemembrane', chance: 0.6, qty: [1, 2], rate: 'Common' },
    { id: 'budgehorn', chance: 0.35, qty: [1, 1], rate: 'Rare' },
  ],
  // The Giant Budge Dragon of the Budge Nest. Only it drops the Giant Budge Horn that every piece of Budge gear needs.
  giantbudgedragon: [
    { id: 'budgescale', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'budgehide', chance: 0.8, qty: [1, 2], rate: 'Common' },
    { id: 'budgemembrane', chance: 0.8, qty: [2, 3], rate: 'Common' },
    { id: 'budgeclaw', chance: 0.6, qty: [1, 2], rate: 'Uncommon' },
    { id: 'budgefang', chance: 0.6, qty: [1, 2], rate: 'Uncommon' },
    { id: 'budgehorn', chance: 0.5, qty: [1, 1], rate: 'Uncommon' },
    { id: 'giantbudgehorn', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  darksycledragon: [
    { id: 'duskscale', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'gloommembrane', chance: 0.65, qty: [1, 2], rate: 'Common' },
    { id: 'duskhide', chance: 0.6, qty: [1, 1], rate: 'Common' },
    { id: 'duskclaw', chance: 0.6, qty: [1, 2], rate: 'Uncommon' },
    { id: 'scythehorn', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'gloomcore', chance: 0.3, qty: [1, 1], rate: 'Rare' },
  ],
  // The Lava Budge Dragons of the Volcano Den: lesser cousins of Volcanum's parts, at lower chances.
  lavabudgedragon: [
    { id: 'cinderscale', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'cinderhide', chance: 0.5, qty: [1, 2], rate: 'Common' },
    { id: 'ashmembrane', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
    { id: 'obsidianclaw', chance: 0.25, qty: [1, 2], rate: 'Uncommon' },
    { id: 'spirehorn', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  volcanum: [
    { id: 'cinderscale', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'cinderhide', chance: 0.7, qty: [2, 4], rate: 'Common' },
    { id: 'ashmembrane', chance: 0.75, qty: [2, 4], rate: 'Uncommon' },
    { id: 'obsidianclaw', chance: 0.65, qty: [1, 3], rate: 'Uncommon' },
    { id: 'spirehorn', chance: 0.5, qty: [1, 2], rate: 'Rare' },
    { id: 'lavavein', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'hearthcore', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  grandiose: [
    { id: 'tidescale', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'abyssalhide', chance: 0.75, qty: [2, 4], rate: 'Common' },
    { id: 'finmembrane', chance: 0.7, qty: [2, 4], rate: 'Uncommon' },
    { id: 'coralclaw', chance: 0.65, qty: [1, 3], rate: 'Uncommon' },
    { id: 'crownspike', chance: 0.5, qty: [1, 2], rate: 'Rare' },
    { id: 'abyssalpearl', chance: 0.18, qty: [1, 1], rate: 'Very rare' },
  ],
  snowyeti: [
    { id: 'rimefur', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'yetihide', chance: 0.65, qty: [1, 2], rate: 'Common' },
    { id: 'frostshard', chance: 0.6, qty: [1, 3], rate: 'Common' },
    { id: 'glacierclaw', chance: 0.55, qty: [1, 2], rate: 'Uncommon' },
    { id: 'yetifang', chance: 0.5, qty: [1, 2], rate: 'Uncommon' },
    { id: 'frostheart', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  // The Frozen Throne: Giant Snow Wolves shed pelts and fangs like their forest cousins, and rime from the cave.
  giantsnowwolf: [
    { id: 'wolfpelt', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'wolffang', chance: 0.75, qty: [1, 3], rate: 'Common' },
    { id: 'rimefur', chance: 0.5, qty: [1, 2], rate: 'Uncommon' },
    { id: 'frostshard', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
    { id: 'glacierclaw', chance: 0.15, qty: [1, 1], rate: 'Rare' },
  ],
  // The Yeti King carries the best of every yeti part. His axe is a separate 1% drop (GEAR_DROPS).
  yetiking: [
    { id: 'rimefur', chance: 1, qty: [5, 9], rate: 'Common' },
    { id: 'yetihide', chance: 0.85, qty: [2, 4], rate: 'Common' },
    { id: 'frostshard', chance: 0.85, qty: [3, 5], rate: 'Common' },
    { id: 'glacierclaw', chance: 0.7, qty: [2, 3], rate: 'Uncommon' },
    { id: 'yetifang', chance: 0.7, qty: [2, 3], rate: 'Uncommon' },
    { id: 'frostheart', chance: 0.45, qty: [1, 2], rate: 'Rare' },
  ],
  // Varkarn gives every part of itself; its gear is forged from them. It drops no whole gear.
  varkarn: [
    { id: 'ironhideplate', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'colossusfur', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'varkarntusk', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'rubyfacet', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'veincrystal', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
    { id: 'beetlewhistle', chance: 0.005, qty: [1, 1], rate: 'Mount · 0.5%' },
  ],
  tuskbeetle: [
    { id: 'beetleshell', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'beetletusk', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'ironhideplate', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // Morrowgaunt gives up its bones, antler, hide and fire; its gear is forged from them. Its Gravelight scythe and
  // Barrowlight Ring drop whole, one kill in a hundred each (GEAR_DROPS).
  morrowgaunt: [
    { id: 'gravebone', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'peathide', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'morrowantler', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'shroudcloth', chance: 0.55, qty: [1, 3], rate: 'Uncommon' },
    { id: 'barrowbronze', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'gravelight', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  gloamhound: [
    { id: 'houndfang', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'gloamchain', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'gravebone', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // Bellwarden gives up its plate, stone, claws, bell and glass; its gear is forged from them. Its two rare
  // drops (GEAR_DROPS) come whole.
  bellwarden: [
    { id: 'coralplate', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'belfrystone', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'bellclaw', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'bellbronze', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'tidelight', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  shellscuttler: [
    { id: 'scuttlershell', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'brinegland', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'coralplate', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // The Briar Queen sheds bark, thorn, wing and bloom; her gear is grown and forged from them.
  velthra: [
    { id: 'briarbark', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'queenwing', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'blackthorn', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'crimsonbloom', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'heartsap', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  thornling: [
    { id: 'thornlingcane', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'thornlingseed', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'briarbark', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // The Tempest Gryphon sheds hide, pinions, talons and quills; its gear is forged from them.
  skyrend: [
    { id: 'tempesthide', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'stormplume', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'skyrtalon', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'stormquill', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'stormeye', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  stormfledgling: [
    { id: 'fledgedown', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'staticpin', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'tempesthide', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // The Mire Hydra sheds hide, reeds, teeth, drowned lanterns and gas; her gear is forged from them.
  quagmaw: [
    { id: 'quaghide', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'quagreed', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'quagfang', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'quaglantern', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'quagwisp', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  bogling: [
    { id: 'boglingclay', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'boglinglure', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'quaghide', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  // The Wicker Harvester sheds wicker, iron, rag, plume and ember; his gear is woven and forged from them.
  grimthresh: [
    { id: 'grimwicker', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'grimrag', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'grimiron', chance: 0.65, qty: [1, 2], rate: 'Uncommon' },
    { id: 'grimplume', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'grimember', chance: 0.16, qty: [1, 1], rate: 'Very rare' },
  ],
  strawling: [
    { id: 'grimsheaf', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'grimsack', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
    { id: 'grimwicker', chance: 0.1, qty: [1, 1], rate: 'Rare' },
  ],
  holyknight: [
    { id: 'holydust', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
  ],
  demonknight: [
    { id: 'demonash', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The knights of the two throne instances shed what the knights of the keeps do, and more of it. Their arms, capes
  // and trinkets fall whole (src/data/throneGear.js).
  holythroneguard: [
    { id: 'holydust', chance: 0.8, qty: [1, 3], rate: 'Common' },
  ],
  holylightbearer: [
    { id: 'holydust', chance: 0.9, qty: [1, 3], rate: 'Common' },
  ],
  dawnmarshal: [
    { id: 'holydust', chance: 1, qty: [5, 8], rate: 'Common' },
  ],
  holyjuggernaut: [
    { id: 'holydust', chance: 1, qty: [10, 16], rate: 'Common' },
  ],
  demonthroneguard: [
    { id: 'demonash', chance: 0.8, qty: [1, 3], rate: 'Common' },
  ],
  demonhellcaster: [
    { id: 'demonash', chance: 0.9, qty: [1, 3], rate: 'Common' },
  ],
  hellmarshal: [
    { id: 'demonash', chance: 1, qty: [5, 8], rate: 'Common' },
  ],
  shadowking: [
    { id: 'demonash', chance: 1, qty: [10, 16], rate: 'Common' },
  ],
  tiger: [
    { id: 'tigerskin', chance: 1, qty: [1, 3], rate: 'Common' },
    { id: 'tigerclaw', chance: 0.8, qty: [1, 3], rate: 'Common' },
  ],
  raptor: [
    { id: 'raptorskin', chance: 1, qty: [1, 3], rate: 'Common' },
    { id: 'raptorclaw', chance: 0.8, qty: [1, 3], rate: 'Common' },
  ],
  trex: [
    { id: 'rexhide', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'rexfang', chance: 0.7, qty: [1, 3], rate: 'Uncommon' },
    { id: 'rexclaw', chance: 0.6, qty: [1, 2], rate: 'Uncommon' },
    { id: 'rexbone', chance: 0.35, qty: [1, 2], rate: 'Rare' },
  ],
  sobekar: [
    { id: 'raptorwhistle', chance: 0.005, qty: [1, 1], rate: 'Mount · 0.5%' },
    { id: 'sobekhide', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'sobekfang', chance: 0.8, qty: [2, 4], rate: 'Common' },
    { id: 'sobekspine', chance: 0.6, qty: [1, 2], rate: 'Uncommon' },
    { id: 'sobeksail', chance: 0.45, qty: [1, 2], rate: 'Rare' },
    { id: 'sobekclaw', chance: 0.2, qty: [1, 1], rate: 'Very rare' },
  ],
  sickleraptor: [
    { id: 'sicklequill', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'sickleclaw', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
  ],
  sandworm: [
    { id: 'wormplate', chance: 1, qty: [1, 3], rate: 'Common' },
    { id: 'sandspine', chance: 0.75, qty: [1, 2], rate: 'Common' },
  ],
  oasiscroc: [
    { id: 'crochide', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'croctooth', chance: 0.85, qty: [1, 3], rate: 'Common' },
    { id: 'crocscute', chance: 0.5, qty: [1, 2], rate: 'Uncommon' },
    { id: 'crocamber', chance: 0.15, qty: [1, 1], rate: 'Rare' },
  ],
  timberwolf: [
    { id: 'wolfpelt', chance: 1, qty: [1, 2], rate: 'Common' },
    { id: 'wolffang', chance: 0.6, qty: [1, 2], rate: 'Common' },
  ],
  grizzly: [
    { id: 'bearpelt', chance: 1, qty: [1, 2], rate: 'Common' },
    { id: 'bearclaw', chance: 0.7, qty: [1, 3], rate: 'Common' },
  ],
  lesserdemon: [
    { id: 'demonclaw', chance: 0.8, qty: [1, 3], rate: 'Common' },
    { id: 'demonfang', chance: 0.45, qty: [1, 2], rate: 'Uncommon' },
  ],
  greaterdemon: [
    { id: 'demonclaw', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'greaterhorn', chance: 0.6, qty: [1, 2], rate: 'Common' },
    { id: 'hellshackle', chance: 0.3, qty: [1, 1], rate: 'Uncommon' },
  ],
  scorpion: [
    { id: 'scorpchitin', chance: 1, qty: [1, 3], rate: 'Common' },
    { id: 'scorpsting', chance: 0.55, qty: [1, 1], rate: 'Uncommon' },
  ],
  pirate: [
    { id: 'scimitar', chance: 0.6, qty: [1, 1], rate: 'Common' },
    { id: 'pirategold', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'piratebone', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  cursedpirate: [
    { id: 'piratebone', chance: 1, qty: [2, 4], rate: 'Common' },
    { id: 'pirategold', chance: 0.8, qty: [1, 3], rate: 'Common' },
    { id: 'scimitar', chance: 0.45, qty: [1, 1], rate: 'Uncommon' },
  ],
  // The crew of Blacktide Cove carry more of what the shore pirates do, and their King carries the most.
  corsair: [
    { id: 'pirategold', chance: 1, qty: [3, 6], rate: 'Common' },
    { id: 'scimitar', chance: 0.7, qty: [1, 2], rate: 'Common' },
    { id: 'piratebone', chance: 0.5, qty: [1, 3], rate: 'Uncommon' },
  ],
  gunner: [
    { id: 'pirategold', chance: 1, qty: [3, 6], rate: 'Common' },
    { id: 'piratebone', chance: 0.6, qty: [1, 3], rate: 'Common' },
    { id: 'scimitar', chance: 0.4, qty: [1, 1], rate: 'Uncommon' },
  ],
  firstmate: [
    { id: 'pirategold', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'scimitar', chance: 1, qty: [2, 3], rate: 'Common' },
    { id: 'piratebone', chance: 0.8, qty: [3, 6], rate: 'Common' },
  ],
  drownedpirate: [
    { id: 'piratebone', chance: 1, qty: [4, 7], rate: 'Common' },
    { id: 'pirategold', chance: 0.9, qty: [2, 5], rate: 'Common' },
    { id: 'scimitar', chance: 0.55, qty: [1, 2], rate: 'Uncommon' },
  ],
  pirateking: [
    { id: 'pirategold', chance: 1, qty: [20, 32], rate: 'Common' },
    { id: 'scimitar', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'piratebone', chance: 0.8, qty: [6, 10], rate: 'Common' },
  ],
  // The dark elves of the Sunless Court carry their own silver and silk, and their Prince wears the black sun.
  darkelfblade: [
    { id: 'moonsilver', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'shadowsilk', chance: 0.35, qty: [1, 1], rate: 'Uncommon' },
  ],
  darkelfhexer: [
    { id: 'shadowsilk', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'moonsilver', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  shadowguard: [
    { id: 'moonsilver', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'shadowsilk', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'eclipseshard', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  darkprince: [
    { id: 'moonsilver', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'shadowsilk', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'eclipseshard', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The dark dwarfs of the Blackrock Delve carry their own black iron and the glass of their smelters, and their King wears heartcoals in his crown.
  darkdwarfaxe: [
    { id: 'blackiron', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'slagglass', chance: 0.35, qty: [1, 1], rate: 'Uncommon' },
  ],
  darkdwarfbolt: [
    { id: 'slagglass', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'blackiron', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  slagmaster: [
    { id: 'blackiron', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'slagglass', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'heartcoal', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  blackrockking: [
    { id: 'blackiron', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'slagglass', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'heartcoal', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The one-eyed giants of the Titan's Fold are skinned for their hide and carry knucklebones to throw; the two who
  // keep the King's herd, and the King, have tusks worth taking. Their rare drops are whole (GEAR_DROPS).
  cyclopsbrute: [
    { id: 'gianthide', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'giantknuckle', chance: 0.35, qty: [1, 1], rate: 'Uncommon' },
  ],
  cyclopshurler: [
    { id: 'giantknuckle', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'gianthide', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  herdmaster: [
    { id: 'gianthide', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'giantknuckle', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'urgothtusk', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  stoneseer: [
    { id: 'giantknuckle', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'gianthide', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'urgothtusk', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  cyclopsking: [
    { id: 'gianthide', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'giantknuckle', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'urgothtusk', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The cinderkin of the Emberdeep break into cinderstone, and the fire in them can be carried off alive; the
  // Furnace Warden, the Flamecaller and the Magma Lord burn round a heart. Their rare drops are whole (GEAR_DROPS).
  cinderthrall: [
    { id: 'cinderstone', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'livingember', chance: 0.35, qty: [1, 1], rate: 'Uncommon' },
  ],
  embercaster: [
    { id: 'livingember', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'cinderstone', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  furnacewarden: [
    { id: 'cinderstone', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'livingember', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'magmaheart', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  flamecaller: [
    { id: 'livingember', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'cinderstone', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'magmaheart', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  magmalord: [
    { id: 'cinderstone', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'livingember', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'magmaheart', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The tomb's guard were buried in linen and gold teeth; the Sun-Vizier wears a feather of the Sphinx's, and she
  // moults more than one. What she drops whole is in GEAR_DROPS.
  tombjackal: [
    { id: 'jackalfang', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'gravelinen', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  embalmer: [
    { id: 'gravelinen', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'jackalfang', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
  ],
  sunvizier: [
    { id: 'gravelinen', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'jackalfang', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'sunplume', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  greatsphinx: [
    { id: 'gravelinen', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'jackalfang', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'sunplume', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The Hellmaw's demons are hide and claws; horn like the Tyrant's grows only on him and his gaoler. What he drops
  // whole is in GEAR_DROPS.
  hellbrute: [
    { id: 'hellhide', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'ravagerclaw', chance: 0.4, qty: [1, 2], rate: 'Uncommon' },
  ],
  hellcaller: [
    { id: 'ravagerclaw', chance: 0.9, qty: [1, 3], rate: 'Common' },
    { id: 'hellhide', chance: 0.35, qty: [1, 2], rate: 'Uncommon' },
  ],
  chainwarden: [
    { id: 'hellhide', chance: 1, qty: [5, 8], rate: 'Common' },
    { id: 'ravagerclaw', chance: 1, qty: [3, 5], rate: 'Common' },
    { id: 'tyranthorn', chance: 0.25, qty: [1, 1], rate: 'Rare' },
  ],
  pittyrant: [
    { id: 'hellhide', chance: 1, qty: [10, 16], rate: 'Common' },
    { id: 'ravagerclaw', chance: 1, qty: [8, 12], rate: 'Common' },
    { id: 'tyranthorn', chance: 1, qty: [1, 2], rate: 'Uncommon' },
  ],
  // The Starfall Orrery and Castle Sangrave: parts from the engines and beasts, and from the people only what they had
  // on them. What each drops whole is in GEAR_DROPS (src/data/grandGear.js).
  ...GRAND_DROPS,
  // Castle Hollowmere and the Loomdeep: the monsters leave parts, the people what they had about them.
  ...GREAT_PART_DROPS,
};

/** Every monster leaves bones, which the hunter can bury to train Spirit (see GOODS.bones). */
export const BONE_DROP = { id: 'bones', chance: 1, qty: [1, 1], rate: 'Common' };

/** A monster's full drop table: its parts and the bones every monster leaves. */
export function dropsOf(type) {
  return [...(DROPS[type] || []), BONE_DROP];
}

export const MONSTERS = [
  {
    id: 'chicken', name: 'Chicken', level: 1, temper: 'Skittish', style: 'Passive', habitat: 'Mara\'s Acre on Longacre, and the meadows around Oakhollow',
    desc: 'A barnyard hen. It pecks the grass and runs when you come close. It will not fight back. Feathers from a chicken fletch arrow shafts, and another hen takes its place soon after. A flock lives in the pen at Mara\'s Acre on Longacre.',
  },
  {
    id: 'cow', name: 'Cow', level: 5, temper: 'Placid', style: 'Passive', habitat: 'Longacre and Eastleas by Oakhollow, Hayfield, and the farms outside Falenstine, and the pastures of Gidra',
    desc: 'A farm cow with a brass bell on her collar: black and white, russet or fawn. She grazes, chews and watches you with mild interest. She will not fight, but strike one and she bolts, and the cows beside her bolt too. Cows are the first hides a leatherworker tans. The herds keep to the farm country: Wend Farm and the open pasture on Longacre, the Eastleas pasture, the Hayfield meadow, and the farms of Hollin Fields and Marrow Downs.',
  },
  {
    id: 'slime', name: 'Gate Slime', level: 1, temper: 'Bouncy', style: 'Melee', habitat: 'Around the Monster Gate, and the vales of Gidra',
    desc: 'A wobbling green blob that the gate spits out by the dozen. Harmless until it lands on you.',
  },
  {
    id: 'voidslime', name: 'Void Slime', level: 2, temper: 'Jumpy', style: 'Melee', habitat: 'Beside the Monster Gate, and the cap woods and crystal country of Gidra',
    desc: 'Slimes that soaked up too much gate-glow. They hop faster and hit harder.',
  },
  {
    id: 'boar', name: 'Thorn Boar', level: 3, temper: 'Stubborn', style: 'Charger', habitat: 'Fields and forest edge, and the vales of Gidra',
    desc: 'It will paw the dirt, stare you down, and then charge in a straight line. Sidestep it.',
  },
  {
    id: 'giantrat', name: RAT.name, level: RAT.level, temper: 'Territorial', style: 'Charger', habitat: 'The Brood Sump beneath Falenstine',
    desc: 'A broken sluice crown has grown into its mane. Green lanterns lead from the Slime Warrens and the Outfall to its nest. Sidestep the rush, slip inside the tail sweep and watch for a pounce below half health.',
  },
  {
    id: 'wraith', name: 'Gate Wraith', level: 3, temper: 'Spiteful', style: 'Ranged', habitat: 'Near the Monster Gate, after dark, and the cap woods and crystal country of Gidra',
    desc: 'A hooded shade that keeps its distance and hurls spirit orbs.',
  },
  {
    id: 'budgedragon', name: 'Green Budge Dragon', level: 4, temper: 'Mean', style: 'Brawler', habitat: 'Open fields and forest edge, and the vales of Gidra',
    desc: 'A stocky, short-fused young dragon with more attitude than altitude. It snaps at anything that moves, spits embers when you back off, and flies into a rage when hurt.',
  },
  {
    id: 'giantbudgedragon', name: 'Giant Budge Dragon', level: 15, temper: 'Territorial', style: 'Brawler', habitat: 'The Budge Nest, on a mountain summit above Oakhollow: take the Monster Gate in the north wood',
    desc: 'The mother of the Green Budge Dragons, three times their size, mossed and scarred, with great ridged horns. It never leaves its nest of whole trees on the summit. It sweeps its tail all the way round, beats its wings to blast a line of wind that throws hunters back, and rears up to slam the ground so the whole nest shakes, and every one of those hits everyone in reach at once. Below half health it barely pauses between them. Only it drops the Giant Budge Horn, and every piece of Budge gear needs one.',
  },
  {
    id: 'lavabudgedragon', name: 'Lava Budge Dragon', level: 150, temper: 'Furious', style: 'Brawler', habitat: 'The long cave of the Volcano Den, deep inside Cinderfall',
    desc: 'One of the Budge brood, hatched in the wrong mountain. The lava it sleeps in has set on its back in black slabs, cracked through with fire; three chimneys of rock smoke between its burnt wings, its leaves are ash with a burning hem, and its belly smoulders like a grate. It goes in low behind the horns of a bull, whips round with the torch at the end of its tail, comes down with all its weight, and coughs up a gout of flame. They crowd the pockets of the long cave that leads to Volcanum, and they do not leave it.',
  },
  {
    id: 'darkelfscout', name: 'Dark Elf Scout', level: 6, temper: 'Cunning', style: 'Melee', habitat: 'Ashfang, Emberjaw and Sandtusk camps in Casindora, and Duskveil on Gidra',
    desc: 'A silver-haired tracker in a violet cloak, a wolf pelt on one shoulder and gilded steel on the other. The jade edge of the crescent blade blazes as a cut gathers: dodge sideways when it rises overhead, step back when the scout sinks low, for that one is a thrust at full stretch.',
  },
  {
    id: 'darkelfmage', name: 'Dark Elf Mage', level: 8, temper: 'Cunning', style: 'Ranged', habitat: 'Emberjaw Camp in Casindora, and Duskveil on Gidra',
    desc: 'A crowned spellcaster in a robe of lit runes, three splinters of violet crystal circling slowly. When they rush inward a bolt is coming, from the raised palm or from the head of the staff: step sideways as they burst apart.',
  },
  {
    id: 'darkdwarfwarrior', name: 'Dark Dwarf Warrior', level: 8, temper: 'Mean', style: 'Melee', habitat: 'Ashfang and Sandtusk camps in Casindora, and the Slagpit on Gidra',
    desc: 'A red-crested veteran in black iron and red enamel, his silver beard plaited over his breastplate. The runes on his great hammer blaze as he lifts it, sweeps it across him or swings it up off the ground: step back, and strike while he recovers.',
  },
  {
    id: 'darkelfrogue', name: 'Dark Elf Rogue', level: 7, temper: 'Cunning', style: 'Melee', habitat: 'Ashfang, Emberjaw and Sandtusk camps in Casindora, and Duskveil on Gidra',
    desc: 'A hooded ambusher behind a crimson mask, a hooked dagger in each hand and long scarf ends streaming. Blades spread wide mean a crossing slash: back away. A leap with both overhead comes straight down: dodge aside. A spin in the air ends in a wide cut, so stay clear until the feet touch ground.',
  },
  {
    id: 'darkdwarfcannoneer', name: 'Dark Dwarf Cannoneer', level: 7, temper: 'Mean', style: 'Ranged', habitat: 'Ashfang, Emberjaw and Sandtusk camps in Casindora, and the Slagpit on Gidra',
    desc: 'A powder runner carrying a brass-banded hand cannon. When the muzzle glows, step across the line of fire and close in during recoil.',
  },
  {
    id: 'darkdwarfhunter', name: 'Dark Dwarf Hunter', level: 8, temper: 'Mean', style: 'Ranged', habitat: 'Ashfang, Emberjaw and Sandtusk camps in Casindora, and the Slagpit on Gidra',
    desc: 'A fur-clad tracker with a heavy crossbow. Sidestep when the bolt glows green, then rush in while the hunter reloads.',
  },
  {
    id: 'orcscout', name: 'Orc Scout', level: 4, temper: 'Mean', style: 'Melee', habitat: 'The spiked camp in northwest Brookside, west of Oakhollow, and the war camps of Redmaw and Skarn on Gidra',
    desc: 'A tusked scout in hide and fur. They keep to their camp and the ground around it, and they swing a notched blade.',
  },
  {
    id: 'orcwarrior', name: 'Orc Warrior', level: 6, temper: 'Brutal', style: 'Melee', habitat: 'The orc camps: northwest Brookside, and Ashfang, Emberjaw and Sandtusk in Casindora, and Redmaw and Skarn on Gidra',
    desc: 'The biggest orc in the camp, in a horned iron helm, spiked pauldrons and a breastplate scored with red claw marks. He hefts a great axe in both hands, brings it right up over his head and down in one heavy chop that knocks hunters back. He is slow to swing, so step out of the marked line.',
  },
  {
    id: 'orcwarlock', name: 'Orc Warlock', level: 6, temper: 'Cunning', style: 'Ranged', habitat: 'The orc camps: northwest Brookside, and Ashfang, Emberjaw and Sandtusk in Casindora, and Redmaw and Skarn on Gidra',
    desc: 'A hooded orc in a violet robe, beast skulls on his shoulders and a ram-skull staff burning with fel fire. He keeps behind the scouts, gathers green fire in his free hand and throws it. The bolt flies where you stood when he let it go, so a step to the side or a roll dodges it.',
  },
  {
    id: 'darksycledragon', name: 'Darksycle Dragon', level: 7, temper: 'Calculating', style: 'Ranged', habitat: 'The cave in Southford, south of Oakhollow',
    desc: 'A graphite-scaled dragon with violet wings, a blue crystal crest and a glowing chest core. It hovers out of reach and hurls spinning crescents, then follows up with a homing gloom orb. Every so often it beats its wings and climbs high for about four seconds, raining crescents, gloom and crystal strikes from the air before diving at your position. Melee cannot reach it up there, so dodge the marked circles and use ranged attacks. Hit its wind-up hard to stagger it.',
  },
  {
    id: 'grandiose', name: 'Grandiose', level: 320, temper: 'Imperious', style: 'Ranged', habitat: 'The Drowned Grotto, under Mirrormere: take the rune gate by the waterfall lake on world tile 53',
    desc: 'The water dragon of the deep. A long teal body plated in tide scale, small wing fins rippling down both flanks and a crown of great nacre spikes along his back. He never leaves the water: he rises out of the pool at the end of the grotto, spits jets of brine, calls geysers up under your feet and sends a wall of water down the trail. Below half health the whole grotto floods with his anger and the waves come twice as fast. Melee only reaches him when he surfaces to bite, so bring a bow or a staff, and keep to the middle of the trail.',
  },
  {
    id: 'volcanum', name: 'Volcanum', level: 300, temper: 'Sovereign', style: 'Ranged', habitat: 'The Volcano Den, deep inside Cinderfall: take the rune gate on the south shoulder of the cone, world tile 13',
    desc: 'The dragon of the volcanic wasteland. Obsidian plate, lava down the chest and the wing bones, purple membranes and a mouth that pours liquid fire. Holy knights and demon knights alike keep their keeps and will not hunt the mountain while he is awake. He waits on the shoulder above the old climb, rakes with pale claws, sweeps his tail, and breathes a stream of lava you have to step out of. Below half health the mountain wakes: the breath runs longer and he climbs to rain fire before he dives. A heavy hit during a claw or tail wind-up can stagger him. The breath, once it starts, does not.',
  },
  {
    id: 'giantsnowwolf', name: 'Giant Snow Wolf', level: 150, temper: 'Savage', style: 'Pack Hunter', habitat: 'The long ice cave of the Frozen Throne: take the monster gate at the top of Rimefang Mesa',
    desc: 'A wolf the size of a horse, white as the cave it guards, with slate-blue on its back, ice grown through its mane and eyes that burn ice-blue. They den in packs in the hollows of the cave and the first to see you howls the rest in. They circle, bite and fall back, and flank anyone who turns to face one. They do not leave the cave.',
  },
  {
    id: 'yetiking', name: 'Ravenous Snow Yeti King', level: 300, temper: 'Sovereign', style: 'Brawler', habitat: 'The Frozen Throne, a giant ice cave reached through the monster gate at the top of Rimefang Mesa',
    desc: 'The largest of the Snow Yetis and the one they serve. He wears a crown of ice and swings a giant frozen axe. He rakes, breathes frost, leaps and slams the ground, and hurls ice; when he roars the roof of his cave shakes loose and icicles fall on everyone below. Below half health he is hungrier still. Very rarely, he drops his axe.',
  },
  {
    id: 'tuskbeetle', name: 'Tusk Beetle', level: 160, temper: 'Stubborn', style: 'Charger', habitat: 'The burrow of the Ironhide Hollow, under the dunes south of the Oasis: take the monster gate on the sand there; others root about in Glimmercap Hollows on Gidra',
    desc: 'A beetle the size of an ox in wine-dark lacquer rimmed with gold: two long horns that arch over a forked one, two ivory tusks under its jaw, and ruby compound eyes. They nest in the wide hollows of the burrow that leads to Varkarn. They gore from under with the tusks, hook sideways with one of them, or throw their wing cases open and ram with their wings roaring. They do not leave the burrow.',
  },
  {
    id: 'varkarn', name: 'Varkarn the Unbreakable', level: 340, temper: 'Immovable', style: 'Juggernaut', habitat: 'The Ironhide Hollow, a fallen vault under the dunes south of the Oasis, reached through the monster gate on the sand there',
    desc: 'The Living Fortress, the Chitin Colossus: a Primordial on six legs, part mammoth and part beetle-lord, fused in a living crystal vein. Five maroon chitin plates edged in old gold, horn spikes down its back, amber growing between them, ivory tusks, ruby compound eyes and shaggy fur under the armour. It gores with its tusks, whips its armoured trunk all the way round, lowers its head and charges the length of the vault, and rears up to bring the whole hollow down in a quake. Leave it alone for a few breaths and its plates regrow. Below half health it is enraged and barely pauses between attacks. It drops no whole gear, only the parts its gear is forged from.',
  },
  {
    id: 'gloamhound', name: 'Gloamhound', level: 170, temper: 'Ravenous', style: 'Pack Hunter', habitat: 'The passage grave of the Antlered Barrow, under Wyndmere Moor in the north-east of the Falenstine Marches: take the monster gate on the moor there; others run on Heatherclaw Moor on Gidra',
    desc: 'A great running hound, buried with its master and still up: black hide drawn tight over bare bone, a skull for a face, and green fire burning in its ribs, its eyes and the end of its tail. It wears what it was buried in, a bronze collar with a grave lantern under the throat and the chain it has since broken, and a rag of its master\'s pall. They lie up in packs in the wide hollows of the barrow. The first to see a hunter throws its head back and howls, and the whole pack comes. They crouch and pounce, bite and wrench, and crack the broken chain like a whip. They do not leave the barrow.',
  },
  {
    id: 'morrowgaunt', name: 'Morrowgaunt, the Barrow Stag', level: 360, temper: 'Mournful', style: 'Juggernaut', habitat: 'The Antlered Barrow, a burial chamber under Wyndmere Moor in the north-east of the Falenstine Marches, reached through the monster gate on the moor',
    desc: 'A colossal undead stag with a bare skull for a head, its peat-black hide torn from its flanks so that its ribs stand open on the grave-green spirit fire inside. Its great palmed antlers are grown over with moss and hung with bronze grave lanterns and funeral shrouds, a candle burning at every point. It wears the king\'s bronze torc and sun disc at its breast and his rotted pall over its quarters, a hunter\'s spear still stands in its back, its bone legs are wrapped in grave linen down to cracked bronze hooves, and mist pours off it as it walks. It sweeps its antlers across the ground, rears and stamps a ring of grave-fire out across the floor, charges the length of its chamber leaving ghost stags in its wake, tolls its lanterns to pull grasping hands of fire up out of the earth ahead of it, and bellows hard enough to throw a hunter off their feet. Below half health the fire in its ribs flares and its antlers catch light. It gives up its bones, antler, hide and fire; very rarely its Gravelight scythe or its Barrowlight Ring.',
    lore: 'When the first kings of the Marches were laid under Wyndmere Moor, one was buried with the white stag he had hunted all his life, so that it could carry him on into the dark. The stag was walled in alive at his feet. The king went to dust; the stag did not. Something in the moor kept it, and over the centuries the barrow-folk hung their dead\'s lanterns and shrouds on its antlers to light the way down, until its crown was a cemetery of its own. The shepherds of the Marches call it Morrowgaunt, because it walks on the morrow of every burial, and leave the moor to it after dark. Its hounds are the dogs that were buried with the barrow\'s other dead, and they still come when it bells.',
  },
  {
    id: 'shellscuttler', name: 'Shellscuttler', level: 180, temper: 'Skittish', style: 'Skirmisher', habitat: 'The tide tunnel of the Sunken Belfry, in a sea cave under Wreckers Strand on the east coast of Casindora: take the monster gate on the strand south of Gullhaven',
    desc: 'A hermit crab as big as a mastiff, crimson and bone white, with amber eyes on stalks that look two ways at once. It lives in whatever the sea brought down: a ship\'s stern lantern still burning, a diver\'s copper helmet, a wine jar with an octopus painted on it. They stand in packs in the grottos along the tunnel to the drowned church and come at a hunter sideways, eyes front. Close in, one snaps with its great crusher, rears and claps both claws together, or ducks into its shell and shoots out of it claws first. Struck, it flinches into its shell. They do not leave the cave.',
  },
  {
    id: 'bellwarden', name: 'Bellwarden, the Drowned Belfry', level: 380, temper: 'Brooding', style: 'Juggernaut', habitat: 'The Sunken Belfry, a drowned church in a sea cave under Wreckers Strand, reached through the monster gate on the strand south of Gullhaven',
    desc: 'A hermit crab the size of a chapel that has taken a sunken stone bell tower for its shell: barnacle-crusted masonry, arched windows glowing sea-green, a verdigris bronze bell swinging in its open belfry, kelp and fishing nets hanging off it and anchors and chains tangled about it. Coral-red and bone-white armoured legs, one huge crusher claw and one long cutting claw, stalked eyes, starfish and gull feathers stuck on. It scuttles sideways and lunges without warning. It slams down the crusher, sweeps the cutter all the way round, tolls the bell so rings of sound race across the floor and throw everyone back, rides a tidal surge the length of the nave and spits brine and barnacles down a wide band. Below half health its windows blaze, the bell tolls between its attacks and geysers burst from the flooded floor. It gives up the parts its gear is forged from, and very rarely its own cutting claw or the little bell it wears.',
  },
  {
    id: 'thornling', name: 'Thornling', level: 180, temper: 'Swarming', style: 'Skirmisher', habitat: 'The root tunnel of the Briarheart Hollow, under the Oldroot Forest in western Casindora: take the monster gate at the foot of the great elm there',
    desc: 'A crawler of living bramble with the face of a mantis: a cage of red-thorned briar canes on six legs, a glowing seed at its heart and a rose in bloom on its back, crimson, blush or dusk. They nest in packs along the root tunnel down to the Briar Queen, folded up so still that they pass for rose bushes, and when one sees a hunter the whole pack wakes. Up close they snap with their thorn mandibles, or rear up and bring both scythes down; a few lengths off the rose clenches shut and bursts open in a fan of thorns. They do not leave the hollow.',
  },
  {
    id: 'velthra', name: 'Velthra, the Briar Queen', level: 380, temper: 'Imperious', style: 'Duelist', habitat: 'The Briarheart Hollow, a vault of living roots under the Oldroot Forest in western Casindora, reached through the monster gate at the foot of the great elm',
    desc: 'The Queen of the Old Wood: a towering mantis grown from elm and bramble, lapped in dark bark and moss, her forearms two great scythes of blackthorn and her head crowned in blood-red roses. The seeds of her brood glow amber through the woven canes of her belly, and under the veined leaves on her back are folded two fans of petals with a great eye on each, which she throws open at whoever comes near. She slashes in a flurry, lunges to impale, drives a line of thorns up through the ground, breathes a cloud of choking pollen that slows you, and leaps across her throne room to crash down where you stand. Below half health she blooms in fury: every bud on her opens red as blood, thorns burst from the ground all around her and she barely pauses between attacks. Very rarely she drops her scythe, or the bloom from her crown.',
  },
  {
    id: 'stormfledgling', name: 'Stormfledgling', level: 190, temper: 'Squabbling', style: 'Skirmisher', habitat: 'The chalk galleries of the Thunderhold Aerie, under Thunderhold Shelf in the northern peaks of Casindora: take the monster gate on the shelf above the highland road',
    desc: 'A half-grown gryphon chick as big as a calf: scruffy grey down, a white bib, gold legs too big for it and pin feathers coming through that spark with static. They roost in packs on the nest ledges of the chalk galleries, and when one sees a hunter the whole roost wakes screeching. Up close they hop in to peck and rake; a few lengths off they beat their stubby wings in a gust that knocks you back; further off they shake loose a spark of static and fling it. They do not leave the aerie.',
  },
  {
    id: 'skyrend', name: 'Skyrend, the Tempest Gryphon', level: 400, temper: 'Proud', style: 'Juggernaut', habitat: 'The Thunderhold Aerie, a storm-wracked eyrie in the chalk cliffs under Thunderhold Shelf in the northern peaks of Casindora, reached through the monster gate on the open down beside the lightning-split oak',
    desc: 'A colossal storm gryphon, eagle before and lion behind: slate-blue and white plumage, a mane of storm-cloud feathers, gold talons and a great hooked gold beak, and a crest of copper lightning-rod quills that glow white-hot before it strikes. Lightning crawls along its pinions. It rakes with its talons and lashes its tail, crouches and dives onto you from across its nest, buffets a gale from its wings that throws you off your feet, calls lightning down on marked circles of ground, and claps its wings over its back in a thunderclap that rings all round it. Below half health the storm wraps it: stray lightning falls round you, it rears and brings the sky down on two rings of ground about itself, and it barely pauses between attacks. Very rarely it drops a glaive of its own pinion, or the storm eye from its skull.',
    lore: 'The shepherds of Highreach say there was always weather on the downs before there were people to name it, and that the weather had a shape. When the Marches were young the storm came down the same way every autumn, along the chalk scarp, and every autumn the lightning struck the same high place on the cliffs, until the old smiths drove copper rods into the chalk there to give it somewhere to go. The storm took the rods for its own. Something built a nest among them out of torn oaks and the bones of the herds it carried off, and in time it hatched: a gryphon with the storm in its feathers and the smiths\' copper growing from its crown. The downsfolk call it Skyrend, because the sky tears open when it flies. Its fledglings squabble in the chalk below the eyrie; no one has ever seen it raise more than one brood, and no one knows how old it is.',
  },
  {
    id: 'bogling', name: 'Bogling', level: 200, temper: 'Lurking', style: 'Skirmisher', habitat: 'The reed beds along the boardwalks of the Drowned Fen, under Quagmire Hollow in south-west Casindora: take the monster gate among the reeds there',
    desc: 'A squat newt-thing of mud and reed the size of a hound, with a wide toad mouth, webbed claws and two antennae ending in glowing lantern-lures. They lie half sunk in the reeds along the boardwalks down to the Mire Hydra, waving their lures in the dark, and when one sees a hunter the whole pack wakes. Up close they bite and throw their weight down in a slam that knocks you back; a few lengths off they rear and spit a gob of bog mud that slows you. They do not leave the fen.',
  },
  {
    id: 'quagmaw', name: 'Quagmaw, the Mire Hydra', level: 420, temper: 'Ravenous', style: 'Juggernaut', habitat: 'The Drowned Fen, a sunken peat cavern under the salt marsh of Quagmire Hollow in south-west Casindora, reached through the monster gate among the reeds and mire pools there',
    desc: 'A three-headed hydra of peat, reed and moss-slick hide, as long as a barn and half sunk in her mire. One neck ends in a snapping gator maw, one in a bulging-eyed toad mouth that spits, one in a lantern-jawed eel head lit with marsh-gas light; her back is barnacled with drowned lanterns and broken eel-traps and sprouts grave reeds, and will-o\'-wisp gas vents glowing from the gills along her flanks. Her heads bite one after another down a line, the toad lobs toxic bog onto marked pools that linger and slow, her necks sweep all the way round, she sinks into the mire and erupts under you, and the eel breathes a cone of marsh gas that slows. Below half health a severed head regrows, all three strike together and her gill vents catch fire, so the whole arena burns when she rages. Very rarely she drops the gator head\'s own jaw, or a drowned lantern that will not go out.',
    lore: 'Quagmire Hollow was farmland once, before the sea came over the dyke in the winter of the long storm and never went back. The farms drowned, then the village, then the chapel and its graveyard, and the peat closed over all of it. The marsh folk say something was down there already, older than the dyke, older than the farms: a water-worm that the first settlers had paid in lanterns, setting one adrift on the mere every midwinter so it would keep to the deep water. When the flood came the lanterns stopped, and the worm came up through the drowned graveyard looking for them. It ate the reeds and the eel-traps, the lanterns and the coffins and the bog-oaks they were buried under, and grew a head for every mouthful it could not swallow. Cut one off and the peat grows it back. The lanterns it ate still burn inside it, and when it breathes their light leaks out through its gills as marsh gas, so the fishers on the salt marsh still see will-o\'-wisps on the water on still nights and row the long way round. The Boglings are said to be what is left of the drowned villagers\' dogs and cats and children\'s newts, grown in the mud around her and waving her own stolen light to bring her food.',
  },
  {
    id: 'strawling', name: 'Strawling', level: 210, temper: 'Watchful', style: 'Skirmisher', habitat: 'The threshing floors of the Last Sheaf, under the burned tithe barn in the eastern meadows in eastern Casindora: take the monster gate in the barn doorway',
    desc: 'A man-high scarecrow of straw and twine in a farmer\'s cast-off coat, with a stitched sackcloth face and two bone buttons for eyes. They stand in packs on the threshing floors along the way down to the Wicker Harvester, arms out as if nailed to a post, and when one turns its head the whole pack comes down off its stakes. Close in they rake with sickle hands; a few lengths off they tear a burning wisp from their own chests and hurl it. They do not leave the Last Sheaf.',
  },
  {
    id: 'grimthresh', name: 'Grimthresh, the Wicker Harvester', level: 440, temper: 'Implacable', style: 'Juggernaut', habitat: 'The Last Sheaf, a harvest hall dug under the burned tithe barn in the far eastern meadows of Casindora, reached through the monster gate in the barn doorway',
    desc: 'A colossus of woven wicker and straw in a farmer\'s long coat and hat gone to rags, its ribcage a hollow wicker cage with a fire roaring inside it and its head a carved gourd with flame for eyes. Crows nest in its shoulders and hat, sickles and pitchfork tines bristle from its arms, and it carries a great rusted scythe. It reaps all the way round itself, brings the scythe down over its hat in a line that splits the floor, threshes the ground with a burning flail chained to its wrist, sends its crows diving down a lane, hurls a blazing bale and makes roots of grain erupt from the ground in a ring that snares you. Below half health its fire roars up, embers rain over the hall and it reaps faster and faster. Very rarely it drops its scythe, or the lantern from its heart.',
    lore: 'Every harvest in the eastern meadows used to end the same way. The last sheaf of the last field was never threshed: the reapers wove it into a figure, dressed it in an old coat and hat, and carried it to the tithe barn, where it stood watch over the grain through the winter. Each year a new one was woven on the old one\'s bones. Nobody remembers who first set a coal inside the cage of its chest to keep the cold off the barn, or who first left it a scythe. One autumn the rains never stopped, the harvest rotted in the fields, and the reapers did not come to weave the sheaf. The figure in the barn waited a season, and then it went out to bring the harvest in itself. The tithe barn burned that night. The farmers say it is still reaping under the ashes, and that the Strawlings are every year\'s sheaf it ever wore, still standing guard.',
  },
  {
    id: 'snowyeti', name: 'Ravenous Snow Yeti', level: 9, temper: 'Ravenous', style: 'Brawler', habitat: 'The flat-topped mountain of Rimecrown, high in the Arctic north, and Prism Reach on Gidra',
    desc: 'A hulking beast of ice-crystal fur with glowing blue eyes and a mouth full of fangs. It rakes in a fast double swipe, exhales a cone of frost that slows you, leaps and slams the ground so ice spikes burst up around you, and hurls boulders of ice from range. Below half health it bellows and goes into a feeding frenzy, chaining attacks with barely a breath between them. Roll out of the marked ground and strike during its recovery.',
  },
  {
    id: 'demonknight', name: 'Demon Knight', level: 11, temper: 'Merciless', style: 'Brawler', habitat: 'The obsidian fortress on tile 14, in the volcanic wasteland',
    desc: 'A towering knight in jagged black plate, crowned with spikes, red-eyed and wreathed in smoke. It cleaves with a serrated greatsword, charges behind a spiked shield and drives its blade into the ground to send a line of hellfire. It drops no parts, only whole pieces of its own gear, and rarely.',
    lore: KNIGHT_LORE.demonknight,
  },
  {
    id: 'lesserdemon', name: 'Lesser Demon', level: 12, temper: 'Vicious', style: 'Raker', habitat: 'The ash slopes of Cinderfall, west of Hellspire, and Cinderdeep in Casindora, and Ashcourt and the Anvil Causeway on Gidra',
    desc: 'A starved, long-armed demon with red skin stretched over its ribs and burnt to soot at the hands and shins, ridged horns swept back over its skull, one of them broken, burning yellow eyes and two long fangs that hang past its chin. It goes bent over on hocked legs, a barbed tail carried behind it, and its arms end in black claws at its knees. An iron shackle is locked on each wrist, and a length of broken chain drags behind each one, so you hear it before you see it. When it sees you it throws its arms wide and shrieks, then comes on at a run, bent right down. In reach it rakes one hand down across you, tears across with both, one behind the other, or swings its chain round its head and brings that down. Step out of the marked ground as the hand goes up and hit it while it recovers.',
  },
  {
    id: 'greaterdemon', name: 'Greater Demon', level: 160, temper: 'Wrathful', style: 'Smiter', habitat: 'The Ashen Caldera and Cinderdeep, in the volcanic north of Casindora, and Ashcourt on Gidra',
    desc: 'Half as tall again as a Lesser Demon and many times as heavy: a hunched hulk with deep blood-red skin, half of it grown over with black rock that glows in the cracks, and a split down its breast with the fire showing through. Great ringed horns curve up over a brow so heavy you see little but the burning eyes under it, long fangs hang past its chin, and there is a brass ring in its nose. The stumps of its wings are still on its back. It stands on cloven hooves and swings a tail with a knot of rock on the end. Hot runes burn on the shackles at its wrists, and a thick chain drags from each. When it sees you it throws its arms wide and bellows, then walks you down, claws open. In reach it swings both arms up over its head, chains and all, and brings them down together so the ground cracks; it sweeps the chain on either wrist round at the length of its arm; or it lifts a hoof and stamps. It is slow to straighten up afterwards, and that is when to strike.',
  },
  {
    id: 'holyknight', name: 'Holy Knight', level: 11, temper: 'Righteous', style: 'Brawler', habitat: 'The white castle on tile 23, in the volcanic wasteland',
    desc: 'A giant knight in white and gold plate with glowing blue crosses and a ragged gold-trimmed cape. It smashes the ground with a rune-lit stone war hammer and calls pillars of holy light down on wherever you stand. It drops no parts, only whole pieces of its own gear, and rarely.',
    lore: KNIGHT_LORE.holyknight,
  },
  {
    id: 'holythroneguard', name: 'Holy Knight Throneguard', level: 34, temper: 'Righteous', style: 'Melee', habitat: 'The Throne of Dawnspire, the halls inside the white castle on tile 23, reached by the monster gate in its courtyard',
    desc: 'A Holy Knight of the inner guard: white plate cut like feathers and edged with gold, a sun on the breast and another on the blue cape, and a tall crest of blue horsehair. The glaive has a sun burning in its blade, and it blazes as a blow gathers. Throneguards stand in ranks down each hall and hold it together. They bring the glaive round from far behind the shoulder, run a hunter through with its point, or heave it over and down. The ward out of a hall stays shut while any of its company stand.',
    lore: 'The knights on the walls are chosen for their arms. The Throneguard are chosen for having been offered something once, and having said no.',
  },
  {
    id: 'holylightbearer', name: 'Holy Knight Lightbearer', level: 36, temper: 'Patient', style: 'Ranged', habitat: 'The back of each hall of the Throne of Dawnspire',
    desc: 'A priest among the knights, in ivory robes and a mantle of white feathers. In the hood is a mask of gold with light in its eyes, a halo turns behind it, and a sun burns inside the rings of the staff. Lightbearers stand behind the Throneguard and will not close: they mark a line down the floor, give the staff the small light they carry in their other hand, and when the sun has swollen they level it and send a bolt along the line. A step off the line and it goes past.',
  },
  {
    id: 'dawnmarshal', name: 'Ser Aurelion, the Dawn Marshal', level: 55, temper: 'Steadfast', style: 'Melee', habitat: 'The Chapel of Oaths, the last hall before the Dawn Throne in Dawnspire',
    desc: 'The Juggernaut\'s marshal, an old man with a white beard, gilded from helm to heel: a crown of gold lilies on his open helm, a lion with a mane of rays on either shoulder, and a blue cape down to his heels with the stars on it. In his fist is the Daystar, a staff with a burning star hung in a ring of blue and gold. He brings it down from over his head, up from the floor or round him, and the star takes in light before every blow. Ser Aurelion holds the chapel with his company, and the last ward stays shut while any of them stand.',
    lore: 'Every knight of Dawnspire swears in front of him, and he has never once raised his voice while they do it. He keeps the Daystar lit himself. It is said that it was already lit when it was given to him, and that nobody can say who gave it.',
  },
  {
    id: 'holyjuggernaut', name: 'The Holy Juggernaut', level: 80, temper: 'Unyielding', style: 'Breaker', habitat: 'The Dawn Throne, at the far end of the Throne of Dawnspire inside the white castle on tile 23',
    desc: 'The leader of the Holy Knights, nearly twice their size: a walking castle of white marble plate edged in gold, a bastion on either shoulder with a blue-roofed spire behind it, a rose window burning blue in his chest, a second one ringed with the rays of the sun behind his helm, and three banners down his back. He carries Dawnbreaker, a maul carved like a cathedral. He brings it down in front of him, sweeps it across, lowers his shoulder and runs the length of the hall, and calls pillars of light down on whoever stands far off. When he drives the maul into the floor holy fire runs out in a ring. Hurt, he calls the dawn down in lines across the hall.',
    lore: 'Nobody living has seen his face, and the knights will tell you, if you ask politely, that they have not either. They say he has sat down on the throne only twice since the war began, and that both times the sun was late.',
  },
  {
    id: 'demonthroneguard', name: 'Demon Knight Throneguard', level: 40, temper: 'Merciless', style: 'Melee', habitat: 'The Throne of Hellspire, the halls inside the obsidian fortress on tile 14, reached by the monster gate in its courtyard',
    desc: 'A Demon Knight of the inner guard, a head taller than the knights on the walls: black iron plate beaten into a bull, with great ringed horns, a ring through the nose and hooves shod in iron. A furnace burns behind the ribs of his breastplate. A bull\'s skull is bolted to his shield, and a horned skull is burnt into his blood-red cape. His cleaver is sawn along the back and its edge glows. He hews right across, rips upward from the floor, or drops the shield aside and tosses his horns, and the furnace roars before every blow. Throneguards stand in ranks down each hall and hold it together. The ward out of a hall stays shut while any of its company stand.',
    lore: 'A Demon Knight who breaks and runs is sent to the walls. One who does not is sent inside, and is not seen on the walls again.',
  },
  {
    id: 'demonhellcaster', name: 'Demon Knight Hellcaster', level: 42, temper: 'Cruel', style: 'Ranged', habitat: 'The back of each hall of the Throne of Hellspire',
    desc: 'The priest of the furnaces, in blood-red robes that smoulder along their hems. A goat\'s skull looks out of the cowl with fire in it, two horns have grown up through the cloth, and a coal of hellfire turns over a hand gone red hot. Hellcasters stand behind the Throneguard and will not close: they mark a line down the floor, lift the coal until the fire on the staff has gone over into it, and hurl it. A step off the line and it goes past. Kill one and there is nobody in the robes.',
  },
  {
    id: 'hellmarshal', name: 'Malgrath, the Hell Marshal', level: 62, temper: 'Furious', style: 'Melee', habitat: 'The War Forge, the last hall before the Shadow Throne in Hellspire',
    desc: 'The Shadow King\'s marshal, a head taller than his knights: a ram\'s horns, a crown of iron with hellfire standing in it, a demon\'s skull biting into either shoulder, and plate that has split over the fire and been stapled shut. Under the crown is a mask of pale iron in the likeness of a man. He fights with a waved sword in one hand and in the other the Fang, a demon\'s own horn that he wears at his belt until somebody comes for him, and he butts as a ram does. Malgrath holds the forge with his company, and the last ward stays shut while any of them stand.',
    lore: 'Malgrath broke the horn off the last demon that would not kneel, and has worn it since so that the others remember. He was a man, once. He had his own face beaten out in iron while he still knew it. He has never knelt either, and it is said that he will not when it ends.',
  },
  {
    id: 'shadowking', name: 'The Shadow King', level: 95, temper: 'Unfathomable', style: 'Duelist', habitat: 'The Shadow Throne, at the far end of the Throne of Hellspire inside the obsidian fortress on tile 14',
    desc: 'The leader of the Demon Knights, nearly twice their size: black armour with nothing inside it but violet light and the dark, which goes slowly round where his waist should be. Wings of iron feathers stand on his shoulders, a crown of nine spikes hangs behind his masked helm like a black sun, and his cloak comes apart into smoke. He carries Duskreaver, a greatsword split down its length by a rift. He cuts across his front, brings the blade down in a line, goes into his own shadow and comes up out of another, and sends hands of shadow up under whoever stands far off. A ring of dread runs out from him, and right beside him is safe. Hurt, he puts the lights out.',
    lore: 'Hellspire had a king before him, and the throne still has the marks. The Demon Knights do not say that he took it. They say the old king was sitting there one evening, and that when the lamps were brought in it was someone else. He wears the old king\'s crown on a chain at his hip, and now and then he puts his hand on it.',
  },
  {
    id: 'keepwarden', name: 'Keep Warden', level: 12, temper: 'Unending', style: 'Brawler', habitat: 'The Endless Field between Hellspire and Dawnspire',
    desc: 'A knight in mixed black and white plate that fights the eternal war from the dirt between the two keeps. It borrows the Demon Knight\'s hellfire and the Holy Knight\'s smite, and it hits harder than the posted guards. Fair at its level. Not kind.',
    lore: KNIGHT_LORE.keepwarden,
  },
  {
    id: 'tiger', name: 'Bengal Tiger', level: 6, temper: 'Stalking', style: 'Pouncer', habitat: 'The jungle oasis, west of Brookside, and the Jade Pillars and Sunmane on Gidra',
    desc: 'An orange and black striped cat with white paws and yellow eyes. It creeps low through the undergrowth, then pounces from a distance and rakes with both paws. If you roll away it lunges again. Hit it during its crouch to knock it off the pounce.',
  },
  {
    id: 'raptor', name: 'Battle Raptor', level: 6, temper: 'Savage', style: 'Pack Hunter', habitat: 'The jungle oasis, west of Brookside, and the Jade Pillars, Sunmane and the Coral Coil on Gidra',
    desc: 'A scarred, olive-scaled raptor with a ridge of grey spikes and an orange eye. It hunts in packs, snaps with a mouthful of teeth and leaps with its sickle claws. One alone is a fight and three is a problem.',
  },
  {
    id: 'trex', name: 'Tyrant Rex', level: 200, temper: 'Insatiable', style: 'Apex Predator', habitat: 'Roams from the Lagoon through the Sunken jungle to Pirate Shore, and the south of Sunmane on Gidra',
    desc: 'A colossal olive-green rex striped in dark red, with one blazing amber eye and a jaw full of cream fangs. It walks the jungle from the Lagoon down to Pirate Shore and eats anything in its way: raptors, tigers, pirates and hunters alike. It roars, bites, stomps, sweeps with its tail and charges. Watch the ground for its tells.',
  },
  {
    id: 'sickleraptor', name: 'Sickleclaw Raptor', level: 55, temper: 'Cunning', style: 'Pack Hunter', habitat: 'The gorge that winds down into the Primeval Basin, through the monster gate beside the Tyrant Rex\'s ground in the Southmead jungle of Noreldin',
    desc: 'A feathered raptor as tall as a hunter at the hip, russet barred in black with a cream throat and a crest of teal feathers it raises when it has seen you. One toe on each foot carries a sickle claw held clear of the ground. They nest on the ledges of the gorge and hunt it in packs: one shows itself and screams while the others come round the side. They pounce from a distance, rake with both feet and dart away before the answer lands. They do not leave the Primeval Basin.',
    lore: 'The Tyrant Rex keeps the jungle above, and nothing that fears him goes near the sinkhole at the edge of his ground. The Sickleclaws do not fear him; they are too quick, and they have somewhere to go that he cannot follow. They nest in the gorge because the River King\'s leavings wash up there: fish heads the size of carts, and whatever else came down to the water to drink. In return they keep the way down. Hunters who have fought them say the pack never once looked back toward the basin, as if what lay there needed no watching.',
  },
  {
    id: 'sobekar', name: 'Sobekar, the River King', level: 120, temper: 'Territorial', style: 'Ambusher', habitat: 'The Primeval Basin, a flooded sinkhole at the foot of a gorge, reached by the monster gate beside the Tyrant Rex\'s ground in the Southmead jungle of Noreldin',
    desc: 'A giant spinosaurus, eighteen strides from snout to tail: a long crocodile snout full of conical teeth, a hooked black claw as long as a sword on each thumb, a sail of skin stretched over spines taller than a hunter down the whole of his back, and a deep paddle of a tail. His hide is river slate banded in black; the sail flushes orange to blood red, barred dark blue, with pale eyespots. He lies in the water with only the sail showing and comes out of it all at once. He snaps, hooks with his thumb claws, sweeps the shallows with his tail, rolls like a crocodile with whatever he has caught, and throws the river itself in a wave. Wounded past half, the sail lights like a furnace and he does all of it faster. Very rarely he leaves behind a shield, a dagger, a bow or a quiver made of himself.',
    lore: 'There was a river here before there was a jungle, and Sobekar was already old in it. When the ground fell in and the river went under the earth he went down with it, and the basin at the bottom of the sinkhole is all that is left of that water: warm, amber-lit, and his. The raptors came later and learned to live on what he leaves. The Tyrant Rex walks the jungle above and has never once come down the gorge. The guild found the gate beside the Rex\'s ground and thought it led to another of his haunts. It does not. It leads to the only thing in Noreldin that the Rex walks around.',
  },
  {
    id: 'pirate', name: 'Pirate', level: 5, temper: 'Greedy', style: 'Melee', habitat: 'The shipyard docks and the jungle gate on the western coast, and Blackwake and the Coral Coil on Gidra',
    desc: 'A cutthroat in a navy coat, tricorn hat and red bandana. It swings a curved cutlass and lunges when you are out of reach.',
  },
  {
    id: 'sandworm', name: 'Sand Spine Worm', level: 125, temper: 'Ravenous', style: 'Burrowing Ambusher', habitat: 'The desert oasis south of Southford, tiles 74, 75, 84 and 85, and the Bonewhite Strand on Gidra',
    desc: 'A colossal ringed worm of mottled tan hide banded in dark brown, its whole head a maw: five hooked jaws that flare open on a red ribbed throat, rings of inward-raking fangs and a fat tongue. Curved horn-tusks sprout from iron-grey sockets along its body. It hunts under the sand with only its horn tips showing, then bursts up beneath you. Reared, it slams its maw down in a line, spins its horns in a wide circle and blasts scouring sand; from below it drives a chain of sand geysers at you. Watch the ground tremble.',
  },
  {
    id: 'oasiscroc', name: 'Oasis Crocodile', level: 80, temper: 'Vicious', style: 'Ambush Predator', habitat: 'The waterline of the Oasis pool south of Southford, and the warm pools of Gidra',
    desc: 'A long olive crocodile tiled in square scales and blotched brown, with a double crest of plates down its back and a jaw full of pale teeth. Ten of them haunt the Oasis: they bask on the bank, glide through the shallows and patrol the waterline for prey, and never stray far from the water. Up close it bites; from a few lengths away it bursts forward in a lunge; step beside or behind it and the tail lashes round. Watch for the amber glow before each strike.',
  },
  {
    id: 'timberwolf', name: 'Timberfang Wolf', level: 8, temper: 'Cunning', style: 'Pack Hunter', habitat: 'The Northern Forest: Darkbough, Mossmere, Rimewood, Pinestrand, Elmshade and Coldridge, and Emberleaf Wood and the moors of Gidra',
    desc: 'A grey timber wolf with a charcoal saddle, a shaggy ruff and amber eyes. Packs of three or four den in the Northern Forest, led by a larger alpha. The first to see you howls and the rest come running. They ring you and work round behind you, then take turns darting in to bite and falling back. A bite from behind or beside lands harder, so keep turning to face them, and hit one during its crouch to knock it off the lunge.',
  },
  {
    id: 'grizzly', name: 'Grizzly Bear', level: 10, temper: 'Furious', style: 'Man-eater', habitat: 'The deep woods: Darkbough, Mossmere, Rimewood, Pinestrand, Elmshade and Elderwood, and the forests of Casindora and Gidra',
    desc: 'A huge brown bear with a hump of muscle over its shoulders, silver-tipped fur down its back, a tan muzzle and claws as long as a man\'s fingers. It hunts alone and it has eaten hunters before. The moment it sees you it roars and comes on at a gallop, faster than it looks. In reach it rears up on its hind legs, taller than you are, and brings its whole weight down behind one paw: the paw it raises is the one that falls. Step out from under it while it is up, and strike while it gets its breath back.',
  },
  {
    id: 'scorpion', name: 'Desert Scorpion', level: 6, temper: 'Wary', style: 'Skirmisher', habitat: 'The dunes around the oasis south of Southford, and the Bonewhite Strand on Gidra',
    desc: 'A gold-brown scorpion with eight legs, two heavy claws and a tail curled over its back. It scuttles sideways, snaps with the claws up close, and brings the sting down when you step back.',
  },
  {
    id: 'cursedpirate', name: 'Cursed Pirate', level: 7, temper: 'Vengeful', style: 'Melee', habitat: 'Deep in the jungle oasis, west of Brookside, and the Drowned Mast on Gidra',
    desc: 'A skeleton in a rotted tricorn, red bandana and navy coat, still gripping a bloody cutlass. It hits harder than a living pirate and does not stay down for long.',
  },
  {
    id: 'corsair', name: 'Blacktide Corsair', level: 60, temper: 'Ruthless', style: 'Melee', habitat: 'Blacktide Cove, the sea cave under Blacktide Rock, reached by the monster gate in the cave mouth on the Shellbeach coast',
    desc: 'One of the Pirate King\'s own crew: a seasoned cutthroat in a black coat with a blood-red sash and crimson breeches, quicker and far harder to put down than the pirates on the shore above. Corsairs hold the three caves on the way down to the wreck, and they fight in twos and threes.',
  },
  {
    id: 'gunner', name: 'Blacktide Gunner', level: 62, temper: 'Cold', style: 'Ranged', habitat: 'The caves of Blacktide Cove and the foot of the gangway to the Sovereign Tide',
    desc: 'A pirate in a powder-grey coat and a mustard sash, with a flintlock pistol in the left hand. Gunners stand at the back of each cave behind the corsairs and will not close: they level the pistol down a marked line and fire. A step off the line and the ball goes past; stand still and it does not.',
  },
  {
    id: 'firstmate', name: 'First Mate Ironjaw', level: 95, temper: 'Brutal', style: 'Melee', habitat: 'The foot of the gangway to the Sovereign Tide, in the grotto of Blacktide Cove',
    desc: 'Half as tall again as a deckhand and twice as broad, in a sea-blue greatcoat with a white sash, open on a breastplate of boiled hide: a jaw of gun iron with teeth filed along it, half his face burnt, three plates of spiked iron on his sword shoulder and a black cutlass sawn down the back to go through cable. He brings it down in both hands, sweeps it flat, or puts his chin down and charges behind the spikes. He stands in the shallows at the foot of the gangway with a gunner at each shoulder, and the ward across the gangway holds while the three of them do.',
    lore: 'A cannon burst beside him the night the Sovereign Tide struck, and the ship\'s smith hammered him a new jaw out of the breech. He has not spoken since, and has not needed to: the crew can tell what he wants from which way he is pointing the cutlass.',
  },
  {
    id: 'drownedpirate', name: 'Drowned Deckhand', level: 70, temper: 'Vengeful', style: 'Melee', habitat: 'The flooded grotto of Blacktide Cove, around the wreck of the Sovereign Tide',
    desc: 'A common sailor drowned with the Sovereign Tide, down to his bones: a rotten striped jersey, a knitted cap, kelp for hair and beard, coral growing on one shoulder, a cold blue light where his eyes were and another in the green lantern at his belt. He swings the ship\'s small anchor in both hands, down out of the air or right round him, and the chain follows it. These hands never left her: they stand watch on the black sand around the wreck and hit like the tide coming in.',
  },
  {
    id: 'pirateking', name: 'Captain Blacktide, the Pirate King', level: 140, temper: 'Tyrannical', style: 'Duelist', habitat: 'The deck of the Sovereign Tide, wrecked in the grotto at the far end of Blacktide Cove under Blacktide Rock',
    desc: 'A head and a half taller than any of his crew, in a crimson greatcoat heavy with gold: a gold crown beaten round the hat he will not take off, a tall red plume, a great black beard in two braids with slow matches smouldering in the hair, coral growing over one gold epaulette, a tattered black cape with his crowned skull on it, a cutlass as long as a hunter with the tide running in the steel, and a brass blunderbuss laid back on his other shoulder. He holds the deck of his wrecked flagship and does not leave it. He cleaves, whirls the cutlass in a full circle on one heel, levels the blunderbuss down a long line, crosses the deck behind the point in a single boarding lunge, and fires at the sky to have a ring of powder touched off around him that is safe only close in. Wounded past half, the black tide rises: everything comes faster, and he drives the cutlass into the deck to call a wave across it.',
    lore: 'Every pirate on the shore above pays a share to a captain none of them has seen in years. The Sovereign Tide went onto the rocks in a storm with half the gold of the southern sea in her hold, and the cave took her in whole. Blacktide went down with her and came up again, and has sat on her deck ever since with his crew around him, the living ones in the tunnels and the drowned ones in the shallows. The guild found the gate on the beach by following the pirates who carry his share down.',
  },
  {
    id: 'darkelfblade', name: 'Sunless Blade', level: 68, temper: 'Disdainful', style: 'Melee', habitat: 'The Sunless Court, under the sea off Vinecrest, reached by the monster gate at the foot of the Drowned Stair in the bay at Vinecrest\'s north-west corner',
    desc: 'A duelist of the Court\'s guard: ash-grey skin, white hair bound in silver to the hips, eyes that burn violet, a silver crescent on the brow, a coat of midnight silk over laced black armour, half a cape and a long pale sabre. The free hand rests at the mouth of the scabbard. Sunless Blades are quicker than the corsairs of Blacktide Cove: they draw across from the side, thrust at the end of one long step, or cut straight down with both hands. They hold the three halls on the way to the throne, four and five to a hall.',
  },
  {
    id: 'darkelfhexer', name: 'Sunless Hexer', level: 70, temper: 'Cold', style: 'Ranged', habitat: 'The back of each hall of the Sunless Court',
    desc: 'A dark elf in plum robes to the ground under a deep hood, a veil below the eyes, raven feathers on the shoulders and a talon of silver on every finger. The moon\'s changes are worked down the front of the robe, a black sun turns behind the hood, and a knot of shadow floats over the open left hand; there is no blade at all. Hexers stand behind the Blades and will not close: they mark a line on the floor, draw the knot out between both palms and push it down the line. A step off it and it goes past.',
  },
  {
    id: 'shadowguard', name: 'Vael, the Shadowguard', level: 105, temper: 'Unyielding', style: 'Melee', habitat: 'The Hall of Veils, the last hall before the throne of the Sunless Court',
    desc: 'The captain of the Prince\'s guard, half as tall again as the Blades and in black plate from crown to toe, edged in dull silver. The helm has no face to it but a mask with a violet light behind the eyes, silver blades laid back from the brow, and a plume from there to the shoulder blades; three spikes stand on the sword shoulder, and a cape with the black sun on it hangs to the ankles. The sabre is as long as a man and takes both hands: it stands upright before Vael until someone comes near, and then it comes down from over the helm, or right round from behind. Vael stands in the middle of the Hall of Veils with four Blades and two Hexers, and the last veil holds while any of them do.',
    lore: 'Vael has stood between the Prince and every door for longer than the Court has been under the sea. The Blades say the captain has not sat down since the day the wards went up, and none of them has ever been seen to check.',
  },
  {
    id: 'darkprince', name: 'Prince Noctyr, the Dark Prince', level: 160, temper: 'Imperious', style: 'Duelist', habitat: 'The Sunless Throne, at the far end of the Sunless Court under the sea off Vinecrest',
    desc: 'A head and a half taller than his guard, in black velvet and night-glass edged with old silver: skin paler than the rest of his court, white hair loose to the waist, a crown whose silver spines stand out like rays from the black sun on the brow, blades of glass laid back from either shoulder, and a cape to his heels lined in violet. In one hand is a long sabre of the same black glass whose edge burns; over the other, palm up, a small black sun turns in a ring of fire. That sun goes where he sends it: down the line for the lance, up over the hall for the eclipse, down through the sabre into the floor when night falls. He holds the ring before his throne and does not leave it. He rends in front of him, sweeps a crescent right round him, throws a lance of shadow down a long line, steps through the dark the length of the hall, and calls an eclipse round himself that is safe only close in. Wounded past half, the sun goes out: everything comes faster and night falls on the ring round him.',
    lore: 'The dark elves of Noreldin went under the sea rather than live under the sun, and took their court with them: the wards that part the water at Vinecrest are the same ones that hold the roof of it up. Noctyr was a prince when they went down and has been one ever since, because his father has not been seen and nobody at court will say the other word. The guild found the stair when the fishing boats off Vinecrest began to report a hole in the sea.',
  },
  {
    id: 'darkdwarfaxe', name: 'Blackrock Ironbreaker', level: 72, temper: 'Grim', style: 'Melee', habitat: 'The Blackrock Delve, under the south face of Mount Durnhal, reached by the monster gate at the Sundered Door beside the King\'s Road just below Durnhal Hold',
    desc: 'A dark dwarf of the Delve\'s garrison: ash-grey skin, a beard black as coal clasped with live embers, one horn left on the helm, blued plate and a broad axe still red from the forge. On the left shoulder sits a plate as big as a shield, with a mountain split by fire on it. Ironbreakers stand as high as a hunter\'s chest and hit like someone twice the size. They hew across from behind the plate, bring the axe straight down with both hands, or charge with the plate in front. They hold the three halls on the way to the throne.',
  },
  {
    id: 'darkdwarfbolt', name: 'Blackrock Arbalest', level: 74, temper: 'Patient', style: 'Ranged', habitat: 'The back of each hall of the Blackrock Delve',
    desc: 'A dark dwarf in a soot-black cowl and a quilted coat, a disc of slagglass over his good eye, with a tall shield on his back and a crossbow of black iron as broad as he is. Arbalests stand behind the Ironbreakers and will not close: they mark a line down the floor, take their time, and put an iron bolt along it, from the shoulder or squatting behind the bow. A step off the line and it goes past. Then he has to wind the bow up again with the crank on its side, and that is the moment to reach him.',
  },
  {
    id: 'slagmaster', name: 'Gorrim, the Slagmaster', level: 115, temper: 'Furious', style: 'Melee', habitat: 'The Underforge, the last hall before the throne of the Blackrock Delve',
    desc: 'The master of the King\'s forges, half as big again as his smiths: a horned iron mask with fire behind the slit, three red braids bound in hot rings, a right arm cast in iron, a crucible of live slag on his back and an axe with two heads, both glowing. He brings it down with both hands or throws it across him at the end of the iron arm, and the slag leaps out of the pot behind him. Gorrim stands among the anvils of the Underforge with his garrison, and the last iron gate stays down while any of them stand.',
    lore: 'Gorrim made the three gates of the Delve and the hammer the King carries. He is said to have quenched the hammer in the Slag Pit and to have gone in after it when it slipped. The mask and the arm are what he made afterwards.',
  },
  {
    id: 'blackrockking', name: 'Black Rock, the Dark Dwarf King', level: 180, temper: 'Implacable', style: 'Breaker', habitat: 'The Black Throne, at the far end of the Blackrock Delve under Mount Durnhal',
    desc: 'Twice the size of his garrison, in black plate chased with gold and cracked with fire: a crown like a range of mountains with a heartcoal under every peak, white moustaches down over a beard of five braids of coal, crags of living rock on his shoulders, a blood-dark mantle, and on his right shoulder a block of the mountain on a haft, which he carries as if it weighed nothing. He holds the floor before his throne. He brings the hammer down in front of him with both hands, sweeps it across, and charges the length of the hall behind his shoulder; he tears a block out of the floor and throws it, and sends the hammer itself round the hall and catches it. When he stamps, the quake goes out in a ring. Hurt, he drives the spike of it into the floor and splits it in three lines of fire.',
    lore: 'The dark dwarfs were Durnhal\'s own, once. They dug south under the mountain after a vein the old kings had forbidden, found fire at the bottom of it, and did not come back up. The Hold walled the way behind them and called it the Sundered Door. Black Rock is the name the Hold gives their King: it is what the miners said they had struck, the day the wall came down from the other side.',
  },
  {
    id: 'cyclopsbrute', name: 'One-Eyed Brute', level: 82, temper: 'Brutish', style: 'Melee', habitat: "The Titan's Fold, the caves under Oneye Mesa on the dunes of Casindora, reached by the monster gate on the west side of the cyclops camp there, and Stonefist on the moors of Gidra",
    desc: 'A cyclops of the King\'s herd, twice a hunter\'s height and four times the weight: a sun-browned mountain of shoulders and belly on short bowed legs, a bear\'s skin over one shoulder with the head still on it, a kilt of nine stitched skins, a hunter\'s helmet swinging at his hip, and one amber eye under a brow like a lintel. It finds you before his head turns, and it narrows when he means it. His club was a tree last year and still puts out a leaf. He draws it right round behind him and brings it across, or takes it in both hands, leans back and drops it on whatever is there. Hurt him and he claps his fist over the eye: it is the only one he has. They hold the three caves on the way to the King.',
  },
  {
    id: 'cyclopshurler', name: 'One-Eyed Hurler', level: 84, temper: 'Patient', style: 'Ranged', habitat: "The back of each cave of the Titan's Fold, and Stonefist on the moors of Gidra",
    desc: 'A leaner cyclops, pale as the dunes, bent under a creel of boulders with the next one already in his right hand. That arm is half as thick again as the other, bound to the elbow and painted with a red whorl; the red hand on his chest is his own. He stands behind the Brutes and will not close: one eye judges a throw very well, so he marks a line down the floor, winds himself up, and puts the stone along it over his head or flat from behind his knee. A step off the line and it goes past, and he has to feel over his shoulder for another. Left alone he tosses it and catches it, or turns it about before his eye to see how it will fly.',
  },
  {
    id: 'herdmaster', name: 'Brakk, the Herdmaster', level: 125, temper: 'Furious', style: 'Melee', habitat: "The Larder, the second cave of the Titan's Fold",
    desc: 'The keeper of the King\'s herd, a head taller than his Brutes and as broad again: the skull of the greatest ram he ever had for a helm, its horns curling past his jaw, its fleece down his back with the forelegs knotted on his breast, a grey beard in three plaits, and a crook cut from a whole ash with an iron hook on it and two bells. He walks by it, setting it down at every other step. In the pouch at his hip is this spring\'s lamb, which ducks when he fights. Brakk lets the crook run out through his fists and brings the iron down over his head, or lays it out level and sweeps it round; and what the hook has hold of, he hauls in. The stone on the way out of the Larder stays shut while he or any of his cave stand.',
    lore: 'Brakk counts the herd every night by touch, as the King\'s herdsmen always have. The count has been short since the giants came under the mesa, and nobody in the Fold will say aloud where the rest went.',
  },
  {
    id: 'stoneseer', name: 'Mogra, the Stone-Seer', level: 130, temper: 'Cold', style: 'Ranged', habitat: "The Rockery, the last cave before the King's Hearth in the Titan's Fold",
    desc: 'The King\'s seer, older than his crown and going back to rock: stones stand in a ring out of her bent back as they stand on a hill, there is moss on her shoulders and a crown of five stones on her head. Her own eye is white and all but blind. She sees by the boulder that floats over her left palm, with an eye cut in it that burns, turns and shuts, and by three knucklebones that go round it; she walks bent over a staff with a standing stone in the head of it. Mogra does not close. She marks a line and pushes the stone down it from her palm, or lifts it over her head and brings it down with her staff, and then holds her hand out over the floor until the floor gives her another. The stone on the way out of the Rockery stays shut while she or any of her cave stand.',
    lore: 'A Stone-Seer reads what will happen in how a thrown knucklebone lands. Mogra threw for Urgoth the night he took the mesa\'s caves, and has not thrown for him since. The camp above says that is because she did not like what she saw.',
  },
  {
    id: 'cyclopsking', name: 'Urgoth, the Cyclops King', level: 200, temper: 'Ravenous', style: 'Breaker', habitat: "The King's Hearth, at the far end of the Titan's Fold under Oneye Mesa",
    desc: 'Twice the height of his own giants, and most of it belly, with a second eye painted round the navel in ash. He wears what he has eaten: a crown beaten out of the shields of six companies with their spears still standing in it, more shields down his skirts, an ox\'s skull on one shoulder and a warhorse\'s saddle on the other, an ox hide down his back with the arrows left in, and a haunch at his belt for when he is between meals. His club is a whole oak with a boulder grown into the roots. He brings it down in front of him, sweeps it across, lowers his crown and runs the length of the cave behind the points of it, and tears a block out of the floor and throws it. When he stamps the floor heaves in a ring. Hurt, his eye catches fire; and when he shoves the crown off his brow and shuts it, get out of the line it is about to look along.',
    lore: 'The cyclopes of Oneye Mesa had a king once and ate under him until there was nothing left on the dunes to eat. Old Gorm\'s grandmothers rolled a stone across the cave mouth while he slept and called it done. The stone has been rolled back from inside, and the camp has started losing its goats.',
  },
  {
    id: 'cinderthrall', name: 'Cinder Thrall', level: 92, temper: 'Mindless', style: 'Melee', habitat: 'The Emberdeep, the fire halls under the caldera, reached by the monster gate on the west side of Cindereye Camp on the caldera rim of Casindora',
    desc: 'A slave the mountain took: twice a hunter\'s height, black crust over molten rock, a scorched skull under a hood of it, pipes of basalt standing out of its back and its heart burning behind bare ribs. The iron collar is still on its neck. One fist is a boulder with the shackle set in it; the other arm has run into a blade of black glass. Thralls walk straight at whatever is not burning, cut across it or bring both arms down on it. Left alone one hones the glass, pulls at the collar, or goes out cold and catches again. Killed, it sets where it stands, one hand lifted, and falls to pieces.',
  },
  {
    id: 'embercaster', name: 'Ember Caster', level: 94, temper: 'Patient', style: 'Ranged', habitat: 'The back of each hall of the Emberdeep',
    desc: 'A tall, thin cinderkin in the robe it burned in, the hems still creeping with embers. It has an iron fire basket for a head, and the face is in the fire. Over its left hand floats a ball of that same fire. Casters stand behind the Thralls and will not close: they mark a line down the floor, then sling the ball overarm or press it small between both hands and let it go. A step off the line and it goes past, and they have to reach up between the bars for another. Left alone one feeds the ball, tosses it over its head, or shields its flame when it gutters. Killed, it goes up like paper.',
  },
  {
    id: 'furnacewarden', name: 'Skorr, the Furnace Warden', level: 135, temper: 'Furious', style: 'Melee', habitat: 'The Slag Falls, the second hall of the Emberdeep',
    desc: 'A walking furnace nearly three times a hunter\'s height: a barrel of cooled slag held together by black iron hoops, an anvil on each shoulder with fire standing on it, a grate for a face and a chimney for a crown. The door in his belly rattles on its latch as he comes. His maul is seven columns of basalt strapped to a beam. Skorr brings it over his head with both hands, and the door flies open where it lands, or swings it round at the height of a hunter. Left alone he opens the door to look at his fire, knocks the columns tight with his fist, blows out his flues or stamps. When he is beaten the hoops go one after another. The curtain of fire on the way out of the Slag Falls burns while he or any of his hall stand.',
    lore: 'The cyclops smiths of Cindereye say the Furnace Warden was the first thing the mountain made when it woke, to keep the fire in. He has never been seen to leave the falls.',
  },
  {
    id: 'flamecaller', name: 'Ashara, the Flamecaller', level: 140, temper: 'Exultant', style: 'Ranged', habitat: 'The Brimstone Vault, the last hall before the heart of the mountain in the Emberdeep',
    desc: 'A tall, narrow queen of black glass, robed in hanging ash that burns at every hem. A flame stands on each of the seven blades of her crown, one for every note of her song. She carries a brand with four claws to it, and over her left palm a small white sun turns in its ring. Ashara does not close. She marks a line, then takes the sun up in the claws and slings it, or brings it to her lips and sings it away through the ring; and she has to tip the brand over her palm for another. Left alone she sings with her arms wide, lights the flame that has gone out with a fingertip, or draws a line of fire on the floor. When she dies the seven go out one by one, everything she wears burns away, and what stands there is dark glass, which breaks.',
    lore: 'Ashka the Fire-Watcher says she has heard the Flamecaller singing down the vents on still nights, and that the burning river runs faster when she does.',
  },
  {
    id: 'magmalord', name: 'Kharzul, the Magma Lord', level: 220, temper: 'Implacable', style: 'Breaker', habitat: 'The Heart of the Mountain, at the far end of the Emberdeep under the caldera',
    desc: 'A volcano that got up. His back is the cone of it, with fire standing in the crater and a stream of lava running down; columns of basalt make his arms and stand burning on his shoulders, and lava cooled in ropes hangs from his belt. His heart beats behind three black ribs a side, and he wears a pale stone face, the kind people carve for a god. He holds the floor before his crucible. He brings his maul of spiked obsidian down in front of him, sweeps it across, goes down the hall shoulder first, and tears a ball of molten rock out of the floor and throws it. He drives the butt of the maul into the ground, and fire bursts up in a ring. Hurt, the face splits and hangs open over the burning skull behind it, and he throws his ribs wide and sends three rivers of fire across the hall. Left alone he eats coals out of his own heart, presses his cracks shut, and lays a palm on the floor to listen. When he is beaten he folds up over his knees and is a mountain again, a small one, until the crater goes out.',
    lore: 'The cyclopes of Cindereye have always said the mountain is a person and that it sleeps. The burning river over the north cliffs is its breath. Brontes the Forgemaster says it turned over in its sleep the year the dark dwarfs dug too deep, and that what stands in the heart of it now is the part that woke.',
  },
  {
    id: 'tombjackal', name: 'Tomb Jackal', level: 97, temper: 'Dutiful', style: 'Melee', habitat: 'The Tomb of Riddles under the southern dunes of Casindora, reached by the monster gate between the paws of the Buried Sphinx, south of the Sunwell Oasis',
    desc: 'One of the tomb\'s dead guard, twice a hunter\'s height: a lean body black with resin in a gold collar and a pleated kilt, a jackal\'s mask with a gold ear-ring and eyes like lamps, and whatever was taken out of it in a jar at its belt. A Jackal carries its khopesh of green bronze upright, as if on parade. It walks up, sets its feet, and draws the hook of the blade right back to bring it flat across, or steps in with the point, or chops down with it on one knee.',
    lore: 'They were chosen for the guard while they were alive and thanked the ones who chose them. The masks are not masks any more.',
  },
  {
    id: 'embalmer', name: 'Embalmer', level: 99, temper: 'Patient', style: 'Ranged', habitat: 'The back of each hall of the Tomb of Riddles',
    desc: 'A tomb priest wound in his own bandages: a big gold face with a painted smile, a knot of bronze tools pushed through the linen behind it, a leopard\'s pelt, four jars on a rack on his back, and a slit in his side with a light in it. Gold scarabs live in there and walk about on his chest, and they are all that moves him. Embalmers stand behind the Jackals with a hook on a pole and a censer of black sand and will not close: they mark a line on the floor and send a swarm of the scarabs down it, flung out of the censer or straight out of the hole. A step off the line and it goes past. Left alone one swings the censer for the dead and bows to them, tries the hook up his own nose, lets a scarab walk round his wrist, and knocks the jars together until they stop rattling. Strike him down and the scarabs all leave, and the linen drops with nobody in it.',
    lore: 'They did the work on everyone else in the tomb and then, very carefully, on each other. The last one had to manage by himself, and it shows.',
  },
  {
    id: 'sunvizier', name: 'Horemkhu, the Sun-Vizier', level: 145, temper: 'Serene', style: 'Ranged', habitat: 'The Hall of Scales, the last hall before the Sanctum in the Tomb of Riddles',
    desc: 'Falcon-headed, in a robe of white linen and lapis with a sun disc standing on his brow and gold wings folded down his back, nearly three times a hunter\'s height. In his left hand hangs a scale, with a feather in one pan and a heart in the other. Horemkhu does not hurry: he weighs you first, and the pan goes down. Then he raises a gold staff, marks a line, and a lance of noon light goes down it; or his wings come open, he bows, and it comes from the sun on his brow. Left alone he bobs his head to judge how far off a thing is and turns it upside down to be sure, preens, opens his wings to the light, and eats the heart out of the pan. Another one comes. The door out of the Hall of Scales stays shut while he or any of his watch stand. When he falls he bows for the last time, and the sun drops off his brow and rolls away and goes out.',
    lore: 'He weighed the hearts. There is a feather on one side of his scale and he will tell you, if you ask, that nobody has ever come out lighter than it, and that he has stopped checking.',
  },
  {
    id: 'greatsphinx', name: 'Ankharet, the Great Sphinx', level: 230, temper: 'Curious', style: 'Breaker', habitat: 'The Sanctum of the Question, at the far end of the Tomb of Riddles under the southern dunes',
    desc: 'A lioness the size of a house with a queen\'s face: a gold-and-lapis headcloth, eyes like two small suns, a collar of beaten gold as wide as a cart with a winged scarab hung from it, her name cut on both her haunches, and wings in gold, turquoise and lapis that touch both walls when they open. She lies before her dais as the statue does, asks her question with her head on one side, and drums a gold claw while she waits for the answer. When she nods off, the cobra on her brow does not. She brings a paw down a long way out in front of her, rakes with one and then the other, and springs the length of the hall. Stand off and she looks up into the dark, and down, and an obelisk comes with her eyes. When she is up on her hind legs and the scarab lights, the light is about to go out from under her in a ring. Hurt, she shuts her eyes; do not be in front of her when she opens them. Struck down she lies as she lay before anyone came, and is stone, and then sand.',
    lore: 'The statue on the dunes is a warning, and it is life size. She asks everyone the same thing. The dune people say the question is easy and the trouble is that she has heard every answer.',
  },
  {
    id: 'hellbrute', name: 'Hellmaw Ravager', level: 102, temper: 'Savage', style: 'Melee', habitat: 'The Hellmaw under the ash country of Casindora, reached by the monster gate in the Broken Seal, off the Emberjaw Trail',
    desc: 'A demon twice a hunter\'s height and nearly as wide, all shoulders and hump, with quills that stand up when it hunts and a boss of horn grown across its brow. It has two mouths. The one in its belly is the bigger, a hand\'s breadth of tooth to every tooth of the other, and the fire of the pit burns behind them. It carries an iron leaf off the gate of the Obsidian Works, hinges and all, ground down along one side into a cleaver, and the helmets of the dwarfs who hung it dangle from its belt. A Ravager hews across, chops down with its claws driven into the floor beside the blade, or throws its arms wide and comes at you belly first. Left alone it feeds the belly a helmet, whets the cleaver on its bracer, lets the tongue lick the edge, and slaps the belly when it talks back. When it dies the belly is the last of it to know.',
    lore: 'They were let out first because they were nearest the door. The dwarfs of the Obsidian Works counted eleven before they stopped counting and started running.',
  },
  {
    id: 'hellcaller', name: 'Hellcaller', level: 104, temper: 'Gleeful', style: 'Ranged', habitat: 'The back of each hall of the Hellmaw',
    desc: 'The fool of the pit, on goat\'s legs. It has been out of its skin and come back in two colours of it: a hood, a collar cut in points and a cape, stitched up the seams, and open down the front over bare ribs with a heart alight behind them. Two great horns droop to either side of its grin like the ends of a jester\'s cap, and where that has bells it has heads: a hunter\'s, an orc\'s and a dwarf\'s, helmet and all. The one on the chain in its hand it whispers to. Then it whirls it over its horns and lets go, or bowls it along the floor like a skittle ball; it goes straight down the line marked for it, and a step off that is enough. Before it has done laughing there is another on the hook. Kill it and the heads roll off and go out one by one, and whoever was in them is let go.',
    lore: 'Every skull was somebody. The Callers know all their names and use them, which is how they get them to go so straight.',
  },
  {
    id: 'chainwarden', name: 'Krazhul, the Chain-Warden', level: 150, temper: 'Cruel', style: 'Melee', habitat: 'The Warden\'s Gaol, the last hall before the Pit Throne in the Hellmaw',
    desc: 'The Tyrant\'s gaoler, three times a hunter\'s height, in a coat of keys and shackles, with chains wound round both arms and dragging behind him. He is never off duty: on his left arm he carries a cell, door, bars and the stones it was pulled out of the wall with, and there is somebody in it. His own face is shut in an iron muzzle with a lock on the front as big as a plate, and round his neck hangs a key that glows the same red. Krazhul brings the glaive over his head and straight down, reaches out past you and hauls you in by the hook on the back of it, or lifts the cell and brings it down on you, prisoner and all. Left alone he tries the key in the door of the cell, shakes the cell until it is quiet, prises at the muzzle with the hook, and calls for silence with the butt of the glaive. The jaw on the way out of the Gaol stays shut while he or any of his host stand. He would only have had to hang his head.',
    lore: 'He has a key for every cage in the Hellmaw and one that fits nothing down there. He was wearing that one when the Seal was made, and he has been looking for its lock for nine hundred years.',
  },
  {
    id: 'pittyrant', name: 'Malzagoth, the Pit Tyrant', level: 245, temper: 'Wrathful', style: 'Breaker', habitat: 'The Pit Throne, at the far end of the Hellmaw under the ash country',
    desc: 'A demon lord five times a hunter\'s height: hide the red of a blood moon, a crown of black horns with hellfire burning between them, wings like the sails of a wrecked ship, hooves that crack the floor, and a sword of black iron with fire running down the middle of it. Round his neck he wears the Seal he broke, in five pieces, and the last of it on his belt. It has not given up: as he draws himself up its letters light one after another, and when they are all lit he strikes. He brings the sword down in front of him and sweeps it across. Stand off and he comes down the hall behind his horns, or draws a ball of brimstone out of the air and throws it. When he stamps, hellfire goes out in a ring. Hurt, he breathes, and it covers most of the hall. Left alone he follows the letter on his belt round with a claw until it burns him, shakes out his wings, whets the sword with fire from between his horns, and leans on it and yawns.',
    lore: 'The Broken Seal was whole for nine hundred years. The words on it say who is under it and ask, politely, that nobody dig. Nobody did. He came up from the other side.',
  },
  ...GRAND_PAGES,
  ...GREAT_MONSTERS,
];

/** Core slots make up a set; shield and book are extras worn alongside any set. */
export const CORE_SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
// 'mount' is the hunter's riding mount: a piece like any other, worn in its own slot (see the mount pieces below).
export const ARMOR_SLOTS = [...CORE_SLOTS, 'shield', 'book', 'quiver', 'neck', 'ring', 'cape', 'mount'];
export const SLOT_LABEL = { helm: 'Helm', chest: 'Chest', arms: 'Gloves', legs: 'Legs', boots: 'Boots', shield: 'Shield', book: 'Spell Book', quiver: 'Quiver', neck: 'Necklace', ring: 'Ring', cape: 'Cape', mount: 'Mount', ammo: 'Arrows' };
export const WEAPON_ORDER = ['onesword', 'dagger', 'twosword', 'dual', 'hammer', 'twohammer', 'twoaxe', 'spear', 'staff', 'wand', 'shortbow', 'longbow', 'crossbow', 'scythe'];
export const WEAPON_LABEL = {
  onesword: 'One-Hand Sword', dagger: 'Dagger', twosword: 'Two-Hand Sword', dual: 'Dual Swords', hammer: 'One-Handed Hammer', twohammer: 'Two-Handed Hammer', twoaxe: 'Two-Handed Axe', spear: 'Spear', staff: 'War Staff', wand: 'Wand',
  shortbow: 'Short Bow', longbow: 'Long Bow', crossbow: 'Crossbow', scythe: 'Scythe', pickaxe: 'Pickaxe', hatchet: 'Hatchet',
};
export const TIER_LABEL = { metal: 'Metal', leather: 'Leather', cloth: 'Cloth' };

export const GEAR = [
  {
    id: 'orcblade', type: 'weapon', wtype: 'onesword', name: 'Orc Scout Blade', monster: 'orcscout', held: 'orcblade', found: true,
    desc: 'A notched iron blade on a hide-wrapped grip. Orc scouts carry them point-down. Rough, heavy, and sharp enough.',
    recipe: {},
    item: { id: 'orcblade', icon: 'orcblade', name: 'Orc Scout Blade', kind: 'melee', style: 'swordshield', dmg: 11, reach: 2.4, arc: 2.0, dur: 0.4, hit: 0.16, stam: 8, knock: 4, held: 'orcblade', desc: 'Sword and shield. A notched orc blade.' },
    stats: [['Damage', 11], ['Reach', '2.4'], ['Style', 'Sword & Shield']],
  },
  {
    id: 'budgeblade', type: 'weapon', wtype: 'onesword', name: 'Budgefang Blade', monster: 'budgedragon', held: 'budgeblade',
    desc: 'A sword grown from a single dragon fang, veined with ember-green light. Quick, balanced, and it never dulls.',
    recipe: { budgefang: 3, budgescale: 2, budgeclaw: 1 },
    item: { id: 'budgeblade', icon: 'budgeblade', name: 'Budgefang Blade', kind: 'melee', style: 'swordshield', dmg: 16, reach: 2.5, arc: 2.0, dur: 0.38, hit: 0.16, stam: 9, knock: 5, held: 'budgeblade', desc: 'Sword and shield. Dragon-fang steel.' },
    stats: [['Damage', 16], ['Reach', '2.5'], ['Style', 'Sword & Shield']],
  },
  {
    id: 'budgemaul', type: 'weapon', wtype: 'hammer', name: 'Horn War Hammer', monster: 'budgedragon', held: 'budgemaul',
    desc: 'Scale-banded head, a tusk of budge horn on each side and a spike up front. It hits like a tantrum.',
    recipe: { budgehorn: 2, budgescale: 4, budgehide: 1 },
    item: { id: 'budgemaul', icon: 'budgemaul', name: 'Horn War Hammer', kind: 'melee', style: 'swordshield', dmg: 22, reach: 2.4, arc: 2.0, dur: 0.5, hit: 0.22, stam: 10, knock: 6, held: 'budgemaul', desc: 'One-handed. A scale-banded horn hammer made for shield fighting.' },
    stats: [['Damage', 22], ['Reach', '2.4'], ['Style', 'Sword & Shield']],
  },
  {
    id: 'budgebow', type: 'weapon', wtype: 'longbow', name: 'Wyrmhorn Bow', monster: 'budgedragon', held: 'budgebow',
    desc: 'Horn limbs, a scale-wrapped grip and claw-tipped ends. Arrows leave it faster and hit harder.',
    recipe: { budgehorn: 1, budgehide: 2, budgeclaw: 2 },
    item: { id: 'budgebow', icon: 'budgebow', name: 'Wyrmhorn Bow', kind: 'ranged', style: 'longbow', dmg: 12, dur: 0.46, stam: 7, held: 'budgebow', desc: 'A longbow of horn and hide.' },
    stats: [['Damage', 12], ['Range', 'Long'], ['Style', 'Longbow']],
  },
  {
    id: 'budgehelm', type: 'armor', slot: 'helm', name: 'Budgescale Helm', monster: 'budgedragon', set: 'budgeset', def: 1,
    desc: 'A snarling dragon-skull cap with swept horns and a gilded brow plate.',
    recipe: { budgescale: 3, budgehorn: 1, budgefang: 1 },
  },
  {
    id: 'budgechest', type: 'armor', slot: 'chest', name: 'Budgescale Cuirass', monster: 'budgedragon', set: 'budgeset', def: 3,
    desc: 'Layered green scales over a gold-banded belly plate.',
    recipe: { budgescale: 8, budgehide: 3 },
  },
  {
    id: 'budgearms', type: 'armor', slot: 'arms', name: 'Budgescale Gauntlets', monster: 'budgedragon', set: 'budgeset', def: 1,
    desc: 'Scaled vambraces and a horn-spiked pauldron. The knuckles come with claws.',
    recipe: { budgescale: 4, budgeclaw: 2, budgehide: 1 },
  },
  {
    id: 'budgelegs', type: 'armor', slot: 'legs', name: 'Budgescale Greaves', monster: 'budgedragon', set: 'budgeset', def: 2,
    desc: 'Banded thigh plates with a spiked knee guard.',
    recipe: { budgescale: 5, budgehide: 2 },
  },
  {
    id: 'budgeboots', type: 'armor', slot: 'boots', name: 'Budgescale Boots', monster: 'budgedragon', set: 'budgeset', def: 1,
    desc: 'Clawed toes grip the dirt. They look better than they smell.',
    recipe: { budgescale: 3, budgeclaw: 1, budgehide: 1 },
  },
  {
    id: 'darkscythe', type: 'weapon', wtype: 'scythe', name: 'Darksycle Scythe', monster: 'darksycledragon', held: 'darkscythe',
    desc: 'A horn-blade scythe on a scale-wrapped haft, with a gloom crystal set where the blade meets the shaft. Long reach, wide sweep.',
    recipe: { scythehorn: 3, duskscale: 2, duskclaw: 1 },
    item: { id: 'darkscythe', icon: 'darkscythe', name: 'Darksycle Scythe', kind: 'melee', style: 'twohand', dmg: 34, reach: 2.9, arc: 2.7, dur: 0.56, hit: 0.24, stam: 12, knock: 6, held: 'darkscythe', desc: 'Two-handed. Long reach, wide sweep.' },
    stats: [['Damage', 34], ['Reach', '2.9'], ['Style', 'Two-Handed'], ['Requires', 'Strength 16']],
    reqLevel: 16,
  },
  {
    id: 'darkbow', type: 'weapon', wtype: 'longbow', name: 'Crescent Wingbow', monster: 'darksycledragon', held: 'darkbow',
    desc: 'Bowed from two scythe horns and strung with membrane. It does not shoot arrows. It throws spinning crescents that slice through everything in a line.',
    recipe: { scythehorn: 2, gloommembrane: 2, duskclaw: 1 },
    item: { id: 'darkbow', icon: 'darkbow', name: 'Crescent Wingbow', kind: 'ranged', style: 'longbow', proj: 'crescent', dmg: 28, dur: 0.5, stam: 8, held: 'darkbow', desc: 'A longbow that throws piercing crescents.' },
    stats: [['Damage', 28], ['Shot', 'Piercing'], ['Style', 'Longbow'], ['Requires', 'Strength 16']],
    reqLevel: 16,
  },
  {
    id: 'darkstaff', type: 'weapon', wtype: 'staff', name: 'Gloomcore Staff', monster: 'darksycledragon', held: 'darkstaff',
    desc: 'A staff crowned with a gloom crystal between two sickle blades. It fires dark orbs that curve toward the nearest monster.',
    recipe: { gloomcore: 1, scythehorn: 1, duskscale: 3, gloommembrane: 1 },
    item: { id: 'darkstaff', icon: 'darkstaff', name: 'Gloomcore Staff', kind: 'ranged', style: 'staff', spell: true, proj: 'gloom', dmg: 22, dur: 0.62, stam: 6, held: 'darkstaff', desc: 'A staff. Homing gloom orbs.' },
    stats: [['Damage', 22], ['Shot', 'Homing'], ['Style', 'Staff'], ['Requires', 'Strength 16']],
    reqLevel: 16,
  },
  {
    id: 'darkhelm', type: 'armor', slot: 'helm', name: 'Duskscale Helm', monster: 'darksycledragon', set: 'darksyceset', def: 2,
    desc: 'A sleek dragon-skull helm with two sickle horns sweeping back and a glowing magenta visor.',
    recipe: { duskscale: 3, scythehorn: 2 },
  },
  {
    id: 'darkchest', type: 'armor', slot: 'chest', name: 'Duskscale Cuirass', monster: 'darksycledragon', set: 'darksyceset', def: 6,
    desc: 'Indigo scale plate with a gloom core burning at the sternum and blade fins down the spine.',
    recipe: { duskscale: 8, gloommembrane: 3, gloomcore: 1 },
  },
  {
    id: 'darkarms', type: 'armor', slot: 'arms', name: 'Duskscale Gauntlets', monster: 'darksycledragon', set: 'darksyceset', def: 2,
    desc: 'Rune-lit vambraces under a pauldron that carries a curved scythe blade.',
    recipe: { duskscale: 4, duskclaw: 2, scythehorn: 1 },
  },
  {
    id: 'darklegs', type: 'armor', slot: 'legs', name: 'Duskscale Greaves', monster: 'darksycledragon', set: 'darksyceset', def: 4,
    desc: 'Lean scale greaves with a glowing knee rune and a silver knee blade.',
    recipe: { duskscale: 5, gloommembrane: 2 },
  },
  {
    id: 'darkboots', type: 'armor', slot: 'boots', name: 'Duskscale Boots', monster: 'darksycledragon', set: 'darksyceset', def: 2,
    desc: 'Talon-toed boots with a violet glow line along the sole. They make no sound at all.',
    recipe: { duskscale: 3, duskclaw: 2 },
  },
];

const STYLE_LABEL = { swordshield: 'Sword & Shield', twohand: 'Two-Handed', dual: 'Dual Wield', shortbow: 'Short Bow', longbow: 'Longbow', crossbow: 'Crossbow', staff: 'Staff', wand: 'Wand', tome: 'Spell Book' };

/** Builds a forged weapon entry. `shot` names the projectile for ranged weapons. */
function weapon(id, wtype, name, monster, desc, recipe, it, extra = {}) {
  const ranged = it.kind === 'ranged';
  const third = ranged ? ['Shot', it.shotLabel || 'Arrow'] : ['Reach', it.reach.toFixed(1)];
  const { shotLabel: _shot, ...rest } = it;
  // A dagger is held like a sword (shield or empty off hand) but its sheet reads as what it is.
  const stats = [['Damage', it.dmg], third, ['Style', wtype === 'dagger' ? 'One-Handed' : STYLE_LABEL[it.style]]];
  if (extra.reqLevel) stats.push(['Requires', `Strength ${extra.reqLevel}`]);
  if (extra.reqSmith) stats.push(['Smithing', extra.reqSmith]);
  return {
    id, type: 'weapon', wtype, name, monster, held: id, desc, recipe,
    item: { id, icon: id, name, held: id, ...rest, desc: rest.blurb },
    stats,
    ...extra,
  };
}

const M = (style, dmg, reach, arc, dur, hit, stam, knock, blurb) => ({ kind: 'melee', style, dmg, reach, arc, dur, hit, stam, knock, blurb });
const R = (style, dmg, dur, stam, blurb, extra = {}) => ({ kind: 'ranged', style, dmg, dur, stam, blurb, ...extra });

GEAR.push(
  weapon('budgegreatsword', 'twosword', 'Fangreaver Greatsword', 'budgedragon', 'A broadsword of fused dragon fang with a serrated back edge, tusked crossguard and an ember vein down the fuller.', { budgefang: 4, budgehorn: 1, budgescale: 3, budgehide: 1 }, M('twohand', 20, 2.8, 2.5, 0.62, 0.28, 14, 8, 'Two-handed. Heavy fang steel.')),
  weapon('budgedual', 'dual', 'Twin Fangs', 'budgedragon', 'A matched pair of curved fang blades with scale-wrapped grips. Fast, wicked, and never apart.', { budgefang: 4, budgeclaw: 2, budgescale: 2 }, M('dual', 9, 2.2, 1.8, 0.28, 0.12, 6, 3, 'Dual swords. Rapid fang strikes.')),
  weapon('budgespear', 'spear', 'Horncollar Spear', 'budgedragon', 'A fang spearhead above a horn collar and a hide-wrapped shaft. Nothing out-reaches it.', { budgefang: 2, budgehorn: 1, budgescale: 2, budgehide: 2 }, M('twohand', 15, 3.3, 1.0, 0.46, 0.2, 10, 4, 'Two-handed. Long, narrow thrust.')),
  weapon('budgestaff', 'staff', 'Emberhorn War Staff', 'budgedragon', 'Two swept horns cradle a glowing ember orb on a scale-banded staff. It spits fire in a straight line.', { budgehorn: 2, budgehide: 2, budgescale: 2, budgemembrane: 1 }, R('staff', 11, 0.6, 6, 'A war staff. Fires embers.', { spell: true, proj: 'ember', shotLabel: 'Ember' })),
  weapon('budgewand', 'wand', 'Fangtip Wand', 'budgedragon', 'A slim wand carved from a budge fang with a living ember caught in the tip. Quick to cast.', { budgefang: 1, budgehorn: 1, budgemembrane: 1 }, R('wand', 8, 0.34, 4, 'A wand. Rapid embers.', { spell: true, proj: 'ember', shotLabel: 'Ember' })),
  weapon('budgeshortbow', 'shortbow', 'Scalebound Shortbow', 'budgedragon', 'A compact hide-and-claw bow made for fast, close shooting.', { budgehide: 2, budgefang: 1, budgeclaw: 1 }, R('shortbow', 9, 0.34, 5, 'A short bow. Quick draws.')),
  weapon('budgecrossbow', 'crossbow', 'Hornlock Crossbow', 'budgedragon', 'A scale-plated stock, a horn prod and a claw trigger. It lands a bolt like a thrown anvil.', { budgehorn: 1, budgescale: 3, budgehide: 2, budgeclaw: 1 }, R('crossbow', 14, 0.66, 8, 'A crossbow. Slow and heavy.')),

  weapon('darksword', 'onesword', 'Duskblade Saber', 'darksycledragon', 'A swept saber of scythe horn with a violet rune burning along the spine and wing-shaped guards.', { scythehorn: 2, duskscale: 2, duskclaw: 1 }, M('swordshield', 32, 2.6, 2.1, 0.36, 0.15, 9, 5, 'Sword and shield. Curved dusk steel.'), { reqLevel: 16 }),
  weapon('darkgreatsword', 'twosword', 'Gloomreaver Greatsword', 'darksycledragon', 'A sickle-curved greatsword with a glowing notch where the blade begins to bend.', { scythehorn: 4, duskscale: 3, gloommembrane: 1 }, M('twohand', 48, 3.0, 2.6, 0.6, 0.27, 14, 8, 'Two-handed. A curved greatsword of dusk.'), { reqLevel: 18 }),
  weapon('darkdual', 'dual', 'Twin Crescents', 'darksycledragon', 'Two hooked crescent blades that sing as they cut. Their edges drink the light.', { scythehorn: 3, duskscale: 1, duskclaw: 2 }, M('dual', 22, 2.3, 1.9, 0.27, 0.11, 6, 3, 'Dual swords. Hooked crescent blades.'), { reqLevel: 16 }),
  weapon('darkhammer', 'hammer', 'Duskbreaker War Hammer', 'darksycledragon', 'A compact dusk-scale hammer with twin blade-spikes and a humming gloom core, balanced for one-handed strikes.', { scythehorn: 1, duskscale: 5, gloomcore: 1 }, M('swordshield', 42, 2.5, 2.0, 0.52, 0.23, 11, 7, 'One-handed. Gloom core balance for hammer and shield.'), { reqLevel: 20 }),
  weapon('darkspear', 'spear', 'Scytheleaf Spear', 'darksycledragon', 'A double-bladed horn head with a trailing membrane pennant. It strikes before the target sees it.', { scythehorn: 2, duskscale: 2, gloommembrane: 1, duskclaw: 1 }, M('twohand', 36, 3.5, 1.0, 0.44, 0.19, 10, 4, 'Two-handed. Longest reach of any blade.'), { reqLevel: 16 }),
  weapon('darkwand', 'wand', 'Gloomshard Wand', 'darksycledragon', 'A scale-wrapped grip holding a shard of gloom core that spits violet orbs.', { gloomcore: 1, duskclaw: 1, gloommembrane: 1 }, R('wand', 18, 0.32, 4, 'A wand. Rapid gloom orbs.', { spell: true, proj: 'orb', shotLabel: 'Orb' }), { reqLevel: 16 }),
  weapon('darkshortbow', 'shortbow', 'Crescent Shortbow', 'darksycledragon', 'A compact horn bow that throws small piercing crescents in quick succession.', { gloommembrane: 2, duskclaw: 1, duskscale: 1 }, R('shortbow', 20, 0.36, 5, 'A short bow. Piercing crescents.', { proj: 'crescent', shotLabel: 'Piercing' }), { reqLevel: 16 }),
  weapon('darkcrossbow', 'crossbow', 'Gloomlock Crossbow', 'darksycledragon', 'Blade-tipped prod arms, a dusk-scale stock and a rune that lights the bolt as it leaves.', { scythehorn: 1, duskscale: 3, gloommembrane: 2, duskclaw: 1 }, R('crossbow', 32, 0.64, 8, 'A crossbow. Rune-lit bolts.'), { reqLevel: 16 }),

  weapon('yetisword', 'onesword', 'Frostfang Saber', 'snowyeti', 'A curved saber of yeti fang, rimed white along the spine, with a claw-hooked guard and a fur-wrapped grip.', { yetifang: 3, rimefur: 2, glacierclaw: 1 }, M('swordshield', 19, 2.6, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. Frostbitten fang steel.')),
  weapon('yetigreatsword', 'twosword', 'Glacierfall Greatsword', 'snowyeti', 'A slab of blue ice-steel with a serrated fang edge and a pair of claw quillons. It leaves a trail of frost.', { yetifang: 4, frostshard: 2, rimefur: 3, yetihide: 1 }, M('twohand', 27, 3.0, 2.6, 0.6, 0.27, 14, 9, 'Two-handed. A glacier of a blade.')),
  weapon('yetidual', 'dual', 'Twin Icefangs', 'snowyeti', 'Two hooked fang blades crusted with frost. Each swing sheds a spray of ice crystals.', { yetifang: 3, glacierclaw: 2, rimefur: 1 }, M('dual', 12, 2.3, 1.9, 0.27, 0.11, 6, 4, 'Dual swords. Hooked icefang blades.')),
  weapon('yetihammer', 'hammer', 'Avalanche War Hammer', 'snowyeti', 'A dense glacier-shard hammer wrapped in rime fur, with frost spikes and a caged frostheart, balanced for one-handed combat.', { frostshard: 3, rimefur: 5, frostheart: 1 }, M('swordshield', 30, 2.5, 2.0, 0.52, 0.23, 11, 7, 'One-handed. Frost-weighted hammer and shield.')),
  weapon('yetispear', 'spear', 'Icicle Lance', 'snowyeti', 'A long frost-shard head with fang barbs and a tuft of rime fur at the collar.', { frostshard: 2, yetifang: 1, rimefur: 2, yetihide: 1 }, M('twohand', 20, 3.5, 1.0, 0.44, 0.19, 10, 5, 'Two-handed. Long, cold reach.')),
  weapon('yetistaff', 'staff', 'Frostheart War Staff', 'snowyeti', 'Claws cradle a frostheart crystal ringed by floating ice shards. It fires chilling bolts that slow what they hit.', { frostheart: 1, frostshard: 2, rimefur: 3, glacierclaw: 1 }, R('staff', 12, 0.6, 6, 'A war staff. Chilling frost bolts.', { spell: true, proj: 'frost', shotLabel: 'Frost' })),
  weapon('yetiwand', 'wand', 'Rimeshard Wand', 'snowyeti', 'A fur-wrapped grip holding a shard of frost that spits ice bolts.', { frostshard: 2, glacierclaw: 1, rimefur: 1 }, R('wand', 10, 0.32, 4, 'A wand. Rapid frost bolts.', { spell: true, proj: 'frost', shotLabel: 'Frost' })),
  weapon('yetishortbow', 'shortbow', 'Hoarfrost Shortbow', 'snowyeti', 'A compact claw-and-hide bow strung with frozen sinew. It throws small shards of ice.', { yetihide: 2, glacierclaw: 1, frostshard: 1 }, R('shortbow', 11, 0.36, 5, 'A short bow. Quick ice shards.', { proj: 'icicle', shotLabel: 'Icicle' })),
  weapon('yetilongbow', 'longbow', 'Glacierhorn Longbow', 'snowyeti', 'Two great claws lashed to a hide-wrapped grip, strung with frozen sinew. Its shafts are frost shards and they hit like hail.', { frostshard: 2, yetihide: 2, glacierclaw: 1 }, R('longbow', 15, 0.5, 8, 'A longbow. Icicles that chill.', { proj: 'icicle', shotLabel: 'Icicle' })),
  weapon('yeticrossbow', 'crossbow', 'Rimelock Crossbow', 'snowyeti', 'A fur-stocked crossbow with claw prod arms. Each bolt is a frost shard that bursts on impact.', { frostshard: 1, rimefur: 3, yetihide: 2, glacierclaw: 1 }, R('crossbow', 18, 0.64, 8, 'A crossbow. Frost-shard bolts.')),
  weapon('yetiscythe', 'scythe', 'Whiteout Scythe', 'snowyeti', 'A great ice-claw blade on a fur-bound haft, with a frostheart-blue glow where the blade meets the shaft. It sweeps wide.', { frostshard: 3, rimefur: 2, glacierclaw: 1 }, M('twohand', 21, 2.9, 2.7, 0.56, 0.24, 12, 7, 'Two-handed. Long reach, wide sweep.')),
);

const VOLC = 'volcanum';
GEAR.push(
  weapon('volcsword', 'onesword', 'Hearthsaber', VOLC, 'An obsidian saber with a lava fuller and a horn guard the colour of cooling magma.', { spirehorn: 2, cinderscale: 2, obsidianclaw: 1 }, M('swordshield', 52, 2.6, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. Obsidian with a lava edge.'), { reqLevel: 42 }),
  weapon('volcgreatsword', 'twosword', 'Volcanum\'s Greatsword', VOLC, 'A slab of cinder scale and spire horn. The fuller runs with liquid lava.', { spirehorn: 4, cinderscale: 4, lavavein: 1, hearthcore: 1 }, M('twohand', 78, 3.0, 2.6, 0.6, 0.27, 14, 10, 'Two-handed. The mountain, forged into a blade.'), { reqLevel: 48 }),
  weapon('volcdual', 'dual', 'Twin Embers', VOLC, 'Two hooked talon blades. Each edge weeps a thread of lava.', { spirehorn: 3, cinderscale: 2, obsidianclaw: 2 }, M('dual', 36, 2.3, 1.9, 0.27, 0.11, 6, 4, 'Dual swords. Hooked obsidian blades.'), { reqLevel: 42 }),
  weapon('volchammer', 'hammer', 'Caldera War Hammer', VOLC, 'A compact cinder-scale head frames a blazing hearth core, with molten seams and a counterweighted haft for a one-handed swing.', { cinderscale: 6, lavavein: 2, hearthcore: 1 }, M('swordshield', 70, 2.5, 2.0, 0.54, 0.24, 12, 9, 'One-handed. Hearth-core impact with shield-ready balance.'), { reqLevel: 48 }),
  weapon('volcspear', 'spear', 'Spire Lance', VOLC, 'A spire horn head on a lava-veined shaft. It reaches across a moat.', { spirehorn: 2, cinderscale: 2, lavavein: 1, obsidianclaw: 1 }, M('twohand', 58, 3.5, 1.0, 0.44, 0.19, 10, 5, 'Two-handed. Long, burning reach.'), { reqLevel: 42 }),
  weapon('volcscythe', 'scythe', 'Ashfall Scythe', VOLC, 'A great talon blade on a horn haft, with lava where the blade meets the shaft.', { obsidianclaw: 3, spirehorn: 2, ashmembrane: 1, lavavein: 1 }, M('twohand', 56, 2.9, 2.7, 0.56, 0.24, 12, 8, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 44 }),
  weapon('volcstaff', 'staff', 'Hearthcore Staff', VOLC, 'Horns cradle a hearth core. It throws gobs of liquid lava.', { hearthcore: 1, spirehorn: 2, lavavein: 2, ashmembrane: 1 }, R('staff', 38, 0.62, 6, 'A war staff. Lobbed lava.', { spell: true, proj: 'lavabolt', shotLabel: 'Lava' }), { reqLevel: 42 }),
  weapon('volcwand', 'wand', 'Emberfang Wand', VOLC, 'A talon-thin wand with a drop of lava caught at the tip.', { lavavein: 1, obsidianclaw: 1, ashmembrane: 1 }, R('wand', 26, 0.32, 4, 'A wand. Rapid lava bolts.', { spell: true, proj: 'lavabolt', shotLabel: 'Lava' }), { reqLevel: 40 }),
  weapon('volcshortbow', 'shortbow', 'Cinder Shortbow', VOLC, 'A compact horn bow strung with heated sinew. It throws small bolts of lava.', { ashmembrane: 2, obsidianclaw: 1, cinderscale: 1 }, R('shortbow', 34, 0.36, 5, 'A short bow. Quick lava bolts.', { proj: 'lavabolt', shotLabel: 'Lava' }), { reqLevel: 40 }),
  weapon('volcbow', 'longbow', 'Spire Wingbow', VOLC, 'A long bow of spire horn and ash membrane. The shot falls like a cinder.', { spirehorn: 2, ashmembrane: 2, lavavein: 1, cinderscale: 2 }, R('longbow', 46, 0.5, 8, 'A longbow. Heavy lava bolts.', { proj: 'lavabolt', shotLabel: 'Lava' }), { reqLevel: 44 }),
  weapon('volccrossbow', 'crossbow', 'Magmalock Crossbow', VOLC, 'A cinder-scale stock and horn prods. Each bolt is a lump of lava.', { spirehorn: 1, cinderscale: 4, ashmembrane: 2, lavavein: 1 }, R('crossbow', 54, 0.64, 8, 'A crossbow. Slow, heavy lava.'), { reqLevel: 44 }),
);

// Varkarn the Unbreakable: maroon chitin plate banded in old gold, ivory tusk blades, tan fur, amber vein crystal
// and ruby eye gems. The heaviest forged set; all of it comes from parts, none of it drops whole.
const VARK = 'varkarn';
GEAR.push(
  weapon('varksword', 'onesword', 'Ironhide Tuskblade', VARK, 'A single curved tusk ground to an edge, set in a guard of gold-banded chitin with a ruby eye at the cross and fur bound round the grip.', { varkarntusk: 2, ironhideplate: 2, beetletusk: 1 }, M('swordshield', 60, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A tusk with an edge.'), { reqLevel: 46 }),
  weapon('varkgreatsword', 'twosword', 'Unbreakable Greatsword', VARK, 'A slab of chitin plates lapped like Varkarn\'s flank, every plate edged in gold, with an ivory tusk for a cutting edge, horn spikes down the back and a vein of amber crystal burning in the fuller.', { varkarntusk: 4, ironhideplate: 4, colossusfur: 1, veincrystal: 1 }, M('twohand', 90, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. A fortress wall with an edge.'), { reqLevel: 52 }),
  weapon('varkdual', 'dual', 'Twin Gorers', VARK, 'A matched pair of short hooked tusks in gold-banded chitin hilts. Varkarn gores with two; so do you.', { beetletusk: 3, ironhideplate: 2, varkarntusk: 1 }, M('dual', 42, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. A pair of goring tusks.'), { reqLevel: 46 }),
  weapon('varkhammer', 'hammer', 'Colossus Footfall', VARK, 'A mammoth-beetle skull in miniature: a domed chitin head banded in gold, two tusks curving off the striking face, a ruby eye either side and a ruff of fur at the socket.', { ironhideplate: 6, varkarntusk: 2, veincrystal: 1 }, M('swordshield', 80, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Lands like Varkarn\'s forefoot.'), { reqLevel: 52 }),
  weapon('varkspear', 'spear', 'Goring Pike', VARK, 'A long straight tusk for a point, two shorter tusks curving forward beside it like a charging head, on a haft plated in chitin with gold rings and a fur collar.', { varkarntusk: 3, ironhideplate: 2, colossusfur: 1, beetletusk: 1 }, M('twohand', 67, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The charge, on a pole.'), { reqLevel: 46 }),
  weapon('varkscythe', 'scythe', 'Trunkreaper Scythe', VARK, 'One great tusk sweeps out from a chitin socket ringed in gold, with a row of horn spikes along its back and fur hanging at the collar.', { varkarntusk: 3, ironhideplate: 2, colossusfur: 1, rubyfacet: 1 }, M('twohand', 65, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 48 }),
  weapon('varkstaff', 'staff', 'Veinheart Staff', VARK, 'Four tusks curl up from a gold-banded chitin collar to cage a shard of the living vein. It throws bolts of amber crystal.', { veincrystal: 1, varkarntusk: 2, ironhideplate: 2, colossusfur: 1 }, R('staff', 44, 0.62, 6, 'A war staff. Bolts of living crystal.', { spell: true, proj: 'lavabolt', shotLabel: 'Crystal' }), { reqLevel: 46 }),
  weapon('varkwand', 'wand', 'Tuskpoint Wand', VARK, 'A beetle tusk on a fur-wrapped grip, capped in gold, with a splinter of vein crystal glowing at the tip and a ruby facet in the pommel.', { beetletusk: 1, rubyfacet: 1, colossusfur: 1 }, R('wand', 30, 0.32, 4, 'A wand. Rapid crystal bolts.', { spell: true, proj: 'lavabolt', shotLabel: 'Crystal' }), { reqLevel: 44 }),
  weapon('varkshortbow', 'shortbow', 'Beetlewing Shortbow', VARK, 'Two beetle tusks lashed to a chitin grip with a gold band at each joint and fur at the nocks.', { beetletusk: 2, beetleshell: 2, colossusfur: 1 }, R('shortbow', 40, 0.36, 5, 'A short bow. Quick, heavy shafts.'), { reqLevel: 44 }),
  weapon('varkbow', 'longbow', 'Mammoth Tuskbow', VARK, 'A longbow whose limbs are a pair of Varkarn\'s tusks, sprung from a gold-banded chitin riser with a ruby eye set either side of the grip.', { varkarntusk: 2, ironhideplate: 2, colossusfur: 1, rubyfacet: 1 }, R('longbow', 54, 0.5, 8, 'A longbow. Shafts that hit like a charge.'), { reqLevel: 48 }),
  weapon('varkcrossbow', 'crossbow', 'Carapace Arbalest', VARK, 'A stock plated in gold-banded chitin, tusk prods, a fur cheek pad and a ruby eye over the trigger. It lands a bolt like a tusk.', { varkarntusk: 1, ironhideplate: 4, beetleshell: 2, colossusfur: 1 }, R('crossbow', 62, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 48 }),
);

// Morrowgaunt, the Barrow Stag: old bone and antler blades, peat-black hide grips, cracked barrow bronze, burial
// chain, grey shroud and grave-green fire caught in bronze lanterns. Forged from its parts; only its Gravelight
// scythe and Barrowlight Ring drop whole.
const MORROW = 'morrowgaunt';
GEAR.push(
  weapon('morrowsword', 'onesword', 'Barrowhorn Blade', MORROW, 'A long tine of antler ground to an edge, a channel of grave-fire burning down the flat, in a bronze guard of two short tines with a grave lantern hung from one.', { morrowantler: 2, gravebone: 2, houndfang: 1 }, M('swordshield', 64, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. Antler with an edge.'), { reqLevel: 48 }),
  weapon('morrowgreatsword', 'twosword', 'Gravecrown Greatsword', MORROW, 'A slab of grave bone ribbed like the stag\'s own chest, grave-fire burning between the ribs, tines of antler raking down its back and a shroud hanging from the cross.', { morrowantler: 3, gravebone: 4, peathide: 1, gravelight: 1 }, M('twohand', 95, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. A barrow\'s weight in one swing.'), { reqLevel: 54 }),
  weapon('morrowdual', 'dual', 'Twin Gravefangs', MORROW, 'A matched pair of hooked Gloamhound fangs in bronze-ringed hilts, a twist of burial chain round each pommel.', { houndfang: 3, gravebone: 2, gloamchain: 1 }, M('dual', 45, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. Snap like the pack.'), { reqLevel: 48 }),
  weapon('morrowhammer', 'hammer', 'Barrow Stag Skull', MORROW, 'A stag\'s skull of old bone banded in bronze for a head, antler tines branching off the crown and green fire burning in the socket.', { gravebone: 6, morrowantler: 2, gravelight: 1 }, M('swordshield', 85, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Lands like a falling hoof.'), { reqLevel: 54 }),
  weapon('morrowspear', 'spear', 'Antlered Pike', MORROW, 'A straight tine of antler for a point between two that branch forward like a lowered crown, on a haft bound in burial chain with a grave lantern swinging below the head.', { morrowantler: 3, gravebone: 2, peathide: 1, gloamchain: 1 }, M('twohand', 71, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The charge, on a pole.'), { reqLevel: 48 }),
  weapon('morrowscythe', 'scythe', 'Morrowreaper Scythe', MORROW, 'A great curved beam of antler for a blade, its tines raking back along it, on a chain-bound haft with a lantern at the socket.', { morrowantler: 3, gravebone: 2, shroudcloth: 1, barrowbronze: 1 }, M('twohand', 69, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 50 }),
  weapon('morrowstaff', 'staff', 'Gravelight Staff', MORROW, 'A crown of antler round a great grave lantern, shrouds hanging from the bronze collar. It throws bolts of grave-fire.', { gravelight: 1, morrowantler: 2, gravebone: 2, shroudcloth: 1 }, R('staff', 47, 0.62, 6, 'A war staff. Bolts of grave-fire.', { spell: true, proj: 'gravefire', shotLabel: 'Gravefire' }), { reqLevel: 48 }),
  weapon('morrowwand', 'wand', 'Corpse-candle Wand', MORROW, 'A long finger bone capped in bronze, a flame of grave-fire burning at its tip like a candle on a coffin.', { gravebone: 1, barrowbronze: 1, shroudcloth: 1 }, R('wand', 32, 0.32, 4, 'A wand. Rapid grave-fire bolts.', { spell: true, proj: 'gravefire', shotLabel: 'Gravefire' }), { reqLevel: 46 }),
  weapon('morrowshortbow', 'shortbow', 'Gloamhound Shortbow', MORROW, 'Two short tines of antler on a bronze riser, strung with grave linen, a little lantern bell hung from the grip.', { houndfang: 2, morrowantler: 1, gloamchain: 1, shroudcloth: 1 }, R('shortbow', 42, 0.36, 5, 'A short bow. Quick, cold shafts.'), { reqLevel: 46 }),
  weapon('morrowbow', 'longbow', 'Barrow Stag Longbow', MORROW, 'A longbow whose limbs are a pair of Morrowgaunt\'s antler beams, a tine branching off each, sprung from a riser of cracked bronze with grave-fire where antler meets metal.', { morrowantler: 2, barrowbronze: 2, shroudcloth: 1, gravebone: 1 }, R('longbow', 57, 0.5, 8, 'A longbow. Shafts that fly like a charge.'), { reqLevel: 50 }),
  weapon('morrowcrossbow', 'crossbow', 'Cairnlock Crossbow', MORROW, 'A stock of bog-black wood bound in burial chain, antler prods, a stag\'s skull with burning sockets on the prod block and a lantern over the rail.', { morrowantler: 1, gravebone: 3, gloamchain: 2, barrowbronze: 1 }, R('crossbow', 66, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 50 }),
);

// Bellwarden, the Drowned Belfry: coral-red claw armour with bone-white edges, verdigris bell bronze, sea-green
// window light and tarred rope. As heavy as Varkarn's forged set, no heavier; all of it comes from parts.
const BELLW = 'bellwarden';
GEAR.push(
  weapon('bellsword', 'onesword', 'Bellwarden Cutter', BELLW, 'One finger of the cutting claw, curved and sawn along its inner edge with white teeth, over a guard of bell bronze, with a little verdigris bell for a pommel.', { bellclaw: 2, coralplate: 2, brinegland: 1 }, M('swordshield', 60, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A claw with a saw for an edge.'), { reqLevel: 48 }),
  weapon('bellgreatsword', 'twosword', 'Tidetoll Greatblade', BELLW, 'The long cutting claw as a greatsword: coral plate down the spine, a saw of bone teeth on the edge and a row of lancet windows glowing sea-green down the fuller, set in a collar of belfry stone.', { bellclaw: 4, coralplate: 4, belfrystone: 1, tidelight: 1 }, M('twohand', 90, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. It tolls when it lands.'), { reqLevel: 54 }),
  weapon('belldual', 'dual', 'Pincer Pair', BELLW, 'A matched pair of short hooked claw fingers in bronze-ringed rope grips, each with a little bell at the pommel.', { scuttlershell: 3, coralplate: 2, bellclaw: 1 }, M('dual', 42, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. Snap, snap.'), { reqLevel: 48 }),
  weapon('bellhammer', 'hammer', 'Crusher Knell', BELLW, 'The crusher claw clenched round a bell of verdigris bronze, sea-green light in the bell\'s mouth and bone knobs along the knuckle.', { coralplate: 6, bellclaw: 2, bellbronze: 1 }, M('swordshield', 80, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. A blow you hear twice.'), { reqLevel: 54 }),
  weapon('bellspear', 'spear', 'Drownbell Pike', BELLW, 'A long bone claw tip over a belfry collar with glowing window slots, a small bell slung under it, on a shaft banded in coral plate.', { bellclaw: 3, coralplate: 2, belfrystone: 1, brinegland: 1 }, M('twohand', 67, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The surge, on a pole.'), { reqLevel: 48 }),
  weapon('bellscythe', 'scythe', 'Undertow Scythe', BELLW, 'The cutting claw swung out from a belfry socket, bone teeth along its edge and kelp streaming from the collar.', { bellclaw: 3, coralplate: 2, belfrystone: 1, bellbronze: 1 }, M('twohand', 65, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 50 }),
  weapon('bellstaff', 'staff', 'Belfry Staff', BELLW, 'A little open belfry of sea-worn stone on a coral-plated shaft, a glowing bell swinging inside it and kelp hanging off the eaves. It throws bolts of brine.', { tidelight: 1, bellbronze: 1, belfrystone: 2, coralplate: 1 }, R('staff', 44, 0.62, 6, 'A war staff. Bolts of glowing brine.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 48 }),
  weapon('bellwand', 'wand', 'Knell Wand', BELLW, 'A coral claw finger capped in bronze, a bead of glowing sea glass at the tip and a bell at the pommel.', { brinegland: 1, bellbronze: 1, scuttlershell: 1 }, R('wand', 30, 0.32, 4, 'A wand. Rapid brine bolts.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 46 }),
  weapon('bellshortbow', 'shortbow', 'Scuttlebow', BELLW, 'Two Shellscuttler legs for limbs, banded coral and bone, on a riser of bell bronze with a bead of sea glass at the rest.', { scuttlershell: 2, brinegland: 2, coralplate: 1 }, R('shortbow', 40, 0.36, 5, 'A short bow. Quick, sideways shots.'), { reqLevel: 46 }),
  weapon('bellbow', 'longbow', 'Tidetoll Longbow', BELLW, 'A longbow whose limbs are two of Bellwarden\'s legs, sprung from a verdigris riser, with bone spurs along them and a little bell hung under the grip.', { bellclaw: 2, coralplate: 2, bellbronze: 1, belfrystone: 1 }, R('longbow', 54, 0.5, 8, 'A longbow. Shafts that ring.'), { reqLevel: 50 }),
  weapon('bellcrossbow', 'crossbow', 'Barnacle Arbalest', BELLW, 'A stock of coral plate crusted with barnacles, claw prods, a sea-glass sight and a bell for a butt cap.', { bellclaw: 1, coralplate: 4, scuttlershell: 2, belfrystone: 1 }, R('crossbow', 62, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 50 }),
);

// Velthra, the Briar Queen: dark elm bark lapped like plate, blackthorn scythe blades red at the root, blood-red
// roses, wing-leaves veined in gold and glowing amber sap. Grown from her parts; none of it drops whole.
const VELTH = 'velthra';
GEAR.push(
  weapon('velthsword', 'onesword', 'Briarfang Saber', VELTH, 'A single hooked blade of blackthorn, red at the root, set in a guard of curled briar with a crimson bloom at the cross and moss bound round the grip.', { blackthorn: 2, briarbark: 2, thornlingcane: 1 }, M('swordshield', 64, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A thorn with an edge.'), { reqLevel: 48 }),
  weapon('velthgreatsword', 'twosword', 'Queen\'s Thornblade', VELTH, 'A long curved blade of blackthorn on a spine of lapped elm bark, thorns down its back, a vein of amber sap glowing in the fuller and a rose blooming at the guard.', { blackthorn: 4, briarbark: 4, queenwing: 1, heartsap: 1 }, M('twohand', 96, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. The Queen\'s own scythe, made straight.'), { reqLevel: 54 }),
  weapon('velthdual', 'dual', 'Mantis Hooks', VELTH, 'A matched pair of hooked blackthorn blades in briar hilts. She cuts with two; so do you.', { blackthorn: 2, thornlingcane: 3, briarbark: 1 }, M('dual', 45, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. A mantis\'s pair of hooks.'), { reqLevel: 48 }),
  weapon('velthhammer', 'hammer', 'Rootheart Maul', VELTH, 'A knot of elm root grown hard as iron round a bead of glowing sap, studded with thorns, with a crimson bloom at the socket.', { briarbark: 6, blackthorn: 1, heartsap: 1 }, M('swordshield', 86, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Lands like a falling elm.'), { reqLevel: 54 }),
  weapon('velthspear', 'spear', 'Impaler\'s Thorn', VELTH, 'One long straight thorn for a point, two hooked ones curling back beside it, on a haft of twisted briar ringed in bark with a wing-leaf streaming below the head.', { blackthorn: 3, briarbark: 2, queenwing: 1, thornlingcane: 1 }, M('twohand', 72, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The impaling lunge, on a pole.'), { reqLevel: 48 }),
  weapon('velthscythe', 'scythe', 'Briarreaper Scythe', VELTH, 'A great hooked blade of blackthorn, red at the root, sweeping out from a bark socket wound in briar, with roses blooming along the haft.', { blackthorn: 3, briarbark: 2, queenwing: 1, crimsonbloom: 1 }, M('twohand', 70, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 50 }),
  weapon('velthstaff', 'staff', 'Heartwood Staff', VELTH, 'A staff of living elm whose crown splits into four briar canes caging a bead of glowing amber sap, roses blooming between them. It lobs bolts of burning sap.', { heartsap: 1, briarbark: 2, blackthorn: 1, queenwing: 2 }, R('staff', 48, 0.62, 6, 'A war staff. Bolts of glowing sap.', { spell: true, proj: 'sapbolt', shotLabel: 'Sap' }), { reqLevel: 48 }),
  weapon('velthwand', 'wand', 'Thornling Wand', VELTH, 'A twisted briar cane with a thornling seed glowing at the tip and a rosebud for a pommel.', { thornlingcane: 1, thornlingseed: 1, crimsonbloom: 1 }, R('wand', 33, 0.32, 4, 'A wand. Rapid sap bolts.', { spell: true, proj: 'sapbolt', shotLabel: 'Sap' }), { reqLevel: 46 }),
  weapon('velthshortbow', 'shortbow', 'Bramble Shortbow', VELTH, 'Two curled briar canes bound to a bark grip, thorns along their backs and a wing-leaf at each nock.', { thornlingcane: 2, queenwing: 1, briarbark: 1 }, R('shortbow', 43, 0.36, 5, 'A short bow. Quick, thorny shafts.'), { reqLevel: 46 }),
  weapon('velthbow', 'longbow', 'Queenwing Longbow', VELTH, 'A longbow whose limbs are two of Velthra\'s wing-leaves over spines of blackthorn, sprung from an elm-bark riser with a rose at the grip.', { blackthorn: 2, queenwing: 2, briarbark: 1, crimsonbloom: 1 }, R('longbow', 58, 0.5, 8, 'A longbow. Shafts that strike like a lunge.'), { reqLevel: 50 }),
  weapon('velthcrossbow', 'crossbow', 'Briarlock Arbalest', VELTH, 'A stock of lapped elm bark wound in briar, blackthorn prods and a crimson bloom over the trigger. Each bolt lands like a thorn through the ground.', { blackthorn: 1, briarbark: 4, thornlingcane: 2, queenwing: 1 }, R('crossbow', 66, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 50 }),
);

// Skyrend, the Tempest Gryphon: slate-blue and white pinions barred like a hawk's, gold talons and beak, silver
// lion's hide, copper lightning-rod quills green at the root, and the storm-gold of its eyes. Forged from its
// parts; none of it drops whole.
const SKYR = 'skyrend';
GEAR.push(
  weapon('skyrsword', 'onesword', 'Talonbrand Saber', SKYR, 'A single hooked blade of Skyrend talon, gold at the hook, set in a guard of swept slate pinions with a copper quill at the cross and tempest hide bound round the grip.', { skyrtalon: 2, tempesthide: 2, fledgedown: 1 }, M('swordshield', 67, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A talon with an edge.'), { reqLevel: 49 }),
  weapon('skyrgreatsword', 'twosword', 'Stormcaller Greatsword', SKYR, 'A long, straight blade of hammered talon gold with a copper storm-rod set down the fuller, lightning crawling along it, a guard of spread pinions and a storm eye in the pommel.', { skyrtalon: 4, tempesthide: 4, stormplume: 1, stormeye: 1 }, M('twohand', 100, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. Falls like a thunderbolt.'), { reqLevel: 55 }),
  weapon('skyrdual', 'dual', 'Gryphon\'s Rakes', SKYR, 'A matched pair of hooked gold talons in grips of tempest hide, each with a tuft of storm-grey down at the pommel. It rakes with two; so do you.', { skyrtalon: 2, fledgedown: 3, tempesthide: 1 }, M('dual', 47, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. A gryphon\'s pair of talons.'), { reqLevel: 49 }),
  weapon('skyrhammer', 'hammer', 'Thunderhold Maul', SKYR, 'A head of storm-dark chalk flint banded in copper round a glowing storm eye, with a crest of copper quills at the socket and gold talons curled round the haft.', { tempesthide: 6, skyrtalon: 1, stormeye: 1 }, M('swordshield', 90, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Lands like a thunderclap.'), { reqLevel: 55 }),
  weapon('skyrspear', 'spear', 'Divebeak Spear', SKYR, 'A hooked gold point shaped like the gryphon\'s beak, on a haft of copper-banded ash with a fan of slate pinions streaming below the head.', { skyrtalon: 3, tempesthide: 2, stormplume: 1, fledgedown: 1 }, M('twohand', 75, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The dive, on a pole.'), { reqLevel: 49 }),
  weapon('skyrscythe', 'scythe', 'Galecleaver Scythe', SKYR, 'A long sweeping blade cut from one great slate pinion edged in talon gold, on a haft wound in tempest hide with a copper quill crackling at the socket.', { skyrtalon: 3, tempesthide: 2, stormplume: 1, stormquill: 1 }, M('twohand', 73, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 51 }),
  weapon('skyrstaff', 'staff', 'Lightning-Rod Staff', SKYR, 'A tall copper lightning rod, green with verdigris, whose crown of three prongs cages a storm eye. Pinions fan out under the head. It calls bolts of lightning down the rod.', { stormeye: 1, tempesthide: 2, stormquill: 1, stormplume: 2 }, R('staff', 50, 0.62, 6, 'A war staff. Bolts of lightning.', { spell: true, proj: 'bolt', shotLabel: 'Lightning' }), { reqLevel: 49 }),
  weapon('skyrwand', 'wand', 'Staticpin Wand', SKYR, 'A Stormfledgling\'s pin feather in a copper ferrule, a spark of static snapping at its tip.', { fledgedown: 1, staticpin: 1, stormquill: 1 }, R('wand', 35, 0.32, 4, 'A wand. Rapid crackling sparks.', { spell: true, proj: 'spark', shotLabel: 'Spark' }), { reqLevel: 47 }),
  weapon('skyrshortbow', 'shortbow', 'Fledgling Shortbow', SKYR, 'Two short limbs of pinion shaft bound to a grip of tempest hide, fletched with fledgling down at each nock.', { fledgedown: 2, stormplume: 1, tempesthide: 1 }, R('shortbow', 45, 0.36, 5, 'A short bow. Quick, crackling shafts.'), { reqLevel: 47 }),
  weapon('skyrbow', 'longbow', 'Skyreach Longbow', SKYR, 'A longbow whose limbs are two of Skyrend\'s great pinions over spines of talon gold, sprung from a riser of copper-banded hide with a storm-gold bead at the grip.', { skyrtalon: 2, stormplume: 2, tempesthide: 1, stormquill: 1 }, R('longbow', 61, 0.5, 8, 'A longbow. Shafts that fall like a dive.'), { reqLevel: 51 }),
  weapon('skyrcrossbow', 'crossbow', 'Thunderbolt Arbalest', SKYR, 'A stock of tempest hide over a copper frame, talon prods swept back like wings and a copper quill for a sight. Each bolt lands like a clap of thunder.', { skyrtalon: 1, tempesthide: 4, fledgedown: 2, stormplume: 1 }, R('crossbow', 69, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 51 }),
);

// Quagmaw, the Mire Hydra: moss-slick scaled hide stiff as horn, yellowed gator teeth, grave reeds, drowned lanterns
// of rusted bog iron and glowing marsh gas. Forged from her parts; none of it drops whole.
const QUAG = 'quagmaw';
GEAR.push(
  weapon('quagsword', 'onesword', 'Gatorjaw Saber', QUAG, 'A broad blade of scaled hide shaped like a gator\'s snout, toothed along both edges, with a gaping jaw for a guard and reed cord bound round a peat-dark grip.', { quagfang: 2, quaghide: 2, boglingclay: 1 }, M('swordshield', 70, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A snout full of teeth.'), { reqLevel: 50 }),
  weapon('quaggreatsword', 'twosword', 'Mirefang Greatblade', QUAG, 'A long blade of hide on a spine of rusted bog iron, toothed down both edges, a vein of marsh gas glowing in its fuller and a gator\'s jaw biting at the root.', { quagfang: 4, quaghide: 4, quagreed: 1, quagwisp: 1 }, M('twohand', 104, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. A bite the length of a man.'), { reqLevel: 56 }),
  weapon('quagdual', 'dual', 'Bogfang Twins', QUAG, 'A matched pair of hooked fang blades, toothed along the inside of the hook, in grips of bog clay and reed. She bites with three heads; you get two.', { quagfang: 2, boglingclay: 3, quaghide: 1 }, M('dual', 49, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual swords. Two hooked fangs.'), { reqLevel: 50 }),
  weapon('quaghammer', 'hammer', 'Peatheart Maul', QUAG, 'A lump of bog iron grown over with peat and barnacles round a drowned lantern, studded with gator teeth, with grave reeds sprouting from its crown.', { quaghide: 6, quagfang: 1, quagwisp: 1 }, M('swordshield', 93, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Lands like the mire closing over you.'), { reqLevel: 56 }),
  weapon('quagspear', 'spear', 'Eeljaw Pike', QUAG, 'An eel\'s lantern jaw for a head, long and narrow with needle teeth down both edges and marsh gas glowing inside, on a haft of hide wound in reed with a drowned lantern swinging under the collar.', { quagfang: 3, quaghide: 2, quagreed: 1, boglingclay: 1 }, M('twohand', 78, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. The eel strikes from the reeds.'), { reqLevel: 50 }),
  weapon('quagscythe', 'scythe', 'Reedreaper Scythe', QUAG, 'A hooked blade of hide like the hydra\'s neck fin, toothed along its edge, on a haft bound in grave reed with cattails tied at the socket.', { quagfang: 3, quaghide: 2, quagreed: 1, quaglantern: 1 }, M('twohand', 76, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 52 }),
  weapon('quagstaff', 'staff', 'Wisplantern Staff', QUAG, 'Three necks of hide curl up from an iron collar like the hydra\'s own, each ending in a small toothed head, and between them hangs a drowned lantern with a crystal of wisp-light burning inside. It throws bolts of marsh fire.', { quagwisp: 1, quaghide: 2, quagfang: 1, quagreed: 2 }, R('staff', 52, 0.62, 6, 'A war staff. Bolts of wisp-light.', { spell: true, proj: 'wispbolt', shotLabel: 'Wisp' }), { reqLevel: 50 }),
  weapon('quagwand', 'wand', 'Bogling Lure Wand', QUAG, 'A Bogling\'s lure-antenna on a grip of reed and bog clay, its bulb of lantern-light glowing at the tip.', { boglingclay: 1, boglinglure: 1, quaglantern: 1 }, R('wand', 36, 0.32, 4, 'A wand. Rapid bolts of wisp-light.', { spell: true, proj: 'wispbolt', shotLabel: 'Wisp' }), { reqLevel: 48 }),
  weapon('quagshortbow', 'shortbow', 'Reedsnap Shortbow', QUAG, 'Two short limbs of scaled hide off a knot of bog iron, teeth standing along their backs, strung with plaited reed.', { boglingclay: 2, quagreed: 1, quaghide: 1 }, R('shortbow', 47, 0.36, 5, 'A short bow. Quick, toothy shafts.'), { reqLevel: 48 }),
  weapon('quagbow', 'longbow', 'Hydraneck Longbow', QUAG, 'A longbow whose limbs end in two small gator heads, a fin of glowing marsh gas down each, sprung from a bog-iron riser with a drowned lantern at the grip.', { quagfang: 2, quagreed: 2, quaghide: 1, quaglantern: 1 }, R('longbow', 63, 0.5, 8, 'A longbow. Shafts that strike like a bite.'), { reqLevel: 52 }),
  weapon('quagcrossbow', 'crossbow', 'Drowned Arbalest', QUAG, 'A stock of hide and rusted bog iron, gator-jaw prods toothed along their fronts and a drowned lantern burning over the trigger.', { quagfang: 1, quaghide: 4, boglingclay: 2, quagreed: 1 }, R('crossbow', 72, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 52 }),
);

// Grimthresh, the Wicker Harvester: rusted scythe iron honed pale at the edge, old ash wound in harvest twine, woven
// wicker cages round coals from his ribcage, straw, gourd lanterns and crow feathers. Made from his parts; none of it
// drops whole. A step above the Briar Queen's (her values x 1.12, rounded up).
const GRIMH = 'grimthresh';
GEAR.push(
  weapon('grimsword', 'onesword', 'Gleaner\'s Sickle-Sword', GRIMH, 'A long sickle blade of rusted iron, honed pale along its inner curve, with a coal caged in wicker at the cross, sickle hooks for a guard and crow feathers bound under it.', { grimiron: 2, grimwicker: 2, grimsheaf: 1 }, M('swordshield', 72, 2.6, 2.1, 0.36, 0.15, 9, 7, 'Sword and shield. A sickle with a reach.'), { reqLevel: 50 }),
  weapon('grimgreatsword', 'twosword', 'Harvestfall Greatblade', GRIMH, 'A broad cleaver of scythe iron with threshing teeth along its back and a line of embers glowing down the flat, on a twine-bound hilt with a burning coal in a wicker knot at the guard.', { grimiron: 4, grimwicker: 4, grimrag: 1, grimember: 1 }, M('twohand', 108, 3.0, 2.6, 0.6, 0.27, 14, 11, 'Two-handed. Brings the harvest down in one stroke.'), { reqLevel: 56 }),
  weapon('grimdual', 'dual', 'Twin Sickles', GRIMH, 'A matched pair of harvest sickles in twine-bound ash, rust on the flat and the inside of each hook honed bright.', { grimiron: 2, grimsheaf: 3, grimwicker: 1 }, M('dual', 51, 2.3, 1.9, 0.27, 0.11, 6, 5, 'Dual sickles. Reap with both hands.'), { reqLevel: 50 }),
  weapon('grimhammer', 'hammer', 'Threshing Maul', GRIMH, 'A block of old ash bound in hoops of rusted iron, studded with pitchfork tines, a coal burning in a wicker knot at its heart and straw bound round the socket.', { grimwicker: 6, grimiron: 1, grimember: 1 }, M('swordshield', 97, 2.5, 2.0, 0.54, 0.24, 12, 10, 'One-handed. Threshes like a flail.'), { reqLevel: 56 }),
  weapon('grimspear', 'spear', 'Hayfork Pike', GRIMH, 'Three long rusted tines on an iron fork, the middle one longest, over a collar of straw and twine on a haft of old ash, with a crow feather streaming below.', { grimiron: 3, grimwicker: 2, grimrag: 1, grimsheaf: 1 }, M('twohand', 81, 3.5, 1.0, 0.44, 0.19, 10, 6, 'Two-handed. A pitchfork that goes through.'), { reqLevel: 50 }),
  weapon('grimscythe', 'scythe', 'Gleaning Scythe', GRIMH, 'A curved scythe blade of rusted iron on an ash snath with a twine-bound nib, a coal glowing in a wicker knot at the heel.', { grimiron: 3, grimwicker: 2, grimrag: 1, grimplume: 1 }, M('twohand', 79, 2.9, 2.7, 0.56, 0.24, 12, 9, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 52 }),
  weapon('grimstaff', 'staff', 'Wickerheart Staff', GRIMH, 'An ash staff whose head bursts into a woven wicker cage round a coal from Grimthresh\'s ribcage, straw bound under it and crow feathers hanging. It lobs burning wisps of straw.', { grimember: 1, grimwicker: 2, grimiron: 1, grimrag: 2 }, R('staff', 54, 0.62, 6, 'A war staff. Lobs burning wicker.', { spell: true, proj: 'wickerbolt', shotLabel: 'Ember' }), { reqLevel: 50 }),
  weapon('grimwand', 'wand', 'Strawling Wand', GRIMH, 'A twig of ash bound in twine with a little carved gourd lantern burning at its tip.', { grimsheaf: 1, grimsack: 1, grimplume: 1 }, R('wand', 37, 0.32, 4, 'A wand. Rapid burning wisps.', { spell: true, proj: 'wickerbolt', shotLabel: 'Ember' }), { reqLevel: 48 }),
  weapon('grimshortbow', 'shortbow', 'Gleaner\'s Shortbow', GRIMH, 'Two short limbs of ash bound in twine, straw at the grip, a sickle hook and a crow feather at each nock.', { grimsheaf: 2, grimrag: 1, grimwicker: 1 }, R('shortbow', 49, 0.36, 5, 'A short bow. Quick, keen shafts.'), { reqLevel: 48 }),
  weapon('grimbow', 'longbow', 'Crowcaller Longbow', GRIMH, 'A longbow of old ash fletched along both limbs with crow feathers, sickle hooks at the tips and a coal glowing in the arrow rest.', { grimiron: 2, grimrag: 2, grimwicker: 1, grimplume: 1 }, R('longbow', 65, 0.5, 8, 'A longbow. Shafts that dive like crows.'), { reqLevel: 52 }),
  weapon('grimcrossbow', 'crossbow', 'Harrow Arbalest', GRIMH, 'An ash stock banded in rusted iron, two sickle blades for a prod and a carved gourd lantern burning over the trigger.', { grimiron: 1, grimwicker: 4, grimsheaf: 2, grimrag: 1 }, R('crossbow', 74, 0.64, 8, 'A crossbow. Slow, heavy bolts.'), { reqLevel: 52 }),
);

// Sobekar, the River King (the Primeval Basin). One tier under the Tyrant Rex: river-slate hide, conical bone
// fangs, hooked black thumb claws, sail spines and membrane, trimmed with Sickleclaw Raptor quills.
const SOBEKAR = 'sobekar';
GEAR.push(
  weapon('sobeksword', 'onesword', 'Gharial Sabre', SOBEKAR, 'A long, narrow blade of sail spine with a row of conical river fangs set along its edge like a gharial\'s jaw, on a grip of banded slate hide with a hooked claw for a guard and two barred quills bound under it.', { sobekfang: 3, sobekhide: 2, sobekspine: 1 }, M('swordshield', 40, 2.7, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. A jaw full of river fangs.'), { reqLevel: 30 }),
  weapon('sobekgreatsword', 'twosword', 'Sailback Greatblade', SOBEKAR, 'A broad cleaver of grey spine bone with the River King\'s sail rising from its back: five spines webbed in orange membrane barred dark blue, an eyespot in each panel. Fangs line the cutting edge and a thumb claw hooks off each end of the guard.', { sobekspine: 3, sobekfang: 3, sobekhide: 2, sobeksail: 1 }, M('twohand', 60, 3.1, 2.6, 0.62, 0.28, 14, 9, 'Two-handed. The whole sail comes down with it.'), { reqLevel: 34 }),
  weapon('sobekdual', 'dual', 'Twin Thumb Hooks', SOBEKAR, 'A matched pair of hooked black claws, each on a short grip of banded hide with a collar of teal crest feathers and a small fang for a pommel.', { sobekclaw: 1, sickleclaw: 2, sobekhide: 2 }, M('dual', 28, 2.3, 1.9, 0.27, 0.11, 6, 4, 'Dual hooks. Gaff with both hands.'), { reqLevel: 30 }),
  weapon('sobekhammer', 'hammer', 'Snoutbreaker Maul', SOBEKAR, 'A block of spine bone bound in banded hide and carved into a blunt crocodile snout, fangs along its jaw line, an amber eye on each cheek, a sail fin on the crown and a thumb claw hooked off the back.', { sobekspine: 3, sobekhide: 2, sobekclaw: 1 }, M('swordshield', 54, 2.5, 2.0, 0.53, 0.24, 12, 7, 'One-handed. A snout that does not open.'), { reqLevel: 34 }),
  weapon('sobekspear', 'spear', 'Fisher\'s Pike', SOBEKAR, 'A sail spine ground to a long leaf point, two back-hooked fangs under it for barbs, on a haft of slate hide with a ruff of barred quills and a strip of sail membrane streaming below.', { sobekspine: 2, sobekfang: 2, sicklequill: 2 }, M('twohand', 45, 3.5, 1.0, 0.44, 0.19, 10, 5, 'Two-handed. Barbed like a fish spear.'), { reqLevel: 30 }),
  weapon('sobekscythe', 'scythe', 'Sailreaper', SOBEKAR, 'The River King\'s thumb claw mounted crosswise on a long spine-bone snath, a fan of sail membrane spread behind the hook, barred quills and a fang hanging from the collar.', { sobekclaw: 1, sobekspine: 2, sobeksail: 1, sobekhide: 1 }, M('twohand', 43, 2.9, 2.7, 0.56, 0.24, 12, 8, 'Two-handed. A gaff with a sail behind it.'), { reqLevel: 32 }),
  weapon('sobekstaff', 'staff', 'Floodcaller Staff', SOBEKAR, 'A staff of spine bone that opens at the head into a little sail of three spines and barred membrane curling round a bead of river water that never falls. It throws that water.', { sobekspine: 2, sobeksail: 2, sobekfang: 1 }, R('staff', 29, 0.6, 6, 'A war staff. Throws the river.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 30 }),
  weapon('sobekwand', 'wand', 'Brinetooth Wand', SOBEKAR, 'One river fang on a short grip of banded hide, a drop of water held at its point, with a teal crest feather and a barred quill tied under it.', { sobekfang: 1, sicklequill: 2, sobeksail: 1 }, R('wand', 20, 0.32, 4, 'A wand. Quick darts of brine.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 30 }),
  weapon('sobekshortbow', 'shortbow', 'Sicklequill Shortbow', SOBEKAR, 'Two short limbs of slate hide over bone, a raptor\'s sickle claw at each nock and barred russet quills fletched along the back, with a teal crest at the grip.', { sickleclaw: 2, sicklequill: 2, sobekhide: 1 }, R('shortbow', 26, 0.36, 5, 'A short bow. Quick as the pack.'), { reqLevel: 30 }),
  weapon('sobekbow', 'longbow', 'Sailspine Longbow', SOBEKAR, 'A longbow of two sail spines joined at a hide grip, a web of orange membrane barred in blue stretched along the back of each limb and a fang at each tip.', { sobekspine: 2, sobeksail: 1, sobekhide: 2 }, R('longbow', 36, 0.5, 7, 'A longbow. Limbs that were a sail.'), { reqLevel: 30 }),
  weapon('sobekcrossbow', 'crossbow', 'Gharial Arbalest', SOBEKAR, 'A stock shaped like the River King\'s long snout, fangs down both sides of the rail and an amber eye over the trigger, with a prod of two sickle claws and a sail fin standing on its back.', { sobekspine: 1, sobekfang: 2, sobekhide: 3, sickleclaw: 1 }, R('crossbow', 42, 0.64, 8, 'A crossbow. The bolt leaves like a snap of the jaw.'), { reqLevel: 32 }),
);

// The Titan's Fold (the cyclopes under Oneye Mesa): sun-browned giant's hide stitched with sinew, knucklebones,
// copper-banded tusk and ash. Forged from the herd's parts; a step above Grimthresh's (his values x 1.12, rounded).
// The King's club, his eye and his mantle, the Herdmaster's hook and the Stone-Seer's stone only drop whole.
const CYCLOPS = 'cyclopsking';
GEAR.push(
  weapon('cycsword', 'onesword', 'Tuskcleaver', CYCLOPS, 'A king\'s tusk ground flat along its inner curve for a blade, a notch cut in its back for every year its owner ruled, banded in hammered copper at the root, on a grip of stitched giant\'s hide with a knucklebone for a pommel.', { urgothtusk: 1, giantknuckle: 3, gianthide: 2 }, M('swordshield', 81, 2.7, 2.1, 0.36, 0.15, 9, 8, 'Sword and shield. A tusk with an edge on it.'), { reqLevel: 75 }),
  weapon('cychammer', 'hammer', 'Knucklebone Maul', CYCLOPS, 'A giant\'s knucklebone the size of a hunter\'s head, lashed crosswise to an ash haft with strips of hide and pinned with a copper band, a stub of tusk driven through its crown.', { giantknuckle: 6, gianthide: 3, urgothtusk: 1 }, M('swordshield', 109, 2.5, 2.0, 0.54, 0.24, 12, 11, 'One-handed. The giants throw these for who eats first.'), { reqLevel: 78 }),
  weapon('cycstaff', 'staff', 'Hearthwatch Staff', CYCLOPS, 'A pole of old ash wound in giant\'s hide. Two copper-banded tusks rise from its head and cradle a stone of amber that burns like a single eye, in a ring of knucklebones strung on sinew. It throws that light.', { giantknuckle: 4, gianthide: 2, urgothtusk: 1 }, R('staff', 61, 0.62, 6, 'A war staff. One eye, and it does not blink.', { spell: true, proj: 'ember', shotLabel: 'Gaze' }), { reqLevel: 75 }),
  weapon('cycbow', 'longbow', 'Tuskhorn Longbow', CYCLOPS, 'Two king\'s tusks joined root to root at a grip of stitched hide, banded in copper where they meet and strung with giant\'s sinew. A knucklebone hangs from each tip.', { urgothtusk: 2, gianthide: 3, giantknuckle: 1 }, R('longbow', 73, 0.5, 8, 'A longbow. One eye judges a shot very well.'), { reqLevel: 76 }),
);

// The Emberdeep (the cinderkin under the caldera): black basalt crust over molten rock, living embers and black glass.
// Forged from the cinderkin's parts; a step above the Titan's Fold (Grimthresh's values x 1.25, rounded). The Magma
// Lord's maul, the Heart of the Mountain and his signet, the Furnace Door and the Flamecaller's brand only drop whole.
const MAGMAL = 'magmalord';
GEAR.push(
  weapon('magmasword', 'onesword', 'Slagbrand', MAGMAL, 'A broad blade of black basalt split down its length by a seam of molten rock that never cools, its edges flaked to black glass, on a grip of cinderstone bound in gold wire with a living ember for a pommel.', { livingember: 2, cinderstone: 3, magmaheart: 1 }, M('swordshield', 90, 2.7, 2.1, 0.36, 0.15, 9, 8, 'Sword and shield. The fuller is still molten.'), { reqLevel: 85 }),
  weapon('magmahammer', 'hammer', 'Basalt Breaker', MAGMAL, 'A block of column basalt on a haft of fire-hardened stone, cracked through with glowing seams, both faces open on the molten rock inside and a crown of black-glass spikes round each.', { cinderstone: 6, livingember: 3, magmaheart: 1 }, M('swordshield', 122, 2.5, 2.0, 0.54, 0.24, 12, 11, 'One-handed. It is warm in the hand, and hot at the face.'), { reqLevel: 88 }),
  weapon('magmastaff', 'staff', 'Crucible Staff', MAGMAL, 'A staff of fused cinderstone with a seam of fire winding up it. Three prongs of basalt open at its head like a crucible round a ball of molten rock that turns slowly under plates of its own crust. It lobs that rock.', { livingember: 4, cinderstone: 2, magmaheart: 1 }, R('staff', 68, 0.62, 6, 'A war staff. Lobs molten rock.', { spell: true, proj: 'lavabolt', shotLabel: 'Magma' }), { reqLevel: 85 }),
  weapon('magmabow', 'longbow', 'Emberstring Longbow', MAGMAL, 'A longbow of black basalt, a seam of fire running down the belly of each limb, hooked in black glass at the tips and strung with a thread of living ember that glows when it is drawn.', { cinderstone: 3, livingember: 3, magmaheart: 1 }, R('longbow', 82, 0.5, 8, 'A longbow. The string is a line of fire.'), { reqLevel: 86 }),
);

// The Tomb of Riddles (the dead guard under the southern dunes): gold, lapis, resin-brown linen and the Sphinx's own
// plumes. Forged from the guard's parts; a step above the Emberdeep (Grimthresh's values x 1.32, rounded). What the
// Great Sphinx drops whole is in src/data/pitSphinxGear.js.
const SPHINX = 'greatsphinx';
GEAR.push(
  weapon('sphinxsword', 'onesword', 'Khopesh of the Watch', SPHINX, 'The sickle-sword of the tomb\'s guard remade in gold: a straight neck that hooks round into a bright outer edge, lapis laid down the spine, a jackal\'s fang set at the guard and a grip bound in written linen.', { jackalfang: 2, gravelinen: 3, sunplume: 1 }, M('swordshield', 95, 2.7, 2.1, 0.36, 0.15, 9, 8, 'Sword and shield. The hook brings the edge round.'), { reqLevel: 90 }),
  weapon('sphinxhammer', 'hammer', 'Scarab Mace', SPHINX, 'A mace whose head is a great scarab of lapis in a cage of gold, its wing cases half open, a sun disc between its forelegs and four gold flanges behind it, on a haft of cedar bound in linen.', { jackalfang: 6, gravelinen: 3, sunplume: 1 }, M('swordshield', 129, 2.5, 2.0, 0.54, 0.24, 12, 11, 'One-handed. It rolls the sun, and anything else in the way.'), { reqLevel: 92 }),
  weapon('sphinxstaff', 'staff', 'Sun-Disc Staff', SPHINX, 'A staff of dark cedar wound in linen and banded in gold, with a cobra rearing either side of its head and a disc of beaten gold between them that is never in shadow. It throws light.', { gravelinen: 4, jackalfang: 2, sunplume: 1 }, R('staff', 72, 0.62, 6, 'A war staff. Throws a lance of light.', { spell: true, proj: 'sunlance', shotLabel: 'Sunlight' }), { reqLevel: 90 }),
  weapon('sphinxbow', 'longbow', 'Falconwing Longbow', SPHINX, 'A longbow of cedar and horn with a gold falcon\'s wing laid along the back of each limb, barred in lapis, the grip wrapped in linen under a small sun disc.', { gravelinen: 3, jackalfang: 3, sunplume: 1 }, R('longbow', 87, 0.5, 8, 'A longbow. Two gold wings and a straight line between them.'), { reqLevel: 91 }),
);

// The Hellmaw (the demons under the ash country): black iron, blood-red hide, claw and horn with hellfire in it. Forged
// from the demons' parts; the strongest gear a smith can make from a monster (Grimthresh's values x 1.4, rounded).
// What the Pit Tyrant drops whole is in src/data/pitSphinxGear.js.
const HELLM = 'pittyrant';
GEAR.push(
  weapon('hellsword', 'onesword', 'Gaolbreaker', HELLM, 'A cleaving sword of black iron, broad toward the point, three Ravager\'s claws bolted along the back of it for teeth and a crack of hellfire down the flat, on a grip of red hide under a guard of black horn.', { ravagerclaw: 3, hellhide: 2, tyranthorn: 1 }, M('swordshield', 101, 2.7, 2.1, 0.36, 0.15, 9, 9, 'Sword and shield. It was made for opening cages.'), { reqLevel: 95 }),
  weapon('hellhammer', 'hammer', 'Skullbrand Hammer', HELLM, 'A horned skull cast in black iron, hellfire in its eyes and between its teeth, a flat striking face behind it branded with the mark of the pit, on a haft of black iron wound in red hide.', { ravagerclaw: 6, hellhide: 3, tyranthorn: 1 }, M('swordshield', 137, 2.5, 2.0, 0.54, 0.24, 12, 12, 'One-handed. It leaves its face on things.'), { reqLevel: 97 }),
  weapon('hellstaff', 'staff', 'Soulcage Staff', HELLM, 'A staff of black iron with a cage of claws at its head and a burning skull inside it that turns to look at whatever the staff is pointed at. It throws the fire. The skull stays.', { hellhide: 2, ravagerclaw: 4, tyranthorn: 1 }, R('staff', 76, 0.62, 6, 'A war staff. Throws hellfire.', { spell: true, proj: 'hellbolt', shotLabel: 'Hellfire' }), { reqLevel: 95 }),
  weapon('hellbow', 'longbow', 'Hornspan Longbow', HELLM, 'A longbow of two black horns set root to root in a grip of iron and red hide, ridged down their length with hellfire in the ridges, claws at the nocks and a string that glows when it is drawn.', { hellhide: 3, ravagerclaw: 3, tyranthorn: 1 }, R('longbow', 92, 0.5, 8, 'A longbow. Two horns that want to straighten.'), { reqLevel: 96 }),
);

// The Starfall Orrery and Castle Sangrave (src/data/grandGear.js): a full rack from each of the beasts that leave weapon
// parts and a suit from each that leaves armour parts. The strongest gear a smith can make.
GEAR.push(...GRAND_FORGED_WEAPONS.map((w) => weapon(w.id, w.wtype, w.name, w.monster, w.desc, w.recipe, w.it, { reqLevel: w.reqLevel })));
for (const s of GRAND_FORGED_SUITS) {
  armorSetReq(s.monster, s.id, s.reqLevel, s.shield ? [...s.pieces, ['shield', ...s.shield]] : s.pieces);
}

const GRAND = 'grandiose';
GEAR.push(
  weapon('grandsword', 'onesword', 'Tidecutter', GRAND, 'A curved nacre saber with a tide-scale grip and a fuller that ripples like running water.', { crownspike: 2, tidescale: 2, coralclaw: 1 }, M('swordshield', 56, 2.6, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. A blade that runs like water.'), { reqLevel: 44 }),
  weapon('grandgreatsword', 'twosword', 'Leviathan Greatsword', GRAND, 'A broad blade of crown spike edged in nacre, with a pearl set in the cross-guard and a channel of living water down the fuller.', { crownspike: 4, tidescale: 4, finmembrane: 1, abyssalpearl: 1 }, M('twohand', 84, 3.0, 2.6, 0.6, 0.27, 14, 10, 'Two-handed. The weight of the deep in one swing.'), { reqLevel: 50 }),
  weapon('granddual', 'dual', 'Twin Riptides', GRAND, 'Two hooked coral-claw blades with fin guards. They pull at the air like an undertow.', { coralclaw: 3, tidescale: 2, crownspike: 1 }, M('dual', 39, 2.3, 1.9, 0.27, 0.11, 6, 4, 'Dual swords. Hooked coral blades.'), { reqLevel: 44 }),
  weapon('grandhammer', 'hammer', 'Breakwater Hammer', GRAND, 'A tide-scale head bound in coral, with an abyssal pearl sunk in each face. It lands like a wave on rock.', { tidescale: 6, coralclaw: 2, abyssalpearl: 1 }, M('swordshield', 74, 2.5, 2.0, 0.54, 0.24, 12, 9, 'One-handed. A breaking wave in a hammer.'), { reqLevel: 50 }),
  weapon('grandspear', 'spear', 'Trident of the Deep', GRAND, 'Three nacre prongs on a long coral-wrapped haft, with fin membrane streaming below the head.', { crownspike: 3, tidescale: 2, finmembrane: 1, coralclaw: 1 }, M('twohand', 62, 3.5, 1.0, 0.44, 0.19, 10, 5, 'Two-handed. A true trident, with a long reach.'), { reqLevel: 44 }),
  weapon('grandscythe', 'scythe', 'Undertow Scythe', GRAND, 'A sweeping blade of crown spike on a pale coral haft, with a fin membrane flag below the blade.', { crownspike: 3, coralclaw: 2, finmembrane: 1, tidescale: 1 }, M('twohand', 60, 2.9, 2.7, 0.56, 0.24, 12, 8, 'Two-handed. Long reach, wide sweep.'), { reqLevel: 46 }),
  weapon('grandstaff', 'staff', 'Riptide Staff', GRAND, 'A coral staff crowned with a cage of nacre spikes around a swirl of water. It throws spheres of brine.', { abyssalpearl: 1, crownspike: 2, coralclaw: 2, finmembrane: 1 }, R('staff', 41, 0.62, 6, 'A war staff. Spheres of brine.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 44 }),
  weapon('grandwand', 'wand', 'Brine Wand', GRAND, 'A slender coral wand tipped with a droplet of the deep sea that never falls.', { coralclaw: 1, finmembrane: 1, tidescale: 1 }, R('wand', 28, 0.32, 4, 'A wand. Rapid water bolts.', { spell: true, proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 42 }),
  weapon('grandshortbow', 'shortbow', 'Squall Shortbow', GRAND, 'A compact bow of crown spike strung with wet sinew. It throws small darts of water.', { finmembrane: 2, coralclaw: 1, tidescale: 1 }, R('shortbow', 37, 0.36, 5, 'A short bow. Quick water darts.', { proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 42 }),
  weapon('grandbow', 'longbow', 'Finwing Longbow', GRAND, 'A long bow whose limbs are two of Grandiose\'s wing fins over nacre spines. The shot hisses like surf.', { crownspike: 2, finmembrane: 2, abyssalhide: 1, tidescale: 2 }, R('longbow', 50, 0.5, 8, 'A longbow. Heavy water bolts.', { proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 46 }),
  weapon('grandcrossbow', 'crossbow', 'Tidelock Crossbow', GRAND, 'A tide-scale stock with coral prods. Each bolt is a spear of water that bursts on impact.', { crownspike: 1, tidescale: 4, finmembrane: 2, coralclaw: 1 }, R('crossbow', 58, 0.64, 8, 'A crossbow. Slow, heavy water.', { proj: 'waterbolt', shotLabel: 'Brine' }), { reqLevel: 46 }),
);

const BUDGE_ARMOR = 'budgedragon';
const DARK_ARMOR = 'darksycledragon';
const YETI_ARMOR = 'snowyeti';
function armorSet(monster, set, defs) {
  for (const [slot, id, name, def, desc, recipe, bonus] of defs) {
    GEAR.push({ id, type: 'armor', slot, name, monster, set, def, desc, recipe, ...(bonus ? { bonus } : {}) });
  }
}

GEAR.push(
  { id: 'budgeshield', type: 'armor', slot: 'shield', name: 'Budgescale Shield', monster: BUDGE_ARMOR, set: 'budgeset', def: 2, desc: 'A scale-faced kite shield with a horn boss and a gold-banded rim.', recipe: { budgescale: 5, budgehorn: 1, budgehide: 1 } },
  { id: 'darkshield', type: 'armor', slot: 'shield', name: 'Duskscale Shield', monster: DARK_ARMOR, set: 'darksyceset', def: 4, desc: 'An indigo scale shield with a gloom gem and a silver blade fin on each side.', recipe: { duskscale: 5, scythehorn: 1, gloommembrane: 1 } },
  { id: 'volcshield', type: 'armor', slot: 'shield', name: 'Cinderscale Shield', monster: VOLC, set: 'volcanumset', def: 6, reqLevel: 40, desc: 'An obsidian kite shield with a hearth-core boss and a lava rim.', recipe: { cinderscale: 6, spirehorn: 1, lavavein: 1 } },
  { id: 'grandshield', type: 'armor', slot: 'shield', name: 'Tidescale Shield', monster: 'grandiose', set: 'grandioseset', def: 7, reqLevel: 42, desc: 'A round shield of overlapping tide scale with a crown-spike rim and an abyssal pearl boss that holds a turning tide.', recipe: { tidescale: 6, crownspike: 1, abyssalpearl: 1 } },
  { id: 'varkshield', type: 'armor', slot: 'shield', name: 'Ironhide Bulwark', monster: 'varkarn', set: 'varkarnset', def: 8, reqLevel: 44, desc: 'A wing case of maroon chitin plates, each edged in gold, with a ruby compound eye for a boss and a pair of tusks curving across the foot.', recipe: { ironhideplate: 6, varkarntusk: 1, rubyfacet: 1 } },
  { id: 'morrowshield', type: 'armor', slot: 'shield', name: 'Barrowhorn Bulwark', monster: 'morrowgaunt', set: 'morrowgauntset', def: 9, reqLevel: 46, desc: 'A slab of cracked barrow bronze bound in burial chain, with a stag\'s skull for a boss: antlers sweep out across the face and grave-fire burns in the sockets.', recipe: { barrowbronze: 4, gravebone: 2, morrowantler: 1, gravelight: 1 } },
  { id: 'bellshield', type: 'armor', slot: 'shield', name: 'Belfry Bulwark', monster: 'bellwarden', set: 'bellwardenset', def: 8, reqLevel: 46, desc: 'A slab of the drowned tower\'s wall in a rim of coral plate: three lancet windows glowing sea-green, barnacles on the stone and a small bronze bell hung at the top.', recipe: { belfrystone: 5, coralplate: 2, tidelight: 1 } },
  { id: 'velthshield', type: 'armor', slot: 'shield', name: 'Briarheart Aegis', monster: 'velthra', set: 'velthraset', def: 9, reqLevel: 46, desc: 'A kite of lapped elm-bark plates bound in briar and edged with thorns, with a crimson bloom over a bead of glowing sap for a boss.', recipe: { briarbark: 6, blackthorn: 1, crimsonbloom: 1 } },
  { id: 'skyrshield', type: 'armor', slot: 'shield', name: 'Tempest Aegis', monster: 'skyrend', set: 'skyrendset', def: 10, reqLevel: 47, desc: 'A heater shield of slate-blue pinions laid over tempest hide and rimmed in talon gold, with a pair of spread wings across its face and a storm eye for a boss under a fan of copper quills.', recipe: { tempesthide: 6, skyrtalon: 1, stormquill: 1 } },
  { id: 'quagshield', type: 'armor', slot: 'shield', name: 'Mirehide Bulwark', monster: 'quagmaw', set: 'quagmawset', def: 11, reqLevel: 48, desc: 'A broad shield of lapped mirehide scales on a rim of rusted bog iron, barnacled at the edge, with a drowned lantern burning wisp-green at its boss and a gator\'s teeth along its foot.', recipe: { quaghide: 6, quagfang: 1, quaglantern: 1 } },
  { id: 'grimshield', type: 'armor', slot: 'shield', name: 'Wickerheart Pavise', monster: 'grimthresh', set: 'grimthreshset', def: 12, reqLevel: 48, desc: 'A tall pavise of woven wicker bound in hoops of rusted iron, a carved gourd for a boss with flame in its eyes and grin, and a sickle hooked down each flank.', recipe: { grimwicker: 6, grimiron: 1, grimplume: 1 } },
  { id: 'sobekshield', type: 'armor', slot: 'shield', name: 'Riverhide Bulwark', monster: 'sobekar', set: 'sobekarset', def: 5, reqLevel: 34, desc: 'A long shield of banded river-slate hide on a frame of spine bone, a ring of fangs round an amber eye for a boss, a crest of sail spines webbed in orange membrane along the top and a hooked claw down each flank.', recipe: { sobekhide: 5, sobekfang: 2, sobekspine: 1 } },
  { id: 'cycshield', type: 'armor', slot: 'shield', name: 'Hearthstone Slab', monster: 'cyclopsking', set: 'cyclopsset', def: 14, reqLevel: 75, desc: 'A slab of mesa stone as tall as a hunter\'s chest, strapped in giant\'s hide and banded in hammered copper, an eye of amber set in a ring of knucklebones at its middle and a tusk curving up each flank.', recipe: { gianthide: 6, giantknuckle: 3, urgothtusk: 1 } },
  { id: 'magmashield', type: 'armor', slot: 'shield', name: 'Calderawall', monster: 'magmalord', set: 'magmaset', def: 15, reqLevel: 85, desc: 'A kite of lapped basalt plates with molten rock showing in every seam, black-glass spikes along its rim and a little caldera for a boss, fire welling in it.', recipe: { cinderstone: 6, livingember: 3, magmaheart: 1 } },
  { id: 'sphinxshield', type: 'armor', slot: 'shield', name: 'Winged Sun Aegis', monster: 'greatsphinx', set: 'sphinxset', def: 16, reqLevel: 90, desc: 'A tall shield of cedar faced in beaten gold, a scarab of lapis at its middle holding up a sun disc, and two wings barred in lapis and turquoise folded down either flank.', recipe: { jackalfang: 6, gravelinen: 3, sunplume: 1 } },
  { id: 'hellshield', type: 'armor', slot: 'shield', name: 'Fiendmask Shield', monster: 'pittyrant', set: 'hellset', def: 17, reqLevel: 95, desc: 'A shield of black iron beaten into a demon\'s face: a brow of bolted plates, two black horns curling out past the rim, fangs along the lower edge and hellfire behind the eyes and the teeth.', recipe: { hellhide: 6, ravagerclaw: 3, tyranthorn: 1 } },
  { id: 'yetishield', type: 'armor', slot: 'shield', name: 'Glacierplate Shield', monster: YETI_ARMOR, set: 'yetiset', def: 3, desc: 'A slab of frost-shard plate in a rime-fur rim, with a frostheart blue boss and a claw fin on each side.', recipe: { frostshard: 4, rimefur: 3, frostheart: 1 } },
);

armorSet(BUDGE_ARMOR, 'budgeleather', [
  ['helm', 'budgeleatherhelm', 'Budgehide Cap', 1, 'A stitched hide cap with two short horn studs and a scale brow.', { budgehide: 3, budgescale: 1 }],
  ['chest', 'budgeleatherchest', 'Budgehide Jerkin', 2, 'Laced green hide over a scale-trimmed collar. Light enough to run in.', { budgehide: 6, budgescale: 3 }],
  ['arms', 'budgeleathergloves', 'Budgehide Gloves', 1, 'Supple hide gloves with a claw-bone bracer on each wrist.', { budgehide: 2, budgeclaw: 1 }],
  ['legs', 'budgeleatherlegs', 'Budgehide Leggings', 1, 'Strapped hide leggings with scale knee patches.', { budgehide: 4, budgescale: 2 }],
  ['boots', 'budgeleatherboots', 'Budgehide Boots', 1, 'Soft-soled hide boots with a folded cuff and claw-bone toes.', { budgehide: 2, budgeclaw: 1 }],
]);
armorSet(BUDGE_ARMOR, 'budgecloth', [
  ['helm', 'budgeclothhood', 'Emberweave Hood', 1, 'A deep green hood with a gold-edged brim and a horn-tipped point.', { budgemembrane: 2, budgehide: 1 }],
  ['chest', 'budgeclothrobe', 'Emberweave Robe', 2, 'Flowing wing-silk robes with a gold sash and ember trim.', { budgemembrane: 5, budgehide: 2 }],
  ['arms', 'budgeclothgloves', 'Emberweave Gloves', 0, 'Silk gloves under wide cuffs edged in gold thread.', { budgemembrane: 2, budgeclaw: 1 }],
  ['legs', 'budgeclothlegs', 'Emberweave Trousers', 1, 'Light silk trousers tied at the knee with golden cord.', { budgemembrane: 3, budgehide: 1 }],
  ['boots', 'budgeclothboots', 'Emberweave Slippers', 0, 'Soft silk slippers with curled toes.', { budgemembrane: 2, budgehide: 1 }],
  ['book', 'budgebook', 'Budgefang Grimoire', 0, 'A scale-bound spellbook with a fang clasp. Its pages smell of smoke.', { budgemembrane: 2, budgehorn: 1, budgefang: 1, budgehide: 1 }, { mana: 12, spell: 0.04 }],
]);
armorSet(DARK_ARMOR, 'darkleather', [
  ['helm', 'darkleatherhelm', 'Duskhide Cowl', 2, 'A close-fitting indigo cowl with a swept violet fin.', { duskhide: 3, duskclaw: 1 }],
  ['chest', 'darkleatherchest', 'Duskhide Jerkin', 4, 'Indigo hide with violet lacing and a scale collar. Quiet as a shadow.', { duskhide: 6, duskscale: 3 }],
  ['arms', 'darkleathergloves', 'Duskhide Gloves', 2, 'Dark hide gloves with silver talon-bone bracers.', { duskhide: 2, duskclaw: 1 }],
  ['legs', 'darkleatherlegs', 'Duskhide Leggings', 2, 'Fitted dark leggings with violet-stitched straps and scale knee patches.', { duskhide: 4, duskscale: 2 }],
  ['boots', 'darkleatherboots', 'Duskhide Boots', 2, 'Soft-soled boots with a silver talon toe cap.', { duskhide: 2, duskclaw: 1 }],
]);
armorSet(DARK_ARMOR, 'darkcloth', [
  ['helm', 'darkclothhood', 'Gloomweave Hood', 2, 'A deep violet hood with a glowing brow gem and a trailing point.', { gloommembrane: 2, duskhide: 1 }],
  ['chest', 'darkclothrobe', 'Gloomweave Robe', 4, 'Dusk-silk robes with a gloom core clasp and glowing hem stitching.', { gloommembrane: 5, duskhide: 2, gloomcore: 1 }],
  ['arms', 'darkclothgloves', 'Gloomweave Gloves', 0, 'Violet silk gloves under flared cuffs with glowing thread.', { gloommembrane: 2, duskclaw: 1 }],
  ['legs', 'darkclothlegs', 'Gloomweave Trousers', 2, 'Dusk-silk trousers with a violet sash at each knee.', { gloommembrane: 3, duskhide: 1 }],
  ['boots', 'darkclothboots', 'Gloomweave Slippers', 0, 'Silent silk slippers that glow faintly at the heel.', { gloommembrane: 2, duskhide: 1 }],
  ['book', 'darkbook', 'Gloomcore Grimoire', 0, 'A membrane-bound tome that hums with a caged gloom core.', { gloomcore: 1, gloommembrane: 2, scythehorn: 1, duskhide: 1 }, { mana: 40, spell: 0.12 }],
]);

function armorSetReq(monster, set, req, defs) {
  for (const [slot, id, name, def, desc, recipe, bonus] of defs) {
    GEAR.push({ id, type: 'armor', slot, name, monster, set, def, desc, recipe, reqLevel: req, ...(bonus ? { bonus } : {}) });
  }
}
armorSetReq('grandiose', 'grandioseset', 42, [
  ['helm', 'grandhelm', 'Tidescale Helm', 5, 'A teal scale helm crowned with a ridge of nacre spikes and fin crests over the ears.', { tidescale: 4, crownspike: 1, abyssalhide: 1 }],
  ['chest', 'grandchest', 'Tidescale Cuirass', 11, 'Overlapping tide-scale plate with an abyssal pearl at the sternum and a spined collar.', { tidescale: 8, crownspike: 2, abyssalpearl: 1, finmembrane: 1 }],
  ['arms', 'grandarms', 'Tidescale Gauntlets', 5, 'Scale gauntlets with coral-claw knuckles and fin flares at the wrist.', { tidescale: 4, coralclaw: 2, finmembrane: 1 }],
  ['legs', 'grandlegs', 'Tidescale Greaves', 8, 'Heavy scale greaves with nacre knee plates and a silver edge to every scale.', { tidescale: 6, abyssalhide: 2, crownspike: 1 }],
  ['boots', 'grandboots', 'Tidescale Sabatons', 5, 'Broad scale boots with coral-claw toes and fin spurs at the heel.', { tidescale: 3, coralclaw: 2, abyssalhide: 1 }],
]);
armorSetReq('grandiose', 'grandioseleather', 38, [
  ['helm', 'grandleatherhelm', 'Abyssal Cowl', 3, 'Blue-black hide with a fin crest and a brow of teal scale.', { abyssalhide: 4, coralclaw: 1 }],
  ['chest', 'grandleatherchest', 'Abyssal Jerkin', 7, 'Slick abyssal hide laced with fin cord, with scale pauldrons.', { abyssalhide: 7, tidescale: 3, finmembrane: 1 }],
  ['arms', 'grandleathergloves', 'Abyssal Gloves', 3, 'Dark hide gloves with coral-claw bracers.', { abyssalhide: 3, coralclaw: 1 }],
  ['legs', 'grandleatherlegs', 'Abyssal Leggings', 5, 'Fitted hide leggings with scale knee guards and silver stitching.', { abyssalhide: 5, tidescale: 2 }],
  ['boots', 'grandleatherboots', 'Abyssal Boots', 3, 'Soft hide boots with fin flaps at the ankle.', { abyssalhide: 3, finmembrane: 1 }],
]);
armorSetReq('grandiose', 'grandiosecloth', 38, [
  ['helm', 'grandclothhood', 'Deepweave Hood', 2, 'A sea-green hood of fin silk with a pearl at the brow and a trailing fin point.', { finmembrane: 3, abyssalhide: 1 }],
  ['chest', 'grandclothrobe', 'Deepweave Robe', 6, 'Flowing fin-silk robes that shimmer like water, clasped with an abyssal pearl.', { finmembrane: 6, abyssalhide: 2, abyssalpearl: 1 }],
  ['arms', 'grandclothgloves', 'Deepweave Gloves', 1, 'Silk gloves under wide cuffs edged with tiny scales.', { finmembrane: 2, coralclaw: 1 }],
  ['legs', 'grandclothlegs', 'Deepweave Trousers', 3, 'Light fin-silk trousers tied with coral beads.', { finmembrane: 4, abyssalhide: 1 }],
  ['boots', 'grandclothboots', 'Deepweave Slippers', 1, 'Silent slippers with a ripple of light at the heel.', { finmembrane: 2, abyssalhide: 1 }],
  ['book', 'grandbook', 'Tidebound Grimoire', 0, 'A scale-bound tome with a pearl clasp. Its pages are always damp and smell of the sea.', { abyssalpearl: 1, finmembrane: 3, crownspike: 1, abyssalhide: 1 }, { mana: 76, spell: 0.2 }],
]);
armorSetReq('varkarn', 'varkarnset', 44, [
  ['helm', 'varkhelm', 'Ironhide Helm', 6, 'A domed chitin helm banded in gold, with a ruby compound eye on each temple, a segmented trunk guard down the nose and a pair of tusks sweeping forward from the jaw.', { ironhideplate: 4, varkarntusk: 1, rubyfacet: 1 }],
  ['chest', 'varkchest', 'Ironhide Cuirass', 12, 'Lapped maroon plates, every one edged in old gold, over a ruff of tan fur, with a vein crystal burning at the sternum and a spiked carapace dome across the back.', { ironhideplate: 8, colossusfur: 2, veincrystal: 1, varkarntusk: 1 }],
  ['arms', 'varkarms', 'Ironhide Gauntlets', 6, 'Gold-banded chitin vambraces under domed pauldrons crowned with horn spikes, fur at the cuff.', { ironhideplate: 4, varkarntusk: 1, colossusfur: 1 }],
  ['legs', 'varklegs', 'Ironhide Greaves', 9, 'Heavy banded thigh plates like Varkarn\'s own legs, with a tusk-tip knee guard and fur behind the knee.', { ironhideplate: 6, colossusfur: 2, beetleshell: 1 }],
  ['boots', 'varkboots', 'Ironhide Stompers', 6, 'Broad mammoth-foot sabatons in ringed chitin and gold, with three blunt ivory toenails.', { ironhideplate: 3, beetletusk: 2, colossusfur: 1 }],
]);
armorSetReq('varkarn', 'varkarnleather', 40, [
  ['helm', 'varkleatherhelm', 'Tuskhide Cap', 4, 'A hide cap under a brow plate of beetle shell rimmed in gold, with a small tusk at each cheek and a fur nape.', { colossusfur: 2, beetleshell: 2, beetletusk: 1 }],
  ['chest', 'varkleatherchest', 'Tuskhide Jerkin', 8, 'Dark hide strapped under beetle-shell plates edged in gold, with a deep fur collar and a ruby facet at the throat.', { beetleshell: 5, colossusfur: 4, ironhideplate: 2, rubyfacet: 1 }],
  ['arms', 'varkleathergloves', 'Tuskhide Gloves', 4, 'Hide gloves with a gold-rimmed shell bracer and a single tusk spur at the elbow.', { beetleshell: 2, colossusfur: 1, beetletusk: 1 }],
  ['legs', 'varkleatherlegs', 'Tuskhide Leggings', 6, 'Fur-lined hide leggings with banded shell knee plates.', { colossusfur: 3, beetleshell: 3 }],
  ['boots', 'varkleatherboots', 'Tuskhide Boots', 4, 'Shaggy fur boots capped in beetle shell with a gold toe band.', { colossusfur: 2, beetleshell: 2 }],
]);
armorSetReq('varkarn', 'varkarncloth', 40, [
  ['helm', 'varkclothhood', 'Veinweave Hood', 3, 'A maroon hood edged in gold thread, a shard of vein crystal at the brow and a fur lining that frames the face.', { colossusfur: 3, beetleshell: 1 }],
  ['chest', 'varkclothrobe', 'Veinweave Robe', 7, 'Maroon robes woven from colossus fur and banded in gold, with a fur mantle, amber crystal veins running down to the hem and a ruby clasp.', { colossusfur: 6, beetleshell: 2, veincrystal: 1 }],
  ['arms', 'varkclothgloves', 'Veinweave Gloves', 2, 'Fur-cuffed gloves under wide sleeves banded in gold, an amber shard floating over each shoulder.', { colossusfur: 2, beetletusk: 1 }],
  ['legs', 'varkclothlegs', 'Veinweave Trousers', 4, 'Soft maroon trousers bound at the knee with gold cord.', { colossusfur: 4, beetleshell: 1 }],
  ['boots', 'varkclothboots', 'Veinweave Slippers', 2, 'Fur slippers with a gold band and an amber glint at the heel.', { colossusfur: 2, beetleshell: 1 }],
  ['book', 'varkbook', 'Primordial Grimoire', 0, 'A tome bound in chitin plate with gold corners, clasped by two small tusks. A ruby compound eye stares from the cover, ringed in vein crystal.', { veincrystal: 1, rubyfacet: 1, ironhideplate: 2, colossusfur: 1 }, { mana: 84, spell: 0.22 }],
]);
armorSetReq('morrowgaunt', 'morrowgauntset', 46, [
  ['helm', 'morrowhelm', 'Barrowhorn Helm', 6, 'A stag\'s skull worn as a helm, banded across the brow in cracked bronze, green fire burning in the sockets and a crown of antler branching off the crown.', { gravebone: 3, morrowantler: 1, barrowbronze: 1, gravelight: 1 }],
  ['chest', 'morrowchest', 'Barrowhorn Cuirass', 13, 'Cracked barrow bronze with a ribcage of old bone across the front and grave-fire burning between the ribs, a gorget of burial chain and a spine of vertebrae down the back.', { barrowbronze: 3, gravebone: 5, peathide: 2, gravelight: 1 }],
  ['arms', 'morrowarms', 'Barrowhorn Gauntlets', 6, 'Bronze vambraces banded in chain under domed pauldrons, each crowned with a tine of antler.', { barrowbronze: 2, gravebone: 2, morrowantler: 1 }],
  ['legs', 'morrowlegs', 'Barrowhorn Greaves', 10, 'Bronze thigh plates banded in burial chain, with a knee boss holding an eye of grave-fire.', { barrowbronze: 2, gravebone: 3, peathide: 2 }],
  ['boots', 'morrowboots', 'Barrowhorn Hooves', 6, 'Cloven sabatons of cracked bronze over peat-black hide, grave-fire glowing in the split.', { barrowbronze: 2, peathide: 1, houndfang: 1 }],
]);
armorSetReq('morrowgaunt', 'morrowgauntleather', 42, [
  ['helm', 'morrowleatherhelm', 'Gloamhide Cap', 4, 'A peat-black hide cap under a Gloamhound\'s skull with lantern eyes, a chain across the jaw and a fang at each cheek.', { peathide: 2, houndfang: 1, gloamchain: 1 }],
  ['chest', 'morrowleatherchest', 'Gloamhide Jerkin', 9, 'Peat-black hide under a harness of rib bone strapped with burial chain, fire glowing between the ribs, a ragged collar of shroud.', { peathide: 5, gravebone: 2, gloamchain: 2, shroudcloth: 1 }],
  ['arms', 'morrowleathergloves', 'Gloamhide Gloves', 4, 'Hide gloves with a bone splint down the forearm and a fang spur at the elbow.', { peathide: 2, houndfang: 1, gravebone: 1 }],
  ['legs', 'morrowleatherlegs', 'Gloamhide Leggings', 7, 'Hide leggings with bone knee plates bound in chain.', { peathide: 3, gravebone: 1, gloamchain: 1 }],
  ['boots', 'morrowleatherboots', 'Gloamhide Boots', 4, 'Chain-wrapped hide boots with toes capped in bone.', { peathide: 2, houndfang: 1 }],
]);
armorSetReq('morrowgaunt', 'morrowgauntcloth', 42, [
  ['helm', 'morrowclothhood', 'Shroudweave Hood', 3, 'A deep hood of funeral shroud, rimmed in bone, dark inside, with a bronze circlet holding a flame of grave-fire at the brow.', { shroudcloth: 3, gravebone: 1 }],
  ['chest', 'morrowclothrobe', 'Shroudweave Robe', 8, 'Grey funeral shrouds rotting to a ragged hem, green corpse-light wandering in the weave, a mantle of bone and a grave lantern burning at the breast.', { shroudcloth: 6, gravebone: 2, gravelight: 1 }],
  ['arms', 'morrowclothgloves', 'Shroudweave Gloves', 3, 'Gloves under wide shroud sleeves banded in bronze, a wisp of corpse-light floating over each shoulder.', { shroudcloth: 2, houndfang: 1 }],
  ['legs', 'morrowclothlegs', 'Shroudweave Trousers', 4, 'Grey grave-linen trousers bound at the knee with burial chain.', { shroudcloth: 4, gloamchain: 1 }],
  ['boots', 'morrowclothboots', 'Shroudweave Slippers', 3, 'Peat-black slippers banded in bronze, a green glint at the heel.', { shroudcloth: 2, peathide: 1 }],
  ['book', 'morrowbook', 'Barrow Grimoire', 0, 'A tome bound in peat-black hide with a stag\'s skull on the cover, green fire in its sockets, and two small tines of antler for a clasp. Its pages are grave linen.', { gravelight: 1, morrowantler: 1, peathide: 2, shroudcloth: 1 }, { mana: 92, spell: 0.24 }],
]);
armorSetReq('bellwarden', 'bellwardenset', 46, [
  ['helm', 'bellhelm', 'Tidetoll Helm', 6, 'A helm shaped like a little belfry: coral plate, a ring of glowing arched windows round the crown, a bronze bell for a crest and two stalked eyes on the brow.', { coralplate: 4, bellbronze: 1, tidelight: 1 }],
  ['chest', 'bellchest', 'Tidetoll Cuirass', 12, 'Lapped coral-red plate rimmed in bone, barnacles on the shoulders, a lancet window glowing at the sternum and a stone belfry on the back with a bell in it.', { coralplate: 8, belfrystone: 2, tidelight: 1, bellclaw: 1 }],
  ['arms', 'bellarms', 'Tidetoll Gauntlets', 6, 'Banded coral vambraces under pauldrons of belfry stone, each with a crusher-claw knuckle and a twist of kelp.', { coralplate: 4, bellclaw: 1, belfrystone: 1 }],
  ['legs', 'belllegs', 'Tidetoll Greaves', 9, 'Coral-red leg plate banded in bone white like Bellwarden\'s own legs, with a knob of barnacles at each knee.', { coralplate: 6, belfrystone: 1, scuttlershell: 1 }],
  ['boots', 'bellboots', 'Tidetoll Sabatons', 6, 'Pointed crab-foot sabatons in coral and bone, bronze at the ankle.', { coralplate: 3, bellclaw: 1, bellbronze: 1 }],
]);
armorSetReq('bellwarden', 'bellwardenleather', 42, [
  ['helm', 'bellleatherhelm', 'Scuttlehide Cap', 4, 'A tarred-rope cap under a scuttler\'s lantern-brass brow, two little eye stalks over the forehead.', { scuttlershell: 2, brinegland: 1, coralplate: 1 }],
  ['chest', 'bellleatherchest', 'Scuttlehide Jerkin', 8, 'Sea-dark leather under a fishing net, cork floats along the shoulders and coral plates over the ribs.', { scuttlershell: 4, coralplate: 3, brinegland: 2, bellbronze: 1 }],
  ['arms', 'bellleathergloves', 'Scuttlehide Gloves', 4, 'Rope-wrapped gloves with a pincer of coral plate over the back of each hand.', { scuttlershell: 2, bellclaw: 1 }],
  ['legs', 'bellleatherlegs', 'Scuttlehide Leggings', 6, 'Tarred leggings with coral knee plates and a net bound round the shin.', { scuttlershell: 3, coralplate: 2 }],
  ['boots', 'bellleatherboots', 'Scuttlehide Boots', 4, 'Sea boots capped in coral plate, crusted with barnacles at the toe.', { scuttlershell: 2, coralplate: 1 }],
]);
armorSetReq('bellwarden', 'bellwardencloth', 42, [
  ['helm', 'bellclothhood', 'Brinebell Hood', 3, 'A sea-green hood hemmed in kelp, a small bronze bell at the brow that glows from inside.', { brinegland: 2, scuttlershell: 1 }],
  ['chest', 'bellclothrobe', 'Brinebell Robe', 7, 'Deep sea-green robes, kelp-hemmed, with a row of glowing lancet windows embroidered down the front and a mantle of net.', { brinegland: 5, scuttlershell: 2, tidelight: 1 }],
  ['arms', 'bellclothgloves', 'Brinebell Gloves', 2, 'Gloves under wide sleeves hemmed in kelp, a sea-glass bead glowing at each wrist.', { brinegland: 2, bellclaw: 1 }],
  ['legs', 'bellclothlegs', 'Brinebell Trousers', 4, 'Soft sea-green trousers bound at the knee with tarred rope.', { brinegland: 3, scuttlershell: 1 }],
  ['boots', 'bellclothboots', 'Brinebell Slippers', 2, 'Kelp-woven slippers with a bead of sea glass at the heel.', { brinegland: 2, scuttlershell: 1 }],
  ['book', 'bellbook', 'Belfry Hymnal', 0, 'A drowned hymnal bound in coral plate with bronze corners, a little bell hanging from its clasp and its pages glowing sea-green where the water got in.', { tidelight: 1, bellbronze: 1, coralplate: 2, brinegland: 1 }, { mana: 84, spell: 0.22 }],
]);
armorSetReq('velthra', 'velthraset', 46, [
  ['helm', 'velthhelm', 'Briarheart Crown', 7, 'A mantis-headed helm of lapped elm bark, with two great amber eyes, moss in the seams and a crown of blood-red roses and thorns.', { briarbark: 4, crimsonbloom: 1, blackthorn: 1 }],
  ['chest', 'velthchest', 'Briarheart Cuirass', 13, 'Plates of dark elm bark lapped like a mantis\'s thorax and edged in thorn, with a bead of heartsap glowing at the sternum, a collar of wing-leaves and a ridge of thorns down the back.', { briarbark: 8, queenwing: 2, heartsap: 1, blackthorn: 1 }],
  ['arms', 'veltharms', 'Briarheart Gauntlets', 7, 'Bark vambraces wound in briar under thorned pauldrons, each with a blackthorn scythe-spur folded along the forearm.', { briarbark: 4, blackthorn: 1, thornlingcane: 1 }],
  ['legs', 'velthlegs', 'Briarheart Greaves', 10, 'Lapped bark thigh plates with a rose at each knee and briar binding behind.', { briarbark: 6, queenwing: 1, thornlingcane: 2 }],
  ['boots', 'velthboots', 'Briarheart Sabatons', 7, 'Root-gripped sabatons of ringed bark with three hooked thorns at the toe.', { briarbark: 3, thornlingcane: 2, blackthorn: 1 }],
]);
armorSetReq('velthra', 'velthraleather', 42, [
  ['helm', 'velthleatherhelm', 'Thornling Hood', 5, 'A moss-green leather hood with a briar band round the brow, a thornling seed glowing at its centre and two leaf antennae.', { queenwing: 2, thornlingcane: 2, thornlingseed: 1 }],
  ['chest', 'velthleatherchest', 'Thornling Jerkin', 9, 'Moss-dyed leather under a pair of folded wing-leaves veined in gold, strapped with briar and set with a rose at the throat.', { queenwing: 4, thornlingcane: 4, briarbark: 2, crimsonbloom: 1 }],
  ['arms', 'velthleathergloves', 'Thornling Gloves', 5, 'Leather gloves with a bark bracer and a thorn spur at the elbow.', { thornlingcane: 2, queenwing: 1, blackthorn: 1 }],
  ['legs', 'velthleatherlegs', 'Thornling Leggings', 7, 'Moss-green leggings with bark knee plates and briar wound round the calves.', { queenwing: 3, thornlingcane: 3 }],
  ['boots', 'velthleatherboots', 'Thornling Boots', 5, 'Soft leather boots capped in bark, with a leaf at each heel.', { queenwing: 2, thornlingcane: 2 }],
]);
armorSetReq('velthra', 'velthracloth', 42, [
  ['helm', 'velthclothhood', 'Bloomweave Hood', 4, 'A deep green hood edged with petals, a wreath of small roses round the brow and a bead of sap at its point.', { queenwing: 3, crimsonbloom: 1 }],
  ['chest', 'velthclothrobe', 'Bloomweave Robe', 8, 'Robes of woven wing-leaf in moss and rose, veined in gold sap that glows down to a hem of petals, with a mantle of leaves and a bloom at the clasp.', { queenwing: 6, thornlingseed: 2, heartsap: 1 }],
  ['arms', 'velthclothgloves', 'Bloomweave Gloves', 3, 'Leaf-cuffed gloves under wide petal sleeves, with a rosebud floating over each shoulder.', { queenwing: 2, crimsonbloom: 1 }],
  ['legs', 'velthclothlegs', 'Bloomweave Trousers', 5, 'Soft moss-green trousers tied at the knee with briar cord.', { queenwing: 4, thornlingcane: 1 }],
  ['boots', 'velthclothboots', 'Bloomweave Slippers', 3, 'Leaf slippers with a petal at the toe and a glint of sap at the heel.', { queenwing: 2, thornlingseed: 1 }],
  ['book', 'velthbook', 'Grimoire of the Old Wood', 0, 'A tome bound in lapped elm bark, wound shut with a briar clasp. A crimson bloom grows from its cover around an amber eye of sap.', { heartsap: 1, crimsonbloom: 1, briarbark: 2, queenwing: 1 }, { mana: 92, spell: 0.24 }],
]);
armorSetReq('skyrend', 'skyrendset', 47, [
  ['helm', 'skyrhelm', 'Tempest Crest', 8, 'A gryphon-headed helm of slate plate with a hooked gold beak over the brow, storm-gold eyes and a crest of copper lightning-rod quills raked back over the crown.', { tempesthide: 4, stormquill: 1, skyrtalon: 1 }],
  ['chest', 'skyrchest', 'Tempest Cuirass', 14, 'Slate-blue plate lapped like the gryphon\'s mantle over a white breastplate scalloped in feathers, a storm eye glowing at the sternum and a pair of folded pinions down the back.', { tempesthide: 8, stormplume: 2, stormeye: 1, skyrtalon: 1 }],
  ['arms', 'skyrarms', 'Tempest Gauntlets', 8, 'Gold-scaled vambraces like the gryphon\'s legs, with hooked talons at the knuckles and pauldrons of layered slate feathers.', { tempesthide: 4, skyrtalon: 1, fledgedown: 1 }],
  ['legs', 'skyrlegs', 'Tempest Greaves', 11, 'Silver-grey thigh plates dappled like lion hide, with a copper rivet at each knee and down bound behind.', { tempesthide: 6, stormplume: 1, fledgedown: 2 }],
  ['boots', 'skyrboots', 'Tempest Sabatons', 8, 'Gold-scaled sabatons with three hooked talons at the toe and one at the heel.', { tempesthide: 3, fledgedown: 2, skyrtalon: 1 }],
]);
armorSetReq('skyrend', 'skyrendleather', 43, [
  ['helm', 'skyrleatherhelm', 'Stormfledge Hood', 6, 'A soft slate hood trimmed in fledgling down, a little gold beak over the brow and three copper pin feathers sparking at the crown.', { fledgedown: 2, stormplume: 2, staticpin: 1 }],
  ['chest', 'skyrleatherchest', 'Stormfledge Jerkin', 10, 'Silver-grey hide dappled like a lion\'s, with a mantle of slate feathers over the shoulders and a white bib of down at the throat.', { tempesthide: 2, stormplume: 4, fledgedown: 4, stormquill: 1 }],
  ['arms', 'skyrleathergloves', 'Stormfledge Gloves', 6, 'Hide gloves with gold-scaled cuffs and a talon spur at the wrist.', { fledgedown: 2, stormplume: 1, skyrtalon: 1 }],
  ['legs', 'skyrleatherlegs', 'Stormfledge Leggings', 8, 'Dappled grey leggings with feathered knee guards and copper-buckled straps.', { stormplume: 3, fledgedown: 3 }],
  ['boots', 'skyrleatherboots', 'Stormfledge Boots', 6, 'Soft hide boots with a fringe of slate feathers at the cuff.', { stormplume: 2, fledgedown: 2 }],
]);
armorSetReq('skyrend', 'skyrendcloth', 43, [
  ['helm', 'skyrclothhood', 'Stormweave Hood', 5, 'A deep slate-blue hood barred in white like a hawk\'s wing, with a copper quill pinned at the brow and a spark of static at its point.', { stormplume: 3, stormquill: 1 }],
  ['chest', 'skyrclothrobe', 'Stormweave Robe', 9, 'Robes of storm-grey cloth woven with white pinion bars, lightning stitched in glowing thread from the collar to a hem of cloud, a mantle of feathers and a storm eye at the clasp.', { stormplume: 6, staticpin: 2, stormeye: 1 }],
  ['arms', 'skyrclothgloves', 'Stormweave Gloves', 4, 'Feather-cuffed gloves under wide barred sleeves, with a little cloud floating over each shoulder.', { stormplume: 2, stormquill: 1 }],
  ['legs', 'skyrclothlegs', 'Stormweave Trousers', 6, 'Soft slate trousers tied at the knee with copper wire.', { stormplume: 4, fledgedown: 1 }],
  ['boots', 'skyrclothboots', 'Stormweave Slippers', 4, 'Down-lined slippers with a feather at the toe and a glint of static at the heel.', { stormplume: 2, staticpin: 1 }],
  ['book', 'skyrbook', 'Codex of the Tempest', 0, 'A tome bound in slate-blue pinions under copper corners, clasped with a gold talon. A storm eye set in its cover turns slowly, and the pages crackle when they are turned.', { stormeye: 1, stormquill: 1, tempesthide: 2, stormplume: 1 }, { mana: 96, spell: 0.25 }],
]);
armorSetReq('quagmaw', 'quagmawset', 48, [
  ['helm', 'quaghelm', 'Mirehide Gatorhelm', 9, 'A low dome of moss-slick scale with a gator\'s upper jaw jutting out over the face, a row of yellowed teeth hanging from its lip, slit gold eyes in its brows, glowing gill slits down the cheeks and grave reeds sprouting from the back.', { quaghide: 4, quagfang: 1, quagreed: 1 }],
  ['chest', 'quagchest', 'Mirehide Cuirass', 15, 'Lapped plates of scaled hide hooped in rusted bog iron, gills glowing wisp-green down the flanks, a drowned lantern caged in teeth at the sternum and a crest of grave reeds down the back.', { quaghide: 8, quagreed: 2, quagwisp: 1, quagfang: 1 }],
  ['arms', 'quagarms', 'Mirehide Gauntlets', 9, 'Scaled vambraces with a glowing gill on the forearm and bog-iron gauntlets clawed with teeth, under domed pauldrons each hung with a burning drowned lantern.', { quaghide: 4, quaglantern: 1, boglingclay: 1 }],
  ['legs', 'quaglegs', 'Mirehide Greaves', 12, 'Scaled thigh plates banded in bog iron at the knee and crusted with barnacles.', { quaghide: 6, quagreed: 1, boglingclay: 2 }],
  ['boots', 'quagboots', 'Mirehide Sabatons', 9, 'Webbed sabatons of scale and bog iron with three hooked claws at the toe.', { quaghide: 3, boglingclay: 2, quagfang: 1 }],
]);
armorSetReq('quagmaw', 'quagmawleather', 44, [
  ['helm', 'quagleatherhelm', 'Bogling Hood', 7, 'A mud-slick toad hood with two bulging gold eyes on the crown and a glowing lantern-lure arching over the brow.', { quagreed: 2, boglingclay: 2, boglinglure: 1 }],
  ['chest', 'quagleatherchest', 'Bogling Jerkin', 11, 'Mud-brown leather with a pale toad-belly panel, crossed by two reed bandoliers with pouches of bog clay, a lure glowing at the clasp and a wicker eel-trap on the back.', { quagreed: 4, boglingclay: 4, quaghide: 2, quaglantern: 1 }],
  ['arms', 'quagleathergloves', 'Bogling Grips', 7, 'Webbed leather gloves inside wicker eel-trap bracers, with a frog-skin cap on each shoulder.', { boglingclay: 2, quagreed: 1, quagfang: 1 }],
  ['legs', 'quagleatherlegs', 'Bogling Leggings', 9, 'Mud-slick leggings bound at knee and shin with plaited reed.', { quagreed: 3, boglingclay: 3 }],
  ['boots', 'quagleatherboots', 'Bogling Waders', 7, 'Soft leather waders that splay into webbed toes.', { quagreed: 2, boglingclay: 2 }],
]);
armorSetReq('quagmaw', 'quagmawcloth', 44, [
  ['helm', 'quagclothhood', 'Wispweave Cowl', 6, 'A tall cowl of woven grave reed drawn up into a curling eel crest that glows from inside, with a lantern jaw of wisp-light framing the face.', { quagreed: 3, quaglantern: 1 }],
  ['chest', 'quagclothrobe', 'Wispweave Robe', 10, 'Robes of woven grave reed, peat-dark at the collar to wisp-green at a ragged reed hem, threaded through with glowing gas, a mantle of hanging weed over the shoulders and a drowned lantern on a chain at the hip.', { quagreed: 6, boglinglure: 2, quagwisp: 1 }],
  ['arms', 'quagclothgloves', 'Wispweave Sleeves', 5, 'Deep bell sleeves trailing weed, with a wisp floating over each shoulder.', { quagreed: 2, quaglantern: 1 }],
  ['legs', 'quagclothlegs', 'Wispweave Trousers', 7, 'Peat-dark trousers tied at the knee with reed cord.', { quagreed: 4, boglingclay: 1 }],
  ['boots', 'quagclothboots', 'Wispweave Slippers', 5, 'Peat slippers with a reed cuff and a glint of wisp-light at the toe.', { quagreed: 2, boglinglure: 1 }],
  ['book', 'quagbook', 'Codex of the Drowned Mere', 0, 'A waterlogged tome bound in mirehide, clasped by two gator teeth, with a drowned lantern set in the cover burning wisp-green through glass gone green with age.', { quagwisp: 1, quaglantern: 1, quaghide: 2, quagreed: 1 }, { mana: 100, spell: 0.26 }],
]);
armorSetReq('grimthresh', 'grimthreshset', 48, [
  ['helm', 'grimhelm', 'Wickerheart Gourd', 10, 'A great helm carved from a gourd the size of a cauldron, flame flickering in its eyes and grin, under a crown of rusted iron set with three pitchfork tines.', { grimwicker: 4, grimplume: 1, grimiron: 1 }],
  ['chest', 'grimchest', 'Wickerheart Cuirass', 16, 'Woven wicker banded in rusted iron, its ribs arching over a coal that burns at the breastbone, a skirt of straw at the belt and a bound sheaf with a sickle through it on the back.', { grimwicker: 8, grimrag: 2, grimember: 1, grimiron: 1 }],
  ['arms', 'grimarms', 'Wickerheart Gauntlets', 10, 'Wicker vambraces hooped in iron with a sickle bound along each forearm, under pauldrons of bound straw capped in iron.', { grimwicker: 4, grimiron: 1, grimsheaf: 1 }],
  ['legs', 'grimlegs', 'Wickerheart Greaves', 13, 'Woven wicker greaves in iron hoops, with a coal set in each knee cop.', { grimwicker: 6, grimrag: 1, grimsheaf: 2 }],
  ['boots', 'grimboots', 'Wickerheart Sabatons', 10, 'Iron-shod wicker boots with straw poking out over the tops.', { grimwicker: 3, grimsheaf: 2, grimiron: 1 }],
]);
armorSetReq('grimthresh', 'grimthreshleather', 44, [
  ['helm', 'grimleatherhelm', 'Crowkeeper Hood', 8, 'A stitched sackcloth hood with two bone buttons for eyes and a sewn grin, gathered with twine at the neck, and a crow perched on the crown.', { grimrag: 2, grimsheaf: 2, grimsack: 1 }],
  ['chest', 'grimleatherchest', 'Crowkeeper Coat', 12, 'The farmer\'s long coat, patched in rust and faded green, buttoned in bone and belted with twine, under a mantle of crow feathers.', { grimrag: 4, grimsheaf: 4, grimwicker: 2, grimplume: 1 }],
  ['arms', 'grimleathergloves', 'Crowkeeper Gloves', 8, 'Sackcloth gloves under patched coat sleeves, straw sticking out at the cuffs and crow feathers at the shoulder.', { grimsheaf: 2, grimrag: 1, grimiron: 1 }],
  ['legs', 'grimleatherlegs', 'Crowkeeper Breeches', 10, 'Patched canvas breeches tied with twine at the knee.', { grimrag: 3, grimsheaf: 3 }],
  ['boots', 'grimleatherboots', 'Crowkeeper Boots', 8, 'Boots of sacking bound with twine on wooden soles, straw stuffed in at the tops.', { grimrag: 2, grimsheaf: 2 }],
]);
armorSetReq('grimthresh', 'grimthreshcloth', 44, [
  ['helm', 'grimclothhood', 'Harvestfire Hat', 7, 'A broad straw hat over a hood of coat-cloth, harvest candles burning in its twine band and embers glowing along the hem.', { grimrag: 3, grimplume: 1 }],
  ['chest', 'grimclothrobe', 'Harvestfire Robe', 11, 'Robes of oiled coat-cloth that smoulder from rust brown to living embers at the hem, under a ragged thatch of straw, with a corn dolly tied at the breast.', { grimrag: 6, grimsack: 2, grimember: 1 }],
  ['arms', 'grimclothgloves', 'Harvestfire Gloves', 6, 'Wide sleeves smouldering at the cuff, under a shoulder of thatch.', { grimrag: 2, grimplume: 1 }],
  ['legs', 'grimclothlegs', 'Harvestfire Trousers', 8, 'Soft coat-cloth trousers tied at the knee with twine.', { grimrag: 4, grimsheaf: 1 }],
  ['boots', 'grimclothboots', 'Harvestfire Slippers', 6, 'Slippers of plaited straw with an ember glowing at the heel.', { grimrag: 2, grimsack: 1 }],
  ['book', 'grimbook', 'Almanac of the Last Sheaf', 0, 'A farmer\'s almanac bound in wicker and coat-cloth, its pages stained with smoke. A carved gourd burns on its cover between two crow feathers, and the last page is a calendar that ends at harvest.', { grimember: 1, grimplume: 1, grimwicker: 2, grimrag: 1 }, { mana: 104, spell: 0.27 }],
]);
armorSetReq('sobekar', 'sobekarset', 34, [
  ['helm', 'sobekhelm', 'River King\'s Helm', 3, 'A helm shaped like Sobekar\'s long skull, the snout a visor lined with conical fangs and an amber eye on each cheek, with a sail of five spines and barred membrane down the crown.', { sobekhide: 3, sobekfang: 2, sobekspine: 1 }],
  ['chest', 'sobekchest', 'Sailback Cuirass', 8, 'Banded slate scale plate over an ochre belly panel, a collar of fangs at the throat and the River King\'s sail standing down the back between two rows of black scutes.', { sobekhide: 7, sobekspine: 2, sobeksail: 1, sobekclaw: 1 }],
  ['arms', 'sobekarms', 'Thumbclaw Gauntlets', 3, 'Scaled gauntlets with a hooked black claw over each fist, under pauldrons of lapped scute with a fin of sail membrane.', { sobekhide: 3, sickleclaw: 2 }],
  ['legs', 'sobeklegs', 'River King\'s Greaves', 5, 'Thick banded greaves with a bone knee cop ringed in fangs.', { sobekhide: 5, sobekspine: 1, sobekfang: 1 }],
  ['boots', 'sobekboots', 'River King\'s Sabatons', 3, 'Broad three-toed sabatons of slate scale with black claws and a sail fin at the heel.', { sobekhide: 3, sickleclaw: 2 }],
]);
armorSetReq('sobekar', 'sobekarleather', 30, [
  ['helm', 'sobekleatherhelm', 'Sickleclaw Cowl', 2, 'A cowl of slate hide with a raptor\'s upper jaw for a brow, a crest of teal feathers raised along the crown and barred quills swept back behind each ear.', { sobekhide: 2, sicklequill: 2, sickleclaw: 1 }],
  ['chest', 'sobekleatherchest', 'Sickleclaw Jerkin', 4, 'Banded river hide laced over an ochre belly panel, under a mantle of russet quills barred in black, with a sickle claw for a clasp.', { sobekhide: 5, sicklequill: 3, sickleclaw: 1 }],
  ['arms', 'sobekleathergloves', 'Sickleclaw Gloves', 2, 'Hide gloves with a sickle claw along each bracer and a fan of barred quills at the elbow.', { sobekhide: 2, sickleclaw: 1, sicklequill: 1 }],
  ['legs', 'sobekleatherlegs', 'Sickleclaw Leggings', 3, 'Banded hide leggings strapped at the knee, a row of fangs down the outside seam.', { sobekhide: 4, sobekfang: 1 }],
  ['boots', 'sobekleatherboots', 'Sickleclaw Boots', 2, 'Soft hide boots with a raised sickle claw on the inner toe and a quill cuff.', { sobekhide: 2, sickleclaw: 1 }],
]);
armorSetReq('sobekar', 'sobekarcloth', 30, [
  ['helm', 'sobekclothhood', 'Sailweave Hood', 1, 'A hood of sail membrane, orange barred in dark blue, with a pale eyespot on each side, a fin of spines over the crown and a fang at the brow.', { sobeksail: 2, sobekfang: 1 }],
  ['chest', 'sobekclothrobe', 'Sailweave Robe', 2, 'Robes cut from the River King\'s sail: orange flushing to blood red at the hem, barred in dark blue, eyespots down the front, under a collar of teal crest feathers.', { sobeksail: 4, sobekhide: 2, sicklequill: 2 }],
  ['arms', 'sobekclothgloves', 'Sailweave Gloves', 1, 'Wide sleeves of barred membrane with fang-cream cuffs and a quill at each shoulder.', { sobeksail: 1, sicklequill: 2 }],
  ['legs', 'sobekclothlegs', 'Sailweave Trousers', 2, 'Soft slate trousers barred in blue and tied at the knee with sinew.', { sobekhide: 3, sobeksail: 1 }],
  ['boots', 'sobekclothboots', 'Sailweave Slippers', 1, 'Slate slippers with a small fang at each toe and a red rim.', { sobekhide: 2, sobekfang: 1 }],
  ['book', 'sobekbook', 'Floodplain Codex', 0, 'A book bound in banded river hide with a ring of fangs round an amber eye on the cover, a sail fin of barred membrane down the spine and a hooked claw for a clasp. The pages are always faintly damp.', { sobekhide: 2, sobeksail: 1, sobekfang: 2, sobekclaw: 1 }, { mana: 36, spell: 0.11 }],
]);
armorSetReq('cyclopsking', 'cyclopsset', 75, [
  ['helm', 'cychelm', 'One-Eye Helm', 12, 'A cap of thick giant\'s hide stitched with sinew under a brow of bone, one eye of amber burning in the middle of the forehead, with a copper-banded tusk curving up from each cheek.', { gianthide: 5, giantknuckle: 3, urgothtusk: 1 }],
  ['chest', 'cycchest', 'Herdking Harness', 18, 'Slabs of sun-browned giant\'s hide stitched edge to edge with sinew, crossed by two copper-studded straps that meet at a boss of knucklebones, with a kilt of hide strips hung with bones below the belt.', { gianthide: 10, giantknuckle: 4, urgothtusk: 1 }],
  ['arms', 'cycarms', 'Knucklebone Bracers', 12, 'Hide bracers banded in copper with a row of knucklebones over each fist, under a pauldron of layered hide with a tusk standing on it.', { gianthide: 5, giantknuckle: 4 }],
  ['legs', 'cyclegs', 'Herdking Greaves', 15, 'Greaves of stitched hide banded in copper, a knucklebone for each knee cop.', { gianthide: 8, giantknuckle: 3 }],
  ['boots', 'cycboots', 'Fold-Walker Boots', 12, 'Heavy boots of doubled giant\'s hide wound in sinew, capped in bone at the toe and banded in copper at the ankle.', { gianthide: 5, giantknuckle: 2 }],
]);
armorSetReq('magmalord', 'magmaset', 85, [
  ['helm', 'magmahelm', 'Cindercrust Helm', 13, 'A great helm of black basalt, cracked across the brow and down each cheek with seams of molten rock, fire burning in its eye slit under a crown of black-glass spikes.', { cinderstone: 5, livingember: 3, magmaheart: 1 }],
  ['chest', 'magmachest', 'Cindercrust Cuirass', 20, 'Plates of basalt lapped like cooling lava, every seam between them glowing, round a breast that has cracked open on the molten heart behind it. Spikes of black glass stand along the shoulders.', { cinderstone: 10, livingember: 4, magmaheart: 1 }],
  ['arms', 'magmaarms', 'Cindercrust Gauntlets', 13, 'Basalt gauntlets with molten knuckles under pauldrons of piled crust, fire showing in the cracks.', { cinderstone: 5, livingember: 4 }],
  ['legs', 'magmalegs', 'Cindercrust Greaves', 17, 'Greaves of column basalt with a seam of fire down each thigh and a living ember caged at each knee.', { cinderstone: 8, livingember: 3 }],
  ['boots', 'magmaboots', 'Cindercrust Sabatons', 13, 'Broad sabatons of black crust, glowing at the sole as if they had just stepped out of the flow.', { cinderstone: 5, livingember: 2 }],
]);
armorSetReq('greatsphinx', 'sphinxset', 90, [
  ['helm', 'sphinxhelm', 'Sunlord Nemes', 14, 'A headcloth beaten out of gold and striped in lapis, its lappets falling over the collar, a cobra and a vulture rearing from the brow over a gold mask with sunlight behind its eyes.', { jackalfang: 5, gravelinen: 3, sunplume: 1 }],
  ['chest', 'sphinxchest', 'Sunlord Cuirass', 21, 'Gold scales laid like feathers over a broad collar of lapis, turquoise and carnelian, a winged sun across the breast and a pleated kilt with a jewelled apron hanging from the belt.', { jackalfang: 10, gravelinen: 4, sunplume: 1 }],
  ['arms', 'sphinxarms', 'Sunlord Vambraces', 14, 'Gold vambraces banded in lapis with a scarab on the back of each hand, under pauldrons feathered in lapis, a gold falcon looking out from the top of each.', { jackalfang: 5, gravelinen: 4 }],
  ['legs', 'sphinxlegs', 'Sunlord Greaves', 18, 'Greaves of gold plate over linen, ridged down the shin like a pillar, a sun disc for each knee cop.', { jackalfang: 8, gravelinen: 3 }],
  ['boots', 'sphinxboots', 'Sunlord Sabatons', 14, 'Gold sabatons shaped like a lion\'s paw, lapis between the toes and a claw at the end of each.', { jackalfang: 5, gravelinen: 2 }],
]);
armorSetReq('greatsphinx', 'sphinxleather', 88, [
  ['helm', 'sphinxleatherhelm', 'Jackal Hood', 11, 'A hood of black jackal hide with the ears still standing and the muzzle for a peak, gold round the face and a gold ring at either cheek.', { jackalfang: 4, gravelinen: 3 }],
  ['chest', 'sphinxleatherchest', 'Jackal Harness', 16, 'Black hide laced close over the ribs, crossed by straps of gold-studded leather under a collar of gold and turquoise, with a short kilt of linen strips.', { jackalfang: 7, gravelinen: 5, sunplume: 1 }],
  ['arms', 'sphinxleathergloves', 'Jackal Bracers', 11, 'Black hide bracers wound in written linen, three gold claws laid over the back of each hand.', { jackalfang: 4, gravelinen: 2 }],
  ['legs', 'sphinxleatherlegs', 'Jackal Leggings', 13, 'Close black leggings bound at the thigh and shin in tomb linen, with gold at the knee.', { jackalfang: 5, gravelinen: 4 }],
  ['boots', 'sphinxleatherboots', 'Jackal Treads', 11, 'Soft black boots with a gold claw at each toe and linen wound to the calf. They leave a dog\'s prints.', { jackalfang: 3, gravelinen: 3 }],
]);
armorSetReq('greatsphinx', 'sphinxcloth', 88, [
  ['helm', 'sphinxclothhood', 'Riddlekeeper Crown', 9, 'A tall white crown with a band of gold, a sun disc standing between two plumes at its front and a veil of thin linen behind.', { gravelinen: 5, jackalfang: 1, sunplume: 1 }],
  ['chest', 'sphinxclothrobe', 'Riddlekeeper Robe', 15, 'A robe of white pleated linen under a wide collar of lapis and gold, a girdle hung with scarabs, and the question written down the front of it in blue.', { gravelinen: 10, jackalfang: 2, sunplume: 1 }],
  ['arms', 'sphinxclothgloves', 'Riddlekeeper Sleeves', 8, 'Wide pleated sleeves edged in lapis, with gold bands at the wrist and a finger-stall of gold on each hand.', { gravelinen: 5, jackalfang: 1 }],
  ['legs', 'sphinxclothlegs', 'Riddlekeeper Skirts', 11, 'Pleated linen to the ankle with a blue sash and a gold tassel at each hip.', { gravelinen: 7, jackalfang: 1 }],
  ['boots', 'sphinxclothboots', 'Riddlekeeper Sandals', 8, 'Gold sandals with a sun on the strap. The soles have her enemies painted on them, to be walked on.', { gravelinen: 4, jackalfang: 1 }],
]);
armorSetReq('pittyrant', 'hellset', 95, [
  ['helm', 'hellhelm', 'Pitforged Helm', 15, 'A helm of black iron with a demon\'s brow and a jaw of iron fangs, two great black horns sweeping up from the temples and hellfire in the eye slits.', { hellhide: 5, ravagerclaw: 3, tyranthorn: 1 }],
  ['chest', 'hellchest', 'Pitforged Cuirass', 22, 'Black iron plates bolted over red hide, a horned skull across the breast with fire in its eyes, chains slung from shoulder to belt and a skirt of iron tassets edged like teeth.', { hellhide: 10, ravagerclaw: 4, tyranthorn: 1 }],
  ['arms', 'hellarms', 'Pitforged Gauntlets', 15, 'Iron gauntlets with a claw for every finger, under pauldrons that are horned skulls with black spikes standing behind them.', { hellhide: 5, ravagerclaw: 4 }],
  ['legs', 'helllegs', 'Pitforged Greaves', 19, 'Greaves of black iron with a seam of hellfire down each shin and a fanged mouth for each knee.', { hellhide: 8, ravagerclaw: 3 }],
  ['boots', 'hellboots', 'Pitforged Sabatons', 15, 'Heavy sabatons cloven like a hoof, shod in black iron, that leave a print that smokes.', { hellhide: 5, ravagerclaw: 2 }],
]);
armorSetReq('pittyrant', 'hellleather', 93, [
  ['helm', 'hellleatherhelm', 'Ravager Cowl', 12, 'A cowl of blood-red hide with two short black horns sewn in over the brow and a half mask of iron teeth.', { hellhide: 4, ravagerclaw: 2 }],
  ['chest', 'hellleatherchest', 'Ravager Jerkin', 17, 'Red demon hide with the brands still in it, laced up the sides with chain, black claws standing along the shoulders and an iron buckle like a biting mouth.', { hellhide: 9, ravagerclaw: 3, tyranthorn: 1 }],
  ['arms', 'hellleathergloves', 'Ravager Grips', 12, 'Red hide gloves with a black claw strapped along each knuckle and chain wound to the elbow.', { hellhide: 3, ravagerclaw: 3 }],
  ['legs', 'hellleatherlegs', 'Ravager Leggings', 14, 'Close red leggings with straps of black leather at the thigh and a claw bound across each knee.', { hellhide: 6, ravagerclaw: 2 }],
  ['boots', 'hellleatherboots', 'Ravager Boots', 12, 'Black boots with red hide turned down at the calf and two claws at the toe.', { hellhide: 4, ravagerclaw: 2 }],
]);
armorSetReq('pittyrant', 'hellcloth', 93, [
  ['helm', 'hellclothhood', 'Soulflame Hood', 10, 'A deep black hood edged in red, a ring of small black horns round the brow and one flame hanging over it.', { hellhide: 4, ravagerclaw: 1, tyranthorn: 1 }],
  ['chest', 'hellclothrobe', 'Soulflame Robe', 16, 'Black robes that turn red toward the hem and end in tongues of flame, a stole of brands down the front and a burning skull for a clasp.', { hellhide: 9, ravagerclaw: 2, tyranthorn: 1 }],
  ['arms', 'hellclothgloves', 'Soulflame Sleeves', 9, 'Long torn sleeves, black at the shoulder and burning at the cuff, over hands wound in thin chain.', { hellhide: 4, ravagerclaw: 2 }],
  ['legs', 'hellclothlegs', 'Soulflame Skirts', 12, 'Layered black skirts, each layer a little redder than the one above, with a chain girdle hung with small keys.', { hellhide: 6, ravagerclaw: 1 }],
  ['boots', 'hellclothboots', 'Soulflame Slippers', 9, 'Black slippers with a red flame up the back of each heel. They make no sound and a little smoke.', { hellhide: 3, ravagerclaw: 1 }],
]);
armorSetReq(VOLC, 'volcanumset', 40, [
  ['helm', 'volchelm', 'Cinderscale Helm', 4, 'An obsidian helm with purple spines and eyes that glow like vents.', { cinderscale: 4, spirehorn: 1, lavavein: 1 }],
  ['chest', 'volcchest', 'Cinderscale Cuirass', 10, 'Black plate with a hearth core at the sternum and lava running the seams.', { cinderscale: 8, lavavein: 2, hearthcore: 1, ashmembrane: 1 }],
  ['arms', 'volcarms', 'Cinderscale Gauntlets', 4, 'Obsidian gauntlets with talon knuckles and a lava line down each vambrace.', { cinderscale: 4, obsidianclaw: 2, lavavein: 1 }],
  ['legs', 'volclegs', 'Cinderscale Greaves', 7, 'Heavy cinder greaves. The knees are purple crystal, the seams still hot.', { cinderscale: 6, lavavein: 1, cinderhide: 2 }],
  ['boots', 'volcboots', 'Cinderscale Sabatons', 4, 'Broad obsidian boots with pale talon toes.', { cinderscale: 3, obsidianclaw: 2, cinderhide: 1 }],
]);
armorSetReq(VOLC, 'volcanumleather', 36, [
  ['helm', 'volcleatherhelm', 'Ashhide Cowl', 3, 'Black hide with a purple fin and an ember brow.', { cinderhide: 4, obsidianclaw: 1 }],
  ['chest', 'volcleatherchest', 'Ashhide Jerkin', 6, 'Cinder hide laced with lava-vein cord and a scale collar.', { cinderhide: 7, cinderscale: 3, lavavein: 1 }],
  ['arms', 'volcleathergloves', 'Ashhide Gloves', 3, 'Dark hide gloves with obsidian talon bracers.', { cinderhide: 3, obsidianclaw: 1 }],
  ['legs', 'volcleatherlegs', 'Ashhide Leggings', 4, 'Fitted black leggings with scale knees and ember stitching.', { cinderhide: 5, cinderscale: 2 }],
  ['boots', 'volcleatherboots', 'Ashhide Boots', 3, 'Soft-soled boots with a pale talon toe cap.', { cinderhide: 3, obsidianclaw: 1 }],
]);
armorSetReq(VOLC, 'volcanumcloth', 36, [
  ['helm', 'volcclothhood', 'Magmaweave Hood', 2, 'A purple hood with an ember gem and a trailing point.', { ashmembrane: 3, cinderhide: 1 }],
  ['chest', 'volcclothrobe', 'Magmaweave Robe', 5, 'Ash-membrane robes with a hearth-core clasp and lava hem stitching.', { ashmembrane: 6, cinderhide: 2, hearthcore: 1 }],
  ['arms', 'volcclothgloves', 'Magmaweave Gloves', 1, 'Purple gloves under flared cuffs threaded with lava.', { ashmembrane: 2, obsidianclaw: 1 }],
  ['legs', 'volcclothlegs', 'Magmaweave Trousers', 3, 'Light membrane trousers with an ember sash at each knee.', { ashmembrane: 4, cinderhide: 1 }],
  ['boots', 'volcclothboots', 'Magmaweave Slippers', 1, 'Silent slippers that glow at the heel.', { ashmembrane: 2, cinderhide: 1 }],
  ['book', 'volcbook', 'Hearthcore Grimoire', 0, 'A membrane-bound tome clasped around a hearth core. The pages radiate heat.', { hearthcore: 1, ashmembrane: 3, spirehorn: 1, cinderhide: 1 }, { mana: 70, spell: 0.18 }],
]);

armorSet(YETI_ARMOR, 'yetiset', [
  ['helm', 'yetihelm', 'Glacierplate Helm', 2, 'A snarling yeti-skull helm of frost-shard plate with a fang-lined maw, swept ice crests and glowing blue eyes.', { frostshard: 3, rimefur: 2, yetifang: 1 }],
  ['chest', 'yetichest', 'Glacierplate Cuirass', 4, 'Blue ice plate under a collar of rime fur, strapped across with brown leather and a frostheart burning at the sternum.', { frostshard: 6, rimefur: 4, yetihide: 2, frostheart: 1 }],
  ['arms', 'yetiarms', 'Glacierplate Gauntlets', 2, 'Fur-cuffed ice vambraces under crystal-spiked pauldrons. The knuckles come with glacier claws.', { frostshard: 3, glacierclaw: 2, rimefur: 2 }],
  ['legs', 'yetilegs', 'Glacierplate Greaves', 3, 'Heavy frost-plate thighs, rime-fur knee guards and a hanging hide faulds with ice shards.', { frostshard: 4, rimefur: 3, yetihide: 1 }],
  ['boots', 'yetiboots', 'Glacierplate Boots', 2, 'Great furred boots with ice-claw toes that bite into the snow.', { frostshard: 2, rimefur: 2, glacierclaw: 2 }],
]);
armorSet(YETI_ARMOR, 'yetileather', [
  ['helm', 'yetileatherhelm', 'Rimehide Hood', 1, 'A fur-trimmed hide hood with frost-bright tufts and a fang clasp.', { yetihide: 3, rimefur: 1 }],
  ['chest', 'yetileatherchest', 'Rimehide Jerkin', 3, 'Frost-stiff yeti hide with a shaggy collar and crossed leather straps.', { yetihide: 5, rimefur: 4 }],
  ['arms', 'yetileathergloves', 'Rimehide Gloves', 1, 'Fur-backed hide gloves with a glacier-claw bracer on each wrist.', { yetihide: 2, glacierclaw: 1 }],
  ['legs', 'yetileatherlegs', 'Rimehide Leggings', 2, 'Thick fur-banded leggings that shrug off the cold.', { yetihide: 4, rimefur: 2 }],
  ['boots', 'yetileatherboots', 'Rimehide Boots', 1, 'Deep-furred boots with claw-bone toe caps.', { yetihide: 2, rimefur: 1 }],
]);
armorSet(YETI_ARMOR, 'yeticloth', [
  ['helm', 'yeticlothhood', 'Frostweave Hood', 1, 'A deep frost-white hood edged in rime fur with a floating ice-shard brow.', { rimefur: 3, yetihide: 1 }],
  ['chest', 'yeticlothrobe', 'Frostweave Robe', 3, 'Layered rime-fur robes with a frostheart clasp and a hem of tiny hanging icicles.', { rimefur: 6, yetihide: 2, frostheart: 1 }],
  ['arms', 'yeticlothgloves', 'Frostweave Gloves', 0, 'Soft fur mitts under flared cuffs of frosted thread.', { rimefur: 3, glacierclaw: 1 }],
  ['legs', 'yeticlothlegs', 'Frostweave Trousers', 1, 'Fur-lined trousers tied with a blue frost-silk sash at each knee.', { rimefur: 4, yetihide: 1 }],
  ['boots', 'yeticlothboots', 'Frostweave Slippers', 0, 'Fur slippers that never leave a footprint in the snow.', { rimefur: 3, yetihide: 1 }],
  ['book', 'yetibook', 'Frostheart Grimoire', 0, 'A hide-bound tome rimed with frost and clasped with a fang. A caged frostheart pulses on its cover.', { frostheart: 1, rimefur: 3, yetifang: 1, yetihide: 1 }, { mana: 24, spell: 0.07 }],
]);

const TIGER = 'tiger';
const RAPTOR = 'raptor';
const PIRATE = 'pirate';
const CURSED = 'cursedpirate';

GEAR.push(
  weapon('tigerclaws', 'dual', 'Twin Tigerclaws', TIGER, 'Two curved claw blades banded in orange and black, each in a hide-wrapped grip. They rake in quick pairs.', { tigerclaw: 4, tigerskin: 2 }, M('dual', 11, 2.2, 1.8, 0.27, 0.11, 6, 3, 'Dual swords. Banded tiger claws.')),
  weapon('tigershortbow', 'shortbow', 'Stalker Shortbow', TIGER, 'A compact bow wound in striped hide, with a hooked claw at each tip. Built for ambushes at close range.', { tigerskin: 2, tigerclaw: 2 }, R('shortbow', 12, 0.34, 5, 'A short bow. Quick, quiet draws.')),
  weapon('tigerspear', 'spear', 'Pounce Spear', TIGER, 'A hooked tiger-claw head on a shaft wrapped in striped hide, with a tuft of white fur at the collar.', { tigerclaw: 3, tigerskin: 2 }, M('twohand', 18, 3.4, 1.0, 0.45, 0.2, 10, 4, 'Two-handed. A long, springing thrust.')),

  weapon('raptorsaber', 'onesword', 'Sickleclaw Saber', RAPTOR, 'A single great raptor claw, ground into a curved saber and set in an olive and tan scale-wrapped grip.', { raptorclaw: 3, raptorskin: 2 }, M('swordshield', 16, 2.6, 2.1, 0.36, 0.15, 9, 5, 'Sword and shield. A curved sickle blade.')),
  weapon('raptorcrossbow', 'crossbow', 'Talonlock Crossbow', RAPTOR, 'A stock of mosaic raptor scales and a pair of sickle-claw prod arms. It throws a bolt like a pouncing talon.', { raptorskin: 3, raptorclaw: 2 }, R('crossbow', 17, 0.64, 8, 'A crossbow. Talon-tipped bolts.')),
  weapon('raptorscythe', 'scythe', 'Sicklefoot Scythe', RAPTOR, 'A huge sickle claw on a scale-wrapped haft. It sweeps the way a raptor kills: wide, and all at once.', { raptorclaw: 4, raptorskin: 2 }, M('twohand', 18, 2.9, 2.7, 0.56, 0.24, 12, 6, 'Two-handed. Long reach, wide sweep.')),

  weapon('piratecutlass', 'onesword', 'Buccaneer Cutlass', PIRATE, 'A curved steel blade under a gold shell guard, in a grip wrapped with brown leather. Every dock rat has one.', { scimitar: 2, pirategold: 1 }, M('swordshield', 16, 2.6, 2.1, 0.36, 0.15, 9, 5, 'Sword and shield. A quick, curved cutlass.')),
  weapon('piratedual', 'dual', 'Twin Scimitars', PIRATE, 'Two curved scimitars with gold guards and brown-wrapped grips. A cutthroat never fights with just one.', { scimitar: 3, pirategold: 2 }, M('dual', 11, 2.3, 1.9, 0.27, 0.11, 6, 3, 'Dual swords. Matched scimitars.')),
  weapon('piratecleaver', 'twosword', 'Captain\'s Greatcutlass', PIRATE, 'A big curved two-handed blade with a gold shell guard and a red-wrapped grip. A captain\'s blade, and it shows.', { scimitar: 3, pirategold: 2, piratebone: 1 }, M('twohand', 23, 3.0, 2.6, 0.6, 0.27, 14, 8, 'Two-handed. A captain\'s heavy blade.')),
  weapon('buccaneergun', 'crossbow', 'Buccaneer Crossbow', PIRATE, 'A brass-banded stock with gold trim and a scimitar blade lashed on as a bayonet. It shoots, and it stabs.', { scimitar: 1, pirategold: 3, piratebone: 1 }, R('crossbow', 17, 0.64, 8, 'A crossbow. Bayonet-fitted.')),

  weapon('cursedblade', 'onesword', 'Cursed Cutlass', CURSED, 'A rusty, blood-stained blade with a faint green glow in the fuller and a grip of yellowed bone. It has never been cleaned, and it has never needed to be.', { scimitar: 1, piratebone: 3, pirategold: 1 }, M('swordshield', 17, 2.6, 2.1, 0.36, 0.15, 9, 5, 'Sword and shield. Cursed, rusted steel.')),
  weapon('bonestaff', 'staff', 'Deadman\'s Staff', CURSED, 'A skull and crossbones atop a shaft of bone, ringed in gold and trailing a green wisp. It throws spectral orbs.', { piratebone: 4, pirategold: 2 }, R('staff', 12, 0.56, 6, 'A war staff. Spectral orbs.', { spell: true, proj: 'orb', shotLabel: 'Orb' })),
);


GEAR.push(
  weapon('tigerhammer', 'hammer', 'Stripeclaw Crusher', TIGER, 'A bronze-faced compact hammer with paired tiger-claw hooks and a striped hide grip, shaped for pouncing blows with a shield.', { tigerclaw: 3, tigerskin: 3 }, M('swordshield', 15, 2.4, 2.0, 0.5, 0.22, 9, 5, 'One-handed. Tiger-claw hooks and a striped hide haft.')),
  weapon('raptorhammer', 'hammer', 'Talonfall Hammer', RAPTOR, 'A narrow, angled chitin head with hooked raptor talons, mosaic scale inlays, and a quick counterweighted grip.', { raptorclaw: 3, raptorskin: 3 }, M('swordshield', 18, 2.4, 2.0, 0.48, 0.21, 10, 6, 'One-handed. A fast talon-headed hammer.')),
  weapon('piratehammer', 'hammer', 'Quartermaster\'s Goldbreaker', PIRATE, 'A brass-capped shipwright hammer with a coin-bright boss, iron rims, and salt-dark wood wrapped in red leather.', { scimitar: 1, pirategold: 3, piratebone: 1 }, M('swordshield', 18, 2.4, 2.0, 0.5, 0.22, 10, 6, 'One-handed. Brass, iron, and hard ship timber.')),
  weapon('cursedhammer', 'hammer', 'Deadman\'s Grudge', CURSED, 'A yellowed skull is bolted into a rusted iron striking head, with crossed bones, grave-green fire, and a ragged bone haft.', { piratebone: 4, pirategold: 2, scimitar: 1 }, M('swordshield', 21, 2.5, 2.0, 0.52, 0.23, 11, 7, 'One-handed. Gravefire burns through the bone head.'), { reqLevel: 7 }),
  weapon('sandwormhammer', 'hammer', 'Dunebreaker', 'sandworm', 'A layered worm-plate head ridged like a dune, with a sand-spine breaker point and a hide-lashed haft.', { wormplate: 4, sandspine: 3 }, M('swordshield', 16, 2.4, 2.0, 0.5, 0.22, 9, 5, 'One-handed. Layered dune plate drives through armor.')),
  weapon('scorpionhammer', 'hammer', 'Stingtail Mauler', 'scorpion', 'A bronze-gold chitin head with hooked pincers and a raised scorpion sting, balanced on a segmented grip.', { scorpchitin: 4, scorpsting: 2 }, M('swordshield', 19, 2.4, 2.0, 0.51, 0.23, 10, 6, 'One-handed. Chitin plates and a venom-point spike.')),
  weapon('orcwarhammer', 'hammer', 'Orc Breaker', 'orcscout', 'A rough iron hammer head with a chipped wedge face, riveted spikes, and a crude hide-wrapped handle.', {}, M('swordshield', 13, 2.4, 2.0, 0.5, 0.22, 9, 5, 'One-handed. Crude iron, heavy enough to stagger.'), { found: true }),
  weapon('demonhammer', 'hammer', 'Hellforged Ruin', 'demonknight', 'A jagged black plate hammer with red hellfire fissures, a horned striking face, and a reinforced demon-forged haft.', {}, M('swordshield', 28, 2.6, 2.0, 0.54, 0.24, 12, 8, 'One-handed. Hellfire-forged plate breaker.'), { found: true, reqLevel: 11 }),
  weapon('wardenhammer', 'hammer', 'Fieldwarden Balance', 'keepwarden', 'A black-and-white split-face hammer, one side wreathed in ember-red and the other marked with a pale blue cross.', {}, M('swordshield', 30, 2.6, 2.0, 0.54, 0.24, 12, 8, 'One-handed. A balanced relic of both keep armies.'), { found: true, reqLevel: 12 }),
);

GEAR.push(
  { id: 'pirateshield', type: 'armor', slot: 'shield', name: 'Buccaneer Buckler', monster: PIRATE, set: 'pirateset', def: 2, desc: 'A round buckler of planked wood in an iron rim, with a gold skull riveted to the boss.', recipe: { scimitar: 3, pirategold: 2, piratebone: 1 } },
);

armorSet(TIGER, 'tigerleather', [
  ['helm', 'tigerleatherhelm', 'Tigerskin Cowl', 1, 'A close hide cowl with two black-tipped tiger ears and striped brow bands.', { tigerskin: 2, tigerclaw: 1 }],
  ['chest', 'tigerleatherchest', 'Tigerskin Jerkin', 2, 'A striped orange and black jerkin with a white fur ruff at the chest and a claw-toggle lace.', { tigerskin: 6, tigerclaw: 1 }],
  ['arms', 'tigerleathergloves', 'Tigerskin Bracers', 1, 'Striped hide gloves with a hooked claw on each bracer.', { tigerskin: 2, tigerclaw: 1 }],
  ['legs', 'tigerleatherlegs', 'Tigerskin Leggings', 2, 'Banded leggings in orange and black, strapped at the knee.', { tigerskin: 4, tigerclaw: 1 }],
  ['boots', 'tigerleatherboots', 'Pawfall Boots', 1, 'Soft-soled hide boots with white paw toes. They make no sound at all.', { tigerskin: 2, tigerclaw: 1 }],
]);
armorSet(TIGER, 'tigercloth', [
  ['helm', 'tigerclothhood', 'Stripeweave Hood', 1, 'An orange hood with black stripes, a pale brow and two small ear points.', { tigerskin: 2, tigerclaw: 1 }],
  ['chest', 'tigerclothrobe', 'Stripeweave Robe', 2, 'Flowing orange robes striped in black, with a white collar and a claw clasp.', { tigerskin: 5, tigerclaw: 2 }],
  ['arms', 'tigerclothgloves', 'Stripeweave Gloves', 0, 'Soft striped gloves under wide cuffs with a pale fur edge.', { tigerskin: 2, tigerclaw: 1 }],
  ['legs', 'tigerclothlegs', 'Stripeweave Trousers', 1, 'Striped trousers tied at the knee with black cord.', { tigerskin: 3, tigerclaw: 1 }],
  ['boots', 'tigerclothboots', 'Stripeweave Slippers', 0, 'Silent slippers with white toes, striped like the rest.', { tigerskin: 2, tigerclaw: 1 }],
  ['book', 'tigerbook', 'Tigerclaw Grimoire', 0, 'A striped hide cover with a claw clasp and one watchful yellow eye.', { tigerskin: 2, tigerclaw: 2 }, { mana: 14, spell: 0.045 }],
]);

armorSet(RAPTOR, 'raptorleather', [
  ['helm', 'raptorleatherhelm', 'Raptorhide Cowl', 1, 'A mosaic-scaled hood with a grey crest of spikes running over the crown.', { raptorskin: 2, raptorclaw: 1 }],
  ['chest', 'raptorleatherchest', 'Raptorhide Jerkin', 2, 'Olive and tan mosaic hide with grey spike-ridge shoulders and a laced front.', { raptorskin: 6, raptorclaw: 1 }],
  ['arms', 'raptorleathergloves', 'Raptorhide Gloves', 1, 'Mosaic hide gloves with a sickle claw on each bracer.', { raptorskin: 2, raptorclaw: 1 }],
  ['legs', 'raptorleatherlegs', 'Raptorhide Leggings', 2, 'Scaled leggings in olive and tan with grey knee spikes.', { raptorskin: 4, raptorclaw: 1 }],
  ['boots', 'raptorleatherboots', 'Raptorhide Boots', 1, 'Three-toed hide boots with a sickle claw on each heel.', { raptorskin: 2, raptorclaw: 1 }],
]);
armorSet(RAPTOR, 'raptorcloth', [
  ['helm', 'raptorclothhood', 'Mosaicweave Hood', 1, 'A tan and olive hood with a small grey crest and an orange eye-stud at the brow.', { raptorskin: 2, raptorclaw: 1 }],
  ['chest', 'raptorclothrobe', 'Mosaicweave Robe', 2, 'Robes woven in a scale mosaic of olive and tan, with a grey spiked collar.', { raptorskin: 5, raptorclaw: 2 }],
  ['arms', 'raptorclothgloves', 'Mosaicweave Gloves', 0, 'Scale-patterned gloves under flared grey-edged cuffs.', { raptorskin: 2, raptorclaw: 1 }],
  ['legs', 'raptorclothlegs', 'Mosaicweave Trousers', 1, 'Mosaic trousers tied at the knee with olive cord.', { raptorskin: 3, raptorclaw: 1 }],
  ['boots', 'raptorclothboots', 'Mosaicweave Slippers', 0, 'Soft scale-patterned slippers with a tiny claw toe.', { raptorskin: 2, raptorclaw: 1 }],
  ['book', 'raptorbook', 'Raptorclaw Grimoire', 0, 'A mosaic-scale cover with a sickle-claw clasp and an orange eye.', { raptorskin: 2, raptorclaw: 2 }, { mana: 14, spell: 0.045 }],
]);

const REX = 'trex';
GEAR.push(
  weapon('rexblade', 'onesword', 'Fangsplitter', REX, 'A single serrated rex fang, set red root and all into a claw guard and a striped-hide grip.', { rexfang: 3, rexhide: 2, rexclaw: 1 }, M('swordshield', 44, 2.7, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. One great serrated fang.'), { reqLevel: 34 }),
  weapon('rexgreatsword', 'twosword', 'Tyrant\'s Jaw', REX, 'A whole lower jawbone, ground into a cleaver. The teeth are still in it, all along the edge.', { rexbone: 2, rexfang: 4, rexhide: 2 }, M('twohand', 66, 3.1, 2.6, 0.62, 0.28, 14, 10, 'Two-handed. Bites as it cuts.'), { reqLevel: 38 }),
  weapon('rexhammer', 'hammer', 'Skullcrusher War Hammer', REX, 'A dense rex-bone striking head ringed with toe claws, mounted on a striped-hide haft balanced for one-handed combat.', { rexbone: 3, rexclaw: 3, rexhide: 1 }, M('swordshield', 60, 2.5, 2.0, 0.53, 0.24, 12, 8, 'One-handed. Bone-heavy hammer built for shield fighting.'), { reqLevel: 38 }),
  weapon('rexspear', 'spear', 'Fang Lance', REX, 'A long rex fang lashed to a bone shaft, with a collar of red-striped hide.', { rexfang: 2, rexbone: 1, rexhide: 2 }, M('twohand', 50, 3.5, 1.0, 0.44, 0.19, 10, 5, 'Two-handed. Long, serrated reach.'), { reqLevel: 34 }),
  weapon('rexbow', 'longbow', 'Jawbone Longbow', REX, 'Two curved jawbones joined at a hide grip, still lined with teeth along the belly.', { rexbone: 2, rexhide: 2, rexfang: 1 }, R('longbow', 40, 0.5, 7, 'A longbow. Heavy, bone-backed draw.'), { reqLevel: 34 }),
  weapon('rexcrossbow', 'crossbow', 'Tyrantlock Crossbow', REX, 'A bone stock wrapped in striped hide and a prod of two toe claws. The bolt leaves like a bite.', { rexbone: 1, rexclaw: 2, rexhide: 3 }, R('crossbow', 46, 0.64, 8, 'A crossbow. Slow and crushing.'), { reqLevel: 36 }),
  weapon('rexstaff', 'staff', 'Amber Eye Staff', REX, 'A bone staff crowned with a small rex skull. Its amber eye still burns, and it spits that fire.', { rexbone: 2, rexfang: 2, rexhide: 1 }, R('staff', 32, 0.6, 6, 'A war staff. Amber fire.', { spell: true, proj: 'ember', shotLabel: 'Ember' }), { reqLevel: 34 }),
);
armorSetReq(REX, 'rexset', 36, [
  ['helm', 'rexhelm', 'Tyrant Helm', 3, 'Olive scale plate shaped like a rex skull, with a fang-lined visor and amber eye studs.', { rexhide: 3, rexfang: 2, rexbone: 1 }],
  ['chest', 'rexchest', 'Tyrant Cuirass', 9, 'Heavy green scale plate raked with red, a ridge of dark scutes down the back.', { rexhide: 7, rexbone: 2, rexclaw: 1 }],
  ['arms', 'rexarms', 'Tyrant Gauntlets', 3, 'Scaled gauntlets with a grey toe claw over each knuckle.', { rexhide: 3, rexclaw: 2 }],
  ['legs', 'rexlegs', 'Tyrant Greaves', 6, 'Thick scale greaves with fang-cream knee guards.', { rexhide: 5, rexbone: 1, rexfang: 1 }],
  ['boots', 'rexboots', 'Tyrant Sabatons', 3, 'Three-toed sabatons with grey claws. The ground knows when you walk.', { rexhide: 3, rexclaw: 2 }],
]);
armorSetReq(REX, 'rexleather', 32, [
  ['helm', 'rexleatherhelm', 'Rexhide Cowl', 2, 'A green hide cowl striped in red, with a fang at each temple.', { rexhide: 3, rexfang: 1 }],
  ['chest', 'rexleatherchest', 'Rexhide Jerkin', 5, 'Striped rex hide over a tan belly panel, laced with sinew.', { rexhide: 6, rexclaw: 1 }],
  ['arms', 'rexleathergloves', 'Rexhide Gloves', 2, 'Hide gloves with a small grey claw on each bracer.', { rexhide: 2, rexclaw: 1 }],
  ['legs', 'rexleatherlegs', 'Rexhide Leggings', 4, 'Green leggings raked with red stripes, strapped at the knee.', { rexhide: 4, rexbone: 1 }],
  ['boots', 'rexleatherboots', 'Rexhide Boots', 2, 'Heavy three-toed boots with fang-cream toe caps.', { rexhide: 2, rexclaw: 1 }],
]);
armorSetReq(REX, 'rexcloth', 32, [
  ['helm', 'rexclothhood', 'Rexweave Hood', 1, 'A green hood striped in red, with a fang-cream brow band.', { rexhide: 2, rexfang: 1 }],
  ['chest', 'rexclothrobe', 'Rexweave Robe', 3, 'Robes woven in olive and red stripes, with a collar of small fangs.', { rexhide: 5, rexfang: 2 }],
  ['arms', 'rexclothgloves', 'Rexweave Gloves', 1, 'Striped gloves under wide cream cuffs.', { rexhide: 2, rexclaw: 1 }],
  ['legs', 'rexclothlegs', 'Rexweave Trousers', 2, 'Striped trousers tied at the knee with sinew cord.', { rexhide: 3, rexbone: 1 }],
  ['boots', 'rexclothboots', 'Rexweave Slippers', 1, 'Soft slippers with a tiny claw at each toe.', { rexhide: 2, rexclaw: 1 }],
  ['book', 'rexbook', 'Amber Eye Grimoire', 0, 'A striped hide cover with a fang clasp and one burning amber eye.', { rexhide: 2, rexfang: 2, rexbone: 1 }, { mana: 40, spell: 0.12 }],
]);

armorSet(PIRATE, 'pirateset', [
  ['helm', 'piratehelm', 'Buccaneer Tricorn', 2, 'A navy plate tricorn with a gold-trimmed brim, a red bandana beneath and a gold skull badge.', { scimitar: 2, pirategold: 1 }],
  ['chest', 'piratechest', 'Buccaneer Coat', 3, 'A navy plate coat with a double row of gold buttons, gold cuffs and a brown belt with a gold buckle.', { scimitar: 5, pirategold: 2 }],
  ['arms', 'piratearms', 'Buccaneer Gauntlets', 2, 'Navy plate gauntlets with wide gold cuffs and a gold-rimmed pauldron.', { scimitar: 2, pirategold: 1 }],
  ['legs', 'piratelegs', 'Buccaneer Greaves', 2, 'Navy plate greaves with brown straps and gold knee caps.', { scimitar: 4, pirategold: 1 }],
  ['boots', 'pirateboots', 'Buccaneer Boots', 1, 'Tall navy boots with folded cuffs and a gold buckle on each.', { scimitar: 2, pirategold: 1 }],
]);
armorSet(CURSED, 'piratecloth', [
  ['helm', 'pirateclothhood', 'Deadman Bandana', 1, 'A red bandana knotted over a black hood, with a small gold skull pin.', { piratebone: 2, pirategold: 1 }],
  ['chest', 'pirateclothrobe', 'Deadman Coat', 3, 'A black-red coat robe with bone buttons and a bone-and-gold trim along the hem.', { piratebone: 5, pirategold: 2, scimitar: 1 }],
  ['arms', 'pirateclothgloves', 'Deadman Gloves', 0, 'Black gloves under red cuffs with a bone stud and a gold edge.', { piratebone: 2, pirategold: 1 }],
  ['legs', 'pirateclothlegs', 'Deadman Trousers', 1, 'Black trousers with a red sash and bone toggles at the knee.', { piratebone: 3, pirategold: 1 }],
  ['boots', 'pirateclothboots', 'Deadman Slippers', 0, 'Black slippers with a bone toe and a gold buckle.', { piratebone: 2, pirategold: 1 }],
  ['book', 'piratebook', 'Cursed Logbook', 0, 'A black and red logbook with a skull clasp that glows a faint, sickly green.', { piratebone: 3, pirategold: 2 }, { mana: 22, spell: 0.065 }],
]);


const DEMON_K = 'demonknight';
const HOLY_K = 'holyknight';
function foundSet(monster, set, defs) {
  for (const [slot, id, name, def, desc] of defs) GEAR.push({ id, type: 'armor', slot, name, monster, set, def, desc, recipe: {}, found: true });
}
GEAR.push(
  {
    id: 'demonsword', type: 'weapon', wtype: 'onesword', name: 'Hellrend Greatsword', monster: DEMON_K, held: 'demonsword', found: true,
    desc: 'A tall serrated blade of black iron, its fuller cracked open and glowing red. The Demon Knight carries it point-up.',
    recipe: {},
    item: { id: 'demonsword', icon: 'demonsword', name: 'Hellrend Greatsword', kind: 'melee', style: 'swordshield', dmg: 23, reach: 2.9, arc: 2.3, dur: 0.42, hit: 0.18, stam: 11, knock: 7, held: 'demonsword', desc: 'Sword and shield. A serrated blade of hellfire.' },
    stats: [['Damage', 23], ['Reach', '2.9'], ['Style', 'Sword & Shield']],
  },
  {
    id: 'holyhammer', type: 'weapon', wtype: 'hammer', name: 'Smiterfall War Hammer', monster: HOLY_K, held: 'holyhammer', found: true,
    desc: 'A block of runed stone in a gold frame on a ribbed haft, lit by glowing blue crosses. It lands like a verdict.',
    recipe: {},
    item: { id: 'holyhammer', icon: 'holyhammer', name: 'Smiterfall War Hammer', kind: 'melee', style: 'swordshield', dmg: 36, reach: 2.7, arc: 2.0, dur: 0.54, hit: 0.24, stam: 12, knock: 8, held: 'holyhammer', desc: 'One-handed. A rune-lit holy stone hammer.' },
    stats: [['Damage', 36], ['Reach', '2.7'], ['Style', 'Sword & Shield']],
  },
  {
    id: 'ashenbrand', type: 'weapon', wtype: 'onesword', name: 'Ashen Brand', monster: 'keepwarden', held: 'ironsword', found: true, reqLevel: 12,
    desc: 'A straight iron blade darkened by the Endless Field, with a fuller of cinder-red and a crossguard split black and gold. Stronger than budge steel, short of a knight\'s own arm.',
    recipe: {},
    item: { id: 'ashenbrand', icon: 'ironsword', name: 'Ashen Brand', kind: 'melee', style: 'swordshield', dmg: 20, reach: 2.5, arc: 2.1, dur: 0.4, hit: 0.16, stam: 9, knock: 5, held: 'ironsword', desc: 'Sword and shield. Cinder-dark iron from the field between the keeps.' },
    stats: [['Damage', 20], ['Reach', '2.5'], ['Style', 'Sword & Shield'], ['Requires', 'Strength 12']],
  },
  {
    // The Yeti King's own axe. It only comes from him, one kill in a hundred.
    id: 'yetikingaxe', type: 'weapon', wtype: 'twoaxe', name: 'Frostking\'s Greataxe', monster: 'yetiking', held: 'yetikingaxe', found: true, reqLevel: 50,
    desc: 'The Ravenous Snow Yeti King\'s axe: a double head of glacier ice, blue at the heart and white at the glowing edge, with icicle teeth, frost runes in the cheeks and a crown of ice spikes, on a long haft of black wood bound in ice.',
    recipe: {},
    item: { id: 'yetikingaxe', icon: 'yetikingaxe', name: 'Frostking\'s Greataxe', kind: 'melee', style: 'twohand', dmg: 88, reach: 3.2, arc: 2.6, dur: 0.66, hit: 0.3, stam: 15, knock: 12, held: 'yetikingaxe', desc: 'Two-handed. The Yeti King\'s own axe, cold enough to burn.' },
    stats: [['Damage', 88], ['Reach', '3.2'], ['Style', 'Two-Handed'], ['Requires', 'Strength 50']],
  },
  {
    // Volcanum's rare drop. It cannot be forged; only he drops it.
    id: 'volcanumwing', type: 'weapon', wtype: 'twoaxe', name: 'Volcanum Wing', monster: 'volcanum', held: 'volcanumwing', found: true, reqLevel: 55, reqAttack: 50,
    desc: 'A greataxe whose two blades are Volcanum\'s own wings: obsidian bones with ember knuckles and white claws, purple membrane veined with lava that goes molten at the cutting edge. A dragon skull with burning eyes holds them to a haft split by a spiral of fire.',
    recipe: {},
    item: { id: 'volcanumwing', icon: 'volcanumwing', name: 'Volcanum Wing', kind: 'melee', style: 'twohand', dmg: 96, reach: 3.3, arc: 2.7, dur: 0.68, hit: 0.3, stam: 16, knock: 13, held: 'volcanumwing', desc: 'Two-handed. Both wings bite: the edges are still molten.' },
    stats: [['Damage', 96], ['Reach', '3.3'], ['Style', 'Two-Handed'], ['Requires', 'Attack 50, Strength 55']],
  },
  { id: 'demonshield', type: 'armor', slot: 'shield', name: 'Hellforged Bulwark', monster: DEMON_K, set: 'demonset', def: 4, desc: 'A tall kite shield of black plate with a spiked rim and a glowing red demon face.', recipe: {}, found: true },
);
GEAR.push(
  {
    // Grandiose's rare drop. It cannot be forged; only he drops it.
    id: 'grandiosestaff', type: 'weapon', wtype: 'staff', name: 'Maelstrom of Grandiose', monster: 'grandiose', held: 'grandiosestaff', found: true, reqLevel: 45, reqSpirit: 55,
    desc: 'Grandiose\'s own spine, from the crown of nacre spikes down to the tip of the tail, bound in silver and coral. At its head two wing fins cup a living whirlpool around an abyssal pearl, and the water never stops turning.',
    recipe: {},
    item: { id: 'grandiosestaff', icon: 'grandiosestaff', name: 'Maelstrom of Grandiose', kind: 'ranged', style: 'staff', dmg: 66, dur: 0.6, stam: 6, spell: true, proj: 'waterbolt', shotLabel: 'Maelstrom', held: 'grandiosestaff', desc: 'A war staff. The deep sea, in a sphere.' },
    stats: [['Damage', 66], ['Style', 'War Staff'], ['Shot', 'Maelstrom'], ['Requires', 'Spirit 55, Strength 45']],
  },
  {
    // Grandiose's other rare drop, a ring. It cannot be forged; only he drops it.
    id: 'grandiosering', type: 'armor', slot: 'ring', name: 'Ring of Grandiose', monster: 'grandiose', found: true, recipe: {},
    def: 2, reqDefense: 40, reqSpirit: 40,
    bonus: { hp: 40, mana: 50, spell: 0.12, crit: 0.04 },
    desc: 'A band of silver scale worked like waves, gripped by the claws of a tiny water dragon whose fins wrap the finger. Set in its jaws is an abyssal pearl with a storm turning inside it.',
  },
);
GEAR.push(
  {
    // Morrowgaunt's rare drop. It cannot be forged; only the Barrow Stag drops it.
    id: 'morrowgauntscythe', type: 'weapon', wtype: 'scythe', name: 'Gravelight, Crown of the Barrow Stag', monster: 'morrowgaunt', held: 'morrowgauntscythe', found: true, reqLevel: 56, reqAttack: 52,
    desc: 'Morrowgaunt\'s own antler beam, torn from its skull, for a great scythe. The crown of tines rakes back along the blade, three of its grave lanterns still hang from them and still burn, the stag\'s skull blazes at the socket and a funeral shroud streams from the collar. The edge burns green.',
    recipe: {},
    item: { id: 'morrowgauntscythe', icon: 'morrowgauntscythe', name: 'Gravelight, Crown of the Barrow Stag', kind: 'melee', style: 'twohand', dmg: 94, reach: 3.2, arc: 2.8, dur: 0.62, hit: 0.28, stam: 14, knock: 11, held: 'morrowgauntscythe', desc: 'Two-handed. The Barrow Stag\'s own crown, still burning.' },
    stats: [['Damage', 94], ['Reach', '3.2'], ['Style', 'Two-Handed'], ['Requires', 'Attack 52, Strength 56']],
  },
  {
    // Morrowgaunt's other rare drop, a ring. It cannot be forged; only the Barrow Stag drops it.
    id: 'morrowgauntring', type: 'armor', slot: 'ring', name: 'Barrowlight Ring', monster: 'morrowgaunt', found: true, recipe: {},
    def: 2, reqDefense: 45, reqSpirit: 40,
    bonus: { hp: 60, mana: 40, spell: 0.1, crit: 0.06 },
    desc: 'A band of cracked barrow bronze worked as two antler beams that meet over the finger, cradling a tiny grave lantern in which a coal of green spirit fire burns. It is always cold.',
  },
);
GEAR.push(
  {
    // Velthra's rare drop, one of her own forearm scythes. It cannot be forged; only she drops it.
    id: 'velthrascythe', type: 'weapon', wtype: 'scythe', name: 'Scythe of the Briar Queen', monster: 'velthra', held: 'velthrascythe', found: true, reqLevel: 56, reqAttack: 52,
    desc: 'One of Velthra\'s own forearms: a great hooked blade of blackthorn, red at the root and glass-keen along the inner curve, still jointed to a bark haft wound in living briar. Roses bloom along it and amber sap glows in the joint.',
    recipe: {},
    item: { id: 'velthrascythe', icon: 'velthrascythe', name: 'Scythe of the Briar Queen', kind: 'melee', style: 'twohand', dmg: 100, reach: 3.3, arc: 2.8, dur: 0.6, hit: 0.26, stam: 14, knock: 11, held: 'velthrascythe', desc: 'Two-handed. Her own scythe; thorns follow the cut.' },
    stats: [['Damage', 100], ['Reach', '3.3'], ['Style', 'Two-Handed'], ['Requires', 'Attack 52, Strength 56']],
  },
  {
    // Velthra's other rare drop, the bloom from her crown on a briar chain. Only she drops it.
    id: 'velthrabloom', type: 'armor', slot: 'neck', name: 'Bloom of the Briar Queen', monster: 'velthra', found: true, recipe: {},
    def: 3, reqDefense: 46, reqSpirit: 34,
    bonus: { hp: 70, mana: 44, spell: 0.1, crit: 0.06 },
    desc: 'A blood-red rose from Velthra\'s crown that will not wilt, its heart a bead of glowing amber sap, cupped in hooked blackthorns on a chain of twisted briar. It smells of iron and honey.',
  },
);
GEAR.push(
  {
    // Skyrend's rare drop, a glaive of its own pinion. It cannot be forged; only it drops it.
    id: 'skyrendglaive', type: 'weapon', wtype: 'spear', name: 'Pinionbolt, Glaive of the Tempest', monster: 'skyrend', held: 'skyrendglaive', found: true, reqLevel: 57, reqAttack: 53,
    desc: 'One of Skyrend\'s great primaries, hardened into a long curved glaive blade of slate and white edged in talon gold, on a haft of copper lightning rod green with verdigris. Lightning still crawls along the shaft of the feather.',
    recipe: {},
    item: { id: 'skyrendglaive', icon: 'skyrendglaive', name: 'Pinionbolt, Glaive of the Tempest', kind: 'melee', style: 'twohand', dmg: 104, reach: 3.6, arc: 1.6, dur: 0.5, hit: 0.22, stam: 12, knock: 9, held: 'skyrendglaive', desc: 'Two-handed. Its own pinion; lightning follows the cut.' },
    stats: [['Damage', 104], ['Reach', '3.6'], ['Style', 'Two-Handed'], ['Requires', 'Attack 53, Strength 57']],
  },
  {
    // Skyrend's other rare drop, the storm eye from its skull on a chain of copper. Only it drops it.
    id: 'skyrendeye', type: 'armor', slot: 'neck', name: 'Eye of the Tempest', monster: 'skyrend', found: true, recipe: {},
    def: 4, reqDefense: 47, reqSpirit: 35,
    bonus: { hp: 80, mana: 46, spell: 0.11, crit: 0.07 },
    desc: 'The storm-gold eye from Skyrend\'s skull, clouds turning slowly inside it, caged in copper quills on a chain of copper links between two small white feathers. Hold it to your ear and you can hear thunder.',
  },
);
GEAR.push(
  {
    // Quagmaw's rare drop, the gator head's own lower jaw on a haft of her neck bones. Only she drops it.
    id: 'quagmawspear', type: 'weapon', wtype: 'spear', name: 'Jawspear of the Mire Hydra', monster: 'quagmaw', held: 'quagmawspear', found: true, reqLevel: 58, reqAttack: 54,
    desc: 'The gator head\'s own lower jaw, two long jawbones meeting in a point with a row of yellowed teeth standing up along each and marsh gas glowing in the mouth between them, on a haft of the hydra\'s neck bones wrapped in moss-slick hide and reed. A drowned lantern swings under the hinge.',
    recipe: {},
    item: { id: 'quagmawspear', icon: 'quagmawspear', name: 'Jawspear of the Mire Hydra', kind: 'melee', style: 'twohand', dmg: 108, reach: 3.7, arc: 1.1, dur: 0.46, hit: 0.2, stam: 11, knock: 8, held: 'quagmawspear', desc: 'Two-handed. Her own jaw; the mire pulls at whatever it bites.' },
    stats: [['Damage', 108], ['Reach', '3.7'], ['Style', 'Two-Handed'], ['Requires', 'Attack 54, Strength 58']],
  },
  {
    // Quagmaw's other rare drop, a drowned lantern from her back on a cord of reed. Only she drops it.
    id: 'quagmawlantern', type: 'armor', slot: 'neck', name: 'Wisp-Lantern of the Mire', monster: 'quagmaw', found: true, recipe: {},
    def: 4, reqDefense: 48, reqSpirit: 36,
    bonus: { hp: 80, mana: 48, spell: 0.11, crit: 0.07 },
    desc: 'One of the drowned lanterns caught on Quagmaw\'s back, small enough to wear: a cage of rusted bog iron round a flame of will-o\'-wisp light that has never gone out, a gator tooth hanging under it, on a cord of plaited reed strung with teeth and beads of glowing gas.',
  },
);
GEAR.push(
  {
    // Grimthresh's rare drop, his own rusted scythe cut down to a hunter's reach. It cannot be forged; only he drops it.
    id: 'grimthreshscythe', type: 'weapon', wtype: 'scythe', name: 'Scythe of the Wicker Harvester', monster: 'grimthresh', held: 'grimthreshscythe', found: true, reqLevel: 58, reqAttack: 54,
    desc: 'Grimthresh\'s own scythe: a great crescent of rusted iron honed bright along its whole inner edge, its spine bitten by the fire in his ribs so the nicks still glow like coals, on an ash snath with two twine-bound nibs. A coal burns in a wicker knot at the heel; a corn dolly and two crow feathers hang from the collar.',
    recipe: {},
    item: { id: 'grimthreshscythe', icon: 'grimthreshscythe', name: 'Scythe of the Wicker Harvester', kind: 'melee', style: 'twohand', dmg: 112, reach: 3.4, arc: 2.9, dur: 0.6, hit: 0.26, stam: 14, knock: 12, held: 'grimthreshscythe', desc: 'Two-handed. His own scythe; the harvest burns where it falls.' },
    stats: [['Damage', 112], ['Reach', '3.4'], ['Style', 'Two-Handed'], ['Requires', 'Attack 54, Strength 58']],
  },
  {
    // Grimthresh's other rare drop, the lantern from the cage of his chest. Only he drops it.
    id: 'grimthreshlantern', type: 'armor', slot: 'neck', name: 'Lantern of the Last Sheaf', monster: 'grimthresh', found: true, recipe: {},
    def: 4, reqDefense: 48, reqSpirit: 36,
    bonus: { hp: 80, mana: 50, spell: 0.12, crit: 0.07 },
    desc: 'A little carved gourd burning from inside, caged in woven wicker with straw bound round its waist, on a cord of braided harvest twine strung with grains of gold and two crow feathers. It was the first coal ever set in the Harvester\'s chest, and it is still warm.',
  },
);
GEAR.push(
  {
    // Sobekar's four rare drops: a shield, a dagger, a longbow and a quiver, each with a proc of its own
    // (src/data/rareProcs.js). None can be forged; only he drops them.
    id: 'sobekaraegis', type: 'armor', slot: 'shield', name: 'Sailcrest Aegis', monster: 'sobekar', set: 'sobekaraegis', found: true, recipe: {},
    def: 9, reqDefense: 36, reqLevel: 30,
    bonus: { hp: 60, stamina: 20 },
    desc: 'A shield made of the River King\'s own sail: seven spines fanned from a boss of black scute, the membrane between them flushed orange to blood red and barred in dark blue, a pale eyespot in every panel, on a rim of slate scale set with fangs. An amber eye burns in the boss, and the membrane is always warm.',
  },
  {
    id: 'sobekarfang', type: 'weapon', wtype: 'dagger', name: 'Riverfang', monster: 'sobekar', held: 'sobekarfangdagger', found: true, reqLevel: 34, reqAttack: 32,
    desc: 'The longest tooth in Sobekar\'s snout, bone-white and smooth as a fish hook, its root sunk in a gum of dark red and gripped by a small jaw of slate scale with its own row of fangs. A drop of river water runs down the blade and never falls; a fin of sail membrane stands on the back of the grip.',
    recipe: {},
    item: { id: 'sobekarfang', icon: 'sobekarfangdagger', name: 'Riverfang', kind: 'melee', style: 'swordshield', dmg: 36, reach: 2.0, arc: 1.6, dur: 0.3, hit: 0.11, stam: 5, knock: 2, held: 'sobekarfangdagger', desc: 'One-handed. His longest tooth; it bites and then it rolls.' },
    stats: [['Damage', 36], ['Reach', '2.0'], ['Style', 'One-Handed'], ['Requires', 'Attack 32, Strength 34']],
  },
  {
    id: 'sobekarbow', type: 'weapon', wtype: 'longbow', name: 'Spinebow of the River King', monster: 'sobekar', held: 'sobekarbow', found: true, reqLevel: 30, reqAgility: 36,
    desc: 'A great bow whose limbs are the two tallest spines of Sobekar\'s sail, the whole sail still webbed along its back: orange membrane barred in dark blue with an eyespot in every panel, lesser spines standing through it like a row of arrows. A hooked thumb claw curls at each tip and an amber eye is set in the grip.',
    recipe: {},
    item: { id: 'sobekarbow', icon: 'sobekarbow', name: 'Spinebow of the River King', kind: 'ranged', style: 'longbow', dmg: 46, dur: 0.5, stam: 7, held: 'sobekarbow', desc: 'A longbow. Every spine of the sail wants to fly.' },
    stats: [['Damage', 46], ['Shot', 'Arrow'], ['Style', 'Longbow'], ['Requires', 'Agility 36, Strength 30']],
  },
  {
    id: 'sobekarquiver', type: 'armor', slot: 'quiver', name: 'Riptide Quiver', monster: 'sobekar', found: true, recipe: {},
    def: 2, reqAgility: 34, reqDefense: 28,
    bonus: { ranged: 0.08, crit: 0.05, stamina: 20 },
    desc: 'A quiver of banded river hide capped in spine bone, a sail fin of orange membrane barred in blue down its back and a ring of fangs round its mouth. River water stands in it to the brim and never spills; every arrow drawn from it comes out wet. Once worn, it fills itself from the arrows in your bag, 99 at a time.',
  },
);
GEAR.push({
  // Volcanum's other rare drop, a necklace. It cannot be forged; only he drops it.
  id: 'volcanumheart', type: 'armor', slot: 'neck', name: 'Heart of Volcanum', monster: 'volcanum', found: true, recipe: {},
  def: 3, reqDefense: 45, reqSpirit: 30,
  bonus: { hp: 60, mana: 40, spell: 0.1, crit: 0.05 },
  desc: 'A heart of living fire inside a cracked obsidian shell, gripped by four talons beneath a horned skull and two small wings, on a chain of obsidian links and ember beads. It is still warm, and it beats.',
});
GEAR.push(
  {
    // Bellwarden's rare drop: its own cutting claw. It cannot be forged; only Bellwarden drops it.
    id: 'bellwardenclaw', type: 'weapon', wtype: 'twosword', name: 'Bellwarden\'s Cutting Claw', monster: 'bellwarden', held: 'bellwardenclaw', found: true, reqLevel: 56, reqAttack: 52,
    desc: 'Bellwarden\'s own long cutting claw, taken off at the wrist: a coral-red palm knobbed with bone, the long fixed finger for a blade with a saw of white teeth down its edge, the hinged finger standing open above it, and the wrist set in a collar of belfry stone whose windows still glow. A little bell hangs at the pommel.',
    recipe: {},
    item: { id: 'bellwardenclaw', icon: 'bellwardenclaw', name: 'Bellwarden\'s Cutting Claw', kind: 'melee', style: 'twohand', dmg: 98, reach: 3.4, arc: 2.6, dur: 0.66, hit: 0.3, stam: 16, knock: 14, held: 'bellwardenclaw', desc: 'Two-handed. The bell rings on every cut.' },
    stats: [['Damage', 98], ['Reach', '3.4'], ['Style', 'Two-Handed'], ['Requires', 'Attack 52, Strength 56']],
  },
  {
    // Bellwarden's other rare drop, a necklace. It cannot be forged; only Bellwarden drops it.
    id: 'bellwardenknell', type: 'armor', slot: 'neck', name: 'Knell of Bellwarden', monster: 'bellwarden', found: true, recipe: {},
    def: 3, reqDefense: 46, reqSpirit: 32,
    bonus: { hp: 60, mana: 44, spell: 0.1, crit: 0.05 },
    desc: 'A small bell of verdigris bronze with sea-green light burning inside it, hung from a barnacled ring with a starfish and a gull feather caught in it, on a chain of bronze links, tarred rope and beads of sea glass. It rings on its own when the tide turns.',
  },
);
GEAR.push(
  {
    // Varkarn's rare drop. It cannot be forged; only he drops it.
    id: 'varkarnhammer', type: 'weapon', wtype: 'hammer', name: 'Fortressbreaker of Varkarn', monster: 'varkarn', held: 'varkarnhammer', found: true, reqLevel: 55, reqAttack: 50,
    desc: 'A shard of the living vein, still burning amber, clamped between two lapped chitin plates banded in old gold. Varkarn\'s own tusks sweep off both faces, a crown of horn spikes stands over the crystal and a ruby eye watches from either cheek, on a haft bound in mammoth fur.',
    recipe: {},
    item: { id: 'varkarnhammer', icon: 'varkarnhammer', name: 'Fortressbreaker of Varkarn', kind: 'melee', style: 'swordshield', dmg: 94, reach: 2.6, arc: 2.1, dur: 0.54, hit: 0.24, stam: 13, knock: 12, held: 'varkarnhammer', desc: 'One-handed. The Colossus\'s footfall, in one hand.' },
    stats: [['Damage', 94], ['Reach', '2.6'], ['Style', 'Sword & Shield'], ['Requires', 'Attack 50, Strength 55']],
  },
  {
    // Varkarn's other rare drop, a cape. It cannot be forged; only he drops it.
    id: 'varkarncape', type: 'armor', slot: 'cape', name: 'Mantle of the Unbreakable', monster: 'varkarn', found: true, recipe: {},
    def: 5, reqDefense: 45,
    bonus: { hp: 160, stamina: 20, melee: 0.08 },
    desc: 'Varkarn\'s back, worn on yours: rows of maroon chitin plate lapped down the spine, every one edged in old gold, under a deep ruff of mammoth fur. A seam of the living vein burns down the middle and horn spikes stand along the shoulders.',
  },
);
// Capes, made from monster hides at the Leatherworking menu (data/capes.js).
GEAR.push(...CAPE_GEAR.map((g) => ({ ...g })));
// Robes, cloaks and furs, tailored at the Weaving menu from cloth and cured fur (data/weaving.js).
GEAR.push(...WOVEN_GEAR.map((g) => ({ ...g })));
// Strider and Prowler leathers, made at the Leatherworking menu from tanned hides (data/leather.js).
GEAR.push(...LEATHER_GEAR.map((g) => ({ ...g })));
foundSet(DEMON_K, 'demonset', [
  ['helm', 'demonhelm', 'Hellforged Crown', 3, 'A black helm crowned with spikes. Two red eyes burn behind the visor.'],
  ['chest', 'demonchest', 'Hellforged Cuirass', 5, 'Layered shards of black plate, cracked and glowing red, with a row of spikes across the back.'],
  ['arms', 'demonarms', 'Hellforged Gauntlets', 3, 'Spiked vambraces under huge jagged pauldrons.'],
  ['legs', 'demonlegs', 'Hellforged Greaves', 4, 'Heavy black thigh plate with spiked knee guards.'],
  ['boots', 'demonboots', 'Hellforged Sabatons', 3, 'Broad black boots with spiked toes.'],
]);
foundSet(HOLY_K, 'holyset', [
  ['helm', 'holyhelm', 'Radiant Helm', 3, 'A white helm with a dark visor, a forehead cross, a gold crest and curved gold horns.'],
  ['chest', 'holychest', 'Radiant Cuirass', 5, 'White plate trimmed in gold, with a glowing blue cross over the heart.'],
  ['arms', 'holyarms', 'Radiant Gauntlets', 3, 'Gold-rimmed pauldrons and vambraces, each with a glowing blue cross.'],
  ['legs', 'holylegs', 'Radiant Greaves', 4, 'White thigh plate in gold diamond frames with blue crosses.'],
  ['boots', 'holyboots', 'Radiant Sabatons', 3, 'Large white sabatons with gold bands.'],
]);

// Knight and orc hammer patterns are forgeable as well as obtainable from existing loot tables.
for (const g of GEAR) {
  if (g.wtype !== 'hammer' || !g.found) continue;
  const recipes = { orcwarhammer: { iron_bar: 3 }, demonhammer: { steel_bar: 5 }, wardenhammer: { steel_bar: 6 }, holyhammer: { steel_bar: 6 } };
  if (!recipes[g.id]) continue;
  g.found = false;
  g.recipe = recipes[g.id];
  g.reqSmith = g.id === 'orcwarhammer' ? 15 : 30;
  g.forgeXp = 40;
}
// Preserve both monster hammer families as independent forge recipes.
for (const g of GEAR.filter(g => g.type === 'weapon' && g.wtype === 'hammer' && !g.found)) {
  const id = `${g.id}_twohand`;
  const recipe = Object.fromEntries(Object.entries(g.recipe).map(([k,n]) => [k, Math.ceil(n * 1.5)]));
  GEAR.push(weapon(id, 'twohammer', `${g.name} (Two-Handed)`, g.monster, `Heavy two-handed variant of ${g.name}.`, recipe,
    M('twohand', Math.round(g.item.dmg * 1.3), 2.8, 2.4, 0.72, 0.34, 15, 9, 'Two-handed. Heavy crushing strikes.'),
    { reqLevel: g.reqLevel, reqSmith: g.reqSmith, forgeXp: g.forgeXp }));
}
// The Holy Knight's two-handed hammer is the very one it swings, and it can drop whole (GEAR_DROPS).
{
  const g = GEAR.find((x) => x.id === 'holyhammer_twohand');
  g.name = g.item.name = 'Dawnspire Judgment';
  g.desc = 'The Holy Knight\'s own great hammer: a block of rune-cut stone in a gold frame on a banded bronze haft, every rune lit blue. The knight drops it one kill in two hundred, or a smith can copy it.';
}
/**
 * Daggers, one for every monster line: the Rogue's blade, open to anyone who can hold a sword. Each is forged the
 * way its line's one-handed hammer is (the same kinds of parts or bars and the same Strength), for a smaller
 * recipe. Quick and short: about DAGGER_DAMAGE of the line's sword a blow, at a faster swing.
 */
const DG = (dmg, blurb) => M('swordshield', dmg, 2.0, 1.6, 0.3, 0.11, 5, 2, blurb);
const BAR_DAGGER = { reqSmith: 30, forgeXp: 28 };
GEAR.push(
  weapon('orcdagger', 'dagger', 'Orc Gutting Knife', 'orcscout', 'A thick slab of notched iron ground to a single edge, with the tang wrapped in hide for a grip.', { iron_bar: 2 }, DG(8, 'One-handed. Crude iron, quick in the hand.'), { reqSmith: 15, forgeXp: 28 }),
  weapon('budgedagger', 'dagger', 'Budgehorn Dirk', 'budgedragon', 'The tip of a budge horn, ivory and ridged, set in a collar of green scale with a hide-bound grip.', { budgehorn: 1, budgescale: 2, budgehide: 1 }, DG(12, 'One-handed. A quick spike of dragon horn.')),
  weapon('darkdagger', 'dagger', 'Duskhook Dagger', 'darksycledragon', 'A short hooked blade of scythe horn, honed along the inner curve, with a gloom core burning in the guard.', { scythehorn: 1, duskscale: 3, gloomcore: 1 }, DG(23, 'One-handed. A hooked sliver of scythe horn.'), { reqLevel: 20 }),
  weapon('yetidagger', 'dagger', 'Icicle Dagger', 'snowyeti', 'A single shard of glacier ice, blue at the heart and pale at the edges, frozen into a fur-bound grip with a frostheart in the pommel.', { frostshard: 2, rimefur: 3, frostheart: 1 }, DG(14, 'One-handed. A shard of glacier ice.')),
  weapon('volcdagger', 'dagger', 'Cinderglass Dagger', VOLC, 'A leaf of knapped cinder scale, flaked along both edges, with a vein of lava down the middle and a hearth core for a pommel.', { cinderscale: 4, lavavein: 1, hearthcore: 1 }, DG(37, 'One-handed. Knapped obsidian with a lava vein.'), { reqLevel: 48 }),
  weapon('varkdagger', 'dagger', 'Ironhide Gorer', VARK, 'A short, thick tusk, ringed and ivory, driven through a collar of gold-banded chitin, with a sliver of vein crystal in the pommel.', { ironhideplate: 4, varkarntusk: 1, veincrystal: 1 }, DG(43, 'One-handed. A short tusk that gores.'), { reqLevel: 52 }),
  weapon('morrowdagger', 'dagger', 'Barrow Tine', MORROW, 'A single tine of antler with a short brow tine forking off it for a guard, grave-fire burning in a crack down its length.', { gravebone: 4, morrowantler: 1, gravelight: 1 }, DG(46, 'One-handed. A forked tine of antler.'), { reqLevel: 54 }),
  weapon('belldagger', 'dagger', 'Tollpoint Dagger', BELLW, 'The last two joints of a crab\'s leg, coral red with a bone-white point, in a collar of barnacled bronze with a small bell for a pommel.', { coralplate: 4, bellclaw: 1, bellbronze: 1 }, DG(43, 'One-handed. The point of a crab\'s leg.'), { reqLevel: 54 }),
  weapon('velthdagger', 'dagger', 'Rosethorn Stiletto', VELTH, 'One long blackthorn, needle-straight and red at the root, growing out of a crimson bloom on a grip of briar-wound bark.', { briarbark: 4, blackthorn: 1, heartsap: 1 }, DG(46, 'One-handed. A single long thorn.'), { reqLevel: 54 }),
  weapon('skyrdagger', 'dagger', 'Stormquill Dagger', SKYR, 'A flight feather hardened to a blade, slate barred in white and edged in talon gold, with its copper quill for a grip and a storm eye in the pommel.', { tempesthide: 4, skyrtalon: 1, stormeye: 1 }, DG(48, 'One-handed. A feather with an edge.'), { reqLevel: 55 }),
  weapon('quagdagger', 'dagger', 'Mirefang', QUAG, 'One yellowed gator tooth as long as a hand, rooted in a knot of moss-slick hide and bound in reed cord, with a bead of marsh gas glowing in the root.', { quaghide: 4, quagfang: 1, quagwisp: 1 }, DG(50, 'One-handed. One great gator tooth.'), { reqLevel: 56 }),
  weapon('grimdagger', 'dagger', 'Harvester\'s Shear', GRIMH, 'One blade of a pair of sheep shears, a broad rusted triangle honed pale along its edge, on a twine-bound grip with a coal caged in wicker at the pommel.', { grimwicker: 4, grimiron: 1, grimember: 1 }, DG(52, 'One-handed. Half a pair of shears.'), { reqLevel: 56 }),
  weapon('granddagger', 'dagger', 'Ebbtide Kris', GRAND, 'A wavy blade of nacre that runs like a ripple from guard to point, over a coral-claw guard and a tide-scale grip with an abyssal pearl in the pommel.', { tidescale: 4, coralclaw: 1, abyssalpearl: 1 }, DG(40, 'One-handed. A blade shaped like a ripple.'), { reqLevel: 50 }),
  weapon('tigerdagger', 'dagger', 'Pouncer\'s Claws', TIGER, 'Two tiger claws bound side by side into one forked blade, on a grip wound in orange and black hide with a tuft of white fur at the collar.', { tigerclaw: 2, tigerskin: 2 }, DG(8, 'One-handed. A pair of claws on one grip.')),
  weapon('raptordagger', 'dagger', 'Killing Claw', RAPTOR, 'The raptor\'s own killing claw, hooked and ground along the inside, on a scale-wrapped grip with a bone ring at the pommel for a finger.', { raptorclaw: 2, raptorskin: 2 }, DG(12, 'One-handed. A hooked claw with a finger ring.')),
  weapon('piratedagger', 'dagger', 'Boarding Dirk', PIRATE, 'A straight, narrow steel dirk under a small gold shell guard, in a grip wrapped with brown leather.', { scimitar: 1, pirategold: 2 }, DG(12, 'One-handed. A narrow dirk for close work.')),
  weapon('curseddagger', 'dagger', 'Deadman\'s Shiv', CURSED, 'A snapped cutlass blade, rusted and blood-stained, jammed into the end of a yellowed bone, with a faint green glow along the break.', { piratebone: 3, pirategold: 1, scimitar: 1 }, DG(12, 'One-handed. A broken blade in a bone grip.'), { reqLevel: 7 }),
  weapon('sandwormdagger', 'dagger', 'Sandspine Dagger', 'sandworm', 'One slim horn-tusk from the worm\'s flank, tan banded in dark brown, on a grip of ringed worm plate like a length of the worm itself.', { wormplate: 2, sandspine: 2 }, DG(9, 'One-handed. A slim spine from the dunes.')),
  weapon('scorpiondagger', 'dagger', 'Stingtail Dagger', 'scorpion', 'The scorpion\'s sting, gland and all: a curved barb growing out of the swollen bulb, on a grip of gold-brown tail segments.', { scorpchitin: 2, scorpsting: 1 }, DG(10, 'One-handed. The sting off a scorpion\'s tail.')),
  weapon('demondagger', 'dagger', 'Hellforged Thorn', DEMON_K, 'A jagged spike of black plate, barbed down one edge, with a red crack glowing along the flat and two short horns for a guard.', { steel_bar: 3 }, DG(17, 'One-handed. A barbed spike of black plate.'), { ...BAR_DAGGER, reqLevel: 11 }),
  weapon('wardendagger', 'dagger', 'Fieldwarden\'s Dagger', 'keepwarden', 'A straight dagger split down the middle, one half black iron edged in ember red and the other white steel marked in blue, with a guard that turns a different way on each side.', { steel_bar: 4 }, DG(14, 'One-handed. Half of it from each keep.'), { ...BAR_DAGGER, reqLevel: 12 }),
  weapon('rexdagger', 'dagger', 'Tyrant\'s Toeclaw', REX, 'One grey toe claw of the Tyrant Rex, thick as a wrist at the root, lashed to a knuckle of rex bone with red-striped hide.', { rexbone: 2, rexclaw: 2, rexhide: 1 }, DG(32, 'One-handed. One heavy toe claw.'), { reqLevel: 38 }),
  weapon('sobekdagger', 'dagger', 'Gaffclaw Dirk', SOBEKAR, 'A hooked black claw from the River King\'s hand, short and thick, set in a knuckle of spine bone on a grip of banded hide with a teal crest feather tied at the pommel.', { sobekfang: 2, sobekhide: 2, sickleclaw: 1 }, DG(29, 'One-handed. A gaff for close work.'), { reqLevel: 34 }),
  weapon('cycdagger', 'dagger', 'Runt\'s Tusk', CYCLOPS, 'A young cyclops\'s tusk, short and thick, ground flat along the inside of its curve and set in a collar of hammered copper on a grip of stitched hide, a knucklebone for a pommel.', { giantknuckle: 3, gianthide: 2, urgothtusk: 1 }, DG(58, 'One-handed. A tusk ground to a point.'), { reqLevel: 78 }),
  weapon('magmadagger', 'dagger', 'Slagtooth', MAGMAL, 'A leaf of black glass knapped to an edge, a thread of molten rock still running down its heart, on a grip of cinderstone wound in gold wire.', { cinderstone: 3, livingember: 2, magmaheart: 1 }, DG(65, 'One-handed. Black glass with the fire still in it.'), { reqLevel: 88 }),
  weapon('sphinxdagger', 'dagger', 'Tooth of the Watch', SPHINX, 'A tomb jackal\'s fang as long as a hand, ground to an edge on the inside of the curve, capped in gold with a lapis scarab at the guard and a grip of resin-stiff linen.', { jackalfang: 3, gravelinen: 2, sunplume: 1 }, DG(69, 'One-handed. It has kept its point for three thousand years.'), { reqLevel: 92 }),
  weapon('helldagger', 'dagger', 'Hookclaw', HELLM, 'A Ravager\'s claw set in a knuckle guard of black iron, hellfire in the groove along its back, the grip wound in red hide with a link of chain hanging from the pommel.', { ravagerclaw: 3, hellhide: 2, tyranthorn: 1 }, DG(73, 'One-handed. It goes in easily and comes out unwillingly.'), { reqLevel: 97 }),
  weapon('holydagger', 'dagger', 'Dawnspire Misericorde', HOLY_K, 'A slim white blade in a gold guard shaped like a cross, with a blue rune lit down the flat and a cross for a pommel.', { steel_bar: 4 }, DG(19, 'One-handed. A slim rune-lit blade.'), BAR_DAGGER),
);
// Every piece of Budge gear, weapon or armor, needs one Giant Budge Horn from the Giant Budge Dragon. The Green
// Budge Dragons drop everything else. Added after the two-handed variants so each recipe needs exactly one.
for (const g of GEAR) {
  if (g.monster === 'budgedragon' && g.recipe && Object.keys(g.recipe).length) g.recipe.giantbudgehorn = 1;
}
for (const metal of METALS) {
  for (const w of metalWeapons(metal)) {
    GEAR.push(weapon(
      w.id, w.wtype, w.name, 'smith', w.desc, w.recipe,
      M(w.melee.style, w.melee.dmg, w.melee.reach, w.melee.arc, w.melee.dur, w.melee.hit, w.melee.stam, w.melee.knock, w.melee.blurb),
      { reqLevel: w.reqLevel, reqSmith: w.reqSmith, forgeXp: w.forgeXp, metal: metal.id },
    ));
  }
  GEAR.push(...metalArmorPieces(metal));
}
GEAR.push(
  { id: 'quiver', type: 'armor', slot: 'quiver', name: 'Leather Quiver', monster: 'smith', set: 'iron', def: 0, reqLevel: 1, reqSmith: 15, forgeXp: 20, desc: 'A birch-and-iron quiver. Once worn, it fills itself from the arrows in your bag, 99 at a time.', recipe: { iron_bar: 1, birch_logs: 2 } },
);

/**
 * Starting outfits the Hunter Guild issues with a class: dented iron for a
 * warrior, plain mail for a paladin, simple leather for a ranger, a patched
 * wool robe for a mage. Worn, cheap kit to be replaced by what a hunter earns.
 * Issued, not forged, so they carry no recipe.
 */
export const STARTER = 'starter';
export const CLASS_STARTER_WEAPON = { paladin: 'squirehammer', mage: 'apprenticewand', ranger: 'hunterbow', rogue: 'footpaddagger' };
for (const [id, type, name, held, item] of [
  ['squirehammer', 'hammer', 'Squire War Hammer', 'irononehammer', M('swordshield', 9, 2.4, 2.0, 0.5, 0.22, 9, 5, 'A basic one-handed war hammer, balanced for a shield.')],
  ['apprenticewand', 'wand', 'Apprentice Wand', 'wand', R('wand', 6, 0.38, 4, 'A basic magic wand.', { spell: true, proj: 'orb' })],
  ['hunterbow', 'shortbow', 'Hunter Bow', 'bow', R('shortbow', 7, 0.42, 5, 'A basic hunting bow.')],
  ['footpaddagger', 'dagger', 'Footpad\'s Dagger', 'irondagger', DG(7, 'A basic one-handed dagger, quick and short.')],
]) {
  const g = weapon(id, type, name, STARTER, item.blurb, {}, item, { found: true, starter: true });
  g.held = held;
  g.item.held = held;
  g.item.icon = held;
  GEAR.push(g);
}
export function starterHeld(classId) {
  return GEAR.find(g => g.id === CLASS_STARTER_WEAPON[classId])?.held || 'blade';
}
function starterSet(set, defs) {
  for (const [slot, id, name, def, desc] of defs) GEAR.push({ id, type: 'armor', slot, name, monster: STARTER, set, def, desc, recipe: {}, found: true, starter: true });
}
starterSet('recruitplate', [
  ['chest', 'recruitbreastplate', 'Recruit\'s Breastplate', 2, 'A dented iron breastplate on leather straps. It has seen other owners.'],
  ['arms', 'recruitbracers', 'Recruit\'s Bracers', 1, 'Plain iron bracers bound with leather.'],
  ['legs', 'recruitkneeguards', 'Recruit\'s Kneeguards', 1, 'Iron knee guards strapped over work trousers.'],
  ['boots', 'recruitboots', 'Recruit\'s Boots', 0, 'Scuffed leather boots.'],
]);
starterSet('squiremail', [
  ['chest', 'squiremail', 'Squire\'s Mail', 2, 'Plain chainmail under a faded linen tabard, tied with rope.'],
  ['arms', 'squiregloves', 'Squire\'s Gloves', 1, 'Mail sleeves and worn leather gloves.'],
  ['legs', 'squirechausses', 'Squire\'s Chausses', 1, 'Mail leggings, a little rusted at the links.'],
  ['boots', 'squireboots', 'Squire\'s Boots', 0, 'Scuffed leather boots.'],
]);
starterSet('noviceleather', [
  ['chest', 'rangerjerkin', 'Ranger\'s Jerkin', 1, 'A plain brown leather jerkin, laced up the front.'],
  ['arms', 'rangerbracers', 'Ranger\'s Bracers', 1, 'Simple leather bracers that keep a bowstring off the wrist.'],
  ['legs', 'rangerleggings', 'Ranger\'s Leggings', 1, 'Worn brown leggings.'],
  ['boots', 'rangerboots', 'Ranger\'s Boots', 0, 'Soft leather boots with wrapped laces.'],
]);
starterSet('novicecloth', [
  ['chest', 'apprenticerobe', 'Apprentice Robe', 1, 'A rough wool robe, patched at the side and tied with rope.'],
  ['arms', 'apprenticesleeves', 'Apprentice Sleeves', 0, 'Wide wool sleeves with a darker cuff.'],
  ['legs', 'apprenticeskirt', 'Apprentice Robe Skirt', 0, 'The long hem of the robe, frayed at the bottom.'],
  ['boots', 'apprenticeshoes', 'Apprentice Shoes', 0, 'Simple cloth shoes.'],
]);

starterSet('footpad', [
  ['chest', 'footpadjerkin', 'Footpad\'s Jerkin', 1, 'A close-cut jerkin of dark leather with a knife bandolier across it.'],
  ['arms', 'footpadbracers', 'Footpad\'s Wraps', 1, 'Forearms bound in strips of dark cloth, to the knuckles.'],
  ['legs', 'footpadleggings', 'Footpad\'s Leggings', 1, 'Dark, close trousers with a strap round the thigh.'],
  ['boots', 'footpadboots', 'Footpad\'s Boots', 0, 'Soft-soled boots, bound at the ankle so nothing flaps.'],
]);

/** Starting armor ids by class. */
export const CLASS_STARTER_ARMOR = {
  warrior: ['recruitbreastplate', 'recruitbracers', 'recruitkneeguards', 'recruitboots'],
  paladin: ['squiremail', 'squiregloves', 'squirechausses', 'squireboots'],
  ranger: ['rangerjerkin', 'rangerbracers', 'rangerleggings', 'rangerboots'],
  mage: ['apprenticerobe', 'apprenticesleeves', 'apprenticeskirt', 'apprenticeshoes'],
  rogue: ['footpadjerkin', 'footpadbracers', 'footpadleggings', 'footpadboots'],
};

/** The look (slot to set id) a class starts in, for previews. */
export function starterLook(classId) {
  const look = {};
  for (const id of CLASS_STARTER_ARMOR[classId] || []) {
    const g = GEAR.find((x) => x.id === id);
    if (g) look[g.slot] = g.set;
  }
  return look;
}

const set = (id, name, monster, tier, role, stats, bonus) => ({ id, name, monster, tier, role, hp: 0, mana: 0, stamina: 0, spell: 0, ranged: 0, crit: 0, ...stats, bonus });
export const SETS = [
  ...METALS.map(metalSetDef),
  set('budgeset', 'Budgescale Plate', BUDGE_ARMOR, 'metal', 'Warrior', { hp: 40 }, 'Full set: +40 max health.'),
  set('budgeleather', 'Budgehide Leathers', BUDGE_ARMOR, 'leather', 'Ranger, Rogue', { stamina: 20, ranged: 0.06 }, 'Full set: +20 max stamina and +6% ranged damage.'),
  set('budgecloth', 'Emberweave Robes', BUDGE_ARMOR, 'cloth', 'Mage', { mana: 20, spell: 0.06 }, 'Full set: +20 max mana and +6% spell damage.'),
  set('darksyceset', 'Duskscale Plate', DARK_ARMOR, 'metal', 'Warrior', { hp: 40, mana: 40 }, 'Full set: +40 max health and +40 max mana.'),
  set('darkleather', 'Duskhide Leathers', DARK_ARMOR, 'leather', 'Ranger, Rogue', { stamina: 40, crit: 0.08 }, 'Full set: +40 max stamina and +8% critical chance.'),
  set('darkcloth', 'Gloomweave Robes', DARK_ARMOR, 'cloth', 'Mage', { mana: 60, spell: 0.16 }, 'Full set: +60 max mana and +16% spell damage.'),
  set('grandioseset', 'Tidescale Plate', 'grandiose', 'metal', 'Warrior', { hp: 100, stamina: 18 }, 'Full set: +100 max health and +18 max stamina.'),
  set('grandioseleather', 'Abyssal Leathers', 'grandiose', 'leather', 'Ranger, Rogue', { stamina: 64, crit: 0.13 }, 'Full set: +64 max stamina and +13% critical chance.'),
  set('grandiosecloth', 'Deepweave Robes', 'grandiose', 'cloth', 'Mage', { mana: 96, spell: 0.24 }, 'Full set: +96 max mana and +24% spell damage.'),
  set('varkarnset', 'Ironhide Plate', 'varkarn', 'metal', 'Warrior', { hp: 120, stamina: 20 }, 'Full set: +120 max health and +20 max stamina.'),
  set('varkarnleather', 'Tuskhide Leathers', 'varkarn', 'leather', 'Ranger, Rogue', { stamina: 70, crit: 0.14 }, 'Full set: +70 max stamina and +14% critical chance.'),
  set('varkarncloth', 'Veinweave Robes', 'varkarn', 'cloth', 'Mage', { mana: 104, spell: 0.26 }, 'Full set: +104 max mana and +26% spell damage.'),
  set('morrowgauntset', 'Barrowhorn Plate', 'morrowgaunt', 'metal', 'Warrior', { hp: 140, stamina: 22 }, 'Full set: +140 max health and +22 max stamina.'),
  set('morrowgauntleather', 'Gloamhide Leathers', 'morrowgaunt', 'leather', 'Ranger, Rogue', { stamina: 76, crit: 0.15 }, 'Full set: +76 max stamina and +15% critical chance.'),
  set('morrowgauntcloth', 'Shroudweave Robes', 'morrowgaunt', 'cloth', 'Mage', { mana: 112, spell: 0.28 }, 'Full set: +112 max mana and +28% spell damage.'),
  set('bellwardenset', 'Tidetoll Plate', 'bellwarden', 'metal', 'Warrior', { hp: 120, stamina: 20 }, 'Full set: +120 max health and +20 max stamina.'),
  set('bellwardenleather', 'Scuttlehide Leathers', 'bellwarden', 'leather', 'Ranger, Rogue', { stamina: 70, crit: 0.14 }, 'Full set: +70 max stamina and +14% critical chance.'),
  set('bellwardencloth', 'Brinebell Robes', 'bellwarden', 'cloth', 'Mage', { mana: 104, spell: 0.26 }, 'Full set: +104 max mana and +26% spell damage.'),
  set('velthraset', 'Briarheart Plate', 'velthra', 'metal', 'Warrior', { hp: 140, stamina: 24 }, 'Full set: +140 max health and +24 max stamina.'),
  set('velthraleather', 'Thornling Leathers', 'velthra', 'leather', 'Ranger, Rogue', { stamina: 80, crit: 0.15 }, 'Full set: +80 max stamina and +15% critical chance.'),
  set('velthracloth', 'Bloomweave Robes', 'velthra', 'cloth', 'Mage', { mana: 116, spell: 0.28 }, 'Full set: +116 max mana and +28% spell damage.'),
  set('skyrendset', 'Tempest Plate', 'skyrend', 'metal', 'Warrior', { hp: 150, stamina: 25 }, 'Full set: +150 max health and +25 max stamina.'),
  set('skyrendleather', 'Stormfledge Leathers', 'skyrend', 'leather', 'Ranger, Rogue', { stamina: 84, crit: 0.16 }, 'Full set: +84 max stamina and +16% critical chance.'),
  set('skyrendcloth', 'Stormweave Robes', 'skyrend', 'cloth', 'Mage', { mana: 121, spell: 0.3 }, 'Full set: +121 max mana and +30% spell damage.'),
  set('quagmawset', 'Mirehide Plate', 'quagmaw', 'metal', 'Warrior', { hp: 160, stamina: 26 }, 'Full set: +160 max health and +26 max stamina.'),
  set('quagmawleather', 'Bogling Leathers', 'quagmaw', 'leather', 'Ranger, Rogue', { stamina: 87, crit: 0.17 }, 'Full set: +87 max stamina and +17% critical chance.'),
  set('quagmawcloth', 'Wispweave Robes', 'quagmaw', 'cloth', 'Mage', { mana: 126, spell: 0.31 }, 'Full set: +126 max mana and +31% spell damage.'),
  set('grimthreshset', 'Wickerheart Plate', 'grimthresh', 'metal', 'Warrior', { hp: 160, stamina: 27 }, 'Full set: +160 max health and +27 max stamina.'),
  set('grimthreshleather', 'Crowkeeper Leathers', 'grimthresh', 'leather', 'Ranger, Rogue', { stamina: 90, crit: 0.17 }, 'Full set: +90 max stamina and +17% critical chance.'),
  set('grimthreshcloth', 'Harvestfire Robes', 'grimthresh', 'cloth', 'Mage', { mana: 130, spell: 0.32 }, 'Full set: +130 max mana and +32% spell damage.'),
  set('sobekarset', 'Riverking Plate', 'sobekar', 'metal', 'Warrior', { hp: 70, stamina: 14 }, 'Full set: +70 max health and +14 max stamina.'),
  set('sobekarleather', 'Sickleclaw Leathers', 'sobekar', 'leather', 'Ranger, Rogue', { stamina: 52, crit: 0.1 }, 'Full set: +52 max stamina and +10% critical chance.'),
  set('sobekarcloth', 'Sailweave Robes', 'sobekar', 'cloth', 'Mage', { mana: 78, spell: 0.19 }, 'Full set: +78 max mana and +19% spell damage.'),
  set('cyclopsset', 'Herdking Hide', 'cyclopsking', 'metal', 'Warrior', { hp: 180, stamina: 30 }, 'Full set: +180 max health and +30 max stamina.'),
  set('magmaset', 'Cindercrust Plate', 'magmalord', 'metal', 'Warrior', { hp: 200, stamina: 34 }, 'Full set: +200 max health and +34 max stamina.'),
  set('sphinxset', 'Sunlord Plate', 'greatsphinx', 'metal', 'Warrior', { hp: 214, stamina: 36 }, 'Full set: +214 max health and +36 max stamina.'),
  set('sphinxleather', 'Jackalhide Leathers', 'greatsphinx', 'leather', 'Ranger, Rogue', { stamina: 118, crit: 0.2 }, 'Full set: +118 max stamina and +20% critical chance.'),
  set('sphinxcloth', 'Riddlekeeper Robes', 'greatsphinx', 'cloth', 'Mage', { mana: 172, spell: 0.38 }, 'Full set: +172 max mana and +38% spell damage.'),
  set('hellset', 'Pitforged Plate', 'pittyrant', 'metal', 'Warrior', { hp: 228, stamina: 38 }, 'Full set: +228 max health and +38 max stamina.'),
  set('hellleather', 'Ravagerhide Leathers', 'pittyrant', 'leather', 'Ranger, Rogue', { stamina: 126, crit: 0.21 }, 'Full set: +126 max stamina and +21% critical chance.'),
  set('hellcloth', 'Soulflame Robes', 'pittyrant', 'cloth', 'Mage', { mana: 182, spell: 0.4 }, 'Full set: +182 max mana and +40% spell damage.'),
  set('volcanumset', 'Cinderscale Plate', VOLC, 'metal', 'Warrior', { hp: 80, stamina: 16 }, 'Full set: +80 max health and +16 max stamina.'),
  set('volcanumleather', 'Ashhide Leathers', VOLC, 'leather', 'Ranger, Rogue', { stamina: 60, crit: 0.12 }, 'Full set: +60 max stamina and +12% critical chance.'),
  set('volcanumcloth', 'Magmaweave Robes', VOLC, 'cloth', 'Mage', { mana: 90, spell: 0.22 }, 'Full set: +90 max mana and +22% spell damage.'),
  set('yetiset', 'Glacierplate', YETI_ARMOR, 'metal', 'Warrior', { hp: 40, stamina: 10 }, 'Full set: +40 max health and +10 max stamina.'),
  set('yetileather', 'Rimehide Leathers', YETI_ARMOR, 'leather', 'Ranger, Rogue', { stamina: 30, ranged: 0.08 }, 'Full set: +30 max stamina and +8% ranged damage.'),
  set('yeticloth', 'Frostweave Robes', YETI_ARMOR, 'cloth', 'Mage', { mana: 36, spell: 0.1 }, 'Full set: +36 max mana and +10% spell damage.'),
  set('tigerleather', 'Tigerskin Leathers', TIGER, 'leather', 'Ranger, Rogue', { stamina: 24, ranged: 0.07 }, 'Full set: +24 max stamina and +7% ranged damage.'),
  set('tigercloth', 'Stripeweave Robes', TIGER, 'cloth', 'Mage', { mana: 28, spell: 0.08 }, 'Full set: +28 max mana and +8% spell damage.'),
  set('raptorleather', 'Raptorhide Leathers', RAPTOR, 'leather', 'Ranger, Rogue', { stamina: 22, crit: 0.05 }, 'Full set: +22 max stamina and +5% critical chance.'),
  set('raptorcloth', 'Mosaicweave Robes', RAPTOR, 'cloth', 'Mage', { mana: 26, spell: 0.07 }, 'Full set: +26 max mana and +7% spell damage.'),
  set('rexset', 'Tyrant Plate', REX, 'metal', 'Warrior', { hp: 75, stamina: 15 }, 'Full set: +75 max health and +15 max stamina.'),
  set('rexleather', 'Rexhide Leathers', REX, 'leather', 'Ranger, Rogue', { stamina: 56, crit: 0.11 }, 'Full set: +56 max stamina and +11% critical chance.'),
  set('rexcloth', 'Fangweave Robes', REX, 'cloth', 'Mage', { mana: 84, spell: 0.2 }, 'Full set: +84 max mana and +20% spell damage.'),
  set('pirateset', 'Buccaneer Plate', PIRATE, 'metal', 'Warrior', { hp: 40, stamina: 6 }, 'Full set: +40 max health and +6 max stamina.'),
  set('piratecloth', 'Deadman Robes', CURSED, 'cloth', 'Mage', { mana: 32, spell: 0.09 }, 'Full set: +32 max mana and +9% spell damage.'),
  set('demonset', 'Hellforged Plate', DEMON_K, 'metal', 'Warrior', { hp: 60, stamina: 10 }, 'Full set: +60 max health and +10 max stamina.'),
  set('holyset', 'Radiant Plate', HOLY_K, 'metal', 'Warrior', { hp: 60, mana: 20 }, 'Full set: +60 max health and +20 max mana.'),
  ...LEATHER_SETS.map((s) => set(s.id, s.name, TANNER, 'leather', s.role, s.stats, s.bonus)),
  ...WOVEN_SETS.map((s) => set(s.id, s.name, WEAVER, 'cloth', 'Mage', s.stats, s.bonus)),
  ...COURT_DELVE_SETS.map((s) => set(s.id, s.name, s.monster, s.tier, s.role, s.stats, s.bonus)),
  ...GRAND_SUITS.map((s) => set(s.id, s.name, s.monster, s.tier, s.role, s.stats, s.bonus)),
  ...GREAT_SETS.map((s) => set(s.id, s.name, s.monster, s.tier, s.role, s.stats, s.bonus)),
];

export const DEF_PER_POINT = 0.04;

// The ten legendary greatswords (src/data/legendSwords.js): each forged from the parts of several bosses.
GEAR.push(...LEGEND_SWORDS.map((s) => ({
  id: s.id, type: 'weapon', wtype: 'twosword', name: s.name, monster: LEGEND_GROUP.id, legend: true, bosses: s.bosses, held: s.id,
  reqLevel: s.reqLevel, reqAttack: s.reqAttack, reqSmith: s.reqSmith,
  desc: s.desc, recipe: { ...s.recipe },
  item: { id: s.id, icon: s.id, name: s.name, kind: 'melee', style: 'twohand', dmg: s.dmg, reach: s.reach, arc: 2.6, dur: s.dur, hit: s.hit, stam: s.stam, knock: s.knock, held: s.id, desc: s.blurb },
  stats: [['Damage', s.dmg], ['Reach', s.reach.toFixed(1)], ['Style', 'Two-Handed'], ['Requires', `Attack ${s.reqAttack}, Strength ${s.reqLevel}`], ['Smithing', s.reqSmith]],
})));

/**
 * Mounts as gear. Each riding mount (src/data/mounts.js holds its level, pace and price) is a piece the hunter
 * carries in the bag and wears in the Mount slot; the one in the slot is the one the Mount key calls. A mount is
 * bound to its hunter by default (`bound`: never traded or listed; the guild master can change that in the Balance tab,
 * src/data/market.js itemBound). A mount is never sold to a merchant, dropped or disenchanted. It gives no defense.
 */
const mountPiece = (mount, name, desc) => ({ id: `${mount}mount`, type: 'armor', slot: 'mount', mount, name, monster: 'stable', found: true, bound: true, recipe: {}, desc });
GEAR.push(
  mountPiece('horse', 'Bay Riding Horse', 'A sound, even-tempered bay in a tooled saddle with a green wool blanket, saddlebags and a bedroll.'),
  mountPiece('alpha', 'Alpha Warhorse', 'A black stallion a head taller than any horse in the stable, barded in gold-edged steel over crimson.'),
  mountPiece('dash', 'Dash Alpha Warhorse', 'A dappled grey in Dash-blue plate, steel feathers swept back down his neck and wings at his heels, the Dash mark on the boss of his chestplate. One of only a hundred.'),
  mountPiece('solana', 'Solana Alpha Warhorse', 'A jet-black stallion with stars in his coat and the northern lights for a mane and tail, crowned with seven rays, the Solana mark alight on his chestplate. One of only a hundred.'),
  mountPiece('klever', 'Klever Alpha Warhorse', 'A plum-dark stallion in plate cut like gems, rose to violet, with lit crystals down his neck and over his quarters, the Klever mark on his chestplate. One of only a hundred.'),
  mountPiece('cronos', 'Cronos Alpha Warhorse', 'A slate roan stallion under a standing crest of silver hair, in navy honeycomb plate with six-sided shields over his quarters, the Cronos mark on his chestplate. One of only a hundred.'),
  mountPiece('battleraptor', 'Battle Raptor', 'A Sickleclaw in gold-edged river steel, called by the Battle Raptor Whistle from Sobekar.'),
  mountPiece('battlebeetle', 'Battle Beetle', 'A Tusk Beetle under a cloth of suns, with rubies round its shell and a lamp on each horn, called by the Battle Beetle Whistle from Varkarn the Unbreakable.'),
);

export const gearById = (id) => GEAR.find((g) => g.id === id);

/** A riding mount carried as gear: worn in the Mount slot. */
export const isMountGear = (g) => g?.type === 'armor' && g.slot === 'mount';
/** Gear that stays with its hunter: it cannot be traded, sold, dropped or disenchanted. */

/**
 * Gathering tools forged as gear (every metal's pickaxe and hatchet). They live in the bag's Tools tab with the
 * carving knife and tinderbox: kept apart from the rest of the inventory, they take no bag slot and stay out of storage.
 */
export const isToolGear = (g) => g?.type === 'weapon' && (g.wtype === 'pickaxe' || g.wtype === 'hatchet');
export const monsterById = (id) => MONSTERS.find((m) => m.id === id);
export const setById = (id) => SETS.find((x) => x.id === id);
/** Armor a hunter wears on the body (a mount is carried as gear too, but it is not armor: see isMountGear). */
export const armorPieces = (setId) => GEAR.filter((g) => g.type === 'armor' && g.slot !== 'mount' && (!setId || g.set === setId));
export const corePieces = (setId) => armorPieces(setId).filter((g) => CORE_SLOTS.includes(g.slot));
export const weapons = (monster) =>
  GEAR.filter((g) => g.type === 'weapon' && (!monster || g.monster === monster)).sort((a, b) => WEAPON_ORDER.indexOf(a.wtype) - WEAPON_ORDER.indexOf(b.wtype));

/**
 * Gear forged from monster parts, grouped by monster in catalog order: weapons first (by kind), then armor (by
 * slot). Rare drops, starter kit and anything without a recipe are left out; they are not forged.
 */
export function monsterForgeGroups() {
  const forgeable = (g) => g.monster !== 'smith' && !g.found && !g.starter && Object.keys(g.recipe || {}).length > 0;
  const out = [];
  for (const m of MONSTERS) {
    const ws = weapons(m.id).filter(forgeable);
    const as = armorPieces().filter((g) => g.monster === m.id && forgeable(g)).sort((a, b) => ARMOR_SLOTS.indexOf(a.slot) - ARMOR_SLOTS.indexOf(b.slot));
    if (ws.length + as.length) out.push({ monster: m, pieces: [...ws, ...as] });
  }
  // The legendary greatswords are forged of several bosses, so they get a group of their own, last.
  const legends = GEAR.filter((g) => g.legend).sort((a, b) => a.reqSmith - b.reqSmith);
  if (legends.length) out.push({ monster: LEGEND_GROUP, legend: true, pieces: legends });
  return out;
}

/** Provisional resale value, scaled by recipe size and strength requirement. */
export function gearSalePrice(g) {
  return Math.max(10, 10 + 3 * Object.values(g.recipe || {}).reduce((a,n)=>a+(Number(n)||0),0) + 2 * (g.reqLevel || 0));
}

// The orc warband's rare drops. Neither can be forged; each falls one kill in a hundred.
GEAR.push(
  {
    id: 'orcgreataxe', type: 'weapon', wtype: 'twoaxe', name: 'Warband Greataxe', monster: 'orcwarrior', held: 'orcgreataxe', found: true, reqLevel: 6,
    desc: 'An Orc Warrior\'s great axe: one bearded crescent of notched iron and a drooping beak behind it, in a brass-ringed socket on a long haft bound in leather.',
    recipe: {},
    item: { id: 'orcgreataxe', icon: 'orcgreataxe', name: 'Warband Greataxe', kind: 'melee', style: 'twohand', dmg: 20, reach: 3.0, arc: 2.5, dur: 0.64, hit: 0.3, stam: 15, knock: 10, held: 'orcgreataxe', desc: 'Two-handed. An orc warrior\'s axe, heavy and notched.' },
    stats: [['Damage', 20], ['Reach', '3.0'], ['Style', 'Two-Handed'], ['Requires', 'Strength 6']],
  },
  {
    id: 'felskullstaff', type: 'weapon', wtype: 'staff', name: 'Fel Skull Staff', monster: 'orcwarlock', held: 'felskullstaff', found: true, reqLevel: 6,
    desc: 'An Orc Warlock\'s staff: gnarled black wood capped with a ram\'s skull, fel fire in its eyes and between its horns, bone charms hanging on cords.',
    recipe: {},
    item: { id: 'felskullstaff', icon: 'felskullstaff', name: 'Fel Skull Staff', kind: 'ranged', style: 'staff', dmg: 14, dur: 0.6, stam: 6, spell: true, proj: 'felbolt', shotLabel: 'Fel Bolt', held: 'felskullstaff', desc: 'A war staff. Throws bolts of fel fire.' },
    stats: [['Damage', 14], ['Style', 'War Staff'], ['Shot', 'Fel Bolt'], ['Requires', 'Strength 6']],
  },
);

// The Titan's Fold and the Emberdeep: three rare drops from each boss and one from each mini boss. None can be forged;
// each falls one kill in a hundred (GEAR_DROPS in src/data/knights.js) and carries its monster's proc.
GEAR.push(
  {
    id: 'urgothmaul', type: 'weapon', wtype: 'twohammer', name: 'Hearth-Oak, the King\'s Club', monster: 'cyclopsking', held: 'urgothmaul', found: true, reqLevel: 80, reqAttack: 76,
    desc: 'Urgoth\'s own club, cut down to a hunter\'s reach: the butt of an oak that was a tree last year, bark still on it, banded three times in hammered copper and studded with knucklebones and river stones, a tusk driven clean through below the crown where the roots were torn off.',
    recipe: {},
    item: { id: 'urgothmaul', icon: 'urgothmaul', name: 'Hearth-Oak, the King\'s Club', kind: 'melee', style: 'twohand', dmg: 150, reach: 3.1, arc: 2.5, dur: 0.72, hit: 0.34, stam: 16, knock: 14, held: 'urgothmaul', desc: 'Two-handed. It was a tree last year.' },
    stats: [['Damage', 150], ['Reach', '3.1'], ['Style', 'Two-Handed'], ['Requires', 'Attack 76, Strength 80']],
  },
  {
    id: 'urgotheye', type: 'armor', slot: 'neck', name: 'Eye of the Cyclops King', monster: 'cyclopsking', found: true, recipe: {},
    def: 5, reqDefense: 72, reqLevel: 70,
    bonus: { hp: 100, stamina: 24, melee: 0.06, crit: 0.08 },
    desc: 'The one eye of Urgoth, gone hard and clear as amber, the slit of its pupil still narrowing in strong light. It hangs in a claw of hammered copper between two small tusks on a thong of giant\'s hide strung with knucklebones. It is watching whatever you are watching.',
  },
  {
    id: 'urgothmantle', type: 'armor', slot: 'cape', name: 'Mantle of the Herd King', monster: 'cyclopsking', found: true, recipe: {},
    def: 6, reqDefense: 74,
    bonus: { hp: 190, stamina: 26, melee: 0.09 },
    desc: 'The hide the King wore over his shoulders: squares of giant\'s skin as thick as a thumb, stitched edge to edge with sinew and ragged at the hem, under a collar of shaggy pelt pinned with two copper-banded tusks. An eye is burned into the middle of the back.',
  },
  {
    id: 'brakkscythe', type: 'weapon', wtype: 'scythe', name: 'Brakk\'s Herding Hook', monster: 'herdmaster', held: 'brakkscythe', found: true, reqLevel: 76, reqAttack: 72,
    desc: 'The Herdmaster\'s crook: a pole of grey ash taller than a hunter, its head a great hook of black iron honed along the inside, lashed on with giant\'s hide. A knucklebone and a copper herd-bell hang under the hook. Brakk fetched strays back by the neck with it.',
    recipe: {},
    item: { id: 'brakkscythe', icon: 'brakkscythe', name: 'Brakk\'s Herding Hook', kind: 'melee', style: 'twohand', dmg: 96, reach: 3.5, arc: 2.8, dur: 0.58, hit: 0.25, stam: 13, knock: 12, held: 'brakkscythe', desc: 'Two-handed. It fetches things back by the neck.' },
    stats: [['Damage', 96], ['Reach', '3.5'], ['Style', 'Two-Handed'], ['Requires', 'Attack 72, Strength 76']],
  },
  {
    id: 'mograstaff', type: 'weapon', wtype: 'staff', name: 'Mogra\'s Seeing-Stone', monster: 'stoneseer', held: 'mograstaff', found: true, reqLevel: 70, reqSpirit: 76,
    desc: 'A standing stone no taller than a forearm, bound to the head of an ash pole with strips of hide. An eye is cut into each face of it in rings, and the rings glow amber when the stone is pointed at something. The Stone-Seer read the herd\'s fortunes in it, and aimed by it.',
    recipe: {},
    item: { id: 'mograstaff', icon: 'mograstaff', name: 'Mogra\'s Seeing-Stone', kind: 'ranged', style: 'staff', dmg: 66, dur: 0.62, stam: 6, spell: true, proj: 'ember', shotLabel: 'Sight', held: 'mograstaff', desc: 'A war staff. The stone sees it first.' },
    stats: [['Damage', 66], ['Style', 'War Staff'], ['Shot', 'Sight'], ['Requires', 'Spirit 76, Strength 70']],
  },
);
GEAR.push(
  {
    id: 'kharzulmaul', type: 'weapon', wtype: 'twohammer', name: 'Mountainbreaker, Maul of the Magma Lord', monster: 'magmalord', held: 'kharzulmaul', found: true, reqLevel: 90, reqAttack: 86,
    desc: 'Kharzul\'s maul, cut down to a hunter\'s reach: a boulder of black crust on a haft of fused basalt ringed in gold, bristling with spikes of black glass, split by cracks that show the molten rock turning inside it. It has never cooled, and it drips.',
    recipe: {},
    item: { id: 'kharzulmaul', icon: 'kharzulmaul', name: 'Mountainbreaker, Maul of the Magma Lord', kind: 'melee', style: 'twohand', dmg: 168, reach: 3.1, arc: 2.5, dur: 0.72, hit: 0.34, stam: 16, knock: 15, held: 'kharzulmaul', desc: 'Two-handed. The mountain, on a stick.' },
    stats: [['Damage', 168], ['Reach', '3.1'], ['Style', 'Two-Handed'], ['Requires', 'Attack 86, Strength 90']],
  },
  {
    id: 'mountainheart', type: 'armor', slot: 'neck', name: 'Heart of the Mountain', monster: 'magmalord', found: true, recipe: {},
    def: 5, reqDefense: 82, reqSpirit: 60,
    bonus: { hp: 110, mana: 60, spell: 0.14, crit: 0.08 },
    desc: 'A knot of molten rock that never cools, turning slowly under drifting plates of its own crust, gripped by four shards of black glass on a chain of basalt links and ember beads. It beats, very slowly, like something asleep, and it is warm through any armour.',
  },
  {
    id: 'kharzulring', type: 'armor', slot: 'ring', name: 'Caldera Signet', monster: 'magmalord', found: true, recipe: {},
    def: 3, reqDefense: 80,
    bonus: { hp: 70, melee: 0.07, spell: 0.07, crit: 0.06 },
    desc: 'A band of black basalt with a seam of fire running all the way round it. Where a stone would sit it rises into a little caldera, spiked in black glass, and the fire welling in it has never gone out.',
  },
  {
    id: 'skorrshield', type: 'armor', slot: 'shield', name: 'The Furnace Door', monster: 'furnacewarden', set: 'skorrshield', found: true, recipe: {},
    def: 16, reqDefense: 84, reqLevel: 80,
    bonus: { hp: 90, stamina: 24 },
    desc: 'The door the Furnace Warden was made to keep shut: an arched slab of black iron and basalt, riveted and strapped, with a barred grate in the middle of it. The fire is still behind the bars. The ring handle is too hot to hold for long.',
  },
  {
    id: 'asharawand', type: 'weapon', wtype: 'wand', name: 'Ashara\'s Black-Glass Brand', monster: 'flamecaller', held: 'asharawand', found: true, reqLevel: 80, reqSpirit: 86,
    desc: 'A long shard of black glass with a thread of molten rock alive down its heart and a tongue of flame standing at its point, on a grip of cinderstone wound in gold wire. The Flamecaller wrote in the air with it, and the writing burned.',
    recipe: {},
    item: { id: 'asharawand', icon: 'asharawand', name: 'Ashara\'s Black-Glass Brand', kind: 'ranged', style: 'wand', dmg: 50, dur: 0.32, stam: 4, spell: true, proj: 'lavabolt', shotLabel: 'Brand', held: 'asharawand', desc: 'A wand. It writes in fire.' },
    stats: [['Damage', 50], ['Style', 'Wand'], ['Shot', 'Brand'], ['Requires', 'Spirit 86, Strength 80']],
  },
);
// The rare drops of the Sunless Court and the Blackrock Delve (src/data/courtDelveGear.js), the Hellmaw and
// the Tomb of Riddles (src/data/pitSphinxGear.js), and the two grand instances (src/data/grandGear.js): found, never
// forged. What the twenty bosses of Castle Hollowmere and the Loomdeep leave (src/data/greatGear.js) is found too, but
// for the weapons and suits made from the monsters' parts.
const REQ_ROWS = [['reqAttack', 'Attack'], ['reqAgility', 'Agility'], ['reqSpirit', 'Spirit'], ['reqDefense', 'Defense'], ['reqLevel', 'Strength']];
const requires = (g) => REQ_ROWS.filter(([key]) => g[key]).map(([key, label]) => `${label} ${g[key]}`).join(', ');
for (const { id, wtype, name, monster, cls, desc, it, recipe = null, ...req } of [...COURT_DELVE_WEAPONS, ...PIT_SPHINX_WEAPONS, ...GRAND_WEAPONS, ...GREAT_WEAPONS]) {
  const { blurb, shotLabel, ...rest } = it;
  const ranged = it.kind === 'ranged';
  const style = wtype === 'dagger' ? 'One-Handed' : it.style === 'staff' ? 'War Staff' : STYLE_LABEL[it.style];
  GEAR.push({
    id, type: 'weapon', wtype, name, monster, held: id, ...(recipe ? {} : { found: true }), cls, ...req, desc, recipe: recipe || {},
    item: { id, icon: id, name, ...rest, ...(shotLabel ? { shotLabel } : {}), held: id, desc: blurb },
    stats: [['Damage', it.dmg], ranged ? ['Shot', shotLabel || (it.style === 'crossbow' ? 'Bolt' : 'Arrow')] : ['Reach', it.reach.toFixed(1)], ['Style', style], ['Requires', requires(req)]],
  });
}
for (const s of [...COURT_DELVE_SETS, ...GREAT_SETS]) {
  for (const [slot, id, name, def, desc, recipe] of s.pieces) GEAR.push({ id, type: 'armor', slot, name, monster: s.monster, set: s.id, def, reqDefense: s.reqDefense, desc, recipe: recipe || {}, ...(recipe ? {} : { found: true }) });
}
GEAR.push(...GREAT_TRINKETS);

// The rare drops of the two throne instances (src/data/throneGear.js): found, never forged.
GEAR.push(...THRONE_GEAR);

// What the people of the two grand instances leave whole (src/data/grandGear.js): their suits, shields and trinkets.
GEAR.push(...GRAND_FOUND_ARMOR);

GEAR.push(...RELIC_GEAR);

// What the two companies' quartermasters sell in Glassfall Vale (src/data/valeGear.js): bought, never forged.
GEAR.push(...valeGear((id) => GEAR.find((g) => g.id === id)));

// Every proc-bearing piece and every legendary sword says what it can call down on a hit (src/data/rareProcs.js).
for (const id of Object.keys(PROC_MONSTER)) {
  const g = GEAR.find((x) => x.id === id);
  if (g) g.desc = `${g.desc}${procLine(g.id, g.type === 'weapon')}`;
}

/**
 * The Smithing level each monster's gear needs at the forge: its weakest piece needs the base, its strongest up
 * to SMITH_SPREAD more. Metal gear and the few hand-set pieces already carry `reqSmith` and keep it. The guild
 * master can change any piece's level in the admin Balance tool (src/data/statOverrides.js).
 */
export const MONSTER_SMITH = {
  tiger: 8, pirate: 8, raptor: 10, scorpion: 12, sandworm: 14, cursedpirate: 16, budgedragon: 20, timberwolf: 24,
  snowyeti: 36, darksycledragon: 42, sobekar: 70, trex: 78, volcanum: 84, grandiose: 86, varkarn: 88,
  cyclopsking: 92, magmalord: 92, greatsphinx: 93, pittyrant: 94, ...GRAND_SMITH,
  grimmaul: 93, khezzik: 93, siccara: 93, vesskir: 94, lumivane: 94, vorgrath: 94, patchwork: 94, omm: 94, skolath: 94, ysmera: 95,
};
export const SMITH_SPREAD = 8;

/** Every piece the forge can make: anything with a recipe. */
export const forgeable = (g) => !!g && !g.found && Object.keys(g.recipe || {}).length > 0;

{
  const wearReq = (g) => Math.max(g.reqAttack | 0, g.reqLevel | 0, g.reqDefense | 0, g.reqAgility | 0, g.reqSpirit | 0);
  const power = (g) => wearReq(g) * 1000 + (g.item?.dmg || 0) + (g.def || 0) * 8;
  const byMonster = new Map();
  for (const g of GEAR) {
    // Daggers are left out of the ranking, so adding them moved no other piece's level; see below.
    if (!forgeable(g) || g.reqSmith || g.wtype === 'dagger') continue;
    if (!byMonster.has(g.monster)) byMonster.set(g.monster, []);
    byMonster.get(g.monster).push(g);
  }
  for (const [monster, list] of byMonster) {
    // A monster without a set base falls back to its gear's own wear requirement.
    const base = MONSTER_SMITH[monster] ?? Math.max(1, Math.min(90, Math.max(...list.map(wearReq)) * 2));
    const ranked = [...list].sort((a, b) => power(a) - power(b));
    ranked.forEach((g, i) => {
      g.reqSmith = Math.min(99, Math.max(1, Math.round(base + (ranked.length > 1 ? (SMITH_SPREAD * i) / (ranked.length - 1) : 0))));
    });
  }
  // A monster's dagger is forged at the same Smithing level as its hammer, one-handed if it has one.
  for (const g of GEAR) {
    if (g.wtype !== 'dagger' || !forgeable(g) || g.reqSmith) continue;
    const hammer = (kind) => GEAR.find((x) => x.monster === g.monster && x.wtype === kind && forgeable(x))?.reqSmith;
    g.reqSmith = hammer('hammer') || hammer('twohammer') || 1;
  }
}

// The Stalker sets (src/data/rogueSets.js): a rogue's slim cut of each monster's armor, made at the level of the piece
// it is cut down from. They come after the levels above are set, so adding them moved no other piece's level.
{
  const stalkers = stalkerGear(GEAR, SETS);
  SETS.push(...stalkers.sets.map((s) => set(s.id, s.name, s.monster, s.tier, s.role, s.stats, s.bonus)));
  GEAR.push(...stalkers.gear);
}

// Bows are made at the Fletching menu: their level row reads Fletching, not Smithing (src/data/bowyer.js).
for (const g of GEAR) {
  if (!isFletchedBow(g) || !Array.isArray(g.stats)) continue;
  for (const row of g.stats) if (row[0] === 'Smithing') row[0] = 'Fletching';
}

/**
 * Monster gear takes metal as well as parts. The metal is the best one a smith of the piece's level can work:
 * its Smithing level against each metal's, so a level 12 piece asks for copper bars and a level 97 piece for
 * dragonite. A hunter who can forge a piece can therefore always smelt its bars.
 */
export const barMetalFor = (level) => [...METALS].reverse().find((m) => m.smith <= (Number(level) || 1)) || METALS[0];

const BARS_BY_SLOT = { chest: 3, legs: 2, helm: 2, shield: 2 };
const TWO_HANDED = new Set(['twohand', 'longbow', 'crossbow', 'staff']);
const LIGHT_WEAPONS = new Set(['wand', 'dagger']);

/** How many bars a piece of monster gear takes: more for a bigger piece. */
export function monsterBarCount(g) {
  if (g.legend) return LEGEND_SWORDS.find((s) => s.id === g.id)?.bars || 10;
  if (g.type === 'weapon') return TWO_HANDED.has(g.item?.style) ? 3 : LIGHT_WEAPONS.has(g.wtype) ? 1 : 2;
  return BARS_BY_SLOT[g.slot] || 1;
}

/**
 * A monster's three sets are made in three places. The metal set is forged. The leather set, worn by rangers and
 * rogues, is stitched at the leatherworker's bench: beside its parts it takes leather, and metal plates where a forged
 * piece takes bars. The cloth set, worn by mages, is sewn at the loom: it takes cloth in place of the bars. So the
 * `reqSmith` of a leather piece is a Leatherworking level and of a cloth piece a Weaving level (src/data/bowyer.js
 * craftSkillOf), and each pays experience in its own craft.
 *
 * Whatever else is cut from hide goes to the bench as well: the capes, and the Cyclops King's Herdking Hide. That set is
 * a warrior's, but it is stitched from giant's hide. Its shield is a slab of stone and stays at the forge.
 */
export const HIDE_CRAFTED = ['cychelm', 'cycchest', 'cycarms', 'cyclegs', 'cycboots', ...CAPE_GEAR.map((g) => g.id)];
const partsOnly = (recipe) => Object.fromEntries(Object.entries(recipe).filter(([id]) => !/_bar$/.test(id)));
for (const s of SETS) {
  if ((s.tier !== 'leather' && s.tier !== 'cloth') || s.monster === TANNER || s.monster === WEAVER) continue;
  const pieces = GEAR.filter((g) => g.type === 'armor' && g.set === s.id && forgeable(g));
  const lowest = Math.min(...pieces.map((g) => g.reqSmith));
  for (const g of pieces) {
    if (s.tier === 'leather') {
      g.light = true;
      g.recipe = { ...partsOnly(g.recipe), ...lightRecipe(g, lowest) };
      g.forgeXp = lightXp(g, lowest);
    } else {
      g.tailored = true;
      g.recipe = { ...partsOnly(g.recipe), ...robeRecipe(g, lowest) };
      g.forgeXp = robeXp(g, lowest);
    }
  }
}
for (const g of GEAR) {
  if (!HIDE_CRAFTED.includes(g.id)) continue;
  g.light = true;
  g.recipe = { ...partsOnly(g.recipe), ...lightRecipe(g, g.reqSmith) };
  g.forgeXp = lightXp(g, g.reqSmith);
}

/** The bars a piece of monster gear takes, { bar id: count }; null for smithed gear, woven clothes, leatherwork and anything not forged. */
export function monsterBars(g) {
  if (!forgeable(g) || g.monster === 'smith' || g.monster === WEAVER || g.monster === TANNER || g.light || g.tailored) return null;
  return { [barMetalFor(g.reqSmith).barId]: monsterBarCount(g) };
}

// Every forged monster piece gets its bars, after its parts. The few that already name a bar keep their own.
for (const g of GEAR) {
  const bars = monsterBars(g);
  if (bars && !Object.keys(g.recipe).some((id) => /_bar$/.test(id))) g.recipe = { ...g.recipe, ...bars };
  // Match ordinary smithing XP using the actual bars spent, including bespoke recipes.
  if (bars && !isFletchedBow(g) && g.forgeXp == null) {
    g.forgeXp = METALS.reduce((sum, metal) => sum + forgeXpFor(g.recipe[metal.barId] || 0, metal), 0);
  }
}
