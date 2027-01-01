# Monster Gate World 1 protocol

JSON WebSocket messages for the authoritative World 1 server (`server/`) and the client (`src/net/mmo.js`, `src/net/worldProtocol.js`).

| | |
| --- | --- |
| **Version** | `1` |
| **Field** | every envelope has `"v": 1` and `"type"` |
| **Transport** | UTF-8 JSON text frames, max 8 KiB. Larger frames close the socket with 1009. |
| **Tick** | area-of-interest `delta`: **15 Hz** near (≤ 32 units), **~4 Hz** in the outer ring (32–96 units) |
| **AOI** | same realm (over / cave) and within **96** world units. Pose broadcasts never go past this radius. |
| **Deltas** | only changed, quantized fields (`x,z` to 0.1). Clients must merge patches onto the last known player. |
| **Zone cap** | `ZONE_CAP` (default **150**) hunters per place name. Further joins get `error` `zone_full`. `0` means no cap. |
| **World cap** | `WORLD_MAX_PLAYERS` (default **40**) concurrent hunters on this process. Further joins are queued, not refused. `0` means no cap. Rows in `public.support_staff` skip the queue and do not occupy a cap slot. |
| **Auth** | required. A verified Supabase access token on `hello`. Guests are rejected and stay offline / solo. |
| **Appearance** | `armor`, `held` (from saved `weapon`), and `look` are taken from the character row. Client values are ignored. `debug` / `unlock` flags are rejected (`error` `debug`). |

Mismatching `v` is an `error` with code `protocol`. Unknown `type` is ignored.

The live GitHub Pages client only opens a socket when the page is loaded with `?mmo=1` (and not `?mock=1`). The world URL comes from `?world=wss://…` or the `VITE_WORLD_URL` build env (`?server=` / `VITE_MMO_URL` still work as aliases). Waygate / trystero is a separate path.

## Client status (mmo.js)

`src/net/mmo.js` talks to the view through `setStatus(status, info)`. Reconnects use the same path. If the view does not handle a status yet (including `waking`), the client must not throw.

Because the Render free plan sleeps when nobody is connected (up to about 60 seconds to wake), the client checks `/healthz` on the **https** (or http) form of the world URL before opening the WebSocket:

1. Try `GET {https-world}/healthz` once with a **3-second timeout**. If the server is already awake, connect immediately without showing the queue.
2. If that quick probe fails, show the waking queue immediately and update its clock once a second.
3. Start a follow-up `GET {https-world}/healthz` with a **65-second timeout** so the request can remain open while Render starts the sleeping service. If it fails or times out, wait **2.5 seconds** before retrying.
4. While the probe is pending, call:

```js
worldView.setStatus('waking', { secondsLeft, elapsedMs })
```

- `secondsLeft` is an integer, counting down from **60**, updated about once a second. If it reaches 0 and the server is still asleep, keep probing and keep `secondsLeft` at **0**.
- `elapsedMs` is milliseconds since this wake attempt started, including the initial quick probe. The view counts down locally if updates pause, switches to “Almost there” after 60s elapsed, and shows **Retry** after 75s.

5. Do not switch to an error status at 75s — stay on `waking` with `secondsLeft: 0` and a growing `elapsedMs`, and keep probing so a late wake still connects.
6. If the view has `onRetry(cb)`, the client registers it (once) and starts a fresh wake check when it fires (`secondsLeft` back to 60, `elapsedMs` back to 0).
7. As soon as `/healthz` returns ok, call `setStatus('connecting')` (or `reconnecting` on a later attempt) and then open the socket. After `welcome`, call `setStatus('online', { online })`. `'online'` is what closes the wake screen.

A `name_taken`, `name_invalid`, or `slot_limit` error on hello is fatal. The client calls `setStatus('error', { code, message })` and does not reconnect. Copy for those codes lives in `src/content/characterCreate.js`; World 1 still sends a protocol `message` so other clients can show it.

`GET /healthz` sends CORS headers so the live client origins can read the response: `https://monstergate.online`, `http://monstergate.online` (until HTTPS is enforced), `https://www.monstergate.online`, and `https://machine10101-vibes.github.io` (the old Pages URL, which 301s to the custom domain). The WebSocket origin check uses the same list (`ALLOWED_ORIGINS`).

## Auth

The first client message must be `hello` within 5 seconds, with `token` set to the hunter's Supabase access token.

The server verifies it with, in order: `SUPABASE_JWT_SECRET` (HS256), JWKS at `SUPABASE_URL/auth/v1/.well-known/jwks.json`, or `GET /auth/v1/user` with `SUPABASE_ANON_KEY`. A missing or invalid token is `error` `auth` and the socket is closed.

Guests never get a welcome. The client shows its sign-in window with *"Sign in to hunt online."*

Local smoke tests may set `ALLOW_DEV_TOKENS=1` and use `dev:<user-uuid>` or `dev:<user-uuid>:Name`. Do not enable this in production.

`userId` is an `auth.users` UUID. One hunter per account for now (the `characters` row is keyed on `user_id`; a slot can be added later without changing this handshake).

Session validity and Gate Pass / membership expiry are checked on `hello` **before** a hunter is queued. An expired or missing membership is `error` `auth` immediately; they never wait in line.

## Join queue

When the world is at `WORLD_MAX_PLAYERS`, an authenticated hunter is placed in a server-owned FIFO queue instead of being refused. One spot per account: a second tab or reconnect reuses that spot and cannot jump ahead or hold two places.

If a queued hunter disconnects, their place is held for `QUEUE_GRACE_MS` (default **120000**). That hold is **one per account**: a second tab, device, or retry attaches to the same row and never creates a second place. Reconnecting inside the window resumes the same position. After it, the place is dropped and everyone behind moves up. A slot opening (logout, disconnect, idle kick) admits the **head** of the queue when that hunter is connected. A grace hold at the head is kept until they reconnect or the window expires (so an old client that closed on `zone_full` and retries does not lose its place).

