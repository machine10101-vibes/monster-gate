import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import {
  ACCOUNT_SESSION_TAKEN_STATUS,
  decideSession,
  readAccountSession,
  takenBody,
  writeAccountSession,
} from "../_shared/accountSession.js";
import { readPages } from "../_shared/adminRows.js";
import { summarizeSubscriptions, groupReferralPayouts, referralPayoutProblem } from "../_shared/subscriptions.js";
import { countStatOverrides, describeStatChanges, sanitizeStatOverrides } from "../_shared/statBounds.js";
import { applyAccountEdit, capWorldState, describeHuntEdit, sanitizeHuntEdit, worldRecordId } from "../_shared/adminEdit.js";
import { applyAccountAirdrop, raiseWorldState, sanitizeAirdropItems, sanitizeAirdropTargets } from "../_shared/airdrop.js";
import { CORS_HEADERS } from "../_shared/cors.js";
import { isDbTimeout, timedAdmin, withDbTimeout } from "../_shared/dbTimeout.js";

const MAX_BODY = 262144;
const ADMIN_EMAIL = "monstergateonline@gmail.com";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

type Admin = {
  from: (table: string) => any;
  rpcQuery: (fn: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string } | null }>;
};

type Staff = { id: string; email: string; role: "master" | "moderator" };

