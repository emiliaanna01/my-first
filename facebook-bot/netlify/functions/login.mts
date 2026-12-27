import type { Config } from "@netlify/functions";
import { MIN_PASSWORD, same, sessionCookie } from "../lib/auth.mts";
import { env, saveSetting, setting } from "../lib/db.mts";

export default async (req: Request) => {
  const want = env("DASHBOARD_PASSWORD");
  if (want.length < MIN_PASSWORD) return Response.json({ error: `Set DASHBOARD_PASSWORD in Netlify first, with at least ${MIN_PASSWORD} characters, then deploy again.` }, { status: 503 });
  const b: any = await req.json().catch(() => ({}));
  if (typeof b.password !== "string" || !same(b.password, want)) return Response.json({ error: "That password is not right." }, { status: 401 });
  if (!(await setting<{ tz: string }>("shop")).tz) {
    try { new Intl.DateTimeFormat("en", { timeZone: b.tz }); if (typeof b.tz === "string") await saveSetting("shop", { tz: b.tz }); } catch {}
  }
  return Response.json({ ok: true }, { headers: { "set-cookie": await sessionCookie() } });
};

export const config: Config = { path: "/api/login", method: "POST", rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip", "domain"] } };
