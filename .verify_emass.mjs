import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-mock-keychain', '--password-store=basic', '--no-first-run'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
await page.goto('http://localhost:3006/login', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.locator('input[name="username"]').fill('zhujiruo').catch(() => {});
await page.locator('input[name="password"]').fill('zhujiruo123').catch(() => {});
await page.getByRole('button', { name: /^登录$/ }).first().click().catch(() => {});
await page.waitForTimeout(2500);
await page.goto('http://localhost:3006/materials?pageNum=1&pageSize=25', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2500);
const links = await page.evaluate(() => [...document.querySelectorAll('.materials-table__link')].map((a) => a.getAttribute('href')));
await page.goto('http://localhost:3006' + links[0], { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(4500);
await page.locator('.material-detail__nav a', { hasText: '材料性质' }).first().click().catch(async () => {
  await page.getByText('材料性质', { exact: true }).first().click().catch(() => {});
});
await page.waitForTimeout(3000);
await page.locator('.ant-tabs-tab-btn', { hasText: '电子' }).first().click().catch(() => {});
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.material-detail__property-card')];
  const massCards = cards.filter((c) => (c.querySelector('h3')?.textContent ?? '').includes('有效质量'));
  return massCards.map((c) => ({
    title: c.querySelector('h3')?.textContent?.trim(),
    rows: [...c.querySelectorAll('dl > div')].map((d) => d.textContent?.replace(/\s+/g, ' ').trim()),
  }));
});
console.log(JSON.stringify(info, null, 1));
const panel = await page.$('.material-detail__property-card-grid');
if (panel) { await panel.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(600); const b = await panel.boundingBox(); if (b) await page.screenshot({ path: '/tmp/emass.png', clip: { x: b.x, y: b.y, width: Math.min(b.width, 900), height: Math.min(b.height, 420) } }); }
await browser.close();