async function accountUser(accessToken: unknown): Promise<{ id: string; email: string } | Response> {
  if (typeof accessToken !== "string" || accessToken.length < 20 || accessToken.length > 8192) {
    return json({ error: "Sign in again." }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) return json({ error: "The ledger could not be opened." }, 503);
  const res = await withDbTimeout(fetch(`${url}/auth/v1/user`, {
    headers: { authorization: `Bearer ${accessToken}`, apikey: key },
  }));
  if (!res.ok) return json({ error: "Sign in again." }, 401);
  const user = await res.json().catch(() => null) as { id?: string; email?: string } | null;
  const id = typeof user?.id === "string" ? user.id : "";
  const email = typeof user?.email === "string" ? user.email.trim().toLowerCase() : "";
  if (!UUID_RE.test(id) || email.length < 3) return json({ error: "Sign in again." }, 401);
  return { id, email };
}

function staffRole(email: string, role: unknown): "master" | "moderator" {
  if (email === ADMIN_EMAIL) return "master";
  return String(role || "").trim().toLowerCase() === "moderator" ? "moderator" : "master";
}

async function guildStaff(admin: Admin, accessToken: unknown): Promise<Staff | Response> {
  const user = await accountUser(accessToken);
  if (user instanceof Response) return user;
  const { data, error } = await admin.from("admins").select("email, role").eq("email", user.email).maybeSingle();
  if (error) return json({ error: "The ledger could not be opened." }, 503);
  if (!data) return json({ error: "This gate is for the guild master." }, 403);
  return { id: user.id, email: user.email, role: staffRole(user.email, data.role) };
}

async function seatStaff(admin: Admin, body: Record<string, unknown>): Promise<(Staff & { sessionId: string }) | Response> {
  const user = await guildStaff(admin, body.accessToken);
  if (user instanceof Response) return user;
  const row = await readAccountSession(admin, user.id);
  if (row.error) return json({ error: "The ledger could not be opened." }, 503);
  const decided = decideSession(row.sessionId, body.sessionId);
  if (decided.taken) return json(takenBody(), ACCOUNT_SESSION_TAKEN_STATUS);
  const sessionId = decided.sessionId || crypto.randomUUID();
  if (decided.adopt) {
    const error = await writeAccountSession(admin, user.id, sessionId);
    if (error) return json({ error: "The ledger could not be opened." }, 503);
  }
  return { ...user, sessionId };
}

async function guildMaster(admin: Admin, accessToken: unknown): Promise<Staff | Response> {
  const user = await guildStaff(admin, accessToken);
  if (user instanceof Response) return user;
  if (user.role !== "master") return json({ error: "Only the guild master can change staff." }, 403);
  return user;
}

const PASS_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makePassCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const raw = Array.from(bytes, (value) => PASS_ALPHABET[value & 31]).join("");
  return `MG-${raw.slice(0,4)}-${raw.slice(4,8)}-${raw.slice(8,12)}-${raw.slice(12,16)}`;
}
async function passCodeHash(code: string): Promise<string> {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function passCodeList(admin: Admin): Promise<Response> {
  const { data, error } = await admin.from("membership_pass_codes")
    .select("id, code_hint, created_at, redeemed_at, redeemed_by")
    .order("created_at", { ascending: false }).limit(100);
  if (error) return json({ error: "Free pass codes could not be loaded." }, 503);
  return json({ codes: Array.isArray(data) ? data : [] });
}
async function issuePassCode(admin: Admin, issuerId: string): Promise<Response> {
  const code = makePassCode();
  const hash = await passCodeHash(code);
  const { data, error } = await admin.from("membership_pass_codes")
    .insert({ code_hash: hash, code_hint: code.slice(-4), issued_by: issuerId })
    .select("id, code_hint, created_at").single();
  if (error || !data) return json({ error: "A free pass code could not be issued. Please try again." }, 503);
  return json({ code, pass: data });
}

/** Every row of a table, a page at a time (the data API hands back at most 1000 rows per request). */
async function allRows(admin: Admin, table: string, columns: string, orderBy: string): Promise<{ rows: Record<string, unknown>[]; failed: boolean }> {
  return readPages(() => admin.from(table).select(columns, { count: "exact" }), orderBy);
}

async function subscriptions(admin: Admin): Promise<Response> {
  const memberships = await allRows(admin, "memberships", "user_id, expires_at, paid_expires_at", "user_id");
  const payments = await allRows(admin, "membership_payments", "tx_hash, user_id, chain, product, amount_atomic::text, quote_id, created_at", "tx_hash");
  if (memberships.failed || payments.failed) return json({ error: "The subscription record could not be loaded." }, 503);
  // What each purchase cost in dollars (its quote) and who bought it, for the purchase log and subscriber list.
  const quotes = new Map<string, Record<string, unknown>>();
  const quoteIds = [...new Set(payments.rows.map((r) => r.quote_id).filter(Boolean).map(String))];
  for (let i = 0; i < quoteIds.length; i += 200) {
    const { data, error } = await admin.from("membership_quotes").select("id, usd_amount, duration_days").in("id", quoteIds.slice(i, i + 200));
    if (error || !Array.isArray(data)) return json({ error: "Purchase prices unavailable." }, 503);
    for (const q of data || []) quotes.set(String(q.id), q);
  }
  const people = new Map<string, { email: string; name: string }>();
  const userIds = [...new Set([...memberships.rows, ...payments.rows].map((r) => r.user_id).filter(Boolean).map(String))];
  for (let i = 0; i < userIds.length; i += 200) {
    const ids = userIds.slice(i, i + 200);
    const [accounts, chars] = await Promise.all([
      admin.from("hunter_accounts").select("user_id, email").in("user_id", ids),
      admin.from("characters").select("user_id, name").in("user_id", ids),
    ]);
    if (accounts.error || chars.error) return json({ error: "Subscriber records unavailable." }, 503);
    for (const a of accounts.data || []) people.set(String(a.user_id), { email: String(a.email || ""), name: "" });
    for (const c of chars.data || []) {
      const who = people.get(String(c.user_id)) || { email: "", name: "" };
      who.name = String(c.name || "");
      people.set(String(c.user_id), who);
    }
  }
  const owed = await readPages(() => admin.from("referral_rewards")
    .select("id, referrer_id, chain, amount_atomic::text, usd_amount, payout_address, created_at", { count: "exact" })
    .eq("status", "pending"), "id");
  return json({
    subscriptions: summarizeSubscriptions({ memberships: memberships.rows, payments: payments.rows, quotes, people }),
    referralPayouts: owed.failed ? null : await referralPayouts(admin, owed.rows),
  });
}

/** Pending 5% referral rewards, one line per referrer and token, paid to the wallet connected now. */
async function referralPayouts(admin: Admin, rows: Record<string, unknown>[]) {
  const users = [...new Set(rows.map((r) => String(r.referrer_id)))];
  const wallets = new Map<string, Record<string, unknown>>();
  const names = new Map<string, string>();
  for (let i = 0; i < users.length; i += 200) {
    const ids = users.slice(i, i + 200);
    const [codes, chars] = await Promise.all([
      admin.from("referral_codes").select("user_id, payout_klv_address, payout_cro_address, payout_sol_address, payout_dash_address").in("user_id", ids),
      admin.from("characters").select("user_id, name").in("user_id", ids),
    ]);
    if (codes.error || chars.error) return null;
    for (const c of codes.data || []) wallets.set(String(c.user_id), c);
    for (const c of chars.data || []) names.set(String(c.user_id), String(c.name || ""));
  }
  return groupReferralPayouts(rows, wallets, names);
}

async function markReferralPaid(admin: Admin, body: Record<string, unknown>): Promise<Response> {
  const ids = Array.isArray(body.rewardIds) ? body.rewardIds.map(String).filter((id) => UUID_RE.test(id)).slice(0, 500) : [];
  const tx = String(body.payoutTx || "").trim();
  if (!ids.length || tx.length < 40 || tx.length > 100 || /\s/.test(tx)) return json({ error: "Enter the payout transaction id." }, 400);
  // Record the payout only against the wallet that was actually paid (the one the ledger showed).
  const rows = await admin.from("referral_rewards").select("id, referrer_id, chain, status, payout_address").in("id", ids);
  if (rows.error) return json({ error: "The payout could not be recorded." }, 503);
  const referrer = String(rows.data?.[0]?.referrer_id || "");
  const codes = referrer ? await admin.from("referral_codes")
    .select("user_id, payout_klv_address, payout_cro_address, payout_sol_address, payout_dash_address").eq("user_id", referrer) : { data: [], error: null };
  if (codes.error) return json({ error: "The payout could not be recorded." }, 503);
  const wallets = new Map((codes.data || []).map((c: Record<string, unknown>) => [String(c.user_id), c]));
  const problem = referralPayoutProblem(rows.data || [], wallets, String(body.address || ""), ids.length);
  if (problem) return json({ error: problem }, 409);
  const { data, error } = await admin.rpc("mark_referral_rewards_paid", { p_ids: ids, p_payout_tx_hash: tx });
  if (error) return json({ error: "The payout could not be recorded." }, 503);
  return json({ ok: true, marked: Number(data) || 0 });
}

async function statsGet(admin: Admin): Promise<Response> {
  const { data, error } = await admin.from("stat_overrides").select("data, version, updated_at, updated_by").eq("id", 1).maybeSingle();
  const log = await admin.from("stat_override_log").select("at, by_email, version, changes").order("id", { ascending: false }).limit(25);
  if (error || log.error) return json({ error: "The balance record could not be loaded." }, 503);
  return json({
    overrides: sanitizeStatOverrides(data?.data),
    version: Number(data?.version) || 0,
    updatedAt: data?.updated_at || null,
    updatedBy: data?.updated_by || null,
    log: Array.isArray(log.data) ? log.data : [],
  });
}

/** Save the whole override document. The caller names the version it edited; a newer save elsewhere is refused. */
async function statsSave(admin: Admin, email: string, body: Record<string, unknown>): Promise<Response> {
  const { data: current, error } = await admin.from("stat_overrides").select("data, version").eq("id", 1).maybeSingle();
  if (error) return json({ error: "The balance record could not be loaded." }, 503);
  const version = Number(current?.version) || 0;
  if (Number(body.version) !== version) {
    return json({ error: "Someone saved a newer balance. Refresh, then apply your changes again.", stale: true, version }, 409);
  }
  const before = sanitizeStatOverrides(current?.data);
  const after = sanitizeStatOverrides(body.overrides);
  const changes = describeStatChanges(before, after);
  if (!changes.length) return json({ overrides: after, version, unchanged: true });
  const next = version + 1;
  const { data: saved, error: writeError } = await admin.from("stat_overrides")
    .update({ data: after, version: next, updated_at: new Date().toISOString(), updated_by: email })
    .eq("id", 1).eq("version", version).select("version").maybeSingle();
  if (writeError) return json({ error: "The balance could not be saved." }, 503);
  if (!saved) return json({ error: "Someone saved a newer balance. Refresh, then apply your changes again.", stale: true }, 409);
  await admin.from("stat_override_log").insert({ by_email: email, version: next, changes });
  return json({ overrides: after, version: next, count: countStatOverrides(after), changed: changes.length });
}

function hunterId(raw: unknown): string {
  const value = String(raw || "").trim();
  const id = value.startsWith("acct:") ? value.slice(5) : value;
  return UUID_RE.test(id) ? id : "";
}

async function sha1(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text)));
}

