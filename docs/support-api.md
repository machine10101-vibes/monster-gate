# Help & Support API

Backend for in-app Help & Support and World 1 player/chat reports. The UI adapter
posts JSON to the `support` edge function. World 1 writes reports with the SQL
function `create_report_ticket` (service role only). There is no email or external form.

Production project: `xkytkzspqyqjpjsuscbb`. Do not apply this to any other Supabase project.

## HTTP

`POST https://xkytkzspqyqjpjsuscbb.supabase.co/functions/v1/support`

Headers:

- `content-type: application/json`
- `apikey: <publishable key>`
- `authorization: Bearer <user access token>` (optional if `accessToken` is in the body)

CORS matches the membership function: `POST, OPTIONS` with
`authorization, x-client-info, apikey, content-type`.

Every request body is JSON, at most 40,960 bytes, and includes:

```json
{
  "op": "list",
  "accessToken": "<supabase access token>"
}
```

The function validates the JWT the same way membership does (`/auth/v1/user`).
Unsigned callers get `unauthorized`.

## Limits

Enforced in SQL `CHECK` constraints and again in the write functions.

| Field | Limit | Over-limit behaviour |
|---|---|---|
| `support_messages.body` / `p_body` | 1–4000 characters after trim | `invalid` if empty; `too_large` if longer |
| Ticket `subject` | 1–120 characters after trim | `invalid` |
| `client_info` / `p_context` jsonb | object, `octet_length(jsonb::text) <= 16384` (16 KB) | `too_large` |
| `chat-lines` array on `p_context` | at most 20 lines, each at most 300 characters | **truncate**, do not reject |
| New tickets per user | 5 in 24 hours | `rate_limited` |
| Open tickets per user (`open` + `pending_player`) | 3 | `too_many_open` |
| Messages per user per hour | 30 | `too_many_messages` |

`chat-lines` is also accepted as `chat_lines` or `chatLines`. After sanitize the stored key is `chat-lines`.

## Error codes

HTTP JSON is always `{ "error": "<code>", "message": "<generic text>" }` except successful payloads below.
Messages are generic on purpose.

| `error` | HTTP | When |
|---|---|---|
| `unauthorized` | 401 | Missing or expired session |
| `forbidden` | 403 | Not support staff (staff ops) |
| `invalid` | 400 | Bad or missing fields |
| `unknown_op` | 400 | `op` is not recognized |
| `too_large` | 413 | Body, `client_info`, or `p_context` over the size cap |
| `not_found` | 404 | Ticket missing or not owned (players get 404, not 403) |
| `closed` | 409 | Player replied to a closed ticket |
| `rate_limited` | 429 | 5 tickets in 24 hours |
| `too_many_open` | 429 | 3 open tickets |
| `too_many_messages` | 429 | 30 messages in 1 hour |
| `unavailable` | 503 | Backend failure |

## Player ops

Require a signed-in game account. Players only see their own tickets.

### `create`

Open a ticket from the app (`source` is always `app`).

Request:

```json
{
  "op": "create",
  "accessToken": "...",
  "category": "bug",
  "subject": "Short summary",
  "body": "What happened",
  "clientInfo": {
    "version": "abc1234",
    "browser": "Safari",
    "device": "iPad",
    "characterId": "uuid-or-id",
    "characterName": "Bram",
    "world": "world1"
  }
}
```

`category` is one of: `bug`, `account`, `payment`, `gate_pass`, `report_player`, `feedback`, `other`.

`clientInfo` may use `client_info`. Extra keys are dropped. Known string fields are trimmed to 200 characters.

Success `{ "ok": true, "ticketId": "<uuid>", "messageId": "<uuid>" }`.

### `list`

Request `{ "op": "list", "accessToken": "..." }`.

Success:

```json
{
  "tickets": [
    {
      "id": "<uuid>",
      "userId": "<uuid>",
      "category": "bug",
      "subject": "Short summary",
      "status": "open",
      "priority": "normal",
      "source": "app",
      "reportedUserId": null,
      "createdAt": "2026-12-08T12:00:00.000Z",
      "updatedAt": "2026-12-08T12:00:00.000Z",
      "lastPlayerMsgAt": "2026-12-08T12:00:00.000Z",
      "lastStaffMsgAt": null
    }
  ]
}
```

Newest `updatedAt` first, at most 100 rows. A staff reply is unread when `lastStaffMsgAt` is later than the client's last-seen time for that ticket.

### `get`

Request `{ "op": "get", "accessToken": "...", "ticketId": "<uuid>" }`.

