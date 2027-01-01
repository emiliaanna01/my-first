// Local smoke test: runs the page without the Claude runtime (localStorage store).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const srv = spawn('python3', ['-m', 'http.server', '8765'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
const fail = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', e => fail.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForSelector('#add-project');

  async function addProject(name, kind = 'business') {
    await page.click('#add-project');
    await page.fill('#np-name', name);
    await page.selectOption('#np-kind', kind);
    await page.click('#np-save');
  }
  await addProject('Test');
  const card = page.locator('.card', { hasText: 'Test' });
  await card.click();
  await page.fill('#nt-title', 'First step');
  await page.press('#nt-title', 'Enter');
  await page.fill('#nt-title', 'Second step');
  await page.press('#nt-title', 'Enter');
  await page.locator('#panel .task', { hasText: 'First step' }).locator('input[type=checkbox]').check();
  await page.click('#panel-close');
  assert.equal((await card.locator('.pct').textContent()).trim(), '50%');

  // Cap: 3 active business projects, then promoting an idea is refused.
  await addProject('Two'); await addProject('Three');
  await page.fill('#idea-text', 'Sell candles');
  await page.click('#idea-add');
  await page.locator('.idea .promote').first().click();
  assert.match(await page.textContent('#toast'), /3 projects are already active/);

  // Income meter counts new income only.
  await page.click('summary:has-text("Log income")');
  await page.fill('#in-amount', '4000');
  await page.selectOption('#in-source', { index: 1 });
  await page.click('#in-save');
  assert.match(await page.textContent('#meter-new'), /4,000/);

  // Phone width: no sideways scroll.
  await page.setViewportSize({ width: 360, height: 800 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(over <= 0, 'horizontal overflow ' + over);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + '/phone.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + '/desk.png', fullPage: true });
  assert.deepEqual(fail, []);
  console.log('SMOKE PASS');
} finally {
  await browser.close();
  srv.kill();
}