type Char = { id?: string; name?: string };
function rosterChars(progress: unknown): Char[] {
  const chars = (progress as { roster?: { chars?: unknown } } | null)?.roster?.chars;
  return Array.isArray(chars) ? chars.filter((c) => c && typeof c === "object") as Char[] : [];
}

/** The id of each roster character's World 1 record, keyed by the character's roster id. */
async function worldRecordIds(admin: Admin, userId: string, chars: Char[]): Promise<Record<string, string> | null> {
  const { data, error } = await admin.from("characters").select("name").eq("user_id", userId).maybeSingle();
  if (error) return null;
  const primary = String(data?.name || "");
  const ids: Record<string, string> = {};
  // With no record yet, the first character to enter World 1 will take the account's own id: nothing to look up.
  if (!primary) return ids;
  for (const c of chars) {
    if (typeof c.id === "string" && typeof c.name === "string") ids[c.id] = await worldRecordId(userId, c.name, primary, sha1);
  }
  return ids;
}

/** One hunter's whole account save and each character's World 1 record: what the editor shows. */
async function hunterGet(admin: Admin, userId: string, extra: Record<string, unknown> = {}): Promise<Response> {
  const { data: hunt, error } = await admin.from("hunter_accounts")
    .select("user_id, email, progress, revision, updated_at").eq("user_id", userId).maybeSingle();
  if (error) return json({ error: "The ledger could not be opened." }, 503);
  if (!hunt) return json({ error: "That hunter is not on the record." }, 404);
  const chars = rosterChars(hunt.progress);
  const ids = await worldRecordIds(admin, userId, chars);
  const world: Record<string, unknown> = {};
  let worldUnread = !ids;
  if (ids && Object.keys(ids).length) {
    const { data: rows, error: rowsError } = await admin.from("characters")
      .select("user_id, name, zone, gold, last_seen, version, state").in("user_id", [...new Set(Object.values(ids))]);
    if (rowsError || !Array.isArray(rows)) worldUnread = true;
    else {
      for (const [charId, recordId] of Object.entries(ids)) {
        const row = rows.find((r: Record<string, unknown>) => r.user_id === recordId);
        if (!row) continue;
        const state = (row.state && typeof row.state === "object" ? row.state : {}) as Record<string, unknown>;
        world[charId] = {
          name: row.name, zone: row.zone, gold: Number(state.gold ?? row.gold) || 0, lastSeen: row.last_seen,
          xp: state.xp || {}, goods: state.goods || {}, materials: state.materials || {}, crafted: state.crafted || {},
        };
      }
    }
  }
  return json({
    hunter: { userId, email: hunt.email, revision: Number(hunt.revision) || 0, updatedAt: hunt.updated_at, progress: hunt.progress },
    world,
    worldUnread,
    ...extra,
  });
}

