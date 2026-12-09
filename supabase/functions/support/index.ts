import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import {
  BODY_MAX,
  clampLimit,
  clampOffset,
  isUuid,
  pickClientInfo,
  trimText,
  validBody,
  validCategory,
  validPriority,
  validStatus,
  validSubject,
} from "../_shared/support.js";

const MAX_HTTP_BODY = 40960;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Admin = {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: any; error: { message?: string } | null }>;
};

type Session = { id: string; email: string };

const CORS = {
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  },
};

function out(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function fail(code: string, status: number, message: string): Response {
  return out({ error: code, message }, status);
}

function mapped(code: unknown): Response {
  switch (String(code || "")) {
    case "invalid":
      return fail("invalid", 400, "That request could not be accepted.");
    case "too_large":
      return fail("too_large", 413, "That request could not be accepted.");
    case "not_found":
      return fail("not_found", 404, "That ticket could not be found.");
    case "closed":
      return fail("closed", 409, "This ticket is closed.");
    case "forbidden":
      return fail("forbidden", 403, "Not authorized.");
    case "rate_limited":
    case "too_many_open":
    case "too_many_messages":
      return fail(String(code), 429, "Too many support requests. Try again later.");
    default:
      return fail("unavailable", 503, "Support is temporarily unavailable.");
  }
}

async function rpcResult(db: Admin, fn: string, args: Record<string, unknown>): Promise<Response | any> {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    const text = String(error.message || "").toLowerCase();
    if (text.includes("16384") || text.includes("too large") || text.includes("client_info")) {
      return mapped("too_large");
    }
    return fail("unavailable", 503, "Support is temporarily unavailable.");
  }
  if (!data?.ok) return mapped(data?.error);
  return data;
}

function accessToken(req: Request, body: any): string {
  const fromBody = body?.accessToken;
  if (typeof fromBody === "string" && fromBody.length) return fromBody;
  const header = req.headers.get("authorization") || "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return "";
}

async function userFor(token: string): Promise<Session | Response> {
  if (typeof token !== "string" || token.length < 20 || token.length > 8192) {
    return fail("unauthorized", 401, "Sign in with your game account first.");
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) return fail("unavailable", 503, "Support is temporarily unavailable.");
  const res = await fetch(url + "/auth/v1/user", {
    headers: { authorization: "Bearer " + token, apikey: key },
  });
  if (!res.ok) return fail("unauthorized", 401, "Your game sign-in expired. Sign in again.");
  const user = await res.json().catch(() => null) as { id?: string; email?: string } | null;
  const id = typeof user?.id === "string" ? user.id : "";
  const email = typeof user?.email === "string" ? user.email.trim().toLowerCase() : "";
  if (!UUID.test(id)) return fail("unauthorized", 401, "Invalid game session.");
  return { id, email };
}

async function requireStaff(db: Admin, id: string): Promise<true | Response> {
  const { data, error } = await db.rpc("is_support_staff", { uid: id });
  if (error) return fail("unavailable", 503, "Support is temporarily unavailable.");
  if (data !== true) return fail("forbidden", 403, "Not authorized.");
  return true;
}

function ticketJson(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id ?? row.userId ?? null,
    category: row.category,
    subject: row.subject,
    status: row.status,
    priority: row.priority,
    source: row.source,
    reportedUserId: row.reported_user_id ?? row.reportedUserId ?? null,
    clientInfo: row.client_info ?? row.clientInfo ?? undefined,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
    lastPlayerMsgAt: row.last_player_msg_at ?? row.lastPlayerMsgAt ?? null,
    lastStaffMsgAt: row.last_staff_msg_at ?? row.lastStaffMsgAt ?? null,
    playerEmail: row.player_email ?? row.playerEmail ?? undefined,
    hunterName: row.hunter_name ?? row.hunterName ?? undefined,
  };
}

function messageJson(row: any) {
  return {
    id: row.id,
    ticketId: row.ticket_id ?? row.ticketId,
    authorId: row.author_id ?? row.authorId ?? null,
    isStaff: !!(row.is_staff ?? row.isStaff),
    body: row.body,
    createdAt: row.created_at ?? row.createdAt,
  };
}