`hello` may advertise `caps: ["queue", "idle"]`. Unknown caps are ignored. Current `src/net/mmo.js` always sends both.

Staff/support accounts in `public.support_staff` skip the queue and do not count against the cap. World 1 looks the row up on `hello` through the existing Supabase service-role client (`persist.isSupportStaff` → `support_staff.user_id`). Results are cached about **60 seconds**. A lookup error fails closed: the hunter is treated as not staff. `isStaff(userId)` remains the single gate.

In-world hunters who advertise `idle` and send no meaningful input (heartbeats and standing-still `move` frames do not count) for `IDLE_KICK_MS` (default **15 minutes**) are kicked after an `idle_warning` about **60 seconds** before, so a cap slot can free. Clients that do not advertise `idle` are not idle-kicked (`IDLE_KICK_LEGACY_MS`, default **0** = disabled).

Queued sockets count toward `MAX_CONN_PER_IP` (default **4**, `0` disables). While queued, only `ping` / `queue_leave` / `leave` are accepted; anything else is dropped. Floods still hit the pre-auth rate limit and close the socket (the account's queue place is held for the grace window).

The server pushes queue state. Clients must not poll.

### Transitional `zone_full` for old clients

**TODO: remove this once the queue-screen client is live everywhere.**

Merging this server deploys World 1 before that screen ships. Clients that do **not** send `caps` including `queue` still receive the join-time `error` `zone_full` the live client already uses for the "The Gate is full" / retry card (`src/net/mmo.js` `fatalReason = 'zone_full'`, `src/net/worldHold.js`). They then disconnect; the server keeps their one queue place for `QUEUE_GRACE_MS`. A retry `hello` for the same account reattaches to that place (or is admitted if a slot opened). Clients that advertise `queue` stay connected and receive `queue_status` instead of `zone_full`.

### queue_status (server → client)

Pushed when a hunter is queued and whenever their place or estimate changes, at most about once per 5 seconds per client (the first status is immediate). `position` is 1-based. `etaMinutes` is a rolling average of recent slot-open intervals, or `null` when the server cannot estimate yet.

```json
{ "v": 1, "type": "queue_status", "position": 3, "etaMinutes": 12 }
{ "v": 1, "type": "queue_status", "position": 1, "etaMinutes": null }
```

`src/net/mmo.js` emits `queue_status` for UI subscribers and calls `setStatus('queued', { position, etaMinutes })`. It does not draw a queue screen.

### queue_admitted (server → client)

Sent when it is this hunter's turn, immediately before `welcome`.

```json
{ "v": 1, "type": "queue_admitted" }
```

### queue_leave (client → server)

Leave the join queue. The socket is then closed. Place is not held.

```json
{ "v": 1, "type": "queue_leave" }
```

### idle_warning / idle_kick (server → client)

```json
{ "v": 1, "type": "idle_warning", "inSeconds": 60 }
{ "v": 1, "type": "idle_kick", "reason": "idle" }
```

`GET /healthz` includes `players` (hunters in the world), `queue` (waiting places, including grace holds), and `maxPlayers`. No account ids or names.

## Reconnect / session resume

`welcome` includes `resumeToken`. On a dropped socket the client reconnects with backoff and sends the same token on `hello` as `resume` (or `resumeToken`). If the token is still valid (60 s after disconnect, same account) the server restores the hunter id and last pose and sets `resumed: true`. A second connection for the same account kicks the older socket.

A resume token does not skip `slot_limit`, `name_taken`, or `name_invalid`: those still send the error frame and close the socket. On resume the hunter's display name is the stored character name (resume slot or `list_characters` row), never `hello.name`. Character names are immutable after create; saves do not write `session.name` onto `characters.name`.

## Player

Used on `snapshot`, `delta.upsert`, and as the body of `move`:

```json
{
  "id": "u_<uuid>",
  "name": "Hunter",
  "x": 72.0, "y": 3.2, "z": 72.5,
  "yaw": 0.0,
  "move": 0.0,
  "anim": 0,
  "held": "blade",
  "sheath": null,
  "look": { "skin": 1, "hair": 1, "style": 0, "tunic": 0, "beard": false },
  "armor": { "helm": "iron", "chest": "iron" },
  "zone": "Oakhollow",
  "hp": 20
}
```

`anim`: `0` idle, `1` attack, `2` roll, `3` dead, `4` stagger, `5` use (names also accepted). `name` is at most 16 characters. `zone` is a map place name (Oakhollow, Hellspire, cave, …) at most 32 characters. The server never includes the local hunter in `players` / `upsert`.

## Entities (server-owned)

`snapshot.entities` and `delta.entities` carry nearby monsters and gathering nodes. The presentation layer in `worldView.js` does not render them yet.

### Monster

```json
{
  "id": "demonknight_0",
  "type": "demonknight",
  "name": "Demon Knight",
  "x": -80.5, "y": 3.6, "z": -499.5, "yaw": 0,
  "hp": 320, "maxHp": 320, "level": 11, "dmg": 5,
  "zone": "Hellspire", "alive": true
}
```

Balance (from `src/entities/monsters.js`): Darksycle Dragon level 7, 155 HP, 5 dmg (cave nest at 820, 810); Demon Knights level 11, 320 HP, 5 dmg (Hellspire posts); Holy Knights level 11, 300 HP, 5 dmg (Dawnspire posts); Keep Warden level 12, 420 HP, 7 dmg at the Endless Field.

**TODO:** combat resolution (hits, death, loot, aggro AI). This version syncs spawn positions and HP only. A monster at 0 HP respawns at its home point after its timer.

### Gathering node

```json
{
  "id": "ore_copper_0",
  "kind": "mine",
  "type": "copper",
  "x": 96.3, "y": 1, "z": 62.7,
  "zone": "Oakhollow",
  "ready": true,
  "respawnAt": 0,
  "home": "copper"
}
```

`kind` is `mine`, `chop`, `net`, or `rod`. An ore rock also carries `home`, its own ore. When a mined rock above copper
grows back, the server rolls once: 1 in 100 its `type` becomes `gold`, 2 in 100 `silver`, otherwise it stays `home`
(src/data/preciousMetals.js). Clients redraw the rock when `type` changes.

A `monster_hit` with `evaded: true` and `damage: 0` is a blow the hunter's upgraded armor evaded (1% for each silver or
gold upgrade step on the armor worn, read from the account save). Shared ready / respawn is authoritative. **TODO:** credit the yield on the character (`saveCharacter` already stores `goods`).