/**
 * Change one character (see _shared/adminEdit.js for why each step is there). The caller names the revision it
 * was looking at; a save that has moved on since is refused, so an edit never lands on numbers the master did not see.
 */
async function hunterEdit(admin: Admin, userId: string, body: Record<string, unknown>): Promise<Response> {
  const edit = sanitizeHuntEdit(body.edit);
  if (!edit) return json({ error: "There is nothing to change." }, 400);
  const { data: hunt, error } = await admin.from("hunter_accounts")
    .select("email, progress, revision").eq("user_id", userId).maybeSingle();
  if (error) return json({ error: "The ledger could not be opened." }, 503);
  if (!hunt) return json({ error: "That hunter is not on the record." }, 404);
  if (String(hunt.email || "").trim().toLowerCase() === ADMIN_EMAIL) return json({ error: "The guild master keeps no hunter." }, 400);
  const revision = Number(hunt.revision) || 0;
  if (Number(body.revision) !== revision) {
    return json({ error: "This hunter has saved since you opened them. Reload, then make the change again.", stale: true }, 409);
  }
  const done = applyAccountEdit(hunt.progress, String(body.charId || ""), edit, Date.now());
  if (!done) return json({ error: "That character is not on this account." }, 404);
  const changes = describeHuntEdit(done.before, done.after);
  if (!changes.length) return hunterGet(admin, userId, { changes, unchanged: true });
  // The player's seat is given up first: a device still in the hunt is turned away on its next save instead of
  // writing its own copy over the edit.
  const seatError = await writeAccountSession(admin, userId, crypto.randomUUID());
  if (seatError) return json({ error: "The hunter's seat could not be cleared. Nothing was changed." }, 503);
  const { data: saved, error: writeError } = await admin
    .from("hunter_accounts")
    .update({ progress: done.progress, revision: revision + 1, updated_at: new Date().toISOString() })
    .eq("user_id", userId).eq("revision", revision).select("revision").maybeSingle();
  if (writeError) return json({ error: "The change could not be saved." }, 503);
  if (!saved) return json({ error: "This hunter saved at the same moment. Reload, then make the change again.", stale: true }, 409);

  // Cap the World 1 record so it cannot raise the numbers back or return gear that was taken.
  let worldCapped = true;
  const ids = await worldRecordIds(admin, userId, rosterChars(done.progress));
  const recordId = ids?.[String(body.charId)];
  if (!ids) worldCapped = false;
  else if (recordId) {
    worldCapped = false;
    for (let attempt = 0; attempt < 3 && !worldCapped; attempt++) {
      const { data: row, error: rowError } = await admin.from("characters").select("state, version").eq("user_id", recordId).maybeSingle();
      if (rowError) break;
      if (!row) { worldCapped = true; break; }
      const capped = capWorldState(row.state, edit);
      if (!capped.changed) { worldCapped = true; break; }
      const version = Number(row.version) || 0;
      const { data: wrote, error: capError } = await admin.from("characters")
        .update({ state: capped.state, gold: Number((capped.state as Record<string, unknown>).gold) || 0, version: version + 1 })
        .eq("user_id", recordId).eq("version", version).select("version").maybeSingle();
      if (capError) break;
      if (wrote) worldCapped = true;
    }
  }
  return hunterGet(admin, userId, { changes, worldCapped });
}

