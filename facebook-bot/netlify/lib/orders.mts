import { q, tx, type Query } from "./db.mts";

const STATUS = ["new", "cooking", "ready", "out", "done", "cancelled"];
const PAY = ["cash", "mobile", "card"];
export class Bad extends Error { constructor(message: string, public code = 400) { super(message); } }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const money = (v: unknown) => { const n = Number(v); return n > 0 && n < 1e9 ? Math.round(n * 100) / 100 : 0; };
export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);

export function clean(b: any) {
  const items = (Array.isArray(b?.items) ? b.items : []).slice(0, 100)
    .map((i: any) => ({ id: text(i?.id, 320), name: text(i?.name, 340), price: money(i?.price), qty: Math.floor(Number(i?.qty)) }))
    .filter((i: any) => i.name && i.qty > 0 && i.qty <= 1000);
  if (!items.length) throw new Bad("Add at least one item.");
  const type = b.type === "delivery" ? "delivery" : "stand", fee = type === "delivery" ? money(b.fee) : 0;
  return {
    type, items, fee, total: money(items.reduce((a: number, i: any) => a + i.price * i.qty, fee)),
    name: text(b.name, 80), phone: text(b.phone, 30), address: type === "delivery" ? text(b.address, 300) : "",
    due: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.due) ? b.due : "", note: text(b.note, 300), meal: text(b.meal, 30), pay: PAY.includes(b.pay) ? b.pay : "",
  };
}

const COLS = "id, day, no, status, paid, data, psid, at, updated_at";
const shape = (r: any) => ({
  ...r.data, id: r.id, day: r.day, no: r.no, status: r.status, paid: r.paid, psid: r.psid || "", at: r.at, updatedAt: r.updated_at,
  open: r.status !== "done" && r.status !== "cancelled", owed: !r.paid && r.status !== "cancelled",
});

/** Marks what the AI found as dealt with. Fails if the customer wrote more after the owner opened it. */
async function settle(run: Query, chat: any, orderId: string | null) {
  const f = (await run("SELECT * FROM found WHERE id = $1 FOR UPDATE", [text(chat.id, 60)])).rows[0];
  if (!f) throw new Bad("That chat was removed.", 404);
  if (f.state !== "check") throw new Bad("Someone already dealt with that chat.", 409);
  if (f.ver !== chat.ver) throw new Bad("The customer wrote more. Look at the chat again.", 409);
  await run("UPDATE found SET state = $2, order_id = COALESCE($3, order_id) WHERE id = $1", [f.id, orderId ? "saved" : "ignored", orderId]);
  await run("UPDATE conversations SET handled_ts = GREATEST(handled_ts, $2) WHERE psid = $1", [f.psid, f.upto]);
  return f.psid as string;
}
export const ignore = (id: string, ver: number) => tx((run) => settle(run, { id, ver }, null));

export async function create(b: any) {
  const data = clean(b), id = text(b.id, 60), day = b.day, now = Date.now();
  if (!/^[\w-]{8,60}$/.test(id) || !isDay(day)) throw new Bad("This order is missing its date.");
  return tx(async (run) => {
    await run("SELECT pg_advisory_xact_lock(hashtext($1))", ["orders " + day]);
    const again = (await run(`SELECT ${COLS} FROM orders WHERE id = $1`, [id])).rows[0];
    if (again) return { order: shape(again), fresh: false }; // the phone sent it twice
    const psid = b.chat ? await settle(run, b.chat, id) : null;
    const r = await run(
      `INSERT INTO orders (id, day, no, status, paid, data, psid, at, updated_at)
       VALUES ($1, $2, (SELECT COALESCE(MAX(no), 0) + 1 FROM orders WHERE day = $2), 'new', $3, $4, $5, $6, $6) RETURNING ${COLS}`,
      [id, day, !!data.pay, JSON.stringify(data), psid, now]);
    return { order: shape(r.rows[0]), fresh: true };
  });
}

export async function change(id: string, b: any) {
  return tx(async (run) => {
    const o = (await run(`SELECT ${COLS} FROM orders WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!o) throw new Bad("That order no longer exists.", 404);
    const data = b.items ? clean(b) : { ...o.data, ...(b.pay === undefined ? {} : { pay: PAY.includes(b.pay) ? b.pay : "" }) };
    const paid = typeof b.paid === "boolean" ? b.paid : o.paid;
    let status = STATUS.includes(b.status) ? b.status : o.status;
    if (status === "out" && data.type === "stand") status = "ready";
    if (b.chat) await settle(run, b.chat, id);
    const r = await run(
      `UPDATE orders SET status = $2, paid = $3, data = $4, updated_at = GREATEST($5, updated_at + 1), sheet_due = TRUE WHERE id = $1 RETURNING ${COLS}`,
      [id, status, paid, JSON.stringify(data), Date.now()]);
    return shape(r.rows[0]);
  });
}

export async function current(days: string[]) {
  return (await q(`SELECT ${COLS} FROM orders WHERE day = ANY($1) OR status NOT IN ('done', 'cancelled') OR (NOT paid AND status <> 'cancelled') ORDER BY at`, [days])).rows.map(shape);
}
export async function between(from: string, to: string) {
  return (await q(`SELECT ${COLS} FROM orders WHERE day BETWEEN $1 AND $2 ORDER BY at LIMIT 20000`, [from, to])).rows.map(shape);
}
export async function openFor(psid: string) {
  const r = (await q(`SELECT ${COLS} FROM orders WHERE psid = $1 AND status NOT IN ('done', 'cancelled') ORDER BY at DESC LIMIT 1`, [psid])).rows[0];
  return r ? shape(r) : null;
}
export async function menu() {
  return (await q(`SELECT id, name, price, cat, available AS "on", pos, options FROM menu ORDER BY pos`)).rows as { id: string; name: string; price: number; cat: string; on: boolean; pos: number; options: { name: string; price: number }[] }[];
}
export const options = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 8).map((o: any) => ({ name: text(o?.name, 30).replace(/\|/g, "/"), price: money(o?.price) })).filter((o) => o.name);