## Client → server

### hello (auth)

First message. The server closes the socket if it does not arrive within 5 seconds. Messages sent before a successful `hello` are rate-limited (2/s, burst 5). Excess is `error` `rate` and the socket is closed with 1008 (policy).

```json
{ "v": 1, "type": "hello", "token": "<supabase access_token>", "resume": "<resumeToken, optional>", "name": "Hunter", "look": {}, "armor": {}, "zone": "Oakhollow", "caps": ["queue", "idle"], "party": { "id": "pty_3", "leader": "u_…", "loot": "round_robin", "members": ["u_…", "u_…"] } }
```

`party` is optional: the party the last `party_state` gave this client, sent on a reconnect. It is read only to put a party back together after the server restarted (see Party); 2 to 8 member ids, anything else is ignored.

`look` is applied only when the server **creates** a new character. On a later join, `look`, `armor`, and `held` (from the saved `weapon` field) come from the loaded row. Client-sent `armor` / `held` / `look` are ignored. A `debug` or `unlock` flag on any frame is rejected (`error` `debug`) and the socket is closed if the hunter has not yet been welcomed.

### move

About 10 Hz from the client (the view fires `onLocalMove` at ~10 Hz). Faster bursts are dropped (`error` `rate`). Speed above 16 u/s is clamped. A jump further than 40 units in one update is rejected (`error` `teleport`) and the last pose is kept.

```json
{ "v": 1, "type": "move", "x": 74.1, "y": 3.2, "z": 70.4, "yaw": 1.2, "anim": 0, "move": 0.8, "held": "blade", "sheath": "blade", "look": {}, "armor": {}, "zone": "Oakhollow" }
```

Client-sent `armor`, `held`, and `look` on `move` are ignored or clamped to the saved character. Only the server's values are broadcast to other hunters.

### chat

`channel` is `world` (everyone) or `zone` (same `zone` string). Text is trimmed to 120 characters.

```json
{ "v": 1, "type": "chat", "channel": "world", "text": "Forge is hot." }
{ "v": 1, "type": "chat", "channel": "zone", "text": "At the well." }
```

Rate: 2/s, 6 per 10 s. Excess is dropped with `error` `rate`.

### gather

Attempt to deplete a shared node. The server derives the reward from the
server-owned node definition, persists the item and skill XP atomically before
depletion, then sends one `reward_update` for each granted item and skill XP.
If persistence fails, the node remains ready and the client receives an error.

```json
{ "v": 1, "type": "gather", "id": "ore_copper_0" }
```

A full bag: the client may send `room` `{ <item id>: <how many the bag still takes> }` for what the gather can
yield (the ore, the log and any tree rare, the fish). What does not fit is not put in the bag or the record: after
the XP and the fitting part are saved, it lands on the ground under the hunter as a gather spill (see Ground items),
`reward_update` is sent only for what fitted, and `gather_result` carries `spilled: [{ id, qty }]`. Without `room`
(an older page) everything goes to the bag, as before. If the ground cannot take the spill (30 of the hunter's stacks
already lie about) it goes to the record instead.

```json
{ "v": 1, "type": "gather", "id": "tree_birch_3", "room": { "birch_logs": 0 } }
{ "v": 1, "type": "gather_result", "ok": true, "node_id": "tree_birch_3", "reward_id": "birch_logs", "spilled": [{ "id": "birch_logs", "qty": 1 }] }
```

Reward example:

```json
{ "v": 1, "type": "reward_update", "kind": "good", "id": "copper_ore", "amount": 1, "source": "gather", "node_id": "ore_copper_0" }
{ "v": 1, "type": "reward_update", "kind": "xp", "id": "mining", "amount": 17.5, "source": "gather", "node_id": "ore_copper_0" }
```

### leave

```json
{ "v": 1, "type": "leave" }
```

The server also treats a socket close the same way and flushes the character immediately.

### ping

```json
{ "v": 1, "type": "ping", "t": 1731500000000 }
```

A hunter with no frames for 30 s is disconnected.

## Server → client

### welcome

```json
{ "v": 1, "type": "welcome", "protocol": 1, "tickHz": 15, "aoi": 96, "aoiNear": 32, "farHz": 4, "zoneCap": 150, "resumeToken": "…", "resumed": false, "you": { "id": "u_…", "name": "Hunter", "guest": false, "user_id": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }, "features": ["friends", "party", "whisper", "block"] }
```

`world_ms` is the world clock (server milliseconds). Every client sets the hour of the day, the cloud drift and the village folk's comings and goings by it (`src/world/worldClock.js`), so hunters in the same place see the same sky. `features` is always that list, in that order, so the client can leave Online-only mode. `you.user_id` is the account id from the login token (`auth.users.id`), never a wallet address. After `welcome` the server also pushes `friend_list` and `party_state` (`party: null` when the hunter is not in a party).

### snapshot

Full nearby set (players, monsters, nodes) in AOI. Ids omitted are gone.

```json
{
  "v": 1, "type": "snapshot",
  "players": [ { "id": "u_…", "name": "Bram", "x": 70, "y": 3, "z": 74 } ],
  "entities": { "monsters": [], "nodes": [] },
  "online": 12, "zone": "Oakhollow"
}
```

