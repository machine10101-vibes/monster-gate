# World 1 character RPC (MG-SEC-11)

Slot limits and unique hunter names must be enforced in the database. The browser
character-select screen is not a security boundary.

This document is for **MG Servers**. Do not insert into `public.characters` after
the migration is applied. Call `create_character` with the **account** UUID and
only spawn a hunter the function returns.

Production project: `xkytkzspqyqjpjsuscbb`. Do not apply this migration without
Brandon's approval. Do not deploy it from this PR.

## Why World 1 was not changed in this PR

`server/` (World 1) creates rows today:

```625:630:server/world.js
        if (!account) row = await this.persist.createCharacter(ident.userId, ident.name, { look: hello.look });
        else if (charId === ident.userId) row = account;
        else {
          await this.persist.flush?.(charId);
          row = await this.persist.loadCharacter(charId);
          if (!row) row = await this.persist.createCharacter(charId, ident.name, { look: hello.look });
```

That insert is service-role and skips slot checks. MG Servers owns `server/`, so
this PR does **not** edit it. Authenticated clients already cannot insert
(`revoke` + no INSERT policy on `public.characters`). Tightening service-role
INSERT would break live World 1, so grants stay as they are until World 1 calls
the RPC.

The browser roster (`src/systems/roster.js`) still creates local hunters and
syncs them through `hunter_accounts`. That path is unchanged. The hole this RPC
closes is **unlimited World 1 `characters` rows**.

## Functions

Migration: `supabase/migrations/20261208100000_create_character_rpc.sql`

All of these are `SECURITY DEFINER`, `search_path` locked, **execute granted
only to `service_role`**. Revoked from `public`, `anon`, and `authenticated`.

### `public.create_character`

```sql
public.create_character(
  p_user uuid,                  -- auth.users id of the account (never a hashed character record id)
  p_name text,                  -- hunter name; trimmed, collapsed inner space
  p_class text default null,    -- warrior | ranger | mage | paladin, or null
  p_look jsonb default null,    -- { skin, hair, style, tunic, beard }
  p_zone text default 'over',   -- over | cave
  p_x double precision default 72,
  p_y double precision default 3,
  p_z double precision default 72.5,
  p_state jsonb default null    -- optional hunt blob; name/look/class/pose are overwritten
) returns jsonb
```

**Success**

```json
{ "ok": true, "character": { "user_id": "...", "name": "Bram", "zone": "over", "x": 72, "y": 3, "z": 72.5, "gold": 0, "version": 1, "state": {}, "created_at": "...", "updated_at": "..." } }
```

`character` is the `public.characters` row (`to_jsonb`). `user_id` on the row is
the World 1 record id (account UUID for the account's first hunter, otherwise
the SHA-1 UUID from `character_record_id` / `server/persistence/ids.js`).

Calling again with the same account and name returns that row (`ok: true`) and
does not consume another slot.

**Error** (`ok: false`)

| `error` | When |
|---|---|
| `slot_limit` | This account already holds as many World 1 rows as `free slots + paid slots` |
| `name_taken` | Another account's World 1 row or an unexpired `hunter_name_reservations` hold has this name (case-insensitive) |
| `name_invalid` | Missing/unknown `p_user`, name fails trim/length/charset/reserved-word rules, or `p_class` is set and is not a known class |

No other error codes are returned by the function. Unique-index races map to
`name_taken`. Check-constraint failures map to `name_invalid`.

### Slot math

- Free slots: `character_slots.base`, default **1**. Accounts grandfathered at
  slot launch may have a larger base.
- Paid slots: `greatest(character_slots.purchased, count of membership_payments where product = 'slot')`.
- Cap: existing `character_slot_limit(base, purchased)` (at most 5, except a
  grandfathered base that is already larger).
- Occupancy: World 1 rows belonging to the account (the primary row
  `user_id = p_user` plus extra rows whose `user_id` equals
  `character_record_id(p_user, name, primary_name)`). Roster entries that have
  never entered World 1 do not count here.
- Per-account `pg_advisory_xact_lock(hashtext('mg.character:' || p_user))` plus
  `SELECT … FOR UPDATE` on the primary row and `character_slots` stop two
  concurrent creates from both passing the cap.

