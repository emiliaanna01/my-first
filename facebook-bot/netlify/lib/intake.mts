import { readChat, type Line } from "./ai.mts";
import { setting } from "./db.mts";
import { menu as getMenu } from "./orders.mts";
import { price, type Place } from "./places.mts";
import { clock, offers, openMeals, plan as getPlan, type Meal, type Plan } from "./today.mts";

// Every fact in a reply comes from what the owner saved: today's meals, the menu and the delivery prices.
// The AI only says what the customer asked for. It never writes a reply.

const at = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const EN = {
  auto: (s: string) => `Automatic reply from ${s || "the shop"}`,
  unset: "Thanks for your message! Today's menu isn't ready yet. Someone from the shop will reply to you.",
  closed: "Sorry, we're not taking any more orders today.",
  mealClosed: (n: string) => `Sorry, we're not taking ${n.toLowerCase()} orders now.`,
  head: "Today's menu", how: { pickup: "pickup only", delivery: "delivery only", both: "pickup or delivery" }, by: (t: string) => `order by ${at(t)}`, choices: "Choices",
  out: (l: string) => `Sorry, this isn't available: ${l}.`,
  only: { pickup: (n: string) => `${n} is pickup only today.`, delivery: (n: string) => `${n} is delivery only today.` },
  askItems: "What would you like to order, and how many?",
  askMeal: (l: string[]) => `Which one is this for: ${l.join(" or ")}?`, askHow: "Would you like pickup or delivery?",
  askPlace: "Please send your full address and a Google Maps link or pin, so we can check the delivery price.",
  askPin: "We couldn't find your exact place on the map. Please send a Google Maps link or pin.",
  askPhone: "Please send your phone number.",
  fee: (f: string, km: string) => `Delivery to you: ${f}${km && ` (about ${km} km)`}`,
  far: "Sorry, your place is outside our delivery area.", canPickup: "You can still pick up your order.",
  feeLater: "The shop will tell you the delivery price.",
  got: "Your order so far:", total: "Total", wait: "The shop will check this and confirm. It isn't confirmed yet.",
  person: "Thanks for your message. Someone from the shop will reply to you.", otherDay: "We can only show today's menu here. Someone from the shop will reply about other days.",
  saved: (n: number, t: string) => `Your order is confirmed. Order number ${n}, total ${t}.`, changed: (n: number, t: string) => `Order ${n} is updated. The total is now ${t}.`, cancelled: (n: number) => `Order ${n} is cancelled.`,
  meals: {} as Record<string, string>,
};
const BN: typeof EN = {
  auto: (s) => `${s || "দোকান"} থেকে স্বয়ংক্রিয় উত্তর`,
  unset: "মেসেজের জন্য ধন্যবাদ! আজকের মেনু এখনো তৈরি হয়নি। দোকান থেকে একজন আপনাকে উত্তর দেবেন।",
  closed: "দুঃখিত, আজ আমরা আর অর্ডার নিচ্ছি না।",
  mealClosed: (n) => `দুঃখিত, এখন ${n}-এর অর্ডার নিচ্ছি না।`,
  head: "আজকের মেনু", how: { pickup: "শুধু দোকান থেকে নেওয়া যাবে", delivery: "শুধু হোম ডেলিভারি", both: "দোকান থেকে নেওয়া বা হোম ডেলিভারি" }, by: (t) => `অর্ডারের শেষ সময় ${at(t)}`, choices: "পছন্দমতো",
  out: (l) => `দুঃখিত, এটি এখন নেই: ${l}।`,
  only: { pickup: (n) => `আজ ${n} শুধু দোকান থেকে নেওয়া যাবে।`, delivery: (n) => `আজ ${n} শুধু হোম ডেলিভারিতে পাওয়া যাবে।` },
  askItems: "কী কী নিতে চান, আর কয়টা করে?",
  askMeal: (l) => `এটি কোনটির জন্য: ${l.join(" নাকি ")}?`, askHow: "দোকান থেকে নেবেন, নাকি হোম ডেলিভারি?",
  askPlace: "ডেলিভারি চার্জ দেখার জন্য আপনার পুরো ঠিকানা এবং Google Maps লিংক বা লোকেশন পিন পাঠান।",
  askPin: "ম্যাপে আপনার সঠিক জায়গাটি খুঁজে পাইনি। Google Maps লিংক বা লোকেশন পিন পাঠান।",
  askPhone: "আপনার ফোন নম্বর পাঠান।",
  fee: (f, km) => `ডেলিভারি চার্জ: ${f}${km && ` (প্রায় ${km} কিমি)`}`,
  far: "দুঃখিত, আপনার জায়গাটি আমাদের ডেলিভারি এলাকার বাইরে।", canPickup: "তবে দোকান থেকে নিতে পারবেন।",
  feeLater: "ডেলিভারি চার্জ দোকান থেকে জানানো হবে।",
  got: "আপনার অর্ডার:", total: "মোট", wait: "দোকান থেকে দেখে নিশ্চিত করা হবে। অর্ডারটি এখনো নিশ্চিত হয়নি।",
  person: "মেসেজের জন্য ধন্যবাদ। দোকান থেকে একজন আপনাকে উত্তর দেবেন।", otherDay: "এখানে শুধু আজকের মেনু দেখানো যায়। অন্য দিনের ব্যাপারে দোকান থেকে একজন উত্তর দেবেন।",
  saved: (n, t) => `আপনার অর্ডার নিশ্চিত হয়েছে। অর্ডার নম্বর ${n}, মোট ${t}।`, changed: (n, t) => `অর্ডার ${n} বদলানো হয়েছে। এখন মোট ${t}।`, cancelled: (n) => `অর্ডার ${n} বাতিল হয়েছে।`,
  meals: { lunch: "দুপুরের খাবার", dinner: "রাতের খাবার" },
};
export type Lang = "auto" | "en" | "bn";
/** Bangla letters get Bangla replies, everything else English, unless the owner chose one language. */
export const words = (lang: Lang | undefined, said: string) => (lang === "bn" || (lang !== "en" && /[\u0980-\u09ff]/.test(said)) ? BN : EN);
export const show = (cur: string | undefined, n: number) => (cur || "") + n.toLocaleString("en", { maximumFractionDigits: 2 });

