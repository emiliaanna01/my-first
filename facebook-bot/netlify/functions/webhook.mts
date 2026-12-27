import type { Config, Context } from "@netlify/functions";
import { hmac, same } from "../lib/auth.mts";
import { env, saveSetting, secrets, tx } from "../lib/db.mts";
import { startReading } from "../lib/chats.mts";
import { MARK } from "../lib/send.mts";

// Facebook calls this address for every message to or from the Page.
const place = (c: any) => (Number.isFinite(c?.lat) && Number.isFinite(c?.long) ? `location ${c.lat.toFixed(6)},${c.long.toFixed(6)}` : "location");

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && same(url.searchParams.get("hub.verify_token") || "", (await secrets()).verify);
    return ok ? new Response(url.searchParams.get("hub.challenge") || "", { headers: { "content-type": "text/plain" } }) : new Response("Wrong verify token", { status: 403 });
  }
  const secret = env("META_APP_SECRET"), raw = Buffer.from(await req.arrayBuffer());
  if (!secret) return new Response("META_APP_SECRET is not set", { status: 503 });
  if (!same(req.headers.get("x-hub-signature-256") || "", "sha256=" + hmac(secret, raw))) return new Response("Bad signature", { status: 401 });

  let body: any;
  try { body = JSON.parse(raw.toString("utf8")); } catch { return new Response("Bad JSON", { status: 400 }); }
  if (body?.object !== "page") return new Response("ok");
  const wake = new Set<string>();
  for (const entry of body.entry ?? []) for (const e of entry.messaging ?? []) {
    const shop = !!e.message?.is_echo, psid = String((shop ? e.recipient?.id : e.sender?.id) ?? ""), mid = String(e.message?.mid ?? "");
    if (!/^\d{1,40}$/.test(psid) || !mid || e.message.is_deleted) continue;
    const kinds = (e.message.attachments ?? []).map((a: any) => (a.payload?.sticker_id ? "sticker" : a.type === "audio" ? "voice message" : a.type === "image" ? "photo" : a.type === "location" ? place(a.payload?.coordinates) : String(a.type || "file").slice(0, 20)));
    const said = String(e.message.text ?? "").slice(0, 4000), byBot = shop && e.message.metadata === MARK;
    const links = (e.message.attachments ?? []).map((a: any) => String(a.url ?? a.payload?.url ?? "").slice(0, 500)).filter((u: string) => /^https:\/\/(maps\.app\.goo\.gl|(www|maps)\.google\.)/.test(u) && !said.includes(u));
    const text = [said, ...links, ...kinds.map((k: string) => `[${k}]`)].filter(Boolean).join(" ");
    if (!text) continue;
    const ts = Number(e.timestamp) || Date.now(), counts = !shop && text !== "[sticker]";
    const isNew = await tx(async (run) => {
      await run("INSERT INTO conversations (psid) VALUES ($1) ON CONFLICT DO NOTHING", [psid]);
      const r = await run("INSERT INTO messages VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING", [mid, psid, ts, shop, text, byBot]);
      if (r.rowCount && shop && !byBot) await run("DELETE FROM replies WHERE psid = $1", [psid]); // the owner answered in Messenger
      if (r.rowCount) await run("UPDATE conversations SET last_ts = GREATEST(last_ts, $2), last_in = GREATEST(last_in, $3), tries = CASE WHEN $4 AND tries >= 4 THEN 0 ELSE tries END WHERE psid = $1", [psid, ts, counts ? ts : 0, counts]);
      return !!r.rowCount;
    });
    if (isNew && counts) wake.add(psid);
  }
  if (wake.size) {
    // If this fails, opening the dashboard starts the reading instead.
    context.waitUntil(Promise.allSettled([saveSetting("facebook", { last: Date.now() }), ...[...wake].map((p) => startReading(url.origin, p, true))]).then((all) => {
      for (const r of all) if (r.status === "rejected") console.error(String(r.reason));
    }));
  }
  return new Response("ok");
};

export const config: Config = { path: "/api/facebook", method: ["GET", "POST"] };