/**
 * Send items into chosen characters' bags (see _shared/airdrop.js). Each account is done on its own: its seat is
 * given up, the account save is written against the revision read (read again on a clash, since an airdrop only
 * adds), then each character's World 1 record is raised by what was given. One account failing does not stop the rest.
 */
async function airdrop(admin: Admin, body: Record<string, unknown>): Promise<Response> {
  const items = sanitizeAirdropItems(body.items);
  if (!items) return json({ error: "Choose at least one item to send." }, 400);
  const targets = sanitizeAirdropTargets(body.targets);
  if (!targets) return json({ error: "Choose at least one character." }, 400);
  const accounts: Record<string, unknown>[] = [];
  for (const target of targets) {
    accounts.push(await airdropAccount(admin, target.userId, target.charIds, items));
  }
  return json({ items, accounts });
}

async function airdropAccount(admin: Admin, userId: string, charIds: string[], items: { kind: string; id: string; n: number }[]): Promise<Record<string, unknown>> {
  let seatCleared = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: hunt, error } = await admin.from("hunter_accounts")
      .select("email, progress, revision").eq("user_id", userId).maybeSingle();
    if (error) return { userId, error: "The ledger could not be opened." };
    if (!hunt) return { userId, error: "That hunter is not on the record." };
    if (String(hunt.email || "").trim().toLowerCase() === ADMIN_EMAIL) return { userId, error: "The guild master keeps no hunter." };
    const done = applyAccountAirdrop(hunt.progress, charIds, items, Date.now());
    if (!done) return { userId, email: hunt.email, error: "This account has not made a hunter." };
    if (!done.changed) return { userId, email: hunt.email, results: done.results, revision: Number(hunt.revision) || 0 };
    if (!seatCleared) {
      // As with an edit: a device still in the hunt is turned away on its next save instead of writing over the airdrop.
      const seatError = await writeAccountSession(admin, userId, crypto.randomUUID());
      if (seatError) return { userId, email: hunt.email, error: "The hunter's seat could not be cleared. Nothing was sent." };
      seatCleared = true;
    }
    const revision = Number(hunt.revision) || 0;
    const { data: saved, error: writeError } = await admin.from("hunter_accounts")
      .update({ progress: done.progress, revision: revision + 1, updated_at: new Date().toISOString() })
      .eq("user_id", userId).eq("revision", revision).select("revision").maybeSingle();
    if (writeError) return { userId, email: hunt.email, error: "The airdrop could not be saved." };
    if (!saved) continue;
    // Raise each character's World 1 record by what it was given.
    const ids = await worldRecordIds(admin, userId, rosterChars(done.progress));
    for (const r of done.results as Record<string, unknown>[]) {
      const given = r.given as { kind: string; id: string; n: number }[];
      if (!given.length) continue;
      const recordId = ids?.[String(r.charId)];
      if (!ids) { r.worldRaised = false; continue; }
      if (!recordId) { r.worldRaised = true; continue; }
      r.worldRaised = false;
      for (let tries = 0; tries < 3 && !r.worldRaised; tries++) {
        const { data: row, error: rowError } = await admin.from("characters").select("state, version").eq("user_id", recordId).maybeSingle();
        if (rowError) break;
        if (!row) { r.worldRaised = true; break; }
        const raised = raiseWorldState(row.state, given);
        if (!raised.changed) { r.worldRaised = true; break; }
        const version = Number(row.version) || 0;
        const { data: wrote, error: raiseError } = await admin.from("characters")
          .update({ state: raised.state, version: version + 1 })
          .eq("user_id", recordId).eq("version", version).select("version").maybeSingle();
        if (raiseError) break;
        if (wrote) r.worldRaised = true;
      }
    }
    return { userId, email: hunt.email, results: done.results, revision: Number(saved.revision) || revision + 1, signedOut: true };
  }
  return { userId, error: "This hunter kept saving while the airdrop was sent. Try again." };
}

