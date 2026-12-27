import assert from "node:assert/strict";
import { start } from "./harness.mjs";

const t = await start(), day = "2026-05-04";
const steps = [];
const test = (name, fn) => steps.push([name, fn]);
const state = async () => (await t.api("state?today=" + day)).body;
const order = (o = {}) => ({ id: "order-" + Math.random().toString(36).slice(2, 12), day, type: "stand", items: [{ id: "roll", name: "Chicken roll", price: 120, qty: 1 }], ...o });

test("nothing is readable without signing in", async () => {
  for (const p of ["state", "orders?from=2026-01-01&to=2026-12-31", "chats", "setup"]) assert.equal((await t.api(p)).code, 401, p);
  assert.equal((await t.api("orders", "POST", order())).code, 401);
  assert.equal((await t.api("state", "GET", null, { cookie: `session=${Date.now() + 1e9}.${"0".repeat(64)}` })).code, 401);
  assert.equal((await t.api("login", "POST", { password: "wrong" })).code, 401);
  assert.equal((await t.api("login", "POST", { password: "correct horse battery", tz: "Asia/Dhaka" })).code, 200);
  assert.equal((await t.api("state")).code, 200);
});
test("Facebook connects only with the right token and signature", async () => {
  const { verify } = (await t.api("setup")).body, ask = (v) => fetch(`${t.url}/api/facebook?hub.mode=subscribe&hub.verify_token=${v}&hub.challenge=42`);
  assert.equal(await (await ask(verify)).text(), "42");
  assert.equal((await ask("nope")).status, 403);
  assert.equal((await t.facebook({ text: "hi" }, { secret: "forged" })).status, 401);
  assert.equal((await t.sql("SELECT * FROM messages")).length, 0);
});
test("menu", async () => {
  for (const [id, name, price] of [["roll", "Chicken roll", 120], ["egg", "Egg roll", 80], ["tea", "Tea", 20]]) await t.api("menu", "POST", { id, name, price });
  assert.equal((await t.api("menu", "POST", { name: "Free", price: 0 })).code, 400);
  assert.equal((await state()).menu.length, 3);
});
test("several quick messages become one order to check, with menu prices", async () => {
  t.ai.push({ items: [{ menu_id: "roll", qty: 2 }, { menu_id: "tea", qty: 1 }, { menu_id: "made-up", qty: 9 }], type: "delivery", address: "House 12, Road 5", phone: "01700555012", due: "19:00", not_on_menu: ["pizza"], summary: "Wants two rolls and a tea." });
  await t.facebook({ text: "2 chicken roll", mid: "a1" });
  await t.facebook({ text: "2 chicken roll", mid: "a1" }); // Facebook sends it again
  await t.facebook({ text: "ar 1 cha, House 12 Road 5, 7 tay", mid: "a2" });
  await t.settle();
  assert.equal(t.aiCalls.length, 1);
  const sent = JSON.parse(t.aiCalls[0].messages[0].content);
  assert.deepEqual(sent.chat.map((c) => [c.from, c.new, c.text]), [["customer", true, "2 chicken roll"], ["customer", true, "ar 1 cha, House 12 Road 5, 7 tay"]]);
  assert.equal(t.aiCalls[0].output_config.format.type, "json_schema");
  const [f] = (await state()).check;
  assert.deepEqual(f.data.items, [{ id: "roll", name: "Chicken roll", price: 120, qty: 2 }, { id: "tea", name: "Tea", price: 20, qty: 1 }]);
  assert.deepEqual(f.data.missing, ["pizza"]);
  assert.equal((await state()).orders.length, 0, "nothing is saved before the owner checks it");
});
test("saving is refused if the customer wrote more, then works", async () => {
  const [old] = (await state()).check;
  t.ai.push({ items: [{ menu_id: "roll", qty: 3 }], type: "delivery", address: "House 12, Road 5" });
  await t.facebook({ text: "make it 3 rolls, no tea" }); await t.settle();
  const [f] = (await state()).check;
  assert.equal(f.id, old.id); assert.equal(f.data.items[0].qty, 3); assert.equal(f.lines.length, 3);
  const o = order({ id: "chat-order-1", type: "delivery", fee: 50, items: f.data.items, chat: { id: f.id, ver: old.ver } });
  assert.equal((await t.api("orders", "POST", o)).code, 409);
  assert.equal((await state()).orders.length, 0);
  o.chat.ver = f.ver;
  const a = await t.api("orders", "POST", o), b = await t.api("orders", "POST", o);
  assert.equal(a.code, 200); assert.equal(a.body.total, 410); assert.equal(a.body.no, 1); assert.equal(b.body.no, 1, "a repeated tap makes no second order");
  assert.equal((await state()).check.length, 0); assert.equal((await state()).orders.length, 1);
});
test("later messages can change or cancel the confirmed order", async () => {
  t.ai.push({ kind: "change", items: [{ menu_id: "roll", qty: 4 }], type: "delivery" });
  await t.facebook([{ text: "Confirmed, 410", shop: true }, { text: "one more roll please" }]); await t.settle();
  const said = JSON.parse(t.aiCalls.at(-1).messages[0].content);
  assert.equal(said.confirmed_order.no, 1);
  assert.deepEqual(said.chat.map((c) => c.new), [false, false, false, true, true]); assert.equal(said.chat[3].from, "shop");
  let [f] = (await state()).check; assert.equal(f.kind, "change"); assert.equal(f.orderId, "chat-order-1");
  let r = await t.api("orders/chat-order-1", "PATCH", { type: "delivery", fee: 50, address: "House 12, Road 5", items: f.data.items, chat: { id: f.id, ver: f.ver } });
  assert.equal(r.body.total, 530); assert.equal(r.body.no, 1);
  t.ai.push({ kind: "cancel" }); await t.facebook({ text: "sorry cancel" }); await t.settle();
  [f] = (await state()).check; assert.equal(f.kind, "cancel");
  r = await t.api("orders/chat-order-1", "PATCH", { status: "cancelled", chat: { id: f.id, ver: f.ver } });
  assert.equal(r.body.open, false); assert.equal(r.body.owed, false); assert.equal(r.body.total, 530);
});
test("small talk makes nothing to check, but never removes something waiting", async () => {
  t.ai.push({ kind: "none" }); await t.facebook({ from: "222", text: "are you open?" }); await t.settle();
  assert.equal((await state()).check.length, 0);
  t.ai.push({ items: [{ menu_id: "tea", qty: 1 }] }); await t.facebook({ from: "222", text: "1 tea" }); await t.settle();
  t.ai.push({ kind: "none" }); await t.facebook({ from: "222", text: "thanks" }); await t.settle();
  const [f] = (await state()).check; assert.equal(f.data.items.length, 1); assert.match(f.data.unclear.at(-1), /wrote more/);
  assert.equal((await t.api("ignore", "POST", { id: f.id, ver: f.ver })).code, 200); assert.equal((await state()).check.length, 0);
});
test("the shop's own messages and stickers do not use the AI, voice messages do", async () => {
  const n = t.aiCalls.length;
  await t.facebook([{ from: "333", text: "Hello!", shop: true }, { from: "333", attachments: [{ type: "image", payload: { sticker_id: 1 } }] }]); await t.settle();
  assert.equal(t.aiCalls.length, n);
  t.ai.push({ kind: "look", summary: "Sent a voice message." });
  await t.facebook({ from: "333", attachments: [{ type: "audio", payload: { url: "x" } }] }); await t.settle();
  assert.equal(JSON.parse(t.aiCalls.at(-1).messages[0].content).chat.at(-1).text, "[voice message]");
  assert.equal((await state()).check[0].kind, "look");
});
test("a failed or blocked reading is tried again when the dashboard is open", async () => {
  for (const bad of [{ fail: true }, { stop: "refusal" }]) {
    t.ai.push(bad); await t.facebook({ from: "444", text: "2 egg rolls" }); await t.settle();
    assert.equal((await state()).check.filter((c) => c.psid === "444").length, 0);
    t.ai.push({ items: [{ menu_id: "egg", qty: 2 }] });
    await t.sql("UPDATE conversations SET tried_at = tried_at - 200000, last_in = last_in - 150000 WHERE psid = '444'");
    await t.sql("UPDATE messages SET ts = ts - 150000 WHERE psid = '444'");
    await state(); await t.settle();
    const f = (await state()).check.find((c) => c.psid === "444"); assert.equal(f.data.items[0].qty, 2);
    await t.api("ignore", "POST", { id: f.id, ver: f.ver });
  }
});
test("a message that arrives while the AI is busy is read too", async () => {
  t.ai.push(async () => { await t.facebook({ from: "555", text: "and a tea", ts: Date.now() + 50 }); await new Promise((r) => setTimeout(r, 400)); return { items: [{ menu_id: "roll", qty: 1 }] }; }, { items: [{ menu_id: "roll", qty: 1 }, { menu_id: "tea", qty: 1 }] });
  await t.facebook({ from: "555", text: "1 roll" }); await t.settle();
  const mine = (await state()).check.filter((c) => c.psid === "555"); assert.equal(mine.length, 1); assert.equal(mine[0].data.items.length, 2);
});
test("order numbers stay unique when two phones save together, and bad orders are refused", async () => {
  const r = await Promise.all(Array.from({ length: 6 }, () => t.api("orders", "POST", order({ day: "2026-05-05" }))));
  assert.deepEqual(r.map((x) => x.body.no).sort(), [1, 2, 3, 4, 5, 6]);
  for (const bad of [{ items: [] }, { day: "today" }, { items: [{ name: "x", qty: -2, price: 5 }] }]) assert.equal((await t.api("orders", "POST", order(bad))).code, 400);
  const id = r[0].body.id; await t.api("orders/" + id, "PATCH", { paid: true, pay: "cash" });
  const done = (await t.api("orders/" + id, "PATCH", { status: "done" })).body; assert.equal(done.paid, true); assert.equal(done.owed, false);
});
test("orders reach the Google Sheet once each, and failures are sent later", async () => {
  assert.equal((await t.api("setup", "PATCH", { sheetUrl: "https://evil.example/exec" })).code, 400);
  t.fakeSheet((await t.api("setup")).body.script);
  assert.equal(JSON.parse(t.sheet.post(JSON.stringify({ secret: "wrong", orders: [] }))).ok, false);
  const r = await t.api("setup", "PATCH", { sheetUrl: "https://script.google.com/macros/s/abc/exec" }); assert.equal(r.code, 200, JSON.stringify(r.body));
  const rows = () => t.sheet.tabs.Orders.slice(1), count = rows().length; assert.equal(count, 7); assert.equal(t.sheet.tabs.formulas.length, 2);
  const o = order({ id: "sheet-order", phone: "+8801700555013", note: "=IMPORTXML(1)", meal: "Lunch", items: [{ id: "roll", name: "Chicken roll", price: 120, qty: 2 }, { id: "tea", name: "Tea", price: 20, qty: 3 }] });
  await t.api("orders", "POST", o); await t.settle(); assert.equal(rows().length, count + 1);
  const row = () => rows().find((x) => x.at(-1) === "sheet-order"), its = () => t.sheet.tabs.Items.filter((x) => x.at(-1) === "sheet-order");
  assert.equal(row()[17], "Lunch"); assert.equal(t.sheet.tabs.Orders[0][17], "Meal"); assert.equal(row()[7], 5); assert.equal(row()[9], 300); assert.equal(its().length, 2);
  t.sheetDown = true; await t.api("orders/sheet-order", "PATCH", { status: "cooking" }); await t.settle(); assert.equal(row()[5], "New");
  t.sheetDown = false; await t.sql("UPDATE orders SET updated_at = updated_at - 100000 WHERE id = 'sheet-order'"); await state(); await t.settle();
  assert.equal(row()[5], "Cooking"); assert.equal(rows().length, count + 1); assert.equal(its().length, 2);
});
test("deleting a chat removes its messages and keeps the order", async () => {
  assert.equal((await t.api("chats/111", "DELETE")).code, 200);
  assert.equal((await t.sql("SELECT * FROM messages WHERE psid = '111'")).length, 0); assert.equal((await t.sql("SELECT * FROM orders WHERE id = 'chat-order-1'")).length, 1);
});
test("the summary sends totals to the AI, never customer details", async () => {
  t.ai.push("A good day."); assert.equal((await t.api("summary", "POST", { day: "2026-05-05" })).body.text, "A good day.");
  assert(!/House 12|01700/.test(JSON.stringify(t.aiCalls.at(-1))));
});

