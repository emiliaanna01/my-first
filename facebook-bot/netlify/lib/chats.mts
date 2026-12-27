import { randomUUID } from "node:crypto";
import { env, q, setting, tx } from "./db.mts";
import { understand } from "./intake.mts";
import { openFor } from "./orders.mts";
import { answer, replySettings } from "./send.mts";
import { innerSign } from "./auth.mts";

const KEEP_DAYS = 90;
export const MAX_TRIES = 4;

export async function startReading(origin: string, psid: string, wait: boolean) {
  const body = JSON.stringify({ psid, wait, at: Date.now() });
  const r = await fetch(new URL("/api/read-chat", origin), { method: "POST", body, headers: { "x-inner": await innerSign(body) }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error("Could not start reading a chat: " + r.status);
}

/** Chats the AI has not read yet, for example because an earlier try failed. */
export async function overdue() {
  const now = Date.now();
  return (await q(`SELECT psid FROM conversations WHERE last_in > read_ts AND last_in < $1 AND tries < $2 AND tried_at < $3 ORDER BY last_in LIMIT 5`,
    [now - 120_000, MAX_TRIES, now - 180_000])).rows.map((r) => r.psid as string);
}

async function customerName(psid: string) {
  const token = env("PAGE_ACCESS_TOKEN");
  if (!token) return "";
  try {
    const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(psid)}?fields=first_name,last_name`, { headers: { authorization: "Bearer " + token }, signal: AbortSignal.timeout(5000) });
    const p: any = r.ok ? await r.json() : {};
    return [p.first_name, p.last_name].filter((x) => typeof x === "string").join(" ").slice(0, 80);
  } catch { return ""; }
}

/** Reads a chat, and again if the customer wrote more while the AI was busy. */
export async function read(psid: string) {
  for (let i = 0; i < 3 && (await readOnce(psid)); i++);
}
async function readOnce(psid: string) {
  const c = (await q("SELECT * FROM conversations WHERE psid = $1", [psid])).rows[0];
  if (!c || c.last_in <= c.read_ts || c.tries >= MAX_TRIES) return;
  // Only one reader at a time. A try that never finished may be repeated after three minutes.
  const mine = await q("UPDATE conversations SET tries = tries + 1, tried_at = $2 WHERE psid = $1 AND tries = $3 AND (tries = 0 OR tried_at < $4)", [psid, Date.now(), c.tries, Date.now() - 180_000]);
  if (!mine.rowCount) return;
  await q("DELETE FROM messages WHERE ts < $1", [Date.now() - KEEP_DAYS * 864e5]);
  const msgs = (await q("SELECT ts, from_shop, body FROM messages WHERE psid = $1 AND ts > $2 ORDER BY ts DESC LIMIT 60", [psid, Date.now() - 3 * 864e5])).rows.reverse();
  const upto = Math.max(c.last_in, ...msgs.map((m) => m.ts)), { tz = "UTC" } = await setting<{ tz: string }>("shop");
  const time = (t: number) => new Date(t).toLocaleString("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const before = await openFor(psid);
  const [{ data: a, ...u }, name, { mode }] = await Promise.all([
    understand({
      now: time(Date.now()),
      confirmed: before && { no: before.no, status: before.status, type: before.type, meal: before.meal, address: before.address, phone: before.phone, fee: before.fee, items: before.items.map((i: any) => ({ id: i.id, name: i.name, qty: i.qty })) },
      chat: msgs.map((m) => ({ from: m.from_shop ? "shop" : "customer", at: time(m.ts), new: m.ts > c.handled_ts, text: m.body })),
    }),
    c.name || customerName(psid), replySettings(),
  ]);
  // When the bot has told the customer that a person will reply, the owner has to see the chat.
  if (mode === "auto" && a.kind === "none" && u.asks.length && (u.unset || u.asks.includes("other"))) a.kind = "look";
  const done = await tx(async (run) => {
    const now = (await run("SELECT handled_ts FROM conversations WHERE psid = $1 FOR UPDATE", [psid])).rows[0];
    if (!now) return false;
    // tries goes back to 0 so that a message that came in meanwhile gets its own reading.
    await run("UPDATE conversations SET read_ts = GREATEST(read_ts, $2), tries = 0, name = CASE WHEN name = '' THEN $3 ELSE name END WHERE psid = $1", [psid, upto, name]);
    if (now.handled_ts !== c.handled_ts) { await run("UPDATE conversations SET read_ts = $2 WHERE psid = $1 AND last_in > $2", [psid, now.handled_ts]); return false; }
    const open = (await run("SELECT id FROM found WHERE psid = $1 AND state = 'check' FOR UPDATE", [psid])).rows[0];
    if (open && a.kind === "none") {
      // Never drop something the owner has not seen yet.
      await run(`UPDATE found SET ver = ver + 1, upto = $2, data = jsonb_set(data, '{unclear}', (data->'unclear') || $3::jsonb) WHERE id = $1`, [open.id, upto, JSON.stringify(["The customer wrote more. Read the chat before you save."])]);
    } else if (open) {
      await run("UPDATE found SET kind = $2, data = $3, ver = ver + 1, upto = $4, order_id = $5 WHERE id = $1", [open.id, a.kind, JSON.stringify(a), upto, before?.id ?? null]);
    } else if (a.kind !== "none") {
      await run("INSERT INTO found (id, psid, kind, data, upto, order_id, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)", [randomUUID(), psid, a.kind, JSON.stringify(a), upto, before?.id ?? null, Date.now()]);
    }
    return true;
  });
  if (done) await answer(psid, u.reply, upto);
  return true;
}

export async function toCheck() {
  return (await q(`SELECT f.id, f.psid, f.kind, f.data, f.ver, f.order_id AS "orderId", c.name, c.last_in AS "lastIn",
      (SELECT COALESCE(json_agg(json_build_object('shop', m.from_shop, 'text', m.body, 'ts', m.ts) ORDER BY m.ts), '[]')
       FROM (SELECT * FROM messages WHERE psid = f.psid AND ts > c.handled_ts ORDER BY ts DESC LIMIT 12) m) AS lines
    FROM found f JOIN conversations c USING (psid) WHERE f.state = 'check' ORDER BY f.created_at`)).rows;
}
export async function chatList() {
  return (await q(`SELECT c.psid, c.name, c.last_ts AS ts, c.last_in > c.read_ts AS unread, c.tries >= $1 AS stuck,
      (SELECT body FROM messages m WHERE m.psid = c.psid ORDER BY ts DESC LIMIT 1) AS last,
      EXISTS (SELECT 1 FROM found f WHERE f.psid = c.psid AND f.state = 'check') AS waiting,
      (SELECT COUNT(*)::int FROM orders o WHERE o.psid = c.psid) AS orders
    FROM conversations c ORDER BY c.last_ts DESC LIMIT 100`, [MAX_TRIES])).rows;
}
export async function chat(psid: string) {
  return (await q("SELECT from_shop AS shop, body AS text, ts FROM (SELECT * FROM messages WHERE psid = $1 ORDER BY ts DESC LIMIT 200) m ORDER BY ts", [psid])).rows;
}
