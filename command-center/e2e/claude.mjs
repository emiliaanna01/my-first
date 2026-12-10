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
      if (prompt.startsWith('Break this task')) return { steps: [' Call 3 workshops ', '', 7, 'Compare quotes'] };
      const ids = data.tasks.map(t => t.id);
      return { must: ['bogus', ids[0], ids[0]], maybe: [ids[0], ids[1], 'nope', ids[2]], note: 'Start small.' };
    };
    const sample = Object.assign(async p => ({ text: '' }), { json: fake });
    window.claude = { use: async n => (n === 'sample' ? sample : null) };
  });
  await page.goto('http://localhost:8766/index.html');
  await page.waitForSelector('#plan-btn:not([hidden])');
  await page.click('#add-project');
  await page.fill('#np-name', 'Uthon');
  await page.click('#np-save');
  await page.locator('.card', { hasText: 'Uthon' }).click();
  for (const t of ['Source starter products', 'Shoot photos', 'Open page']) {
    await page.fill('#nt-title', t); await page.press('#nt-title', 'Enter');
  }
  // Break it down: 2 clean steps appear under the task; progress counts steps.
  await page.locator('#panel .task', { hasText: 'Source starter products' }).locator('[data-break]').click();
  await page.waitForSelector('#panel .task.sub');
  assert.equal(await page.locator('#panel .task.sub').count(), 2);
  assert.match(await page.textContent('#p-count'), /0 of 4 steps/);
  await page.click('#panel-close');
  // Plan my day: junk ids dropped, duplicates removed, maybe excludes must.
  await page.click('#plan-btn');
  await page.waitForSelector('#must .item');
  assert.equal(await page.locator('#must .item').count(), 1);
  assert.equal(await page.locator('#maybe .item').count(), 2);
  assert.equal(await page.textContent('#plan-note'), 'Start small.');
  assert.deepEqual(errs, []);
  console.log('CLAUDE PASS');
} finally { await browser.close(); srv.kill(); }
