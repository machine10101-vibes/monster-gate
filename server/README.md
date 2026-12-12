# World 1 server

Authoritative WebSocket server for Monster Gate's shared world. Protocol: [PROTOCOL.md](./PROTOCOL.md).

Accounts and an active 30-day Monster Gate membership are required to go online. Membership is checked again by the World 1 server at WebSocket sign-in; guests stay offline and solo. Character rows come from `server/persistence/` ([PR #60](https://github.com/machine10101-vibes/monster-gate/pull/60)); this package does not modify that folder.

## Start

From the repo root (so `ws` resolves from the root `node_modules`):

```bash
npm install
npm run start:server
# or: node server/index.js
```

Listens on `PORT` (default **8080**). `GET /healthz` returns `{ ok, protocol, players, queue, maxPlayers, tickHz }`.

Local client:

```
http://localhost:5173/?mmo=1&world=ws://localhost:8080
```

Without Supabase env vars, persistence is in-memory so tests can run without secrets. Auth still requires a token. For a local smoke test:

```bash
ALLOW_DEV_TOKENS=1 npm run start:server
# token form: dev:<auth-user-uuid> or dev:<auth-user-uuid>:Name
```

Or run `npm run smoke` from this folder (uses mocked auth, two scripted clients).

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no (8080) | Listen port |
| `SUPABASE_URL` | for live auth / saves | Project URL |
| `SUPABASE_JWT_SECRET` | one of the verifiers | HS256 access-token check |
| `SUPABASE_ANON_KEY` | one of the verifiers | `GET /auth/v1/user` (JWKS is tried when the URL is set) |
| `SUPABASE_SERVICE_ROLE_KEY` | for live saves | Persistence only. **Never commit.** |
| `ALLOWED_ORIGINS` | no | Comma-separated browser origins. Empty allows all (local dev). |
| `ALLOW_DEV_TOKENS` | no | `1` accepts `dev:<uuid>` tokens. Do not set in production. |
| `ZONE_CAP` | no (150) | Max hunters in one place name (Oakhollow, Hellspire, …). Further joins get `error` `zone_full`. `0` disables the cap. |
| `WORLD_MAX_PLAYERS` | no (40) | Concurrent hunters on this process (Render Starter). Further joins enter a FIFO queue. `0` disables the cap. |
| `QUEUE_GRACE_MS` | no (120000) | How long a queued hunter's place is held after disconnect. |
| `IDLE_KICK_MS` | no (900000) | Kick in-world hunters with no meaningful input after this many ms. Warning ~60 s before. |
| `MAX_CONN_PER_IP` | no (4) | Live sockets per client IP, including queued and pre-hello. `0` disables. |
| `IDLE_KICK_LEGACY_MS` | no (0) | Idle kick for clients that do not advertise `hello.caps` `idle`. `0` disables. |

Staff skip the join queue when their auth uuid is in `public.support_staff` (looked up with the service-role client, cached ~60 s, fail closed). There is no env allowlist.

Apply PR #60 persistence migrations in this order (characters, then friendships, then the accept/request RPCs):

1. `supabase/migrations/20261113150000_characters.sql`
2. `supabase/migrations/20261113200000_friendships.sql`
3. `supabase/migrations/20261113210000_friendships_accept_fn.sql`

```bash
supabase db push
# or:
# psql "$DATABASE_URL" -f supabase/migrations/20261113150000_characters.sql
# psql "$DATABASE_URL" -f supabase/migrations/20261113200000_friendships.sql
# psql "$DATABASE_URL" -f supabase/migrations/20261113210000_friendships_accept_fn.sql
```

The world server should use the service role key only on the host. Never put it in the browser build.

## Tests

```bash
# from repo root
npm test
npm run test:server
npm run test:persistence
npm run build

# from this folder (after a root npm install)
npm test
npm run smoke
```

## Docker

The image is built from the **repo root** (needs root `package-lock.json` for `ws`, plus `server/persistence` for saves):

```bash
docker build -t monster-gate-world -f server/Dockerfile .
docker run --rm -p 8080:8080 -e PORT=8080 monster-gate-world
```

A copy of this Dockerfile also lives at the repo root.

## Fly.io

`fly.toml` at the repo root is a starting point. Change `app` to the name Brandon picks.

```bash
fly launch --no-deploy
fly secrets set SUPABASE_URL=... SUPABASE_JWT_SECRET=... SUPABASE_SERVICE_ROLE_KEY=...
fly secrets set ALLOWED_ORIGINS=https://monstergate.online,http://monstergate.online,https://www.monstergate.online,https://machine10101-vibes.github.io
fly deploy
```

Health check: `/healthz`. Start: `node server/index.js` (image `CMD`). After deploy, post the `wss://` URL so the client can use `?mmo=1&world=wss://…`.

## Railway

New service from this repo. Start command: `npm run start:server`. Use Railway's `PORT`. Add the env vars above as secrets. Health check `/healthz`.

## Render

`render.yaml` at the repo root is a native Node web service on Render's **Starter** plan (0.5 CPU, 512 MB, $7/month; switched from free on 2026-12-08). Build: `npm run ci:server` (`npm ci` at the repo root, then `npm ci --prefix server/persistence`, so `@supabase/supabase-js` is installed and `npm run test:persistence` can load). Start: `npm run start:server`. Health check: `/healthz`. Set `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as dashboard secrets (`sync: false`). `ALLOWED_ORIGINS` is `https://monstergate.online`, `http://monstergate.online` (until HTTPS is enforced), `https://www.monstergate.online`, and `https://machine10101-vibes.github.io`, so those clients can open the WebSocket and read `/healthz` (CORS). Do not set `ALLOW_DEV_TOKENS`.

Starter instances do not sleep. A free instance would sleep after 15 idle minutes and take about 30 seconds to wake, so `src/net/mmo.js` still probes `/healthz` first and calls `worldView.setStatus('waking', { secondsLeft, elapsedMs })` (countdown from 30) until the process answers, then `connecting` and `online`; on Starter this only shows during a deploy restart. The Supabase pg_cron job `keep-world1-awake` (migration `20261206034603_keep_world1_awake.sql`) still GETs `/healthz` every 5 minutes; it is no longer needed to keep World 1 awake but leaves a health record in `net._http_response`.

## Client URL

Pages stays offline unless the flag is set:

```
https://monstergate.online/?mmo=1&world=wss://YOUR_HOST
```

The old GitHub Pages URL `https://machine10101-vibes.github.io/monster-gate/` redirects (301) to the custom domain.

Optional build-time default: `VITE_WORLD_URL=wss://YOUR_HOST`. Leave unset for the public build. `?mmo=1&mock=1` is the local crowd only (no socket).
