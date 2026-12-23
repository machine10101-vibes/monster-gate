// The views of the winding cave for look.mjs: `at` is where the hunter stands, `cam` a fixed camera ([from, to]) or none for the game's own.
export default ({ info, A, C }) => ({
  arrive: { at: [info.spawn.x, info.spawn.z], turn: 0, hud: true },
  look: { at: [info.spawn.x, info.spawn.z], cam: [C(48, 9.6, 171), C(48, 3, 150)] },
  tunnel1: { at: A(43, 144.5), turn: 0 },
  gloamcaps: { at: A(20, 130), turn: 0 },
  gloamcapsLow: { at: A(21, 131), cam: [C(27, 6, 136.5), C(12, 3.4, 125)] },
  tunnel2: { at: A(44, 109), turn: 0 },
  blades: { at: A(76, 99), turn: 0 },
  bladesLow: { at: A(75, 99), cam: [C(70.5, 6.2, 102.5), C(84, 3.6, 91)] },
  tunnel3: { at: A(57, 80.6), turn: 0 },
  bones: { at: A(31, 73), turn: 0 },
  bonesLow: { at: A(33, 69), cam: [C(35.5, 6.4, 74), C(23, 3, 67.5)] },
  door: { at: A(46, 54.5), turn: 0 },
  lair: { at: A(48, 48.5), cam: [C(48, 9.5, 56), C(48, 6.2, 18)] },
  lairHigh: { at: A(48, 47), cam: [C(48, 26, 60), C(48, 3, 28)] },
  dragon: { at: A(40, 46.5), cam: [C(56, 5.6, 40), C(47, 5.4, 24)] },
  top: { at: [info.spawn.x, info.spawn.z], cam: [C(info.w / 2 + 0.01, 138, info.d / 2), C(info.w / 2, 0, info.d / 2)], open: true },
});
