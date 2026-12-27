import { q, secrets, setting } from "./db.mts";

const STATUS: Record<string, string> = { new: "New", cooking: "Cooking", ready: "Ready", out: "Out for delivery", done: "Done", cancelled: "Cancelled" };
const PAY: Record<string, string> = { cash: "Cash", mobile: "Mobile pay", card: "Card" };
export const isSheetUrl = (u: unknown): u is string => typeof u === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);

/** Sends every order that changed since the last time. Safe to repeat: the sheet replaces rows by order id. */
export async function sendToSheet() {
  const { url } = await setting<{ url: string }>("sheet");
  if (!isSheetUrl(url)) return { sent: 0 };
  const rows = (await q("SELECT id, day, no, status, paid, data, psid, at, updated_at FROM orders WHERE sheet_due ORDER BY updated_at LIMIT 200")).rows;
  const { tz } = await setting<{ tz: string }>("shop");
  const orders = rows.map((r) => ({
    id: r.id, items: r.data.items.map((i: any) => [i.name, i.qty, i.price]),
    row: [r.day, new Date(r.at).toLocaleTimeString("en-GB", { timeZone: tz || "UTC", hour: "2-digit", minute: "2-digit" }), r.no, r.psid ? "Facebook" : "Direct",
      r.data.type === "delivery" ? "Delivery" : "Pickup", STATUS[r.status], r.data.items.map((i: any) => `${i.qty} x ${i.name}`).join("; "), r.data.items.reduce((a: number, i: any) => a + i.qty, 0),
      r.data.fee, r.data.total, r.paid ? "Yes" : "No", r.paid ? PAY[r.data.pay] || "Cash" : "", r.data.name, r.data.phone, r.data.address, r.data.due, r.data.note, r.data.meal || ""],
  }));
  const res = await fetch(url, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ secret: (await secrets()).sheet, orders }), signal: AbortSignal.timeout(40_000) });
  const said = await res.text();
  let ok = false;
  try { ok = JSON.parse(said).ok === true; } catch {}
  if (!ok) throw new Error(`The sheet did not accept the orders (${res.status}).`);
  for (const r of rows) await q("UPDATE orders SET sheet_due = FALSE WHERE id = $1 AND updated_at = $2", [r.id, r.updated_at]);
  return { sent: rows.length };
}

/** The script the owner pastes into their own Google Sheet. */
export const sheetScript = (secret: string) => `// Paste this into Extensions > Apps Script in your Google Sheet. Keep it private.
const SECRET = ${JSON.stringify(secret)};
const HEAD = ['Date','Time','Order no','From','Type','Status','Items','Quantity','Delivery fee','Total','Paid','Payment','Name','Phone','Address','Needed by','Note','Meal','Order id'];
const ITEM_HEAD = ['Date','Order no','Item','Quantity','Price','Amount','Status','Order id'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.secret !== SECRET) return reply({ ok: false });
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const fresh = {};
    data.orders.forEach(o => fresh[o.id] = o);
    if (data.orders.length) {
      replace(tab(book, 'Orders', HEAD), HEAD.length, fresh, o => [o.row.concat(o.id)]);
      replace(tab(book, 'Items', ITEM_HEAD), ITEM_HEAD.length, fresh, o => o.items.map(i => [o.row[0], o.row[2], i[0], i[1], i[2], i[1] * i[2], o.row[5], o.id]));
    }
    totals(book);
    return reply({ ok: true });
  } finally { lock.releaseLock(); }
}
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function tab(book, name, head) {
  let s = book.getSheetByName(name);
  if (!s) { s = book.insertSheet(name); s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); s.setFrozenRows(1); }
  return s;
}
// Text that starts like a formula is stored as plain text.
function plain(v) { return typeof v === 'string' && /^[=+\\-@0-9']/.test(v) ? "'" + v : v; }
function replace(sheet, width, fresh, toRows) {
  const count = sheet.getLastRow() - 1, left = Object.assign({}, fresh), out = [];
  const old = count > 0 ? sheet.getRange(2, 1, count, width).getDisplayValues() : [];
  const raw = count > 0 ? sheet.getRange(2, 1, count, width).getValues() : [];
  old.forEach((r, i) => {
    const id = r[width - 1];
    if (!fresh[id]) out.push(raw[i]);
    else if (left[id]) { toRows(left[id]).forEach(x => out.push(x)); delete left[id]; }
  });
  Object.keys(left).forEach(id => toRows(left[id]).forEach(x => out.push(x)));
  if (count > out.length) sheet.getRange(2 + out.length, 1, count - out.length, width).clearContent();
  if (out.length) sheet.getRange(2, 1, out.length, width).setValues(out.map(r => r.map(plain)));
}
function totals(book) {
  if (book.getSheetByName('Totals')) return;
  const s = book.insertSheet('Totals');
  s.getRange('A1').setFormula('=QUERY(Orders!A:J,"select A, count(C), sum(H), sum(J) where A is not null and F <> \\'Cancelled\\' group by A order by A desc label A \\'Day\\', count(C) \\'Orders\\', sum(H) \\'Items sold\\', sum(J) \\'Sales\\'",1)');
  s.getRange('F1').setFormula('=QUERY(Items!A:G,"select C, sum(D), sum(F) where C is not null and G <> \\'Cancelled\\' group by C order by sum(D) desc label C \\'Item\\', sum(D) \\'Quantity\\', sum(F) \\'Sales\\'",1)');
}
`;
