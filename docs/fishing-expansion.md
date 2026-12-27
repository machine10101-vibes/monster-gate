# The Tide Ledger

Start with Mira in Oak Hallow. She gives the small net before the first objective: catch two shrimp at Mirrormere. Bought fish and fish already in the bag do not count. Follow the Ledger through Lira, Lyra, and Captain Merrow to unlock the advanced tools. Tools are remembered per hunter and appear in the Tools inventory once earned.

| Catch | Fishing | Tool | Water |
| --- | ---: | --- | --- |
| Bait fish | 5 | Small net | Lower Silverrun |
| Grouper | 24 | Large fishing reel | Windward reef shelf |
| Sturgeon | 30 | Large fishing reel | Glimmerfrost ice holes |
| Lobster | 32 | Lobster pot | Windward reef seabed |
| King crab | 40 | Crab pot | Windward cold seabed |
| Giant eel | 45 | Large fishing reel | Windward reef shelf |
| Jellyfish | 48 | Large net | Offshore drift |
| Sea turtle | 55 | Large net | Warm current |
| Giant squid | 72 | Ocean fishing reel | Deep trench |

Windward Haven is the northeastern fishing village at Coldridge (map tile 19). Speak to Captain Mera beside the harbor. The cutter crossing costs 75 in-game gold, leads to a separate fishing area with seven stations, and has a free return from Captain Mera aboard the ship. World 1 validates the fare against the saved World 1 gold balance and stores the destination atomically with the payment. The client and World 1 need this release together.

Aboard, F speaks to Captain Mera wherever a hunter stands nearer to her than to a fishing station's place; her plate then says "F · sail home". The Teleportation Tome also carries a hunter off the boat, and World 1 follows it.

Marlo Finch's fishing supplies stall stands by the portal in Windward Haven and sells every fishing tool (`src/data/fishingTackle.js`): small net 15 gold, fishing pole 30, ocean reel 250, large reel 300, lobster pot 400, crab pot 550, large net 700. World 1 takes the price and records the tool in one save (`tackle_buy`). The Tide Ledger still gives the same tools for free. The client and World 1 need this release together.
