import { q, setting } from "./db.mts";

export type Meal = { id: string; name: string; on: boolean; how: "pickup" | "delivery" | "both"; until: string; items: string[] | null };
export type Plan = { set: boolean; meals: Meal[]; note: string };

const USUAL: Meal[] = [["lunch", "Lunch"], ["dinner", "Dinner"]].map(([id, name]) => ({ id, name, on: false, how: "both", until: "", items: null }));

export async function clock() {
  const { tz = "UTC" } = await setting<{ tz: string }>("shop"), d = new Date();
  return { day: d.toLocaleDateString("en-CA", { timeZone: tz }), time: d.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }) };
}

/** Today's plan. If the owner has not saved one, the last plan is only a starting point and nothing counts as open. */
export async function plan(day: string): Promise<Plan> {
  const r = (await q("SELECT day, data FROM days WHERE day <= $1 ORDER BY day DESC LIMIT 1", [day])).rows[0];
  return { set: r?.day === day, meals: r?.data.meals ?? USUAL, note: r?.day === day ? r.data.note : "" };
}

export async function savePlan(day: string, b: any) {
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : ""), seen = new Set<string>();
  const meals: Meal[] = (Array.isArray(b?.meals) ? b.meals : []).slice(0, 8).map((m: any) => ({
    id: str(m?.id, 40), name: str(m?.name, 30), on: m?.on === true, how: ["pickup", "delivery"].includes(m?.how) ? m.how : "both",
    until: /^([01]\d|2[0-3]):[0-5]\d$/.test(m?.until) ? m.until : "", items: Array.isArray(m?.items) ? m.items.map((i: unknown) => str(i, 60)).slice(0, 300) : null,
  })).filter((m: Meal) => m.id && m.name && !seen.has(m.id) && seen.add(m.id));
  await q("INSERT INTO days VALUES ($1, $2) ON CONFLICT (day) DO UPDATE SET data = EXCLUDED.data", [day, JSON.stringify({ meals, note: str(b?.note, 300) })]);
  return plan(day);
}

/** Meals that still take orders. A last order time before 5 am means after midnight. */
export const openMeals = (p: Plan, time: string) => (p.set ? p.meals.filter((m) => m.on && (!m.until || time <= m.until || m.until < "05:00")) : []);
export const offers = (m: Meal, item: { id: string; on: boolean }) => item.on && (!m.items || m.items.includes(item.id));