type Item = Awaited<ReturnType<typeof getMenu>>[number];
type Read = Awaited<ReturnType<typeof readChat>>;
const opts = (i: Item, cur?: string) => i.options.map((o) => o.name + (o.price ? ` +${show(cur, o.price)}` : "")).join(", ");

function menuText(T: typeof EN, open: Meal[], menu: Item[], note: string, cur?: string) {
  const parts = open.map((m) => `${T.meals[m.id] ?? m.name} (${T.how[m.how]}${m.until ? ", " + T.by(m.until) : ""})\n` +
    menu.filter((i) => offers(m, i)).map((i) => `- ${i.name}: ${show(cur, i.price)}${i.options.length ? `\n  ${T.choices}: ${opts(i, cur)}` : ""}`).join("\n"));
  return [T.head, ...parts, note].filter(Boolean).join("\n\n");
}

/** Holds what the customer wants against what is really on offer now. */
function fit(a: Read, p: Plan, time: string, menu: Item[]) {
  const open = openMeals(p, time), base = (i: { id: string }) => menu.find((m) => m.id === i.id.split("|")[0])!;
  const wanted = p.meals.find((m) => m.id === a.meal), closed = p.set && wanted && !open.includes(wanted) ? wanted : null;
  const able = open.filter((m) => a.items.every((i) => offers(m, base(i))));
  const meal = closed ? null : open.find((m) => m === wanted) ?? (open.length === 1 ? open[0] : a.items.length && able.length === 1 ? able[0] : null);
  const inside = (i: { id: string }) => (meal ? offers(meal, base(i)) : open.some((m) => offers(m, base(i))));
  const only = meal && meal.how !== "both" ? meal.how : null, asked = a.type === "stand" ? "pickup" : a.type;
  return { open, closed, meal, items: a.items.filter(inside), out: p.set && !closed ? a.items.filter((i) => !inside(i)) : [], clash: !!only && asked !== "unknown" && asked !== only,
    type: only ? (only === "pickup" ? "stand" : "delivery") : a.type };
}

