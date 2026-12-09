import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import {
  ACCOUNT_SESSION_TAKEN_STATUS,
  decideSession,
  readAccountSession,
  takenBody,
  writeAccountSession,
} from "../_shared/accountSession.js";
import { CORS_HEADERS } from "../_shared/cors.js";
import { isDbTimeout, timedAdmin, withDbTimeout } from "../_shared/dbTimeout.js";

/**
 * Site traffic for the admin Traffic tab (site_analytics). Guild master only, checked the same way as the
 * admin function: the access token in the body, the admins table, and the one-device seat.
 */

const MAX_BODY = 16384;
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

async function seatStaff(admin: Admin, body: Record<string, unknown>): Promise<(Staff & { sessionId: string }) | Response> {
  const user = await accountUser(body.accessToken);
  if (user instanceof Response) return user;
  const { data, error } = await admin.from("admins").select("email, role").eq("email", user.email).maybeSingle();
  if (error) return json({ error: "The ledger could not be opened." }, 503);
  if (!data) return json({ error: "This gate is for the guild master." }, 403);
  const role = staffRole(user.email, data.role);
  const row = await readAccountSession(admin, user.id);
  if (row.error) return json({ error: "The ledger could not be opened." }, 503);
  const decided = decideSession(row.sessionId, body.sessionId);
  if (decided.taken) return json(takenBody(), ACCOUNT_SESSION_TAKEN_STATUS);
  const sessionId = decided.sessionId || crypto.randomUUID();
  if (decided.adopt) {
    const writeError = await writeAccountSession(admin, user.id, sessionId);
    if (writeError) return json({ error: "The ledger could not be opened." }, 503);
  }
  return { id: user.id, email: user.email, role, sessionId };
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
      if (body.op !== "analytics") return json({ error: "The request was not understood." }, 400);
      const admin = timedAdmin(ctx.supabaseAdmin as unknown as Admin) as Admin;
      const user = await seatStaff(admin, body);
      if (user instanceof Response) return user;
      if (user.role !== "master") return json({ error: "Only the guild master can see site traffic." }, 403);
      const days = Math.max(1, Math.min(365, Math.round(Number(body.days) || 30)));
      const { data, error } = await admin.rpc("site_analytics", { p_days: days });
      if (error) return json({ error: "Site traffic could not be loaded." }, 503);
      return json({ analytics: data, sessionId: user.sessionId });
    } catch (err) {
      if (isDbTimeout(err)) return json({ error: "The ledger could not be opened." }, 503);
      throw err;
    }
  }),
};
