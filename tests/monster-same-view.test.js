import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { screen } from './support/monsterScreen.js';

/**
 * World 1 shows every hunter the same monster: two screens that have watched it for different lengths of time, each with
 * dice of its own, find it standing the same way and doing the same thing of its own accord (src/entities/monsterDice.js).
 */
const TYPES = ['chicken', 'slime', 'voidslime', 'boar', 'wraith', 'budgedragon', 'lavabudgedragon', 'orcscout', 'orcwarrior', 'orcwarlock', 'pirate',
  'cursedpirate', 'cow', 'tiger', 'raptor', 'sickleraptor', 'trex', 'timberwolf', 'giantsnowwolf', 'gloamhound', 'shellscuttler', 'bellwarden', 'thornling', 'velthra', 'stormfledgling', 'skyrend', 'bogling', 'quagmaw', 'strawling', 'grimthresh', 'grizzly', 'scorpion', 'oasiscroc', 'sandworm', 'snowyeti', 'demonknight', 'holyknight', 'holythroneguard', 'holylightbearer', 'dawnmarshal', 'demonthroneguard', 'demonhellcaster', 'hellmarshal', 'holyjuggernaut', 'shadowking', 'tuskbeetle', 'varkarn', 'morrowgaunt', 'keepwarden', 'lesserdemon', 'darkelfscout', 'darkelfrogue', 'darkelfmage', 'darkdwarfwarrior', 'darkdwarfcannoneer', 'darkdwarfhunter', 'greaterdemon', 'yetiking',
  'darksycledragon', 'volcanum', 'giantbudgedragon', 'grandiose', 'sobekar', 'corsair', 'gunner', 'drownedpirate', 'firstmate', 'pirateking', 'darkelfblade', 'darkelfhexer', 'shadowguard', 'darkprince', 'darkdwarfaxe', 'darkdwarfbolt', 'slagmaster', 'blackrockking', 'cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer', 'cyclopsking', 'cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller', 'magmalord', 'hellbrute', 'hellcaller', 'chainwarden', 'pittyrant', 'tombjackal', 'embalmer', 'sunvizier', 'greatsphinx', 'courtthrall', 'bloodacolyte', 'gravehusk', 'gravewright', 'grimmaul', 'hask', 'sercorvin', 'countess', 'vorgrath', 'doctorthorne', 'patchwork', 'evaine', 'sunlessduke', 'silkling', 'hiveguard', 'mothcaller', 'khezzik', 'siccara', 'brannoch', 'quillmarrow', 'vesskir', 'lumivane', 'omm', 'skolath', 'oletha', 'ysmera', 'cogmite', 'candlecrawler', 'clockhound', 'brasssentinel', 'starreader', 'springwinder', 'lanternmaiden', 'brassbull', 'stararcher', 'twainblade', 'tidecrab', 'weigher', 'midnightsting', 'clockworklion', 'starwright', 'sunwyrm', 'kennelhound', 'palefootman', 'redhandmaid', 'castlehalberd', 'bleedingknight', 'moonbound', 'larderthing', 'redhuntress', 'bloodabbess', 'headsman', 'maskedcount', 'chandelierwidow', 'belfryfiend', 'undyinglord', 'rimeraider', 'rimesinger', 'sigrunn', 'brineback', 'rimejarl', 'dustviper', 'fangcaster', 'wellbreaker', 'urnback', 'viperqueen', 'squibsapper', 'squibgunner', 'kegtusk', 'madamsquib', 'bangbottle', 'capling', 'glowgill', 'dancingbear', 'puffgut', 'amanita', 'bolete',
  // The Midnight Carnival's.
  'strongman', 'farrows', 'malletclown', 'knifethrower', 'ringmaster', 'dapplegrin', 'pennyseer',
  // The Unwritten Tale's.
  'inkblot', 'cranewyrm', 'unfinished', 'joustsnail',
  'foldedknight', 'paperqueen', 'marginhare', 'inkscribe',
];
const DT = 1 / 30;
const places = (m) => {
  const out = [];
  m.obj.updateMatrixWorld(true);
  m.model.root.traverseVisible((o) => out.push([o, o.getWorldPosition(new THREE.Vector3())]));
  return out;
};

for (const type of TYPES) {
  test(`${type}: whoever looks at it sees it do the same`, () => {
    const [one, two] = [screen(type, 7), screen(type, 99)];
    let T = 5000;
    // One hunter has been here for a while; it has done something and gone back to waiting before the other comes.
    one.tell(T, { state: 'idle' });
    for (let i = 0; i < 40; i++) one.frame((T += DT), DT);
    one.tell(T, { state: 'chase' });
    for (let i = 0; i < 20; i++) one.frame((T += DT), DT);
    for (const s of [one, two]) s.tell(T, { state: 'idle', sq: 9 });
    const size = new THREE.Box3().setFromObject(one.m.obj).getSize(new THREE.Vector3()).length();
    let worst = 0;
    for (let i = 0; i < 420; i++) {
      T += DT;
      one.frame(T, DT);
      two.frame(T, DT);
      // The first seconds are the second screen's body coming to where it should be.
      if (i < 150 || i % 6) continue;
      const [a, b] = [places(one.m), places(two.m)];
      if (a.length !== b.length) continue;
      worst = Math.max(worst, ...a.map(([, p], k) => p.distanceTo(b[k][1])));
    }
    // Where a foot came down depends on where it stood before: a small step of difference is no more than that.
    assert.ok(worst < Math.max(0.2, 0.03 * size), `${type}: a part of it is ${worst.toFixed(2)} m from where the other screen has it (it is ${size.toFixed(1)} m)`);
  });
}