async function playerList(db: Admin, id: string): Promise<Response> {
  const { data, error } = await db.from("support_tickets")
    .select("id, category, subject, status, priority, source, reported_user_id, created_at, updated_at, last_player_msg_at, last_staff_msg_at")
    .eq("user_id", id)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) return fail("unavailable", 503, "Support is temporarily unavailable.");
  return out({ tickets: (data || []).map(ticketJson) });
}

async function playerGet(db: Admin, id: string, ticketId: unknown): Promise<Response> {
  if (!isUuid(ticketId)) return mapped("invalid");
  const { data: ticket, error } = await db.from("support_tickets")
    .select("id, user_id, category, subject, status, priority, source, reported_user_id, client_info, created_at, updated_at, last_player_msg_at, last_staff_msg_at")
    .eq("id", ticketId)
    .eq("user_id", id)
    .maybeSingle();
  if (error) return fail("unavailable", 503, "Support is temporarily unavailable.");
  if (!ticket) return mapped("not_found");
  const { data: messages, error: me } = await db.from("support_messages")
    .select("id, ticket_id, author_id, is_staff, body, created_at")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (me) return fail("unavailable", 503, "Support is temporarily unavailable.");
  return out({ ticket: ticketJson(ticket), messages: (messages || []).map(messageJson) });
}

async function playerCreate(db: Admin, id: string, body: any): Promise<Response> {
  const category = trimText(body.category);
  const subject = trimText(body.subject);
  const text = trimText(body.body);
  if (!validCategory(category) || !validSubject(subject)) return mapped("invalid");
  if (!text) return mapped("invalid");
  if (text.length > BODY_MAX) return mapped("too_large");
  if (!validBody(text)) return mapped("invalid");
  const info = pickClientInfo(body.clientInfo ?? body.client_info);
  if (info == null) return mapped("too_large");
  const result = await rpcResult(db, "create_support_ticket", {
    p_user_id: id,
    p_category: category,
    p_subject: subject,
    p_body: text,
    p_client_info: info,
  });
  if (result instanceof Response) return result;
  return out({ ok: true, ticketId: result.ticket_id, messageId: result.message_id });
}

async function playerReply(db: Admin, id: string, body: any): Promise<Response> {
  const ticketId = body.ticketId ?? body.ticket_id;
  const text = trimText(body.body);
  if (!isUuid(ticketId) || !text) return mapped("invalid");
  if (text.length > BODY_MAX) return mapped("too_large");
  if (!validBody(text)) return mapped("invalid");
  const result = await rpcResult(db, "reply_support_ticket", {
    p_user_id: id,
    p_ticket_id: ticketId,
    p_body: text,
    p_is_staff: false,
  });
  if (result instanceof Response) return result;
  return out({ ok: true, messageId: result.message_id });
}

async function playerClose(db: Admin, id: string, body: any): Promise<Response> {
  const ticketId = body.ticketId ?? body.ticket_id;
  if (!isUuid(ticketId)) return mapped("invalid");
  const result = await rpcResult(db, "close_support_ticket", { p_user_id: id, p_ticket_id: ticketId });
  if (result instanceof Response) return result;
  return out({ ok: true });
}

async function staffList(db: Admin, id: string, body: any): Promise<Response> {
  const staff = await requireStaff(db, id);
  if (staff instanceof Response) return staff;
  const status = body.status == null || body.status === "" ? null : trimText(body.status);
  const category = body.category == null || body.category === "" ? null : trimText(body.category);
  if (status && !validStatus(status)) return mapped("invalid");
  if (category && !validCategory(category)) return mapped("invalid");
  const result = await rpcResult(db, "staff_list_support_tickets", {
    p_staff_id: id,
    p_status: status,
    p_category: category,
    p_search: trimText(body.q ?? body.search ?? "").slice(0, 64),
    p_limit: clampLimit(body.limit),
    p_offset: clampOffset(body.offset),
  });
  if (result instanceof Response) return result;
  const tickets = Array.isArray(result.tickets) ? result.tickets.map((row: any) => {
    const json = ticketJson(row) || {};
    delete (json as any).clientInfo;
    return json;
  }) : [];
  return out({ tickets, total: Number(result.total) || 0 });
}