### delta

AOI patch. Nearby hunters (≤ 32 units) are considered at 15 Hz; the outer ring (32–96) at about 4 Hz. Unchanged hunters are skipped. After the first full sighting, `upsert` entries are **sparse**: `id` plus only the fields that changed, with `x,y,z` quantized to 0.1 and `yaw`/`move` to 0.05. Empty `upsert` / `remove` / `online` keys are omitted. Clients must merge each patch onto the last known player (the flag-gated `mmo.js` already does this before it calls `worldView`).

```json
{
  "v": 1, "type": "delta",
  "upsert": [ { "id": "u_…", "x": 71.2, "z": 74.1 } ],
  "remove": ["u_gone"],
  "entities": { "monsters": { "upsert": [], "remove": [] }, "nodes": { "upsert": [], "remove": [] } },
  "online": 12
}
```

### chat

```json
{ "v": 1, "type": "chat", "id": "c_1", "channel": "world", "from": { "id": "u_…", "name": "Bram" }, "text": "Forge is hot.", "at": 1731500000000, "zone": "Oakhollow" }
```

### leave

```json
{ "v": 1, "type": "leave", "id": "u_…" }
```

### pong

```json
{ "v": 1, "type": "pong", "t": 1731500000000, "world_ms": 1731500000042 }
```

`t` echoes the ping; `world_ms` is the world clock when the server answered (the client halves out the round trip).

### den_copy

```json
{ "v": 1, "type": "den_copy", "instance": "ice", "party": false }
```

Every instance (src/data/instances.js) is there once for each party, and once for each hunter who has none; a group of the
Group Finder counts as a party. Sent on coming into one, after the snapshot. `party`: whether the hunter shares it with a
party. `why`: `joined` when they were inside already and have been put with their party, `parted` when they have left it
and go on in a copy of their own, as the shared one stood. A snapshot comes first in both cases. Monsters and rocks of a
second copy have ids of their own, the usual one with a mark behind it (`yetiking_0@d7`); clients send those back as they
got them, and never see anything of another copy: no hunters, monsters, dropped items, fires or chat of the place. A copy
is kept while anything in it is still to come back, and three minutes after the last hunter left at the least.

### ceiling_spikes

```json
{ "v": 1, "type": "ceiling_spikes", "id": "volcanum_0", "den": "volcano", "at": 1731500000042, "s": [[1026.4, 838.1, 0, 2.31, 1.12], [1029.9, 841.7, 0.16, 5.02, 0.97]] }
```

A volley of Volcanum's (`den: "volcano"`) or the Yeti King's (`den: "ice"`) ceiling spikes, rolled by World 1 and sent
to every hunter whose area holds the lord. `at` is the world clock when it was rolled; each spike is
`[x, z, delay, rot, scale]`: its circle shows `delay` seconds after `at` and it shatters `CEILING_SPIKES.warn` seconds
later (src/data/ceilingSpikes.js). The server judges the hits itself when each spike shatters: a hunter inside the
circle gets a `monster_hit` from the lord carrying `kx`, `kz` (the spike) and `kn` (knock-back strength).

### friend_request / friend_accept / friend_decline / friend_remove / friend_list

Friends are keyed by account `user_id`. Lookup by hunter `name` is resolved server-side (case-insensitive, trimmed, 16 characters). An empty, whitespace-only, or otherwise invalid `name` is `error` `name` — it is never treated as "Hunter". Guests cannot use friends (`error` `auth`). A hunter may have at most **100** accepted friends (pending outgoing requests count toward the cap too).

```json
{ "v": 1, "type": "friend_request", "name": "Bram" }
{ "v": 1, "type": "friend_request", "user_id": "uuid" }
{ "v": 1, "type": "friend_accept", "user_id": "uuid" }
{ "v": 1, "type": "friend_decline", "user_id": "uuid" }
{ "v": 1, "type": "friend_remove", "user_id": "uuid" }
{ "v": 1, "type": "friend_list" }
```

`friend_list` is also pushed on welcome and whenever the list changes.

### block / unblock / ignore / unignore

Block: they cannot friend, invite, or whisper you; you do not see their world or zone chat. Ignore: drop whispers and invites, still see them in the world. These lists are capped at 100 each. Lookup by `name` uses the same rules as friends (empty or invalid `name` is `error` `name`, not "Hunter").

```json
{ "v": 1, "type": "block", "user_id": "uuid" }
{ "v": 1, "type": "unblock", "user_id": "uuid" }
{ "v": 1, "type": "ignore", "user_id": "uuid" }
{ "v": 1, "type": "unignore", "user_id": "uuid" }
```

### party_invite / party_accept / party_decline / party_leave / party_kick / party_promote

Parties are in-memory on the world server (not a save file). Max **4** including the leader. Invites expire after **60 seconds**. The target must be online. Invite by `name` uses the same rules as friends (empty or invalid `name` is `error` `name`, not "Hunter"). Only the leader may kick or promote. You cannot kick yourself (leave instead). A hunter may have one pending incoming party invite; a new invite from the same leader replaces the old one, and an invite from another leader returns `busy`. The party disbands when fewer than two members remain. If the leader leaves, the oldest remaining member is promoted.

A hunter whose connection drops (socket closed without `leave`, a connection gone silent, or the same account signing in again) keeps their seat for **120 seconds** (`AWAY_TTL_MS`, `server/party.js`). `party_state` goes on listing them, with `online: false`, their name and look as last seen, an empty `zone` and no position; a leader stays leader. When they are welcomed again inside that time they get `party_state` with the party and the others see `online: true`. When the time runs out they are taken out as if they had left (the oldest remaining member is promoted, the party disbands under two). Sending `leave`, being kicked, or being sent away for idling (`idle_kick`) gives the seat up at once.

