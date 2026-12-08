# Tester debug flags

Session-only tools for layout and combat checks. **`?debug=1`, `&tp=` and `&unlock=1` work only on the local vite dev server (`import.meta.env.DEV`) or a preview build with `VITE_ALLOW_DEBUG=1`.** The gh-pages production build ignores them silently and never writes debug unlocks into the hunter save. A yellow **DEBUG** badge shows while they are on. `?photo=1` is camera-only and works in every build, including production.

## Flags

| Query | Effect |
| --- | --- |
| `?debug=1` | Enable debug. Required for the rest. |
| `&tp=<zone>` | Teleport after Enter World to a named spot. |
| `&unlock=1` | Grant levels (skills 40), catalog discoveries, dusk-scale gear, Ashen Brand, gold, portals, and open the keep-assault quest so those fights are reachable. |
| Spawn monster | Offline only, with `?debug=1`: Settings → **Spawn monster**, or **F9** on desktop. Spawns a **hostile** zone monster adjacent to you (never a chicken). Hidden and inert when `?mmo=1` is set. World 1 rejects debug messages with error code `debug`. |
| Spawn tanky monster (debug) | Offline only, with `?debug=1`: Settings → **Spawn tanky monster (debug)**, or **Shift+F9**. Same hostile spawn with ~8× HP (capped at 160) so a low-level Hunter Blade kill takes about 20–30s of steady hits. Death uses the normal kill flow with a loot drop. Inert with `?mmo=1`. Not written to the hunter save. |
| Auto-attack (debug) | Offline only, with `?debug=1`: Settings toggle. Keeps attacking the nearest hostile (or the debug tank) until it is dead, on the normal swing cooldown. Inert with `?mmo=1`. |
| Debug starter weapon | If the weapon slot is empty, debug equips the Hunter Blade for this session only. It is stripped from guest localStorage and cloud save payloads. |
| `?mockwallet=<address>` | Session-only Klever stand-in. A green **MOCK WALLET** badge shows. Does not create an account. |
| `&cloudshadow=strong` | With `debug=1`, deepen cloud-shadow blob contrast (remaining light ~0.25 inside blobs) and freeze the in-game lighting clock so frames match. Debug-only; the frozen hour is never written to the hunter save. Inert with `mmo=1` or an online session, like the other debug flags. |

Examples:

```
https://monstergate.online/?debug=1
https://monstergate.online/?debug=1&tp=oakhollow
https://monstergate.online/?debug=1&cloudshadow=strong
https://monstergate.online/?debug=1&unlock=1&tp=hellspire
https://monstergate.online/?debug=1&tp=greyrock
https://monstergate.online/?debug=1&tp=crate
https://monstergate.online/?debug=1&tp=plaza
https://monstergate.online/?debug=1&tp=lira
https://monstergate.online/?debug=1&tp=dalla
https://monstergate.online/?mockwallet=1
https://monstergate.online/?mockwallet=klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5
```

The old GitHub Pages URL `https://machine10101-vibes.github.io/monster-gate/` redirects here after the custom domain is set.

Without `debug=1`, `tp` and `unlock` do nothing. Production also ignores `debug=1` itself (no teleport, no unlock grant, no save freeze). Set `VITE_ALLOW_DEBUG=1` only on preview builds — never in `.github/workflows/publish-pages.yml`.

**World view:** if the URL also has `?mmo=1`, debug is fully inert — no unlocks, teleports, gear grants, Spawn monster, F9, or DEBUG badge. The console warns that debug is disabled for world-view sessions. World 1 rejects debug messages with error code `debug`. Use debug on a visit without `mmo=1`.

Wake overlay (no `debug=1` needed): `?mmo=1&mockwake=1` is a 30s queue. `?mmo=1&mockwake=90` waits 90 seconds so testers can sit through **Almost there…**, Retry, and Play offline.

## `tp` zone keys

| Key | Also accepted | Where |
| --- | --- | --- |
| `oakhollow` | `oak`, `town` | Village square |
| `goldenmeadow` | `goldmead`, `goldmeadow` | Goldmead clearing |
| `greyrock` | `greyrock pit`, `pit` | Greyrock Pit ramp |
| `forge` | `bram`, `bramsforge` | Bram's forge by Greyrock |
| `oasis` | `greenbowl` | Dry south-east shore of the oasis pool on the Oasis tile (HUD label: Oasis). Camera frames the pool above the hotbar (`--hud-clear-bottom`). |
| `deepwell` | | Deepwell sand pit |
| `cinderfall` | | Cinderfall volcano (titanium) |
| `glimmerfrost` | | Glimmerfrost glacier (platinum) |
| `hellspire` | `hellspire keep` | Demon Knight keep courtyard |
| `dawnspire` | `dawnspire keep` | Holy Knight keep courtyard |
| `endlessfield` | `endless`, `warfield` | Endless Field between the keeps |
| `crate` | `storage`, `storage crate` | Next to the Storage Crate; Mira's nameplate stays in view |
| `plaza` | `square` | Between Lira's stall and Dalla's Market |
| `lira` | `alchemy`, `alchemist` | In front of Lira the Alchemist |
| `dalla` | `market`, `dalla's market` | In front of Dalla's Market |
| `brookside` | | West of Oakhollow |
| `lagoon` | `mirrormere oasis` | South sand of the lagoon pool, looking at the water |
| `canopy` | `silverrun canopy`, `jungle`, `forest` | Silverrun Canopy road south of the temple |
| `snowfall` | `snow` | Frozen meadow east of Goldmead |
| `ashroad` | `ashen road`, `ash`, `waste`, `volcanic` | Ashen Road volcanic approach |
| `sunspill` | `desert`, `sand`, `dunes`, `dune` | Open western dunes (not Pirate Shore) |
| `greenbowl` | `oasis` | Desert oasis pool |
| `shellbeach` | `beach` | White-sand beach |
| `pirateshore` | `pirate shore`, `piratedocks` | Pirate Shore beach and docks |
| `cinderfall` | `lava` | Cinderfall volcano |
| `icewind` | `ice` | Icewind Reach |
| `glimmerfrost` | `arctic` | Glimmerfrost glacier |

Every **built** tile also has a `tp` key equal to its `kind` (lowercase): `southford`, `harefield`, `eastleas`, `icewind`, `rimefang`, `sunspill`, `longacre`, `hayfield`, and the Silverrun / Gilantre quarters. Tile names with a unique label (`Harefield`, `Snowfall`, `Deepwell`, …) work too.

Keys are case-insensitive. Spaces, `_`, and `-` are ignored. Teleports never write the hunter save. They are inert without `debug=1`, and with `mmo=1` or world-view.

## Photo mode

Hides the HUD, nameplates, attack warnings, and the build tag for clean screenshots. Combat, movement, and MMO are unchanged. **M still opens the world map** — photo mode hides chrome, not the map.

| Query / key | Effect |
| --- | --- |
| `?photo=1` | Start with photo mode on (works without `debug=1`) |
| `H` | Toggle photo mode while in the world |
| `M` | Open or close the world map (works in photo mode) |
| `L` | While the map is open, hide or show place names |
| `?maplabels=0` | Start with map names hidden (works without `debug=1`) |

```
https://monstergate.online/?photo=1
https://monstergate.online/?debug=1&tp=hellspire&photo=1
https://monstergate.online/?photo=1&maplabels=0
```