test("with a DeepSeek key, DeepSeek reads the chats and its answers are checked", async () => {
  assert.match((await t.api("setup")).body.ai, /^Claude/);
  Object.assign(process.env, { DEEPSEEK_API_KEY: "deep-key", AI_MODEL: "claude-haiku-5-5" });
  try {
    assert.equal((await t.api("setup")).body.ai, "DeepSeek (deepseek-flash)", "a Claude model name is not sent to DeepSeek");
    const claude = t.aiCalls.length, good = JSON.stringify({ kind: "order", items: [{ menu_id: "egg", qty: "2" }, { menu_id: "nope", qty: 1 }], name: null, summary: "Two egg rolls." });
    for (const first of [{ say: "   " }, { say: "not json" }, { say: '{"kind":"maybe"}' }, { say: good, why: "length" }, { status: 503 }]) {
      t.deep.push(first, { say: good });
      const r = await t.api("read", "POST", { text: "2 egg roll" });
      assert.equal(r.code, 200, JSON.stringify(first)); assert.deepEqual(r.body.items, [{ id: "egg", name: "Egg roll", price: 80, qty: 2 }]); assert.equal(r.body.name, "");
    }
    const { url, key, body } = t.deepCalls.at(-1);
    assert.equal(url, "https://api.deepseek.com/chat/completions"); assert.equal(key, "Bearer deep-key"); assert.equal(body.model, "deepseek-flash");
    assert.deepEqual(body.response_format, { type: "json_object" }); assert.match(body.messages[0].content, /JSON/);
    t.deep.push({ say: good }); await t.facebook({ from: "777", text: "2 egg rolls" }); await t.settle();
    assert.equal((await state()).check.find((c) => c.psid === "777").data.items[0].qty, 2);
    t.deep.push({ say: "A fine day." }); assert.equal((await t.api("summary", "POST", { day: "2026-05-05" })).body.text, "A fine day.");
    t.deep.push({ status: 401 }, { status: 401 }); assert.equal((await t.api("read", "POST", { text: "2 egg roll" })).code, 500);
    assert.equal(t.aiCalls.length, claude, "Claude was not used");
  } finally { delete process.env.DEEPSEEK_API_KEY; delete process.env.AI_MODEL; }
});

let bad = 0;
const log = console.error; console.error = () => {};
for (const [name, fn] of steps) try { await fn(); console.log("ok   " + name); } catch (e) { bad++; console.log("FAIL " + name + "\n", e); }
console.error = log;
if (t.errors.length) { bad++; console.log("Unexpected errors", t.errors); }
console.log(bad ? `${bad} failed` : `all ${steps.length} passed`);
process.exitCode = bad ? 1 : 0;
await t.stop();