Parties do not outlive the server process, so each client names its party on `hello` (`party`, see Player). For the first **10 minutes** after World 1 starts (`REUNITE_MS`, `server/social.js`), hunters who are in the world, name the same party `id` and list each other in `members` are put back in one party, with the leader and loot rule they named (a new party id). Nobody is put in a party their own `hello` did not name, a hunter already in a party is left in it, and a hunter who then leaves or is kicked is not brought back.

```json
{ "v": 1, "type": "party_invite", "id": "u_…" }
{ "v": 1, "type": "party_invite", "name": "Nessa" }
{ "v": 1, "type": "party_accept", "invite_id": "pinv_…" }
{ "v": 1, "type": "party_decline", "invite_id": "pinv_…" }
{ "v": 1, "type": "party_leave" }
{ "v": 1, "type": "party_kick", "id": "u_…" }
{ "v": 1, "type": "party_promote", "id": "u_…" }
```

### whisper

```json
{ "v": 1, "type": "whisper", "to": "u_…", "text": "Meet at the well." }
{ "v": 1, "type": "chat", "channel": "whisper", "to": "u_…", "text": "Meet at the well." }
```

`to` may be a hunter id, account `user_id`, or hunter name. A `name` field is also accepted. Empty or whitespace-only names are `error` `name`, not a player named Hunter. Text is trimmed to 120 characters, same rate as chat. The server echoes a `chat` frame with `channel: "whisper"` to both sides.

## Server → client (social)

### friend_list

```json
{
  "v": 1,
  "type": "friend_list",
  "friends": [
    { "user_id": "uuid", "id": "u_…", "name": "Bram", "presence": "online", "zone": "Oakhollow" }
  ],
  "pending_in": [{ "user_id": "uuid", "name": "Rowan" }],
  "pending_out": [{ "user_id": "uuid", "name": "Mira" }],
  "blocked": [{ "user_id": "uuid", "name": "Pik" }],
  "ignored": []
}
```

### friend_presence

Pushed to accepted friends on join, zone change, and disconnect.

```json
{ "v": 1, "type": "friend_presence", "user_id": "uuid", "id": "u_…", "name": "Bram", "presence": "online", "zone": "Greyrock Pit" }
{ "v": 1, "type": "friend_presence", "user_id": "uuid", "presence": "offline", "zone": "" }
```

### friend_request (incoming)

```json
{ "v": 1, "type": "friend_request", "from": { "user_id": "uuid", "name": "Rowan" } }
```

### party_invite (incoming)

```json
{ "v": 1, "type": "party_invite", "invite_id": "pinv_1", "from": { "id": "u_…", "name": "Nessa" }, "expires_at": 1731500060000 }
```

### party_state

Pushed on every membership, HP, or zone change. `party: null` means you are not in a party.

```json
{
  "v": 1,
  "type": "party_state",
  "party": {
    "id": "pty_…",
    "leader": "u_nessa",
    "loot": "round_robin",
    "loot_turn": 0,
    "members": [
      { "id": "u_nessa", "user_id": "uuid", "name": "Nessa", "hp": 18, "max_hp": 20, "zone": "Whispering Wood", "online": true }
    ]
  }
}
```

Shared XP and loot (`loot_roll` / `loot_result`, 8% bonus per extra member in-zone) are defined in `docs/SOCIAL_SPEC.md`. The world server will apply those integers once combat resolution exists. `loot` on `party_state` is `round_robin` (default) or `need_greed`.

### error

```json
{ "v": 1, "type": "error", "code": "rate", "message": "Slow down." }
```

| code | when |
| --- | --- |
| `protocol` | bad JSON, wrong `v`, missing `hello`. Frames over 8 KiB also close the socket with 1009. |
| `debug` | a `debug` or `unlock` flag was sent. The socket is closed if this arrives before welcome. |
| `auth` | missing / invalid token; guests are rejected |
| `persist` | character load / create failed |
| `name_taken` | the hunter name is already used by another account. `{ "v": 1, "type": "error", "code": "name_taken", "message": "That hunter name is already taken." }` The socket is closed, including when a resume token is present. |
| `slot_limit` | this account already holds as many World 1 hunters as its free + paid slots allow. `{ "v": 1, "type": "error", "code": "slot_limit", "message": "This account already holds as many hunters as it can." }` The socket is closed, including when a resume token is present. |
| `name_invalid` | the hunter name fails 2–14 letters plus apostrophe / space / hyphen, or is reserved (`admin`, `support`, `gm`, `moderator`), or the class is unknown. `{ "v": 1, "type": "error", "code": "name_invalid", "message": "That hunter name is not allowed." }` The socket is closed, including when a resume token is present. |
| `rate` | move, chat, or a social action too fast; or too many messages before a successful `hello` (socket then closes with 1008); or too many sockets from one IP (`MAX_CONN_PER_IP`) |
| `teleport` | move jumped further than 40 units |
| `chat` | empty / invalid channel |
| `gather` | unknown node, not ready, or too far |
| `zone_full` | the place already has `ZONE_CAP` hunters (default 150). The socket is closed on hello; a move into a full zone is rejected and the last pose is kept. Also sent (transitional) to clients that do not advertise `caps.queue` when World 1 is at `WORLD_MAX_PLAYERS`, so the existing Gate-is-full retry card can show. |
| `not_found` | name or id is not a hunter |
| `self` | friend or invite targeting yourself |
| `already` | already friends, already in this party, already blocked |
| `pending` | a request or invite is already waiting |
| `full` | friends cap 100, or party already has 4 |
| `blocked` | you blocked them, or they blocked you |
| `ignored` | they ignore you (invites and whispers dropped) |
| `expired` | party invite older than 60 s |
| `offline` | party invite to someone who is not online |
| `not_leader` | kick or promote from a member |
| `not_in_party` | leave, kick, or promote with no party |
| `in_party` | target is already in another party |
| `name` | empty, whitespace-only, or invalid hunter name on a social target (`friend_request`, `party_invite`, `block`, `whisper`, and other name lookups). Empty names are not treated as Hunter. |
| `whisper` | whisper failed (offline, blocked, or feature off) |
| `busy` | target has a pending invite from another leader |