async function overview(admin: Admin, role: "master" | "moderator", sessionId = ""): Promise<Response> {
  const [accounts, wallets, staff] = await Promise.all([
    readPages(() => admin.rpcQuery("admin_account_facts"), "user_id"),
    readPages(() => admin.rpcQuery("admin_wallet_facts"), "address"),
    allRows(admin, "admins", "email, role", "email"),
  ]);
  if (accounts.failed || wallets.failed || staff.failed) return json({ error: "The ledger could not be opened." }, 503);
  return json({
    accounts: accounts.rows,
    wallets: wallets.rows,
    staff: staff.rows,
    at: Date.now(),
    role,
    sessionId,
  });
}

async function changeStaff(admin: Admin, userId: string, role: "moderator" | ""): Promise<Response> {
  const { data: hunt, error } = await admin.from("hunter_accounts").select("user_id, email").eq("user_id", userId).maybeSingle();
  if (error) return json({ error: "The ledger could not be opened." }, 503);
  if (!hunt) return json({ error: "That hunter is not on the record." }, 404);
  const email = String(hunt.email || "").trim().toLowerCase();
  if (!email || email === ADMIN_EMAIL) return json({ error: "The guild master cannot be changed here." }, 400);
  const { data: existing, error: readError } = await admin.from("admins").select("email, role").eq("email", email).maybeSingle();
  if (readError) return json({ error: "The ledger could not be opened." }, 503);
  if (existing && staffRole(email, existing.role) === "master") {
    return json({ error: "The guild master cannot be changed here." }, 400);
  }
  if (role === "moderator") {
    const { error: writeError } = await admin.from("admins").upsert({ email, role: "moderator" }, { onConflict: "email" });
    if (writeError) return json({ error: "The staff list could not be saved." }, 503);
  } else {
    const { error: writeError } = await admin.from("admins").delete().eq("email", email).eq("role", "moderator");
    if (writeError) return json({ error: "The staff list could not be saved." }, 503);
  }
  return overview(admin, "master");
}

