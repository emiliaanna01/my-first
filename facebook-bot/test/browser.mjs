// Clicks through the dashboard in a real browser: node test/browser.mjs [folder for screenshots]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { start } from "./harness.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const t = await start(), shots = process.argv[2], errors = [];
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Dhaka" });
page.setDefaultTimeout(6000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && !/401|409|502|ERR_|fonts/.test(m.text()) && errors.push(m.text()));
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
const tab = (v) => page.click(`nav [data-v=${v}]`);
const reload = async () => { await page.reload(); await page.waitForSelector("body:not([data-gate])"); };
let step = "";
try {
  step = "sign in"; await page.goto(t.url); await page.waitForSelector("#login:not([hidden])"); await shot("1-login");
  await page.fill("#password", "wrong password"); await page.click("#login button"); await page.waitForFunction(() => document.querySelector("#loginmsg").textContent.includes("not right"));
  await page.fill("#password", "correct horse battery"); await page.click("#login button"); await page.waitForSelector("body:not([data-gate])");
  step = "menu"; await t.api("login", "POST", { password: "correct horse battery" });
  for (const [id, name, price] of [["roll", "Chicken roll", 120], ["egg", "Egg roll", 80], ["tea", "Tea", 20]]) await t.api("menu", "POST", { id, name, price });
  step = "facebook order"; t.ai.push({ items: [{ menu_id: "roll", qty: 2 }, { menu_id: "tea", qty: 1 }], type: "delivery", name: "Rina", phone: "01700555012", address: "House 12, Road 5", due: "19:00", not_on_menu: ["pizza"], unclear: ["No flat number given."], summary: "Wants two chicken rolls and a tea, delivered at 7 pm." });
  await t.facebook([{ text: "<img src=x onerror=alert(1)> 2 chicken roll" }, { text: "Hello, sure", shop: true }, { text: "1 cha, ar ekta pizza. House 12 Road 5, 7 tay" }]); await t.settle();
  await reload(); await page.waitForSelector("#check .found"); await page.click("#check summary"); await shot("2-check");
  assert.equal(await page.locator("#check img").count(), 0); assert.match(await page.textContent("#check"), /pizza/); assert.match(await page.textContent("#check"), /<img/);
  step = "review"; await page.click("[data-a=review]"); await page.waitForSelector("#fromchat:not([hidden])"); await shot("3-review");
  assert.equal(await page.inputValue("#phone"), "01700555012"); assert.equal(await page.inputValue("#due"), "19:00");
  await page.click("#save"); await page.waitForSelector("#board .ticket, #board article"); await shot("4-orders");
  assert.match(await page.textContent("#board"), /Facebook/); assert.equal(await page.locator("#check .found").count(), 0);
  const [o] = await t.sql("SELECT * FROM orders"); assert.equal(o.data.total, 260); assert.equal(o.psid, "111");
  step = "change"; t.ai.push({ kind: "change", items: [{ menu_id: "roll", qty: 3 }, { menu_id: "tea", qty: 1 }], type: "delivery", summary: "Wants one more roll." });
  await t.facebook({ text: "one more roll" }); await t.settle(); await reload(); await page.waitForSelector("#check .found");
  assert.match(await page.textContent("#check"), /Change to order 1/); await page.click("[data-a=review]"); await page.waitForSelector("#fromchat:not([hidden])");
  assert.equal(await page.inputValue("#phone"), "01700555012"); await page.click("#save"); await page.waitForFunction(() => /380/.test(document.querySelector("#board").textContent));
  assert.equal((await t.sql("SELECT * FROM orders")).length, 1);
  step = "chats"; await tab("chats"); await page.click("#chatbox [data-a=chat]"); await page.waitForSelector("#chatbox .talk .say"); await shot("5-chat");
  step = "paste a message"; await tab("new"); t.ai.push({ items: [{ menu_id: "egg", qty: 2 }], type: "stand", name: "Karim" });
  if (!(await page.isVisible("#ai"))) await page.click("#aibox summary");
  await page.fill("#ai", "2 egg roll, Karim"); await page.click("#aigo"); await page.waitForFunction(() => document.querySelector("#name").value === "Karim");
  await page.click("#save"); await page.waitForFunction(() => /Order 2 saved/.test(document.body.textContent)); assert.equal((await t.sql("SELECT * FROM orders")).length, 2);
  step = "day"; await tab("day"); await page.waitForTimeout(300); await shot("6-day"); assert.match(await page.textContent("#day"), /540/);
  step = "setup"; await tab("menu"); await page.waitForFunction(() => document.querySelector("#hook").value.endsWith("/api/facebook")); await page.locator("#fbstate").scrollIntoViewIfNeeded(); await shot("7-setup");
  t.fakeSheet((await t.api("setup")).body.script); await page.fill("#sheetUrl", "https://script.google.com/macros/s/abc/exec"); await page.click("#sheetgo");
  await page.waitForFunction(() => /2 orders sent/.test(document.body.textContent)); assert.equal(t.sheet.tabs.Orders.length, 3);
  step = "layout"; for (const v of ["new", "orders", "chats", "day", "menu"]) { await tab(v); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v + " scrolls sideways"); }
  await page.setViewportSize({ width: 1280, height: 800 }); await tab("orders"); await page.waitForTimeout(200); await shot("8-wide");
  step = "sign out"; await tab("menu"); await page.click("[data-a=signout]"); await page.waitForSelector("#login:not([hidden])");
  assert.deepEqual(errors, []); assert.deepEqual(t.errors, []); console.log("browser test passed");
} catch (e) { console.log("FAIL at: " + step + "\n", e.message, errors, t.errors); await shot("fail"); process.exitCode = 1; }
await b.close(); await t.stop();