## Hunters for hire (server/hirelings.js)

`welcome` carries `hirelings: true`, and `you.hires`: `{ [id]: { xp, at, gear: { [slot]: { id, up, en, rec } } } }`. The hunters, their levels and what each may wear are in `src/data/hirelings.js`. They are kept in the character's own record (`state.hires`), so another character of the same account has their own. Signed-in hunters only, alive, and not in a match or a Rift. Both requests carry `request_id` and are answered with `social_result`.

| Client → server | Fields | |
| --- | --- | --- |
| `hire_take` | `hire` | Hire one, standing in the tavern (`TAVERN`), for `HIRE_PRICE` gold out of the record. Answer: `paid`, 0 when they had been hired before. |
| `hire_gear` | `hire`, `slot`, `give`, `up`, `en` | Hand them a piece (`give`: a gear id with its upgrade and enchantment) in place of what they had there, or take that back (`give: null`). The piece leaves the record's `crafted`; one that came from it returns there. Answer: `back`, `{ id, up, en }` or null. Refused while they are out in an instance. |

| Server → client | |
| --- | --- |
| `hire_state` | `hires`, after every change and every refusal; `up: { hire, level }` when one has gained a level. |

In a group they are the group's champions with `hired: true`: they hold a place of their own, go in and out with whoever hired them, and earn that hunter's share of XP for themselves.

## Group Finder (server/groupFinder.js)

`welcome` carries `group_finder: true`. Signed-in hunters only. Roles are `tank`, `healer`, `dps`; instance ids and the matching are in `src/data/groupFinder.js`. A party queues as one and is never split. Nothing is saved.

| Client → server | Fields | |
| --- | --- | --- |
| `finder_queue` | `roles[]`, `instances[]`, `full`, `fill`, `hires[]` | Alone, or as the leader of a party; the others are then asked for their roles. `full`: one tank, one healer, two damage. Otherwise two to four hunters in any roles. `hires`: ids of hunters this one has hired (below), in as many places as the party leaves. |
| `finder_role` | `check_id`, `roles[]` or `decline: true` | A party member's answer, within 45 s. |
| `finder_confirm` | `proposal_id`, `accept` | The ready check, 40 s. Yes is not taken back. No, or no answer, keeps that hunter out of the queue for 60 s; the others keep their place. |
| `finder_cancel` | | Leaves the queue, with the whole party. |
| `finder_watch` | `on` | Whether to be sent the board. |
| `finder_calls` | `on` | Whether to be sent `finder_call`. On until told otherwise, for each connection. |

| Server → client | |
| --- | --- |
| `finder_state` | All there is to know, each time and on joining: `status` (`idle`, `roles`, `queued`, `ready`), `roles`, `instances`, `full`, `party[]`; `lock_ms` when idle; `check_id`, `expires_in` for roles; `waited`, `paused`, `told` (how many hunters were sent a call for them), `best`, `quick_in` when queued; `proposal_id`, `instance`, `role`, `slots[]`, `expires_in` when ready. May carry a `notice`. Times are durations in ms. Hunters outside the party are not named in `slots`. |
| `finder_board` | `hunters`, `roles{}`, `rows[]` of `[instance, waiting, inside, boss (1 up, 0 down, -1 none), back in ms]`. The boss is the one this hunter would find: each party has its own (`den_copy`). |
| `finder_enter` | `instance`, `name`, `role`, `x`, `z`, `there` (already inside: stay), `group[]`. The hunters are one party by now, and each game puts its own hunter at `x`, `z`. |
| `finder_call` | Others are looking for a group this hunter could join: `call_id`, `instances[]` (the first is the one to name), `full`, `waiting`, `needed`, `roles[]` they could take, `party` (the hunter leads one, which would come too). Answered with an ordinary `finder_queue`. With `over: true`, the one of that `call_id` has gone or is full. |

A group under way: the server sends `finder_run` with how it stands (members, `felled`, `left`, `boss`, `orders`, `target`: the monster id the group has marked, `camp`: `[x, z]` where whoever falls stands up again), and `over: true` when it is gone. `finder_mark` `{ monster_id }` marks a foe in the instance for everybody, champions too; the same one again takes the mark off. A server that knows of marks says `finder_marks: true` in its welcome.

Each role has a skill for the group (`ROLE_SKILLS` in `src/data/groupFinder.js`): `finder_role_skill` `{ monster_id? }` uses it, `skill_in` in `finder_run` is how long it rests (ms). Everybody near gets `finder_skill` `{ caster_id, role, ids[], x, y, z, ms? }` to draw it: `ids` are the foes, or whoever was mended; `role: "up"` is somebody getting up. Whoever stands within 2.6 m of a fallen member for 3 s gets them up; champions go to a fallen hunter by themselves. A hunter is sent `finder_up` `{ by, hp }`, and stands on World 1 once their client answers `finder_stand`, however late; a client that does not answer gets up where the group rests, as before. Members carry `on` (how many foes are after them) and `help` `{ by, done }`. A server that knows of this says `finder_roles: true` in its welcome.

What a group has felled stays down while the group is on its way (90 minutes at most, and 3 minutes without anybody of it stirring in there) and nobody from outside the group is in the instance. The boss is never held down. Afterwards they come back one by one within 30 s.

Calls go to hunters who are free: signed in, on their feet, not in a queue, a match, the Rift or at sea, not looking at the board, within level, alone or leading a party that fits. Nobody is named. A hunter gets at most one in 45 s, one in 3 minutes for the same waiting hunter, and none for 45 s after leaving the queue.

