import type { Config } from "@netlify/functions";
import { innerSign, same } from "../lib/auth.mts";
import { env, q } from "../lib/db.mts";
import { read } from "../lib/chats.mts";

// People often send an order in several short messages, so wait for a pause and read them together.
export default async (req: Request) => {
  const raw = await req.text();
  if (!same(req.headers.get("x-inner") || "", await innerSign(raw))) return;
  const { psid, wait, at } = JSON.parse(raw);
  if (Date.now() - at > 15 * 60_000) return;
  if (wait) {
    const last = async () => (await q("SELECT last_in FROM conversations WHERE psid = $1", [psid])).rows[0]?.last_in;
    const before = await last();
    await new Promise((r) => setTimeout(r, Number(env("CHAT_PAUSE_MS")) || 25_000));
    if ((await last()) !== before) return; // a newer message has its own reader
  }
  try { await read(psid); } catch (e) { console.error("Reading a chat failed:", e instanceof Error ? e.message : e); }
};

export const config: Config = { background: true, path: "/api/read-chat" };
