// Visual check: node tools/shot.mjs [out-dir] — screenshots the built app with headless Chrome.
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';

const out = process.argv[2] || 'shots';
const url = process.env.URL || 'http://127.0.0.1:8765/tow-boogie-v2-hull.html';
const W = Number(process.env.W || 1680);
const H = Number(process.env.H || 1000);
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(600);
if (process.env.PRE) await page.evaluate(process.env.PRE);
await wait(300);

const steps = (process.env.STEPS ?? 'perspective,bow,top,bottom,side,front,rear').split(',').filter(Boolean);
for (const v of steps) {
  await page.evaluate((v) => document.querySelector(`[data-view="${v}"]`).click(), v);
  await wait(900);
  await page.screenshot({ path: `${out}/view-${v}.png` });
}
for (const d of (process.env.DISPLAYS || '').split(',').filter(Boolean)) {
  await page.evaluate(() => document.querySelector('[data-view="perspective"]').click());
  await page.evaluate((d) => document.querySelector(`[data-display="${d}"]`).click(), d);
  await wait(900);
  await page.screenshot({ path: `${out}/display-${d}.png` });
}
if (process.env.EXTRA) await page.evaluate(process.env.EXTRA);
await wait(500);
await page.screenshot({ path: `${out}/final.png`, fullPage: !!process.env.FULL });
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