A quick group leaves at once with four hunters, or once somebody in it has waited 30 s. A hunter who is down, in a match, in the Rift or at sea keeps the place and is passed over. A lost connection keeps it for 90 s. Hunters who have blocked each other are never matched. Codes: `finder`, `finder_auth`, `finder_lock`.

## Gilantre Exchange (market)

World 1 player market with server-held escrow. Signed-in hunters only; guests get `market_offline`. Browsing (`market_search`, `market_mine`) works anywhere; `market_list`, `market_buy`, `market_cancel` and `market_collect` need the hunter within `MARKET.reach` (46) of the plaza at (532, 120), or they get `market_far`. Rules live in `src/data/market.js`: 5% fee, 20 open listings, prices 1 to 1,000,000, stacks up to 9,999, gear one piece at a time, listings last 72 hours.

Every request carries a `request_id`; the reply is one `market_result` with the same id, `op`, `ok`, a `code` on failure and the data below.

| Client → server | Body | Reply data |
| --- | --- | --- |
| `market_search` | `q`, `category` (`all`/`weapon`/`armor`/`material`/`good`), `sub`, `family`, `minLevel`, `maxLevel`, `minPrice`, `maxPrice`, `sort` (`price`/`price_desc`/`unit`/`new`), `page` | `total`, `page`, `pageSize`, `listings[]` (`id`, `kind`, `itemId`, `name`, `qty`, `price`, `fee`, `seller` name, `createdAt`, `expiresAt`, `mine`) |
| `market_mine` | none | `listings[]` (open and not yet collected), `due` gold, `expired` count, `vault` (`gold`, `goods`, `materials`, `gear[]` World 1 holds), `rules` |
| `market_list` | `kind` (`good`/`material`/`gear`), `itemId`, `qty`, `price` (bulk total), optional `unitPrice` for lots | `listingId`, echo. The items leave the World 1 inventory now. |
| `market_buy` | `listingId`, optional quoted `purchase` (`one` or `lot`) with `expectedQty` and `expectedPrice` | `kind`, `itemId`, `qty`, `price`, `remaining`. Gold leaves and items arrive on World 1. |
| `market_cancel` | `listingId` (own, still open) | `kind`, `itemId`, `qty` returned |
| `market_collect` | none | `gold` (sales less fee) and `items[]` (expired lots returned) |
| `inv_spend` | `gold`, `goods{}`, `materials{}`, `gear[]` | none. Mirrors what the hunter used or sold in their own game; only ever lowers World 1 counts. |

Server → client `market_notice` `{ kind: 'sold', listingId, itemId, name, qty, price, payout }` reaches an online seller when a listing they opened this session sells.

Codes: `market_item`, `market_qty`, `market_price`, `market_not_owned`, `market_limit`, `market_gone`, `market_own`, `market_gold`, `market_have_gear`, `market_full`, `market_far`, `market_offline`, `market_busy`, `market_unavailable`.

A `welcome` with `market_dual_prices: true` advertises support for these quotes. Existing listings and older clients use the full-lot path. A quoted purchase fails with `market_quote` if the current quantity or price differs from the buyer's confirmation. Partial purchases leave the rest listed and prorate its bulk price from the original lot. Sellers can collect net partial-sale proceeds while the lot is still open.

Storage: apply `supabase/migrations/20261127124717_gilantre_exchange.sql` then `supabase/migrations/20261204084052_market_dual_prices.sql` before deploying this World 1 build. The new RPCs use the same authenticated server-held escrow and the existing RPCs stay available for rollback.

## Limits

| | |
| --- | --- |
| Tick | 15 Hz near (≤ 32 units); ~4 Hz in the 32–96 ring |
| AOI | 96 world units, same realm; pose broadcasts do not leave this radius |
| Zone cap | `ZONE_CAP` default 150 per place name; `0` disables the cap |
| World cap | `WORLD_MAX_PLAYERS` default 40 concurrent hunters; `0` disables the cap. Overflow is a FIFO join queue. |
| Queue grace | `QUEUE_GRACE_MS` default 120000; reconnecting inside the window keeps the same place (one per account) |
| Idle kick | `IDLE_KICK_MS` default 900000 (15 min) of no meaningful input; `idle_warning` ~60 s before. Requires `hello.caps` to include `idle`. |
| Legacy idle | `IDLE_KICK_LEGACY_MS` default 0 (disabled) for clients that do not advertise `idle` |
| Per-IP sockets | `MAX_CONN_PER_IP` default 4, including queued and pre-hello sockets. `0` disables. |
| Staff | `public.support_staff` via the service-role client; cached ~60 s; lookup errors are not staff |
| Frame | max 8 KiB; larger frames close the socket with 1009 |
| Pre-auth | 2 messages / s, burst 5, before a successful `hello`; excess is `error` `rate` and close 1008 |
| Move | 12 messages / s; 16 u/s clamp; 40 u teleport reject (unchanged after auth) |
| Chat | 2 / s, 6 / 10 s, 120 characters (unchanged after auth) |
| Social | 4 / s, 20 / 10 s (friends, party, block, ignore) |
| Group Finder | 3 / s, burst 10 |
| Friends | 100 accepted (+ outgoing pending) per account `user_id` |
| Party | 4 hunters including the leader; invites expire after 60 s |
| Heartbeat | ping/pong; idle 30 s |
| Resume | 60 s after disconnect |
| Save | debounced during play; immediate on disconnect; `flushAll` on SIGTERM |
| World | `x` clamped to `-800…5800`, `z` to `-2500…1700` |

## Health

`GET /healthz` (also `/health` and `/`) returns `{ ok, protocol, players, tickHz, aoi, aoiNear, farHz, zoneCap }`.

## Hunter targeting, inspect and healing (client to server, then server to client)

