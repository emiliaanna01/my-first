import { env, setting } from "./db.mts";

type Point = { lat: number; lng: number };
export type Delivery = { lat: number; lng: number; bands: { km: number; fee: number }[] };
/** off: no shop location yet. none: no address given. unclear: not found for sure. far: outside every price step. */
export type Place = { state: "off" | "none" | "unclear" | "far" | "ok"; km: number | null; guess: boolean; fee: number | null; link: string };

const PAIR = "(-?\\d{1,2}\\.\\d+)\\s*,\\s*\\+?(-?\\d{1,3}\\.\\d+)";
const HOST = /^(maps\.app\.goo\.gl|goo\.gl|((www|maps)\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2}))$/;
const LINK = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.[a-z.]{2,6}\/?(?:maps|\?q=))[^\s<>"]*/i;
const good = (a: string, b: string): Point | null => (Math.abs(+a) <= 90 && Math.abs(+b) <= 180 ? { lat: +a, lng: +b } : null);
export const mapLink = (p: Point) => `https://maps.google.com/?q=${p.lat},${p.lng}`;

function inUrl(url: string) {
  const s = decodeURIComponent(url.replace(/%(?![\da-f]{2})/gi, "%25")).replace(/\+/g, " ");
  const pin = [...s.matchAll(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/g)].at(-1);
  if (pin) return good(pin[1], pin[2]);
  const m = new RegExp("[?&](?:q|query|ll|destination)=" + PAIR).exec(s) ?? new RegExp("/(?:search|place|dir/[^/]*)/" + PAIR).exec(s) ?? new RegExp("@" + PAIR).exec(s);
  return m && good(m[1], m[2]);
}

/** Follows a shared Google Maps link. It never leaves Google's own addresses. */
async function follow(link: string): Promise<Point | string | null> {
  let url = link;
  for (let i = 0; i < 6; i++) {
    let u: URL;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:" || !HOST.test(u.hostname) || u.port) return null;
    u.protocol = "https:";
    const p = inUrl(u.href);
    if (p) return p;
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(6000) }), to = r.headers.get("location");
    await r.body?.cancel();
    if (!to) return u.searchParams.get("q"); // some shared links hold only the address text
    url = new URL(to, u).href;
  }
  return null;
}

async function geocode(text: string, near?: Point): Promise<Point | null> {
  const key = env("GOOGLE_MAPS_KEY");
  if (!key || text.length < 5) return null;
  const u = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  u.searchParams.set("address", text); u.searchParams.set("key", key);
  if (near) u.searchParams.set("bounds", `${near.lat - 0.3},${near.lng - 0.3}|${near.lat + 0.3},${near.lng + 0.3}`);
  const j: any = await (await fetch(u, { signal: AbortSignal.timeout(6000) })).json();
  if (j.status !== "OK" && j.status !== "ZERO_RESULTS") throw new Error("Google Maps refused the address lookup: " + j.status);
  const r = j.results?.[0];
  // A result for only part of the address, or for a whole area, is not good enough to set a price.
  return r && !r.partial_match && r.geometry.location_type !== "APPROXIMATE" ? r.geometry.location : null;
}

async function distance(a: Point, b: Point) {
  const key = env("GOOGLE_MAPS_KEY"), at = (p: Point) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
  if (key) try {
    const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST", signal: AbortSignal.timeout(6000), headers: { "content-type": "application/json", "x-goog-api-key": key, "x-goog-fieldmask": "routes.distanceMeters" },
      body: JSON.stringify({ origin: at(a), destination: at(b), travelMode: "DRIVE" }),
    });
    const m = ((await r.json()) as any).routes?.[0]?.distanceMeters;
    if (m >= 0) return { km: m / 1000, guess: false };
    console.error("Google Maps gave no route:", r.status);
  } catch (e) { console.error("Google Maps route failed:", String(e)); }
  const rad = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return { km: 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3, guess: true }; // straight line, plus a bit for the roads
}

/** Finds a place from a pin, a Google Maps link or, with a Google key, an address. `exact` is true for a pin or link. */
export async function find(texts: string[], address: string, near?: Point): Promise<{ point: Point; exact: boolean } | null> {
  for (const t of [...texts].reverse()) {
    const pin = new RegExp("\\[location " + PAIR + "\\]").exec(t), link = LINK.exec(t)?.[0];
    const p = pin ? good(pin[1], pin[2]) : link ? await follow(link).catch(() => null) : null;
    if (p && typeof p === "object") return { point: p, exact: true };
    if (p) { const g = await geocode(p, near); if (g) return { point: g, exact: true }; }
  }
  const p = address ? await geocode(address, near) : null;
  return p && { point: p, exact: false };
}

export async function price(texts: string[], address: string): Promise<Place> {
  const shop = await setting<Delivery>("delivery"), none: Place = { state: "none", km: null, guess: false, fee: null, link: "" };
  const shared = texts.some((t) => /\[location /.test(t) || LINK.test(t));
  if (typeof shop.lat !== "number" || typeof shop.lng !== "number") return { ...none, state: address || shared ? "off" : "none" };
  if (!address && !shared) return none;
  const here = { lat: shop.lat, lng: shop.lng };
  const f = await find(texts, address, here).catch((e) => { console.error(String(e)); return null; });
  if (!f) return { ...none, state: "unclear" };
  const { km, guess } = await distance(here, f.point), link = f.exact ? mapLink(f.point) : "", bands = shop.bands ?? [];
  if (!bands.length) return { state: "ok", km, guess, fee: null, link };
  const band = bands.find((b) => km <= b.km);
  // An address found by its text may be the wrong one, so "too far" is only said about a pin or link.
  return band ? { state: "ok", km, guess, fee: band.fee, link } : { state: f.exact ? "far" : "unclear", km, guess, fee: null, link };
}

export function shopPoint(text: string) {
  const m = new RegExp("^\\s*" + PAIR + "\\s*$").exec(text);
  const p = m && good(m[1], m[2]);
  return p ? Promise.resolve({ point: p }) : find([text], text);
}