### Name rules

Same as the client (`src/systems/roster.js`) and World 1 (`server/persistence/names.js`):

- Trim and collapse inner whitespace
- Length **2–14** (table check `characters_name_len`; the ticket's 3–16 would
  reject live 2-letter names and 15–16-letter names fail the check)
- Charset `^[A-Za-z][A-Za-z' -]*$`
- Reserved (case-insensitive, whole name): `admin`, `support`, `gm`, `moderator`.
  The RPC and the browser/edge name check reject these. `server/persistence/names.js`
  is unchanged in this PR (MG Servers owns World 1); add the same list there when
  switching `hello` to the RPC, or rely on the RPC to reject them.

Case-insensitive uniqueness is `characters_name_lower_idx` on `lower(name)`,
created in `20261115074234_characters.sql`. The new migration **does not drop
rows**. If duplicate `lower(name)` groups already exist, they are written to
`public.character_name_duplicate_report` and the unique index is not created
(a non-unique lookup index is created instead). Inspect that report after apply.

### `public.list_characters(p_user uuid) returns jsonb`

```json
{ "ok": true, "characters": [ /* public.characters rows */ ] }
```

Unknown/null `p_user` returns `{ "ok": false, "error": "name_invalid" }`.

Use this to load World 1 hunters for an account. Do not scan `characters` by
guessing hashed ids.

### Helpers (service_role only)

- `character_record_id(p_account uuid, p_name text, p_primary_name text) returns uuid`
- `character_world1_count(p_user uuid) returns integer`
- `character_slot_capacity(p_user uuid) returns integer`

## How World 1 must call this

`p_user` is **always** `ident.userId` (the Supabase auth user). Never pass the
hashed `characterRecordId(...)` as `p_user`. The function rejects ids that are
not in `auth.users` (`name_invalid`), and hashed ids are not auth users.

Replace load-or-insert with one RPC. Example using the existing service-role
client:

```js
const { data, error } = await db.rpc('create_character', {
  p_user: ident.userId,
  p_name: ident.name,
  p_class: hello.classId || null,
  p_look: hello.look || null,
});
if (error) {
  // transport / PostgREST
  send(session.ws, errorFrame('persist', error.message || 'Could not load your hunter.'));
  session.ws.close();
  return;
}
if (!data?.ok) {
  const code = data?.error === 'name_taken' || data?.error === 'slot_limit' || data?.error === 'name_invalid'
    ? data.error
    : 'persist';
  send(session.ws, errorFrame(code, messageFor(data?.error)));
  session.ws.close();
  return;
}
const row = data.character;
session.charId = row.user_id; // World 1 record id; account id stays session.userId
// spawn only this row
```

Listing:

```js
const { data } = await db.rpc('list_characters', { p_user: ident.userId });
const rows = data?.ok ? data.characters : [];
```

Until World 1 ships that change, live creates still go through
`persist.createCharacter` → `insert into characters`. The RPC is ready; it does
not take effect in combat until MG Servers calls it.

## Production steps (Brandon must approve)

1. Read this document and the migration. Confirm duplicate-name policy (report,
   do not delete).
2. Apply **only** `supabase/migrations/20261208100000_create_character_rpc.sql`
   to production project **`xkytkzspqyqjpjsuscbb`**. Do not touch
   `wyvhnchwxzviztthoagi`.
3. `select * from public.character_name_duplicate_report;` — if any rows,
   unique names are not fully enforced until those groups are resolved by hand.
4. `select proname from pg_proc join pg_namespace n on n.oid = pronamespace
   where n.nspname = 'public' and proname in ('create_character','list_characters');`
5. Confirm execute is service_role only:
   `select grantee, privilege_type from information_schema.routine_privileges
    where routine_name = 'create_character';`
6. Do **not** deploy World 1 until MG Servers has switched `hello` to the RPC
   and verified a first hunter, a second hunter with a paid slot, a refused
   third hunter (`slot_limit`), and a refused taken/reserved name.
7. After World 1 is switched, stop inserting into `public.characters` from the
   persistence adapter.

This PR does not apply the migration and does not deploy.