async function staffGet(db: Admin, id: string, body: any): Promise<Response> {
  const staff = await requireStaff(db, id);
  if (staff instanceof Response) return staff;
  const ticketId = body.ticketId ?? body.ticket_id;
  if (!isUuid(ticketId)) return mapped("invalid");
  const result = await rpcResult(db, "staff_get_support_ticket", { p_staff_id: id, p_ticket_id: ticketId });
  if (result instanceof Response) return result;
  const ticket = ticketJson(result.ticket);
  const reportedId = ticket?.reportedUserId || null;
  return out({
    ticket,
    messages: Array.isArray(result.messages) ? result.messages.map(messageJson) : [],
    playerEmail: result.player_email || null,
    hunterName: result.hunter_name || null,
    membershipExpiresAt: result.membership_expires_at || null,
    reportedUser: reportedId ? {
      id: reportedId,
      email: result.reported_email || null,
      hunterName: result.reported_hunter_name || null,
    } : null,
  });
}

async function staffReply(db: Admin, id: string, body: any): Promise<Response> {
  const staff = await requireStaff(db, id);
  if (staff instanceof Response) return staff;
  const ticketId = body.ticketId ?? body.ticket_id;
  const text = trimText(body.body);
  if (!isUuid(ticketId) || !text) return mapped("invalid");
  if (text.length > BODY_MAX) return mapped("too_large");
  if (!validBody(text)) return mapped("invalid");
  const result = await rpcResult(db, "reply_support_ticket", {
    p_user_id: id,
    p_ticket_id: ticketId,
    p_body: text,
    p_is_staff: true,
  });
  if (result instanceof Response) return result;
  return out({ ok: true, messageId: result.message_id });
}

async function staffSetStatus(db: Admin, id: string, body: any): Promise<Response> {
  const staff = await requireStaff(db, id);
  if (staff instanceof Response) return staff;
  const ticketId = body.ticketId ?? body.ticket_id;
  const status = trimText(body.status);
  if (!isUuid(ticketId) || !validStatus(status)) return mapped("invalid");
  const result = await rpcResult(db, "staff_set_support_status", {
    p_staff_id: id,
    p_ticket_id: ticketId,
    p_status: status,
  });
  if (result instanceof Response) return result;
  return out({ ok: true });
}

async function staffSetPriority(db: Admin, id: string, body: any): Promise<Response> {
  const staff = await requireStaff(db, id);
  if (staff instanceof Response) return staff;
  const ticketId = body.ticketId ?? body.ticket_id;
  const priority = trimText(body.priority);
  if (!isUuid(ticketId) || !validPriority(priority)) return mapped("invalid");
  const result = await rpcResult(db, "staff_set_support_priority", {
    p_staff_id: id,
    p_ticket_id: ticketId,
    p_priority: priority,
  });
  if (result instanceof Response) return result;
  return out({ ok: true });
}

async function handle(db: Admin, session: Session, body: any): Promise<Response> {
  const op = String(body?.op || "");
  switch (op) {
    case "create":
      return playerCreate(db, session.id, body);
    case "list":
      return playerList(db, session.id);
    case "get":
      return playerGet(db, session.id, body.ticketId ?? body.ticket_id);
    case "reply":
      return playerReply(db, session.id, body);
    case "close":
      return playerClose(db, session.id, body);
    case "staff_list":
      return staffList(db, session.id, body);
    case "staff_get":
      return staffGet(db, session.id, body);
    case "staff_reply":
      return staffReply(db, session.id, body);
    case "staff_set_status":
      return staffSetStatus(db, session.id, body);
    case "staff_set_priority":
      return staffSetPriority(db, session.id, body);
    default:
      return fail("unknown_op", 400, "Unknown support operation.");
  }
}

export default {
  fetch: withSupabase({
    auth: ["publishable"],
    cors: CORS,
  }, async (req, ctx) => {
    if (req.method !== "POST") return fail("invalid", 405, "Send a POST.");
    let body: any;
    try {
      const raw = await req.text();
      if (raw.length > MAX_HTTP_BODY) return mapped("too_large");
      body = JSON.parse(raw);
    } catch {
      return fail("invalid", 400, "Invalid request.");
    }
    const user = await userFor(accessToken(req, body));
    if (user instanceof Response) return user;
    return handle(ctx.supabaseAdmin as unknown as Admin, user, body);
  }),
};
