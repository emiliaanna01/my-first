// The real-database path (dbStore) with a stand-in db, plus the review's Important findings:
// plan ids limited to what Claude was shown, db failing to load, plan not clobbering settings.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');

const srv = spawn('python3', ['-m', 'http.server', '8767'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
const errs = [];
try {
  // --- 1. db works, settings doc arrives late ---
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const docs = {
      projects: { A: { name: 'Alpha', lane: 'uthon', status: 'active' }, B: { name: 'Beta', lane: 'academy', status: 'parked' } },
      tasks: {
        P: { projectId: 'A', title: 'Parent task', done: false },
        C1: { projectId: 'A', title: 'Child step', done: false, parentId: 'P' },
        L: { projectId: 'A', title: 'Leaf task', done: false },
        Z: { projectId: 'B', title: 'Parked task', done: false },
      },
      income: {}, ideas: {}, changes: {},
    };
    let settings = { baseIncome: 12000, ladder: [{ by: '2099-12-31', newIncome: 50000 }] };
    window.__settingsWrites = [];
    const subs = {};
    let settingsCb = null;
    const snap = c => ({ docs: Object.entries(docs[c]).map(([id, v]) => ({ id, data: () => structuredClone(v) })), metadata: { fromCache: false } });
    const emit = c => (subs[c] || []).forEach(f => f(snap(c)));
    const sSnap = () => ({ exists: !!settings, data: () => structuredClone(settings) });
    window.__releaseSettings = () => settingsCb && settingsCb(sSnap());
    const db = {
      collection: c => ({
        onSnapshot(f) { (subs[c] ||= []).push(f); setTimeout(() => f(snap(c)), 0); return () => {}; },
        doc: id => ({ set: async v => { docs[c][id] = structuredClone(v); emit(c); }, delete: async () => { delete docs[c][id]; emit(c); } }),
      }),
      doc: path => ({
        onSnapshot(f) { settingsCb = f; return () => {}; },
        set: async v => { window.__settingsWrites.push(structuredClone(v)); settings = structuredClone(v); settingsCb && settingsCb(sSnap()); },
      }),
    };
    const fake = async () => ({ must: ['P', 'Z', 'L', 'C1'], maybe: [], note: 'ok' });
    const sample = Object.assign(async () => ({ text: '' }), { json: fake });
    window.claude = { use: async n => (n === 'sample' ? sample : db) };
  });
  await page.goto('http://localhost:8767/index.html');
  await page.waitForSelector('.card[data-open="A"]');
  assert.equal(await page.textContent('#sync'), 'Synced');
  // Settings not loaded yet: planning must not write defaults over stored settings.
  await page.click('#plan-btn');
  await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => window.__settingsWrites), [], 'plan wrote settings before they loaded');
  await page.evaluate(() => window.__releaseSettings());
  await page.waitForFunction(() => document.getElementById('meter-total').textContent.includes('12,000'));
  // Now plan: only ids that were offered (open leaf tasks of active projects) survive.
  await page.click('#plan-btn');
  await page.waitForSelector('#day-list .item');
  assert.deepEqual((await page.locator('#day-list .item > .row .t').allTextContents()).sort(), ['Leaf task', 'Parent task']);
  assert.deepEqual(await page.locator('#day-list .step .t').allTextContents(), ['Child step']);
  const w = await page.evaluate(() => window.__settingsWrites);
  assert.equal(w.length, 1);
  assert.equal(w[0].plan.date, await page.evaluate(() => document.querySelector('#strip .day.today').dataset.day));
  assert.equal(w[0].baseIncome, 12000);
  assert.equal(w[0].ladder[0].newIncome, 50000);
  // Ticking through the db path updates progress (1 of 3 leaves... P is a parent, so leaves are C1, L).
  await page.locator('#day-list .item', { hasText: 'Leaf task' }).locator('input').check();
  await page.waitForFunction(() => document.querySelector('.card[data-open="A"] .pct').textContent === '50%');

  // --- 2. use('db') rejects: falls back to this browser, saving still works ---
  const p2 = await browser.newPage();
  p2.on('pageerror', e => errs.push(e.message));
  await p2.addInitScript(() => { window.claude = { use: n => (n === 'db' ? Promise.reject(Object.assign(new Error('x'), { code: 'unavailable' })) : Promise.resolve(null)) }; });
  await p2.goto('http://localhost:8767/index.html');
  await p2.waitForFunction(() => /browser/.test(document.getElementById('sync').textContent));
  await p2.fill('#idea-text', 'Food cart');
  await p2.click('#idea-add');
  await p2.waitForSelector('#ideas .idea');
  assert.doesNotMatch(await p2.textContent('#toast'), /Could not save/);

  assert.deepEqual(errs, []);
  console.log('DB PASS');
} finally { await browser.close(); srv.kill(); }