export default {
  fetch: withSupabase({
    auth: ["publishable"],
    cors: {
      headers: CORS_HEADERS,
    },
  }, async (req, ctx) => {
    try {
    if (req.method !== "POST") return json({ error: "Send a POST." }, 405);
    let body: Record<string, unknown>;
    try {
      const text = await req.text();
      if (text.length > MAX_BODY) return json({ error: "The request was not understood." }, 413);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "The request was not understood." }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "The request was not understood." }, 400);
    }
    const admin = timedAdmin(ctx.supabaseAdmin as unknown as Admin) as unknown as Admin;
    if (body.op === "overview") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "This gate is for the guild master." }, 403);
      return overview(admin, user.role, user.sessionId);
    }
    if (body.op === "passcodes_list" || body.op === "passcode_issue") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can issue free passes." }, 403);
      return body.op === "passcodes_list"
        ? passCodeList(admin)
        : issuePassCode(admin, user.id);
    }
    if (body.op === "subscriptions") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can see subscriptions." }, 403);
      return subscriptions(admin);
    }
    if (body.op === "referral_paid") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can record referral payouts." }, 403);
      return markReferralPaid(admin, body);
    }
    if (body.op === "stats_get" || body.op === "stats_save") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can change the balance." }, 403);
      return body.op === "stats_get" ? statsGet(admin) : statsSave(admin, user.email, body);
    }
    if (body.op === "hunter_get" || body.op === "hunter_edit") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can open a hunter's save." }, 403);
      const userId = hunterId(body.userId);
      if (!userId) return json({ error: "That hunter is not on the record." }, 400);
      return body.op === "hunter_get" ? hunterGet(admin, userId) : hunterEdit(admin, userId, body);
    }
    if (body.op === "airdrop") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can send airdrops." }, 403);
      return airdrop(admin, body);
    }
    if (body.op === "promote" || body.op === "demote") {
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can change staff." }, 403);
      const userId = hunterId(body.userId);
      if (!userId) return json({ error: "That hunter is not on the record." }, 400);
      return changeStaff(admin, userId, body.op === "promote" ? "moderator" : "");
    }
    return json({ error: "The request was not understood." }, 400);
    } catch (err) {
      if (isDbTimeout(err)) return json({ error: "The ledger could not be opened." }, 503);
      throw err;
    }
  }),
};
