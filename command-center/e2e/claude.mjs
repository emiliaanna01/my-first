// Plan my day + Break it down, with a stand-in for Claude that returns messy answers.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');

const srv = spawn('python3', ['-m', 'http.server', '8766'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
const errs = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const fake = async prompt => {
      const data = JSON.parse(prompt.slice(prompt.indexOf('\n\n') + 2));
      if (prompt.startsWith('Break this task')) return { steps: [{ title: ' Call 3 workshops ', minutes: 30 }, '', 7, 'Compare quotes'] };
      window.__offered = data.tasks.map(t => t.id); window.__today = data.today;
      const ids = data.tasks.map(t => t.id);
      return { must: ['bogus', ids[0], ids[0]], maybe: [ids[0], ids[1], 'nope', ids[2]], note: 'Start small.' };
    };
    const sample = Object.assign(async p => ({ text: '' }), { json: fake });
    window.claude = { use: async n => (n === 'sample' ? sample : null) };
    if (!localStorage.getItem('command-center-local-v1')) localStorage.setItem('command-center-local-v1', JSON.stringify({
      projects: { u: { name: 'Uthon', lane: 'uthon', status: 'active' } },
      tasks: { t1: { projectId: 'u', title: 'Source starter products', done: false, createdAt: 1 },
               t2: { projectId: 'u', title: 'Shoot photos', done: false, createdAt: 2 },
               t3: { projectId: 'u', title: 'Open page', done: false, createdAt: 3 },
               t4: { projectId: 'u', title: 'Chosen for later', done: false, createdAt: 4, day: '2099-01-01' } },
      income: {}, ideas: {}, changes: {}, meta: {} }));
  });
  await page.goto('http://localhost:8766/index.html');
  await page.waitForSelector('#plan-btn:not([hidden])');
  await page.locator('.card', { hasText: 'Uthon' }).click();
  // Break it down (from Not scheduled): 2 clean steps appear; progress counts steps.
  const big = page.locator('#p-unsched .item', { hasText: 'Source starter products' });
  await big.locator('.more summary').click();
  await big.locator('[data-break]').click();
  await page.waitForSelector('#p-unsched .task.sub');
  assert.equal(await page.locator('#p-unsched .task.sub').count(), 2);
  assert.match(await page.textContent('#p-count'), /0 of 5 steps/);
  // Steps sit inside the big task, with minutes.
  assert.match(await big.locator('.step', { hasText: 'Call 3 workshops' }).textContent(), /30m/);
  await page.click('#panel-close');
  // Plan my day: junk ids dropped, duplicates removed, maybe excludes must; must lands on today.
  await page.click('#plan-btn');
  await page.waitForSelector('#day-list .item');
  assert.equal(await page.locator('#day-list .item').count(), 1);
  assert.equal(await page.locator('#suggest .item').count(), 2);
  assert.equal(await page.textContent('#plan-note'), 'Start small.');
  // A suggestion can be added to the day.
  await page.locator('#suggest [data-sched]').first().click();
  await page.waitForFunction(() => document.querySelectorAll('#day-list .item').length === 2);
  // Plan never takes tasks the user already put on another day, and Claude is told today's date.
  assert.ok(!(await page.evaluate(() => window.__offered)).includes('t4'));
  assert.match(String(await page.evaluate(() => window.__today)), /^\d{4}-\d{2}-\d{2}$/);
  // Break down shows on main-screen rows once Claude is available.
  assert.ok(await page.locator('#day-list [data-break]').count() > 0);
  // No planning a past day.
  await page.locator('#strip .day.today').evaluate(el => el.previousElementSibling.click());
  assert.ok(await page.isHidden('#plan-btn'));
  assert.deepEqual(errs, []);
  console.log('CLAUDE PASS');
} finally { await browser.close(); srv.kill(); }
