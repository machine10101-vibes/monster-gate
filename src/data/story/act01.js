/**
 * Act 1, The Restless Gate: Oakhollow. The first quests live in legacy.js (restless, board, pit, lira, fence,
 * shiny, mark, deepdig, burntpan). This file adds the errand that teaches the shop and the equipment page.
 */
export const ACT_01 = [
  {
    id: 'kit', name: "A Hunter's Kit", series: 'The Restless Gate', kind: 'quest',
    level: 1, size: 1, points: 1,
    giver: 'Dalla', giverNpc: 'dalla', requires: ['board'],
    blurb: 'Dalla the item merchant has inspected a hunter and found the pockets empty. She has opinions about that.',
    opening: 'Dalla buys what hunters carry back from the fields, so she looks at pockets the way Mira looks at the board. She looked at mine. Then she put down her scales, which I am told she does not do for just anyone.',
    steps: [
      { id: 'dalla-ask', kind: 'talk', npc: 'dalla', objective: 'Speak with Dalla, the item merchant in Oakhollow',
        lines: [
          'Five for the board, Mira says. Five. With that in your hands and nothing in your pockets. I have seen scarecrows better supplied.',
          'I buy from hunters. I cannot buy from one who is lying in the north field being thoughtful. So. Buy a draught. Lira has them on the south road, and I keep a few under the counter.',
          'Then put something on. A blade, a cap, a boot with a sole. Then come back and let me look at you.',
        ],
        journal: 'Dalla will not let me walk north with empty pockets. It is not kindness, she says. It is stock control. I am to buy a draught, from Lira or from her, put on a weapon or a piece of armor, and come back to be looked at.' },
      { id: 'buy-draught', kind: 'act', act: 'buy', count: 1, objective: 'Buy a draught from Lira or Dalla',
        journal: 'One draught, paid for. It is red, it is smaller than the price, and the cork smells of crushed leaves. I put it where my hand can find it without asking my eyes.' },
      { id: 'put-on', kind: 'act', act: 'equip', count: 1, objective: 'Put on a weapon or a piece of armor',
        journal: 'I put the gear on. It fits the way borrowed things fit. It is still more than I was wearing this morning, and the chickens by the fence have stopped looking at me with pity.' },
      { id: 'dalla-back', kind: 'talk', npc: 'dalla', objective: 'Go back to Dalla and be looked at',
        lines: [
          'Turn round. Hm. You look like a hunter now. A cheap one, but the gate has never asked to see a receipt.',
          'Drink the draught while you can still lift the arm. Bring me what the creatures drop and what you dig up, and I will pay you for it. That is the whole trade. Off you go.',
        ],
        journal: 'Dalla turned me round once and called me a cheap hunter, which she seemed to mean kindly. Draughts are for drinking before it is too late. Whatever the creatures drop, she buys. That is the whole trade, and she has gone back to her scales.' },
    ],
  },
];