function compose(T: typeof EN, a: Read, f: ReturnType<typeof fit>, p: Plan, place: Place, menu: Item[], phone: string, cur?: string) {
  const asks = new Set(a.asks), order = a.said === "order" || a.said === "change";
  if (!order && !asks.size) return a.said === "none" ? "" : T.person;
  if (a.said === "cancel" || a.said === "look") return T.person;
  if (a.other_day) return T.otherDay;
  if (!p.set) return T.unset;
  if (!f.open.length) return T.closed;
  const out: string[] = [], nm = (m: Meal) => T.meals[m.id] ?? m.name;
  const gone = [...f.out.map((i) => i.name), ...a.missing];
  if (f.closed) out.push(T.mealClosed(nm(f.closed)));
  if (gone.length && !f.closed) out.push(T.out(gone.join(", ")));
  if (f.closed || gone.length || asks.has("menu") || asks.has("open") || (order && !f.items.length)) out.push(menuText(T, f.meal ? [f.meal] : f.open, menu, p.note, cur));
  if (f.clash && f.meal) out.push(T.only[f.meal.how as "pickup" | "delivery"](nm(f.meal)));

  const wantsPrice = asks.has("delivery_price"), delivers = f.open.some((m) => m.how !== "pickup"), delivery = f.type === "delivery" || (wantsPrice && delivers);
  const ask: string[] = [];
  let feeLine = "";
  if (wantsPrice && !delivers && !f.clash) for (const m of f.open) out.push(T.only.pickup(nm(m)));
  if (delivery) {
    if (place.state === "none") ask.push(T.askPlace);
    else if (place.state === "unclear") ask.push(T.askPin);
    else if (place.state === "far") out.push(T.far + (f.meal?.how === "delivery" ? "" : " " + T.canPickup));
    else feeLine = place.fee === null ? T.feeLater : T.fee(show(cur, place.fee), place.km === null ? "" : place.km.toFixed(1));
  }
  if (order && !f.closed && f.items.length) {
    if (!f.meal) ask.unshift(T.askMeal(f.open.map(nm)));
    else if (f.type === "unknown") ask.unshift(T.askHow);
    if (f.type === "delivery" && place.state !== "far" && !phone) ask.push(T.askPhone);
    const sum = f.items.reduce((s, i) => s + i.price * i.qty, 0), known = f.type === "stand" || (f.type === "delivery" && place.state === "ok" && place.fee !== null);
    out.push([T.got, ...f.items.map((i) => `- ${i.qty} x ${i.name}: ${show(cur, i.price * i.qty)}`), f.type === "delivery" ? feeLine : "", known ? `${T.total}: ${show(cur, sum + (f.type === "delivery" ? place.fee! : 0))}` : ""].filter(Boolean).join("\n"));
    if (!ask.length && place.state !== "far") out.push(T.wait);
  } else {
    if (feeLine) out.push(feeLine);
    if (order && !f.items.length) ask.unshift(T.askItems);
  }
  if (asks.has("other")) out.push(T.person);
  return [...out, ask.join("\n")].filter(Boolean).join("\n\n");
}

/** Reads a chat, checks it against today's offer and the map, and prepares a reply for the customer. */
export async function understand(x: { chat: Line[]; now: string; confirmed: any }) {
  const { day, time } = await clock(), [menu, p, shop, rep] = await Promise.all([getMenu(), getPlan(day), setting<{ cur: string }>("shop"), setting<{ lang: Lang }>("replies")]);
  const a = await readChat({ menu, meals: p.set ? p.meals.filter((m) => m.on) : [], chat: x.chat, now: x.now, confirmed: x.confirmed });
  const c = a.said === "change" ? x.confirmed : null;
  if (c) { if (a.type === "unknown") a.type = c.type; a.meal ||= p.meals.find((m) => m.name === c.meal)?.id ?? ""; }
  const fresh = x.chat.filter((l) => l.new && l.from === "customer").map((l) => l.text), f = fit(a, p, time, menu);
  let place = await price(fresh, a.address);
  if (c?.type === "delivery" && place.state === "none") place = { state: "ok", km: null, guess: false, fee: c.fee, link: "" };
  const reply = compose(words(rep.lang, fresh.join(" ")), a, f, p, place, menu, a.phone || c?.phone || "", shop.cur);

  const food = a.kind === "order" || a.kind === "change", unclear = [...a.unclear];
  if (food && !a.other_day) {
    if (!p.set) unclear.unshift("You haven't set today's menu yet.");
    else if (!f.open.length) unclear.unshift("You're not taking orders now.");
    if (f.closed) unclear.unshift(`You're not taking ${f.closed.name.toLowerCase()} orders now.`);
    else if (p.set && f.open.length && !f.meal) unclear.push(`They didn't say which meal: ${f.open.map((m) => m.name).join(" or ")}.`);
    if (f.out.length && f.open.length) unclear.unshift(`Not on offer${f.meal ? ` for ${f.meal.name.toLowerCase()}` : ""} today: ${f.out.map((i) => i.name).join(", ")}.`);
    if (f.clash && f.meal) unclear.unshift(`${f.meal.name} is ${EN.how[f.meal.how]} today, but they asked for ${a.type === "delivery" ? "delivery" : "pickup"}.`);
    if (f.type === "unknown") unclear.push("They didn't say pickup or delivery.");
    if (f.type === "delivery") {
      if (place.state === "unclear") unclear.push("The address wasn't found for sure on the map. Check the delivery fee.");
      if (place.state === "far") unclear.push(`Their place is about ${place.km!.toFixed(1)} km away, outside your delivery prices.`);
      if (place.state === "ok" && place.km !== null) unclear.push(`About ${place.km.toFixed(1)} km away${place.guess ? " (estimate)" : " by road"}.`);
    }
  }
  if (a.other_day) unclear.unshift("This is for another day.");
  const { said, asks, other_day, ...data } = a;
  return { said, asks, unset: !p.set, reply, data: { ...data, unclear, meal: f.meal?.name ?? "", type: f.type === "delivery" ? "delivery" : "stand", fee: f.type === "delivery" ? place.fee : null,
    address: place.link && !a.address.includes("http") ? [a.address, place.link].filter(Boolean).join("\n").slice(0, 300) : a.address } };
}
