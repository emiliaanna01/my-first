import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { env, secrets } from "./db.mts";

export const hmac = (key: string, text: string | Buffer) => createHmac("sha256", key).update(text).digest("hex");
export function same(a: string, b: string) {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

export const MIN_PASSWORD = 10;
const DAYS = 30;
// The password is part of the key, so changing it signs every device out.
const key = async () => (await secrets()).session + "|" + env("DASHBOARD_PASSWORD");

export async function sessionCookie() {
  const until = String(Date.now() + DAYS * 864e5);
  return `session=${until}.${hmac(await key(), until)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
export async function signedIn(req: Request) {
  if (env("DASHBOARD_PASSWORD").length < MIN_PASSWORD) return false;
  const [until, sig] = (/(?:^|;\s*)session=([\d]+\.[\da-f]+)/.exec(req.headers.get("cookie") || "")?.[1] || "").split(".");
  return !!sig && Number(until) > Date.now() && same(sig, hmac(await key(), until));
}

/** Our own functions sign the calls they make to each other. */
export const innerSign = async (text: string) => hmac((await secrets()).session, "inner:" + text);
