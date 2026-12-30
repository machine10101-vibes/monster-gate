import { bossKit, denKit } from './areaBoss.js';
import { CAS_DENS } from './casindoraDens.js';

export const SUMP = denKit(CAS_DENS.sewers, 'giantrat', [], { room: 'sump', r: 8.5 });
export const RAT = { name: 'Gnawmaw, the Giant Rat', level: 3, hp: 210, dmg: 3, speed: 3.5, aggro: 13, respawn: CAS_DENS.sewers.delays.giantrat };

// The bite reaches a hunter under the nose. The tail passes over anyone tucked against the body.
// The two rushes carry Gnawmaw less far than their marks, stopping inside the sump.
export const RAT_KIT = {
  ...bossKit({
    gnash: { shape: 'blast', off: 1.85, r: 1.9, dmg: 3, knock: 4, wind: 0.82, strike: 0.42, range: 3.6 },
    tailscourge: { shape: 'ring', r0: 1.65, r: 5.1, dmg: 4, knock: 7, wind: 1.12, strike: 0.63, range: 5, min: 1.65 },
    gutterrush: { shape: 'line', w: 2.6, l: 10, dmg: 4, knock: 6, wind: 1.05, strike: 0.55, range: 9.8, min: 4.3, lunge: 7 },
    rabidpounce: { shape: 'blast', off: 5, r: 2.6, dmg: 5, knock: 6, wind: 1.24, strike: 0.58, range: 7.5, min: 2.6, lunge: 4.5, rage: true },
  }),
  cooldown: { calm: [1.25, 1.7], enraged: [0.8, 1.15] },
  rage: 1.12,
  speed: RAT.speed,
  ring: SUMP.ring,
};
