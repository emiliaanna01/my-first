// Runs the real functions against an in-memory Postgres, with stand-ins for Claude and Google Sheets.
import http from "node:http";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { createHmac } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import pg from "pg";
import { NetlifyDB } from "@netlify/database-dev";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const listen = (s) => new Promise((r) => s.listen(0, "127.0.0.1", () => r(s.address().port)));

function fakeSheet(script) {
  const tabs = {}, col = (v) => (typeof v === "string" && v[0] === "'" ? v.slice(1) : v);
  const sheet = (name) => {
    const rows = (tabs[name] = []);
    return {
      getLastRow: () => rows.length, setFrozenRows() {},
      getRange: (r, c, h = 1, w = 1) => ({
        getValues: () => rows.slice(r - 1, r - 1 + h).map((x) => x.slice(0, w)), getDisplayValues: () => rows.slice(r - 1, r - 1 + h).map((x) => x.map(String)),
        setValues(v) { if (v.length !== h || v.some((x) => x.length !== w)) throw new Error("size mismatch"); v.forEach((x, i) => (rows[r - 1 + i] = x.map(col))); return this; },
        setFontWeight() { return this; }, setFormula(f) { (tabs.formulas ??= []).push(f); }, clearContent() { rows.splice(r - 1, h); },
      }),
    };
  };
  const made = {}, book = { getSheetByName: (n) => made[n] ?? null, insertSheet: (n) => (made[n] = sheet(n)) };
  const box = vm.createContext({ JSON, Object, SpreadsheetApp: { getActiveSpreadsheet: () => book }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) } });
  vm.runInContext(script, box);
  return { tabs, post: (body) => vm.runInContext("doPost", box)({ postData: { contents: body } }) };
}

