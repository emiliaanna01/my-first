// Day view: strip with missed counts, From earlier, Day done, future days, Not scheduled in the panel.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { localDate, addDays } from '../logic.js';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');

const T = localDate(), Y = addDays(T, -1), TM = addDays(T, 1);
const seed = {
  projects: { u: { name: 'Uthon', lane: 'uthon', status: 'active', order: 0 } },
  tasks: {
    a: { projectId: 'u', title: 'Missed thing', done: false, day: Y, createdAt: 1 },
    b: { projectId: 'u', title: 'Today one', done: false, day: T, createdAt: 2 },
    c: { projectId: 'u', title: 'Today two', done: false, day: T, due: addDays(T, 5), createdAt: 3 },
    d: { projectId: 'u', title: 'Someday task', done: false, createdAt: 4 },
    e: { projectId: 'u', title: 'Quick win', done: false, createdAt: 5 },
    g: { projectId: 'u', title: 'Big flyer', done: false, day: T, createdAt: 6 },
    g1: { projectId: 'u', title: 'First part', done: true, parentId: 'g', day: Y, createdAt: 7 },
    g2: { projectId: 'u', title: 'Second part', done: false, parentId: 'g', day: Y, minutes: 45, createdAt: 8 },
  },
  income: {}, ideas: {}, changes: {}, meta: {},
};
const srv = spawn('python3', ['-m', 'http.server', '8768'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(s => { if (!localStorage.getItem('command-center-local-v1')) localStorage.setItem('command-center-local-v1', s); }, JSON.stringify(seed));
  await page.goto('http://localhost:8768/index.html');
  const day = d => page.locator(`#strip .day[data-day="${d}"]`);
  await day(T).waitFor();
  assert.equal((await day(Y).locator('.miss').textContent()).trim(), '1');
  assert.equal(await day(T).locator('.miss').count(), 0);
  assert.deepEqual((await page.locator('#day-list .item > .row .t').allTextContents()).sort(), ['Big flyer', 'Today one', 'Today two']);
  assert.match(await page.textContent('#ring-label'), /0 of 3/);
  // Steps sit inside their big task, smaller, with minutes; grouped under a project heading.
  const grp = page.locator('#day-list .item', { hasText: 'Big flyer' });
  assert.deepEqual(await grp.locator('.step .t').allTextContents(), ['First part', 'Second part']);
  assert.match(await grp.locator('.step', { hasText: 'Second part' }).textContent(), /45m/);
  assert.match(await page.textContent('#day-list .grp-h'), /Uthon/);
  assert.equal(await grp.locator('.step-count').textContent(), '1/2');
  // Fold: steps hide, the next step shows on one line.
  await grp.locator('[data-fold]').click();
  assert.equal(await page.locator('#day-list .item', { hasText: 'Big flyer' }).locator('.step').count(), 0);
  assert.match(await page.locator('#day-list .item', { hasText: 'Big flyer' }).locator('.next-step').textContent(), /Second part/);
  await page.locator('#day-list .item', { hasText: 'Big flyer' }).locator('[data-fold]').click();
  // Row actions live behind one button.
  assert.ok(await page.locator('#day-list .item', { hasText: 'Today one' }).locator('[data-deltask]').isHidden());
  assert.deepEqual(await page.locator('#earlier .t').allTextContents(), ['Missed thing']);
  await page.click('#move-all');
  await page.waitForFunction(() => document.querySelectorAll('#day-list .item').length === 4);
  assert.equal(await day(Y).locator('.miss').count(), 0);
  assert.ok(!(await page.isVisible('#day-done')));
  for (const t of ['Missed thing', 'Today one', 'Today two']) await page.locator('#day-list .item', { hasText: t }).locator('input').check();
  assert.ok(!(await page.isVisible('#day-done')));
  await page.locator('#day-list .step', { hasText: 'Second part' }).locator('input').check();
  await page.waitForSelector('#day-done', { state: 'visible' });
  assert.match(await page.textContent('#ring-label'), /4 of 4/);
  // Future day: empty, no From earlier.
  await day(TM).click();
  assert.equal(await page.locator('#day-list .t').count(), 0);
  assert.ok(!(await page.isVisible('#earlier')));
  // Panel on tomorrow: Not scheduled has the someday task; schedule it.
  await page.locator('.card', { hasText: 'Uthon' }).click();
  assert.deepEqual(await page.locator('#p-unsched .t').allTextContents(), ['Someday task', 'Quick win']);
  await page.locator('#p-unsched [data-sched]').first().click();
  await page.waitForFunction(() => [...document.querySelectorAll('#p-tasks .t')].some(e => e.textContent === 'Someday task'));
  assert.equal(await page.locator('#p-unsched .t').count(), 1);
  // Ticking an unscheduled task files it under today, done, instead of making it vanish.
  await page.locator('#p-unsched .item', { hasText: 'Quick win' }).locator('input').click();
  await page.waitForFunction(() => document.querySelectorAll('#p-unsched .t').length === 0);
  // New task lands on the selected day.
  await page.fill('#nt-title', 'Tomorrow new'); await page.press('#nt-title', 'Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('#p-tasks .t')].some(e => e.textContent === 'Tomorrow new'));
  await page.click('#panel-close');
  assert.deepEqual(await page.locator('#day-list .item .t').allTextContents(), ['Someday task', 'Tomorrow new']);
  // Past day: scheduling and new tasks go to today, never into the past.
  await day(Y).click();
  await page.locator('.card', { hasText: 'Uthon' }).click();
  await page.fill('#nt-title', 'Added on a past day'); await page.press('#nt-title', 'Enter');
  await page.click('#panel-close');
  await day(T).click();
  await page.waitForFunction(() => [...document.querySelectorAll('#day-list .t')].some(e => e.textContent === 'Added on a past day'));
  // Ticked steps never count as missed on their old day.
  assert.equal(await day(Y).locator('.miss').count(), 0);
  assert.ok((await page.locator('#day-list .done .t').allTextContents()).includes('Quick win'));
  // Phone: no sideways scroll.
  await page.setViewportSize({ width: 360, height: 800 });
  await day(T).click();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(over <= 0, 'horizontal overflow ' + over);
  if (process.env.SHOT_DIR) {
    const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ph.addInitScript(s => { if (!localStorage.getItem('command-center-local-v1')) localStorage.setItem('command-center-local-v1', s); }, JSON.stringify(seed));
    await ph.goto('http://localhost:8768/index.html'); await ph.waitForSelector('#strip .day');
    await ph.screenshot({ path: process.env.SHOT_DIR + '/days-phone.png', fullPage: true });
    await ph.locator('.card').first().click(); await ph.waitForTimeout(400);
    await ph.screenshot({ path: process.env.SHOT_DIR + '/days-panel.png' });
    const dk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await dk.addInitScript(s => { if (!localStorage.getItem('command-center-local-v1')) localStorage.setItem('command-center-local-v1', s); }, JSON.stringify(seed));
    await dk.goto('http://localhost:8768/index.html'); await dk.waitForSelector('#strip .day');
    await dk.screenshot({ path: process.env.SHOT_DIR + '/days-desk.png', fullPage: true });
  }
  assert.deepEqual(errs, []);
  console.log('DAYS PASS');
} finally { await browser.close(); srv.kill(); }
