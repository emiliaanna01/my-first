import type { Config, Context } from "@netlify/functions";
import { randomUUID } from "node:crypto";
import { signedIn } from "../lib/auth.mts";
import { env, q, saveSetting, secrets, setting } from "../lib/db.mts";
import * as orders from "../lib/orders.mts";
import { Bad, isDay, money } from "../lib/orders.mts";
import * as chats from "../lib/chats.mts";
import { aiName, daySummary } from "../lib/ai.mts";
import { understand } from "../lib/intake.mts";
import { mapLink, price, shopPoint, type Delivery } from "../lib/places.mts";
import { drop, release, replySettings, tell, waiting } from "../lib/send.mts";
import { clock, plan, savePlan } from "../lib/today.mts";
import { isSheetUrl, sendToSheet, sheetScript } from "../lib/sheet.mts";

const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function deliverySetup() {
  const d = await setting<Delivery>("delivery");
  return { map: typeof d.lat === "number" ? mapLink(d as Delivery) : "", bands: d.bands ?? [], lookup: !!env("GOOGLE_MAPS_KEY") };
}

async function route(req: Request, url: URL, context: Context): Promise<unknown> {
  const [what = "", id = ""] = url.pathname.replace(/^\/api\//, "").split("/").map(decodeURIComponent), m = req.method;
  const at = `${m} ${what}`, get = (k: string) => url.searchParams.get(k) || "";
  const body: any = m === "GET" || m === "DELETE" ? {} : await req.json().catch(() => ({}));
  const toSheet = () => context.waitUntil(sendToSheet().catch((e) => console.error(text(e))));

  const inform = (what: Parameters<typeof tell>[0], o: any) => context.waitUntil(tell(what, o).catch((e) => console.error(text(e))));

  switch (at) {
    case "GET state": {
      const days = [get("today"), get("day")].filter(isDay);
      const [menu, shop, list, check, late, due, fb, sheet, now, replies] = await Promise.all([orders.menu(), setting("shop"), orders.current(days), chats.toCheck(), chats.overdue(),
        q("SELECT 1 FROM orders WHERE sheet_due AND updated_at < $1 LIMIT 1", [Date.now() - 60_000]), setting<{ last: number }>("facebook"), setting<{ url: string }>("sheet"), clock(), waiting()]);
      if (late.length) context.waitUntil(Promise.allSettled(late.map((p) => chats.startReading(url.origin, p, false))));
      if (due.rowCount && sheet.url) toSheet();
      return { menu, shop, orders: list, check, replies, canSend: !!env("PAGE_ACCESS_TOKEN"), plan: await plan(now.day), facebook: fb.last || 0 };
    }
    case "GET orders": {
      if (!isDay(get("from")) || !isDay(get("to"))) throw new Bad("Pick a period.");
      return orders.between(get("from"), get("to"));
    }
    case "POST orders": { const { order, fresh } = await orders.create(body); toSheet(); if (fresh && order.psid) inform("saved", order); return order; }
    case "PATCH orders": { const o = await orders.change(id, body); toSheet(); if (body.chat) inform(o.status === "cancelled" ? "cancelled" : "changed", o); return o; }

    case "POST menu": case "PATCH menu": {
      const name = str(body.name, 60), price = money(body.price), cat = str(body.cat, 40);
      if (m === "POST") {
        if (!name || !price) throw new Bad("Add a name and a price.");
        await q("INSERT INTO menu (id, name, price, cat, available, pos, options) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING", [str(body.id, 60) || randomUUID(), name, price, cat, body.on !== false, Number(body.pos) || Date.now(), JSON.stringify(orders.options(body.options))]);
      } else if (typeof body.on === "boolean") await q("UPDATE menu SET available = $2 WHERE id = $1", [id, body.on]);
      else {
        if (!name || !price) throw new Bad("Add a name and a price.");
        await q("UPDATE menu SET name = $2, price = $3, cat = $4, options = $5 WHERE id = $1", [id, name, price, cat, JSON.stringify(orders.options(body.options))]);
      }
      return orders.menu();
    }
    case "DELETE menu": await q("DELETE FROM menu WHERE id = $1", [id]); return orders.menu();
    case "PATCH shop": await saveSetting("shop", { name: str(body.name, 40), cur: str(body.cur, 5), fee: money(body.fee) }); return setting("shop");

    case "GET chats": return id ? chats.chat(id) : chats.chatList();
    case "DELETE chats": await q("DELETE FROM conversations WHERE psid = $1", [id]); return { ok: true };
    case "POST ignore": await drop(await orders.ignore(str(body.id, 60), Number(body.ver))); return { ok: true };

    case "PUT today": return savePlan((await clock()).day, body);
    case "POST send": await release(str(body.psid, 40), Number(body.at), str(body.text, 8000)); return { ok: true };
    case "POST skip": await drop(str(body.psid, 40)); return { ok: true };
    case "PATCH replies": await saveSetting("replies", { mode: ["off", "auto"].includes(body.mode) ? body.mode : "ask", lang: ["en", "bn"].includes(body.lang) ? body.lang : "auto" }); return replySettings();
    case "POST distance": return price([str(body.address, 500)], str(body.address, 300));
    case "PATCH delivery": {
      const bands = (Array.isArray(body.bands) ? body.bands : []).slice(0, 10).map((b: any) => ({ km: money(b?.km), fee: money(b?.fee) })).filter((b: any) => b.km).sort((a: any, b: any) => a.km - b.km);
      const place = str(body.place, 500), found = place ? await shopPoint(place).catch(() => null) : null;
      if (place && !found) throw new Bad("That place wasn't found. Paste the link you get from Share in Google Maps.");
      await saveSetting("delivery", { bands, ...(found ? found.point : {}) });
      return deliverySetup();
    }

    case "POST read": {
      const said = str(body.text, 4000);
      if (!said) throw new Bad("Paste a message first.");
      const { tz = "UTC" } = await setting<{ tz: string }>("shop"), now = new Date().toLocaleString("en-GB", { timeZone: tz, dateStyle: "full", timeStyle: "short" });
      const { data, reply } = await understand({ now, confirmed: null, chat: [{ from: "customer", at: now, new: true, text: said }] });
      return { ...data, reply };
    }
    case "POST summary": {
      if (!isDay(body.day)) throw new Bad("Pick a day.");
      const from = new Date(Date.parse(body.day) - 13 * 864e5).toISOString().slice(0, 10), by = new Map<string, any>();
      for (const o of await orders.between(from, body.day)) {
        if (o.status === "cancelled") continue;
        const d = by.get(o.day) ?? { day: o.day, weekday: new Date(o.day).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" }), orders: 0, delivery: 0, from_facebook: 0, sales: 0, unpaid: 0, sold: {} };
        d.orders++; d.sales += o.total; if (o.type === "delivery") d.delivery++; if (o.psid) d.from_facebook++; if (!o.paid) d.unpaid += o.total;
        for (const i of o.items) d.sold[i.name] = (d.sold[i.name] ?? 0) + i.qty;
        by.set(o.day, d);
      }
      if (!by.size) return { text: "There are no orders to summarise yet." };
      return { text: await daySummary(body.day, (await setting<{ cur: string }>("shop")).cur || "", [...by.values()]) };
    }

    case "GET setup": {
      const s = await secrets();
      return { ai: aiName(), replies: await replySettings(), canSend: !!env("PAGE_ACCESS_TOKEN"), delivery: await deliverySetup(), webhook: url.origin + "/api/facebook", verify: s.verify, privacy: url.origin + "/privacy.html", hasSecret: !!env("META_APP_SECRET"), facebook: (await setting<{ last: number }>("facebook")).last || 0,
        sheetUrl: (await setting<{ url: string }>("sheet")).url || "", script: sheetScript(s.sheet) };
    }
    case "PATCH setup": {
      const u = str(body.sheetUrl, 300);
      if (u && !isSheetUrl(u)) throw new Bad("That should start with https://script.google.com/macros/s/ and end with /exec.");
      await saveSetting("sheet", { url: u });
      if (!u) return { sent: 0 };
      await q("UPDATE orders SET sheet_due = TRUE");
      return sendToSheet().catch((e) => { throw new Bad(text(e) + " Check that you deployed it as a web app that anyone can open.", 502); });
    }
  }
  throw new Bad("Not found", 404);
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url), head = { "cache-control": "no-store" };
  try {
    if (req.method !== "GET" && !(req.headers.get("content-type") || "").startsWith("application/json")) throw new Bad("Send JSON.", 415);
    if (!(await signedIn(req))) throw new Bad("Sign in first.", 401);
    if (url.pathname === "/api/logout") return Response.json({ ok: true }, { headers: { ...head, "set-cookie": "session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" } });
    return Response.json(await route(req, url, context), { headers: head });
  } catch (e) {
    if (e instanceof Bad) return Response.json({ error: e.message }, { status: e.code, headers: head });
    console.error(url.pathname, text(e));
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500, headers: head });
  }
};

export const config: Config = {
  path: ["/api/state", "/api/orders", "/api/orders/:id", "/api/menu", "/api/menu/:id", "/api/shop", "/api/chats", "/api/chats/:id", "/api/ignore", "/api/today", "/api/send", "/api/skip", "/api/replies", "/api/distance", "/api/delivery", "/api/read", "/api/summary", "/api/setup", "/api/logout"],
};