- `gear_report` `{ weapon, armor: { helm, chest, arms, legs, boots, shield, neck, ring, book, quiver, cape, mount } }`: what the hunter wears (`mount`: the mount piece in their Mount slot, e.g. `horsemount`; shown on inspect, never part of the look). Ids are checked against the catalog; rate limited to one per 400 ms.
- `inspect` `{ target_id }` returns `inspect_result` `{ ok, id, name, look, gear }` (equipment only, never stats); one per 700 ms.
- `heal_target` `{ target_id, amount }`: a heal on another hunter. The server checks they are online, not the caster, within 26 units, not more than one per 600 ms, and (in the Colosseum) on the same team; the amount is capped at 60. The target receives `healed` `{ from_id, from_name, amount }` and applies it to their own health.
- `move` carries `max_hp`; player views carry `max_hp` so the target frame can show a hunter's health bar.

## Trading (hunter to hunter)

Client to server: `trade_request {target_id}`, `trade_respond {from_id, accept}`, `trade_offer {trade_id, offer:{gold, items:[{kind,id,qty}]}, free}`, `trade_accept {trade_id, stage}`, `trade_cancel {trade_id}`.
Server to client: `trade_request`, `trade_pending`, `trade_open`, `trade_state {stage, mine, theirs}`, `trade_done {gave, got}`, `trade_cancel {reason}`, `trade_error {code}`.
Rules: within 14 units (cancelled beyond 24), neither hunter busy or in a Colosseum match, offers checked against World 1's record of what each holds, any offer change clears both accepts, two accepts (offer screen then confirm screen), then `persist.market.trade` swaps both offers in one transaction (SQL: `market_trade`, migration 20261203011654_player_trade.sql). All or nothing.

### logout_position

An authenticated client's final normal movement frame may be followed by
`logout_position` with `request_id`, `x`, and `z`. World 1 replies with
`social_result` for the same request ID only after its position save finishes
or fails. The coordinates only check whether the client and server agree;
World 1 saves its own accepted pose. A temporary Rift or arena uses its
server-owned return location. A failed or stale checkpoint leaves the client
signed in so it can retry without losing the local save.

## Ground items (server/ground.js)

Stacks dropped from the bag on World 1 are World 1's: every hunter in view sees the same stack in the same place, and a
hunter who walks up later sees what still lies there.

- `ground_drop` `{ kind: good|part|material|gear|held, item, qty, request_id }`: checked with `cleanGroundDrop`
  (known items only, whole numbers, gear one at a time, at most 999), at most 30 stacks per hunter and 800 in the
  world, 3 a second (burst 8). For a signed-in hunter the stack leaves World 1's record inside the market's serial
  chain (the same chain as Exchange and trades, so a drop cannot race a trade). Replies `social_result`
  `{ ok, ground_id, shared }`; on refusal `code` is `ground_*`.
  - `shared: true` (anyone signed in may take it) only when the record held the whole stack and the item can be paid
    by `grant_world_reward` (goods, materials and the boss-drop gear list; any gear once migration
    20261205123126_world_reward_ground_items.sql is applied and the server runs with `GROUND_GEAR_GRANTS=1`).
  - Otherwise (a guest, a potion World 1 keeps no count of, more than the record held) the stack is shown to everyone
    but only its dropper can pick it up, and what the record gave up is paid back to them.
- `ground_take` `{ ground_id, request_id }`: within 4.5 units, after it has sat 1.5 s (its dropper may take it at
  once). Once only: the stack is marked while it is paid, then paid with `grantOnce` under reward id
  `ground:<id>` (unique, so a retry or a second taker can never be paid twice).
- Gather spills (`gather` with `room`, above): what a full bag could not take lies where the hunter stands. For
  `GROUND.spillPrivateMs` (5 minutes) only that hunter is shown it or may take it; then for `GROUND.spillPublicMs`
  (5 minutes more) every hunter in view is shown it and anyone signed in may take it; then it goes. The record never
  held it, so whoever takes it is paid the whole stack, once (`ground:<id>`). A new spill of the same item on the
  same spot while it is still private stacks onto it (`ground_item` is sent again with the new `qty`).
- Server to client: `ground_item` `{ id, kind, item, qty, x, y, z, fx, fz, age, ttl, shared, mine, by }`, plus
  `spill: true, public_in` (ms until others see it) for a gather spill, when a stack comes
  into view (age in ms since the drop, so the toss and bob line up); `ground_gone` `{ id, taker }` when it is taken
  (`taker` absent when it crumbled away) or `{ id, away: true }` when it left view; `ground_taken`
  `{ id, kind, item, qty }` to the hunter who got it. Dropped stacks crumble after 3 minutes, gather spills after 10 (`ttl`: ms left). World 1 keeps them in memory
  only: a restart clears the ground.

## Act additions (src/net/hunterAct.js)

- `sc: 1` while the hunter has a storage crate open: the lid stands open on every screen within 4.8 units.
- `pe[10]`: the pet's stride (where its legs are in their cycle, radians 0..2π). Acts from older clients with ten
  elements still pass.
- `hunter_fx` `{ k: 'guard', a: 'barrier'|'phase', ... }` also counts on World 1: the guard must be worn (gear_report
  `ench`), follow a monster's blow within 1.5 s, and is limited by a credit that grows only by the worn chance on each
  blow (at most 2 banked). Mana Shield then lowers the next 3 s of monster damage (up to 30%), Phase makes the
  hunter untouchable by monsters for its time (at most 1.5 s).

### Timed PvE protection

After a successful local cast, a signed-in hunter may send `pve_guard` with a single
`skill` id from `GUARD_CASTS`. The separate `skill_cast` peer animation never
grants protection. World 1 checks the saved class, trainer ownership, level, talent
budget and cooldown. It calculates duration, effect and hit charges itself.
The existing `monster_hit` returns the final damage and HP. The Colosseum keeps
its own skill resolution. Resource payment stays in the client cast path.
