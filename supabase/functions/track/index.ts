import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { CORS_HEADERS } from "../_shared/cors.js";
import { isDbTimeout, withDbTimeout } from "../_shared/dbTimeout.js";
import { sanitizeVisit } from "../_shared/visits.js";

const MAX_BODY = 4096;

function done(status = 204): Response {
  return new Response(null, { status, headers: { "cache-control": "no-store" } });
}

/** Page-load beacon for the admin Traffic tab. Always answers quickly and never blocks the page. */
export default {
  fetch: withSupabase({
    auth: ["publishable"],
    cors: {
      headers: CORS_HEADERS,
    },
  }, async (req, ctx) => {
    if (req.method !== "POST") return done(405);
    let body: unknown;
    try {
      const text = await req.text();
      if (text.length > MAX_BODY) return done(413);
      body = JSON.parse(text);
    } catch {
      return done(400);
    }
    const row = sanitizeVisit(body, req.headers.get("user-agent") || "");
    if (!row) return done();
    try {
      const admin = ctx.supabaseAdmin as unknown as { from: (t: string) => any };
      const { error } = await withDbTimeout(admin.from("site_visits").insert(row));
      if (error) console.warn("visit not saved", error.message);
    } catch (err) {
      if (!isDbTimeout(err)) console.warn("visit not saved", String(err));
    }
    return done();
  }),
};
