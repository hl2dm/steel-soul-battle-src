import puppeteer from 'puppeteer-core';
import path from 'node:path';
const out = process.argv[2];
const times = process.argv.slice(3).map(Number);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('http://127.0.0.1:5175/?t=0', { waitUntil: 'load' });
await page.waitForFunction(() => window.__BATTLE_DIRECTOR__ && !document.getElementById('dreamina-pill').textContent.includes('載入中'), { timeout: 60000 });
console.log(await page.evaluate(() => document.getElementById('dreamina-pill').textContent));
const canvas = await page.$('#battle-canvas');
for (const t of times) {
  await page.evaluate((t) => { const d = window.__BATTLE_DIRECTOR__; d.seek(t); d.pause(); }, t);
  await new Promise(r => setTimeout(r, 1800));
  await canvas.screenshot({ path: path.join(out, `f_${t.toFixed(2)}.jpg`), type: 'jpeg', quality: 80 });
}
console.log('errors:', errs.slice(0, 5));
await browser.close();
