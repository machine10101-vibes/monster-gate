import { GREAT_BOSSES } from './greatBosses.js';
import { GREAT_MOBS } from './greatMobs.js';

/**
 * The Bestiary's pages for what lives in Castle Hollowmere and the Loomdeep: the six that guard the halls and the twenty
 * that keep them. Names and levels are the fight's own (greatMobs.js, greatBosses.js). [temper, style, where, what it looks
 * like and does, what is told of it].
 */
const HM = 'Castle Hollowmere';
const LD = 'the Loomdeep';
const PAGES = {
  courtthrall: ['Obedient', 'Melee', `The halls and battlements of ${HM}, reached by the monster gate at the end of the Drowned Road on the south shore of Hollowmere, Casindora`,
    'One of the Duke\'s household guard, twice a hunter\'s height: black plate gone green at the joints, a red sash that is still pressed, and a candle alight on the crown of the helm that has run down over it for longer than anyone has counted. The face behind the bars of the visor is of the same wax. A Thrall walks up, sets its feet, and brings its halberd round, or up over the flame and down.',
    'They took an oath to stand their post until the sun came up. It was a figure of speech at the time.'],
  bloodacolyte: ['Rapt', 'Ranged', `The back of each hall of ${HM}`,
    'A thin priest in a hood the colour of an old wound, a silver cup chained to one wrist and a bead of blood as big as a fist hanging over the other hand. There is a sun sewn on the blindfold, and behind the head a clock that has a twelve at every hour. Acolytes stand behind the Thralls and will not close: they mark a line on the floor, whisper, and send the blood down it. A step off the line and it goes past.',
    'The Duke\'s bargain had a priest in it, and the priest had students. They still keep the hours. All of them are midnight. The long hand goes round once before the blood comes, and stops where it started. It only ever gets on to one o\'clock when one of them dies.'],
  gravehusk: ['Restless', 'Melee', `The Lychyard, the Kennels and the sickrooms of ${HM}`,
    'What the plague winter left behind: a long dead body in the shirt it was buried in, a coin still on one eye, and on its back its own coffin lid, with the red cross on it and the bell they fitted in case there had been a mistake. Its fingers are worn down to the bone from digging the wrong way. A Husk shambles about until it hears somebody. Then it comes on its hands and feet, quicker than anything else in the castle that is not on a chain, and rakes with its nails or digs with both hands at once.',
    'Nobody in Hollowmere has died since the Duke made his bargain. The ones who had already died were not consulted. Now and then one of them pulls the string of its bell, three times, and listens for somebody to come.'],
  silkling: ['Hungry', 'Melee', `The ways and hollows of ${LD}, reached by the monster gate in the Silent Well, by the Temple of the Vine in the western jungle of Casindora`,
    'A spider the size of a cart, grey and violet, with silver bands on its legs and a fine white thread always running out behind it. Silklings go up walls as easily as over floors. They run in, rear, and strike down with both front legs.',
    'Every one of them trails a thread and every thread runs down. If you follow one long enough you arrive.'],
  hiveguard: ['Drilled', 'Melee', `The Warrens, the Span and the honey halls of ${LD}`,
    'A hornet that stands like a man, twice a hunter\'s height: plate of black and gold shell, a spear that was a sting before somebody straightened it, and wings folded tight down its back. A Hive Guard keeps its ground, levels the spear, and puts its weight behind it.',
    'They change the watch every four hours, by the smell of it. There is nobody down there to tell them the time.'],
  mothcaller: ['Dreaming', 'Ranged', `The back of each hall of ${LD}`,
    'A pale robed thing with a moth\'s face and a moth\'s wings, a paper lantern on a crooked staff, and small white moths going round the light. Callers keep to the back and will not close: they mark a line, raise the lantern, and the moths go down it all together. A step off the line and they go past.',
    'The lanterns were the temple\'s. The Callers have kept them lit since the priests stopped, and do not seem to know what they are for.'],

  gravewright: ['Courteous', 'Melee', `The Lychyard, the first hall of ${HM}`,
    'The castle\'s gravedigger, three times a hunter\'s height in a frock coat with the earth still on it, coffin nails between his lips, a spade ground sharp on both edges over his shoulder, and a coffin on his back that is not empty. He is always polite. He measures you with his hand, he doffs his hat, and the candles burning round its brim come at you down three lines. The spade comes over and down, or round like a scythe; the coffin goes the length of the yard, and there is always another; and when he has knocked three times on the ground, hands come up out of it. Stand between them, not on them. Hard pressed, he gets help from inside the coffin.',
    'He dug every grave in Hollowmere, and in the plague winter he dug four hundred. When the dying stopped he was the only man at court who was put out. He has been taking his work back up ever since, to have something to bury. The coffin on his back is his own. Somebody is in it, and has been very patient.'],
  grimmaul: ['Ravening', 'Melee', `The Kennels, off the west side of the Blackrose Maze in ${HM}`,
    'A hound that was made to stand up: a black hide striped with rust, ears like spearheads, the rags of the Duke\'s red coat, and a spiked collar as wide as a door. His chain is still on it, and on the end of the chain is the piece of wall he took with him. He hunts on all fours and stands up when he gets to you. Grimmaul tears with both hands, springs the length of the kennel and brings the stone over after him, runs you down at a gallop, and swings the stone round himself on the end of its chain. He howls as well: it hurts at a distance and is quiet close in. Hurt him enough and the chain parts.',
    'The Duke\'s huntsman bred for size, then for temper, and then he went into the kennel one morning to see which he had got. The pack has not been fed by anybody since, and is not thin. Now and then the hound pricks his ears at a whistle nobody else can hear. He was a good dog, once, and is waiting to be told so.'],
  hask: ['Diligent', 'Melee', `The Headsman's Yard, off the east side of the Blackrose Maze in ${HM}`,
    'A mountain of a man in a red hood with an iron bridle locked over it, an apron stiff with work, a halter round his own neck and the block on his back with an old axe still standing in it. The one he uses has two faces, each as wide as a cartwheel. Hask lays the edge where it is to go, looks along it, lifts it and lets it fall; swings it flat; whirls the block round his head and throws it, and has another let down to him; hauls chains out of the dark in a cross; and turns with the axe held out until nothing near him is standing. Hurt him enough and his own head comes loose, and there is a light under it.',
    'He washed the apron every night for thirty years and would tell you that it was only a trade. He was the first on the list the Duke gave him, and did it himself, and did it well. Since the bargain the heads have not stayed off, and he has had to start a second list. He feels his neck from time to time, to be sure of the work.'],
  sercorvin: ['Honourable', 'Melee', `The Great Hall of ${HM}`,
    'The captain of the Duke\'s guard, in blue steel lapped like feathers, with a green fire standing where his head ought to be and the head itself, helmet and all, held before him by the hair like a lantern. Ser Corvin calls a horse of soul fire out of the floor for a charge, whirls the head round and throws it and has it back again, cuts flat, has it breathe on his sword to send fire out in three lines, and kneels to burn a ring round himself. Close to his feet is the safe place when the ring goes up.',
    'He was the only one at court who told the Duke no. The Duke gave him to Hask, and then, because he was a very good captain, gave him his post back.'],
  countess: ['Vain', 'Skirmisher', `The Red Baths, in the west wing of ${HM}`,
    'The Duke\'s sister, tall and white in a gown that is wet to the waist, a gold crown, and a fan she never opens. Countess Isaura does not like to be touched: she lashes with the bath itself, calls it down out of the ceiling, sends it across the floor in five long waves, and is suddenly on the other side of the room.',
    'She had been afraid of being old since she was nineteen. The bargain fixed that and she did not notice, and she has gone on with the baths.'],
  vorgrath: ['Sorrowful', 'Breaker', `The Weeping Parapet, at the top of the west wing of ${HM}`,
    'A gargoyle off the west tower, grown: horns, a broken wing and a good one, moss in every joint, and water running out of both eyes without a stop. Vorgrath leaps and lands like masonry, buffets with the good wing, spouts, and stamps until the stones jump. When he looks up, get out from under.',
    'The mason did the horns first and the wings second and left the face to the end. When he had finished it he put down his tools and walked out of Hollowmere, the week before the sky went dark, and would not say why.'],
  doctorthorne: ['Regretful', 'Skirmisher', `The Infirmary, in the east wing of ${HM}`,
    'A beaked mask with green glass eyes, a tall hat, a coat hung with bottles and leeches, and a saw. Doctor Thorne throws the black flask first and then breathes his own medicine out in a ring; get in close and it goes over you, and then mind the saw. He will tell you it is for your own good, and he will be crying.',
    'He knew by midwinter that the herbs did not work. He went on giving them out, because people slept better. It was the Doctor who told the Duke how many would be left by spring, and the Duke who went looking for somebody to bargain with.'],
  patchwork: ['Bewildered', 'Breaker', `The Stitchery, at the top of the east wing of ${HM}`,
    'Two men and a good part of a cart horse, sewn together with ship\'s cord and bolted where the cord would not hold, copper rods standing out of the shoulders and lightning walking between them. Old Patchwork swings whatever hand is nearest, throws the table he was made on, stamps, and when the rods light up it goes out of him six ways at once. Stand between the lines.',
    'Doctor Thorne\'s last idea was that if nobody could be kept from dying, somebody might be put back. It worked once. He has never been able to look at it.'],
  evaine: ['Grieving', 'Skirmisher', `The Drowned Chapel, before the doors of the throne in ${HM}`,
    'A bride in white lace and river weed, coral in her hair, a veil that moves as if it were under water, and a train that comes after her across the floor like a tide. Lady Evaine wails in five long lines, turns so that the train takes your legs, draws the water in round her, and walks the aisle at you. White hands come up where the floor is wet.',
    'She was to marry the Duke\'s son on the wedding barge in the middle of the lake, at noon, on the day the light went out. The barge is still down there. So is he. She has come up to the chapel to wait, in case he should come here first.'],
  sunlessduke: ['Weary', 'Breaker', `The Sunless Throne, at the far end of ${HM} under the lake of Hollowmere`,
    'Four times a hunter\'s height, in black plate edged with gold and a red cloak that ends in embers, a black sun burning behind his head like a saint\'s in a window. Duke Valdric Corvane brings his sword down, reaps with it, comes apart into bats and is on the other side of the hall. He pulls the moon down where you stand, puts iron up through the floor in eight places, and closes his fist on the light. When he has lost too much he spends the hour he kept back: five long lines of the last sunset, and nowhere behind them.',
    'In the plague winter four hundred of his people died in Hollowmere and the Doctor told him the rest would be gone by spring. Something came to him and offered to stop it, and the price was the morning. He cut his palm on the bargain and signed. Nobody in his duchy has died in three hundred years and nobody has seen the sun, and the castle went down into the dark like a stone into a pond, and the lake closed over it. The elves of Rimewatch keep the paper. It has two signatures, and one of them is still wet.'],

  khezzik: ['Patient', 'Breaker', `The Amber Pit, off the west side of the Silk Warrens in ${LD}`,
    'A scorpion as big as a barn, banded in brown shell and live amber, with things caught in the amber that were caught there before there was a temple. Khezzik strikes down a line with the tail, clamps with both claws, turns on the spot with the tail out flat, and spits amber that sets where it lands. When it stamps, the sand jumps in a ring; stay close to its legs.',
    'The temple used to buy amber from the pit. The book in which the priests wrote down what it cost them is still on its shelf, and the last column is names.'],
  siccara: ['Graceful', 'Skirmisher', `The Reaping Hall, off the east side of the Silk Warrens in ${LD}`,
    'A mantis the white of orchids with a blush of rose at every edge, two sickles folded as if in prayer, and jade eyes that do not move when the rest of her does. Siccara unfolds and brings both down, crosses them flat, is suddenly behind you, and throws the wind off her wings in five blades.',
    'The priests kept an orchid house down here. They noticed one spring that there was one flower more than they had planted, and they did not notice it soon enough.'],
  brannoch: ['Absent', 'Melee', `The Weaver's Span, the bridge in the middle of ${LD}`,
    'A knight of Falenstine in green-stained plate split open from the inside, violet caps growing out of every joint and something with a great many legs looking out through the visor. Ser Brannoch cleaves, charges the length of the bridge, throws what is living in him, and bursts with spores. The sword arm still knows its drills. The rest of him is only being worn.',
    'He came down the well looking for a sister of the temple called Oletha. He had known her before she took the veil. He got as far as the Span, sat down to rest, and was lived in.'],
  quillmarrow: ['Solicitous', 'Skirmisher', `The Apiary, in the west wing of ${LD}`,
    'A bent man in a straw hat and a wire veil three times the height he should be, a skep of live bees strapped to his back and a censer of smoke on a chain. Quill Marrow swings the smoke round him, sends the swarm down the hall in one long line, pours honey where you are standing, and knocks on the floor until the hives answer.',
    'He kept the temple\'s bees and talked to them, as you should. One winter they asked him to stay. He says they are no trouble at all if you do not breathe out.'],
  vesskir: ['Imperious', 'Skirmisher', `The Paper Combs, at the top of the west wing of ${LD}`,
    'A hornet queen in black and gold with a crown of barbs, four wings that never quite stop, and a sting as long as a spear. Vess-Kir dives the length of the comb point first, throws barbs in a fan, rains venom, and drops the ceiling. When the drone rises get close under her: it is worst a dozen steps off.',
    'Her paper is made of everything she could reach, and she could reach the library. There are whole prayers in the walls of the Combs, in the right order, chewed.'],
  lumivane: ['Gentle', 'Ranged', `The Gloaming Grotto, in the east wing of ${LD}`,
    'A moth the colour of moonlight, wide enough to fill a chapel, with an eye on each wing that seems to follow you and feelers like two silver ferns. Lumivane shakes the dust off her wings, sends one long beam of moon across the grotto, and beats up a wind that will put you in the pool. She does not appear to mean any harm. It does not appear to matter.',
    'There was a lamp at the bottom of the well so that nobody would fall in the dark. She came down to it, once, to see. She has been trying to get back to the light ever since, and now it is any light.'],
  omm: ['New', 'Breaker', `The Larder, at the top of the east wing of ${LD}`,
    'A grub the size of a hill, cream and rose, folds upon folds of it, a mouth with teeth all the way round, and a stomach that glows green when it is about to be sick. Omm falls on things. It rolls over on them, belches acid down three lines, spits pools of it, and shakes until the floor does. Nobody knows what it will be when it is finished.',
    'It was laid the year they shut the well, and it has been fed ever since on everything that came down it. The brood are very careful round it. So is Ysmera.'],
  skolath: ['Tireless', 'Breaker', `The Hundred Ways, the tangle before the cloister in ${LD}`,
    'A centipede that has never been seen all at once, rust-red shell and yellow legs, coming out of one hole while it is still going into another. Skolath snaps, coils round you and closes, tramples down a line with every leg it has, and breathes venom out in five.',
    'The Hundred Ways were three ways when the temple dug them. It has been pacing.'],
  oletha: ['Devout', 'Skirmisher', `The Silk Cloister, before the Loom in ${LD}`,
    'The last abbess of the Vine, tall in white silk and violet, antlers of silver thread, a blindfold with a row of small bright eyes sewn along it, and a distaff as long as a lance. Mother Oletha throws the thread and is at the end of it. She drops web out of the vault, binds a ring round herself, and lets go needles in a fan. When she speaks near the end it is not her voice.',
    'The loom never stops and the door must be kept: that was the rule, and one by one the sisters grew too old to keep it. She wrapped them, so that they would not be cold. She is still keeping it, and she has forgotten which side of the door she was supposed to be on.'],
  ysmera: ['Unfinished', 'Breaker', `The Loom, at the bottom of ${LD} under the Temple of the Vine`,
    'A spider as big as the temple over her, black shell with silver in every seam, a woman\'s face like a mask on the front of it, and eight legs that end in points fine enough to pass between two threads. Ysmera strikes down, reaps with the long legs, crosses the whole Loom in one rush, and throws a web you had better not be under. She draws silver thread down six ways and brings her brood up out of the floor. When the pattern is nearly done she sings to it, down five long lines, and the lines are the last of it.',
    'She taught the first weavers. That is not a story told against them: any weaver in Casindora will say it with some pride, and the knot they start a cloth with is hers. In return they built her a temple and brought her thread, and on the day they saw what the cloth was a picture of, they shut the well and sat on the lid and prayed very loudly for two hundred years. When the last of them fell silent she was still weaving. She has one row to do.'],
};

export const GREAT_MONSTERS = Object.entries(PAGES).map(([id, [temper, style, habitat, desc, lore]]) => {
  const { name, level } = GREAT_BOSSES[id] || GREAT_MOBS[id];
  return { id, name, level, temper, style, habitat, desc, lore };
});
