import { env, q, setting } from "./db.mts";
import { Bad } from "./orders.mts";
import { show, words, type Lang } from "./intake.mts";

export const MARK = "order-bot"; // comes back from Facebook with our own messages
export type Mode = "off" | "ask" | "auto";
export const replySettings = async () => { const s = await setting<{ mode: Mode; lang: Lang }>("replies"); return { mode: s.mode ?? "ask", lang: s.lang ?? "auto" }; };

/** Facebook takes under 2,000 characters a message, so a long menu goes out in parts. */
export function parts(text: string, max = 1900) {
  const out: string[] = [];
  while (text.length > max) {
    let cut = text.lastIndexOf("\n", max);
    if (cut < max / 2) cut = max;
    out.push(text.slice(0, cut).trim()); text = text.slice(cut).trim();
  }
  return text ? [...out, text] : out;
}

async function send(psid: string, text: string, plain = text) {
  const token = env("PAGE_ACCESS_TOKEN");
  if (!token) throw new Bad("Add PAGE_ACCESS_TOKEN in Netlify first. Until then, copy the reply and send it in Messenger.", 503);
  const c = (await q("SELECT last_in FROM conversations WHERE psid = $1", [psid])).rows[0];
  if (!c) throw new Bad("That chat was removed.", 404);
  if (Date.now() - c.last_in > 24 * 36e5) throw new Bad("Facebook only allows replies within 24 hours of the customer's last message.", 409);
  for (const p of parts(text)) {
    const r = await fetch("https://graph.facebook.com/me/messages", {
      method: "POST", signal: AbortSignal.timeout(10_000), headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ recipient: { id: psid }, messaging_type: "RESPONSE", message: { text: p, metadata: MARK } }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.message_id) throw new Bad("Facebook didn't accept the reply" + (j.error?.code ? ` (error ${j.error.code}).` : "."), 502);
    const ts = Date.now();
    await q("INSERT INTO messages VALUES ($1, $2, $3, TRUE, $4, TRUE) ON CONFLICT (mid) DO UPDATE SET by_bot = TRUE", [j.message_id, psid, ts, p]);
    await q("UPDATE conversations SET last_ts = GREATEST(last_ts, $2) WHERE psid = $1", [psid, ts]);
  }
  await q("UPDATE conversations SET last_reply = $2, last_reply_at = $3 WHERE psid = $1", [psid, plain, Date.now()]);
}

const wait = (psid: string, text: string, error = "") =>
  q("INSERT INTO replies SELECT psid, $2, $3, $4 FROM conversations WHERE psid = $1 ON CONFLICT (psid) DO UPDATE SET body = EXCLUDED.body, at = EXCLUDED.at, error = EXCLUDED.error", [psid, text, Date.now(), error]);
export const drop = (psid: string) => q("DELETE FROM replies WHERE psid = $1", [psid]);

/** Sends a prepared reply by itself, or keeps it for the owner, depending on the setting. */
export async function answer(psid: string, text: string, upto = 0) {
  const { mode } = await replySettings();
  await drop(psid);
  if (!text || mode === "off") return;
  const c = (await q(`SELECT last_in, last_reply, last_reply_at,
      (SELECT COUNT(*)::int FROM messages m WHERE m.psid = c.psid AND by_bot AND ts > $2) AS sent,
      EXISTS (SELECT 1 FROM messages m WHERE m.psid = c.psid AND from_shop AND NOT by_bot AND ts > $3) AS person
    FROM conversations c WHERE psid = $1`, [psid, Date.now() - 864e5, Date.now() - 36e5])).rows[0];
  if (!c || (upto && c.last_in > upto)) return; // they wrote more, and that gets its own answer
  if (c.last_reply === text && Date.now() - c.last_reply_at < 600_000) return;
  // Stay out of the way when a person from the shop is already talking to the customer.
  if (mode === "ask" || c.person || c.sent >= 30) return void (await wait(psid, text));
  const shop = await setting<{ name: string }>("shop"), { lang } = await replySettings();
  try { await send(psid, (c.sent ? "" : words(lang, text).auto(shop.name || "") + "\n\n") + text, text); }
  catch (e) { await wait(psid, text, e instanceof Error ? e.message : "It wasn't sent."); }
}

/** The owner pressed Send. Taking the reply out first means two taps can't send it twice. */
export async function release(psid: string, at: number, text: string) {
  const r = (await q("DELETE FROM replies WHERE psid = $1 AND at = $2 RETURNING body", [psid, at])).rows[0];
  if (!r) throw new Bad("This reply was already sent or has changed. Look at it again.", 409);
  try { await send(psid, text || r.body); } catch (e) { await wait(psid, text || r.body, e instanceof Error ? e.message : ""); throw e; }
}

export async function tell(what: "saved" | "changed" | "cancelled", o: { psid: string; no: number; total: number }) {
  if (!o.psid) return;
  const { lang } = await replySettings(), { cur } = await setting<{ cur: string }>("shop");
  const said = (await q("SELECT body FROM messages WHERE psid = $1 AND NOT from_shop ORDER BY ts DESC LIMIT 5", [o.psid])).rows.map((r) => r.body).join(" ");
  await answer(o.psid, words(lang, said)[what](o.no, show(cur, o.total)));
}

export async function waiting() {
  return (await q(`SELECT r.psid, r.body AS text, r.at, r.error, c.name, c.last_in AS "lastIn",
      (SELECT COALESCE(json_agg(json_build_object('shop', m.from_shop, 'text', m.body) ORDER BY m.ts), '[]') FROM (SELECT * FROM messages WHERE psid = r.psid ORDER BY ts DESC LIMIT 8) m) AS lines
    FROM replies r JOIN conversations c USING (psid) ORDER BY r.at`)).rows;
}