Success `{ "ticket": { ...same as list, plus "clientInfo" }, "messages": [ ... ] }`.

Each message:

```json
{
  "id": "<uuid>",
  "ticketId": "<uuid>",
  "authorId": "<uuid>",
  "isStaff": false,
  "body": "…",
  "createdAt": "2026-12-08T12:00:00.000Z"
}
```

### `reply`

Own ticket, not `closed`. A `resolved` ticket is reopened to `open`. A `pending_player` ticket becomes `open`.

Request `{ "op": "reply", "accessToken": "...", "ticketId": "<uuid>", "body": "Thanks" }`.

Success `{ "ok": true, "messageId": "<uuid>" }`. Closed tickets return `closed`.

### `close`

Request `{ "op": "close", "accessToken": "...", "ticketId": "<uuid>" }`.

Success `{ "ok": true }`. Idempotent if already closed.

## Staff ops

Require `public.is_support_staff(uid)` (row in `support_staff`). Everyone else gets `forbidden`.

### `staff_list`

Queue, oldest-waiting first (`coalesce(last_player_msg_at, created_at)` ascending).

Request:

```json
{
  "op": "staff_list",
  "accessToken": "...",
  "status": "open",
  "category": "report_player",
  "q": "bram",
  "limit": 50,
  "offset": 0
}
```

`status` and `category` are optional filters. `q` searches subject, player email, and hunter name (max 64 characters). `limit` defaults to 50, max 100.

Success `{ "tickets": [ { ...list fields, "playerEmail", "hunterName" } ], "total": 12 }`.

### `staff_get`

Request `{ "op": "staff_get", "accessToken": "...", "ticketId": "<uuid>" }`.

Success:

```json
{
  "ticket": { "...": "includes clientInfo" },
  "messages": [],
  "playerEmail": "player@example.com",
  "hunterName": "Bram",
  "membershipExpiresAt": "2027-01-01T00:00:00.000Z",
  "reportedUser": {
    "id": "<uuid>",
    "email": "other@example.com",
    "hunterName": "Ash"
  }
}
```

`reportedUser` is `null` when `reportedUserId` is null.

### `staff_reply`

Request `{ "op": "staff_reply", "accessToken": "...", "ticketId": "<uuid>", "body": "We are looking into this." }`.

Success `{ "ok": true, "messageId": "<uuid>" }`. Does not change status; use `staff_set_status`.

### `staff_set_status`

`status` is one of `open`, `pending_player`, `resolved`, `closed`.

Request `{ "op": "staff_set_status", "accessToken": "...", "ticketId": "<uuid>", "status": "pending_player" }`.

Success `{ "ok": true }`.

### `staff_set_priority`

`priority` is one of `low`, `normal`, `high`, `urgent`.

Request `{ "op": "staff_set_priority", "accessToken": "...", "ticketId": "<uuid>", "priority": "high" }`.

Success `{ "ok": true }`.

## World 1 SQL: `create_report_ticket`

Service role only. Same per-user rate limits as app tickets. Category is always `report_player`.

```sql
select public.create_report_ticket(
  p_reporter := '<reporter auth uuid>',
  p_reported := '<reported auth uuid or null>',
  p_source := 'chat_report',  -- or player_report
  p_subject := 'Chat report',
  p_body := 'What was said',
  p_context := '{"world":"world1","chat-lines":["line one","line two"]}'::jsonb
);
```

Returns `{ "ok": true, "ticket_id": "...", "message_id": "..." }` or `{ "ok": false, "error": "<code>" }` with the same codes as above (`invalid`, `too_large`, `rate_limited`, `too_many_open`, `too_many_messages`).

`p_body` is at most 4000 characters. `p_context` is at most 16 KB after chat-line truncation (20 lines × 300 characters). `p_source` must be `player_report` or `chat_report`.

## Deploy (after the migration)

Pin is Supabase CLI **2.122.1**. Manual workflow: `.github/workflows/deploy-support.yml` (`workflow_dispatch`). It deploys only to `xkytkzspqyqjpjsuscbb`.

```bash
supabase functions deploy support --project-ref xkytkzspqyqjpjsuscbb
```

Do not deploy until `20261208130000_support_tickets.sql` has been applied.

Then insert the support admin:

```sql
insert into public.support_staff(user_id, role)
select id, 'admin' from auth.users
where email = 'methisisyou@mail.grokbot.com';
```

The known account id is `3356bdca-6eeb-4fa7-9ec5-00860d808131`.