export async function start() {
  const t = { ai: [], aiCalls: [], sheet: null, errors: [] };
  // TEST_POSTGRES=postgres://postgres@localhost:5432 uses a real server. The built-in one shares a single
  // session between connections, so it cannot show what happens when two requests arrive together.
  let db;
  if (process.env.TEST_POSTGRES) {
    const admin = new pg.Client(process.env.TEST_POSTGRES + "/postgres"), name = "bot_test_" + process.pid;
    await admin.connect(); await admin.query("CREATE DATABASE " + name); await admin.end();
    process.env.NETLIFY_DB_URL = process.env.TEST_POSTGRES + "/" + name;
    db = new pg.Client(process.env.NETLIFY_DB_URL); await db.connect(); t.together = true;
    const dir = path.join(root, "netlify/database/migrations");
    for (const m of fs.readdirSync(dir).sort()) await db.query(fs.readFileSync(path.join(dir, m, "migration.sql"), "utf8"));
  } else {
    db = new NetlifyDB({ logger: () => {} });
    process.env.NETLIFY_DB_URL = await db.start();
    await db.applyMigrations(path.join(root, "netlify/database/migrations"));
  }
  Object.assign(process.env, { DASHBOARD_PASSWORD: "correct horse battery", META_APP_SECRET: "app-secret", CHAT_PAUSE_MS: "150", ANTHROPIC_API_KEY: "test" });

  const ai = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c;
    const body = JSON.parse(b); t.aiCalls.push(body);
  let a = t.ai.shift(); if (typeof a === "function") a = await a(body);
    if (!a || a.fail) { res.writeHead(400, { "content-type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "no answer queued" } })); }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg", type: "message", role: "assistant", model: body.model, stop_reason: a.stop ?? "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
      content: [{ type: "text", text: typeof a === "string" ? a : JSON.stringify({ kind: "order", summary: "", items: [], not_on_menu: [], type: "stand", name: "", phone: "", address: "", due: "", note: "", unclear: [], asks: [], meal: "", other_day: false, ...a, items: (a.items ?? []).map((i) => ({ options: [], ...i })) }) }] }));
  });
  process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:" + (await listen(ai));

  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).startsWith("https://script.google.com/") ? new Response(t.sheetDown ? "<html>error" : t.sheet.post(o.body)) : String(u).startsWith("https://api.deepseek.com/") ? deepseek(u, o) : outside(String(u), o) ?? real(u, o));
  // Facebook sending and Google Maps
  Object.assign(t, { sent: [], google: [], links: {}, geo: null, meters: null, graphFail: false, graphIds: 0 });
  const outside = (u, o) => {
    const h = new URL(u).hostname;
    if (h === "graph.facebook.com") {
      if (o?.method !== "POST") return Response.json({ first_name: "Rina" });
      if (t.graphFail) return Response.json({ error: { code: 190 } }, { status: 400 });
      t.sent.push({ ...JSON.parse(o.body), key: o.headers.authorization }); return Response.json({ recipient_id: "x", message_id: "g" + ++t.graphIds });
    }
    if (h === "maps.googleapis.com") { t.google.push(u); return Response.json(t.geo ?? { status: "ZERO_RESULTS", results: [] }); }
    if (h === "routes.googleapis.com") { t.google.push(o.body); return t.meters === null ? new Response("{}", { status: 403 }) : Response.json({ routes: [{ distanceMeters: t.meters }] }); }
    if (/goo\.gl$|google\.com$/.test(h)) { t.google.push(u); return new Response("", t.links[u] ? { status: 302, headers: { location: t.links[u] } } : { status: 200 }); }
    if (h !== "localhost" && h !== "127.0.0.1") throw new Error("Unexpected request to " + h);
  };
  t.deep = []; t.deepCalls = [];
  const deepseek = async (u, o) => {
    t.deepCalls.push({ url: String(u), key: o.headers.authorization, body: JSON.parse(o.body) });
    const a = t.deep.shift() ?? { status: 500 };
    return a.status ? new Response("{}", { status: a.status }) : Response.json({ choices: [{ finish_reason: a.why ?? "stop", message: { content: a.say } }] });
  };
  t.fakeSheet = (s) => (t.sheet = fakeSheet(s));

  const names = fs.readdirSync(path.join(root, "netlify/functions")), out = path.join(root, "test/.build", String(process.pid));
  await build({ entryPoints: names.map((n) => path.join(root, "netlify/functions", n)), outdir: out, bundle: true, format: "esm", platform: "node", packages: "external", outExtension: { ".js": ".mjs" }, logLevel: "error" });
  const routes = [];
  for (const n of names) {
    const m = await import(pathToFileURL(path.join(out, n.replace(".mts", ".mjs"))).href + "?" + Date.now());
    for (const p of [m.config.path].flat()) routes.push({ p: new URLPatternLite(p), m });
  }
  t.jobs = [];
  const web = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const url = new URL(req.url, "http://" + req.headers.host), hit = routes.find((r) => r.p.test(url.pathname));
    if (!hit) {
      const f = path.join(root, "public", url.pathname === "/" ? "index.html" : path.basename(url.pathname));
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[path.extname(f)], "content-security-policy": /Content-Security-Policy = "(.*)"/.exec(fs.readFileSync(path.join(root, "netlify.toml"), "utf8"))[1] });
      return res.end(fs.readFileSync(f));
    }
    const r = new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const ctx = { waitUntil: (p) => t.jobs.push(p) };
    if (hit.m.config.background) { t.jobs.push(hit.m.default(r, ctx)); res.writeHead(202); return res.end(); }
    try {
      const a = await hit.m.default(r, ctx);
      res.writeHead(a.status, Object.fromEntries(a.headers)); res.end(Buffer.from(await a.arrayBuffer()));
    } catch (e) { t.errors.push(e); res.writeHead(500); res.end(); }
  });
  t.url = "http://localhost:" + (await new Promise((r) => web.listen(0, () => r(web.address().port))));
  t.settle = async () => { while (t.jobs.length) await t.jobs.shift(); };
  t.sql = async (s, p) => (await db.query(s, p)).rows;
  let n = 0;
  t.facebook = async (events, { secret = "app-secret" } = {}) => {
    const messaging = [events].flat().map((e) => ({ sender: { id: e.shop ? "999" : e.from ?? "111" }, recipient: { id: e.shop ? e.from ?? "111" : "999" }, timestamp: e.ts ?? Date.now() + n, message: { mid: e.mid ?? "m" + ++n, ...(e.text ? { text: e.text } : {}), ...(e.shop ? { is_echo: true } : {}), ...(e.metadata ? { metadata: e.metadata } : {}), ...(e.attachments ? { attachments: e.attachments } : {}) } }));
    const body = JSON.stringify({ object: "page", entry: [{ id: "999", time: Date.now(), messaging }] });
    return real(t.url + "/api/facebook", { method: "POST", body, headers: { "x-hub-signature-256": "sha256=" + createHmac("sha256", secret).update(body).digest("hex") } });
  };
  let cookie = "";
  t.api = async (p, method = "GET", body, headers = {}) => {
    const r = await real(t.url + "/api/" + p, { method, headers: { cookie, ...(method === "GET" ? {} : { "content-type": "application/json" }), ...headers }, body: body ? JSON.stringify(body) : undefined });
    if (r.headers.get("set-cookie")) cookie = r.headers.get("set-cookie").split(";")[0];
    return { code: r.status, body: await r.json().catch(() => null) };
  };
  t.stop = async () => { web.closeAllConnections(); web.close(); ai.closeAllConnections(); ai.close(); fs.rmSync(out, { recursive: true, force: true }); setTimeout(() => process.exit(process.exitCode ?? 0), 50); };
  return t;
}
class URLPatternLite {
  constructor(p) { this.r = new RegExp("^" + p.replace(/:\w+/g, "[^/]+") + "$"); }
  test(s) { return this.r.test(s); }
}
