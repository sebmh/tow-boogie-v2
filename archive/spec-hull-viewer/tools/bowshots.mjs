import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.setViewport({ width: 1400, height: 900 });
await page.goto('http://127.0.0.1:8765/tow-boogie-v2-hull.html');
await page.evaluate(() => localStorage.clear());
await page.reload();
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(readFileSync('/tmp/tb-cam.js', 'utf8'));
const shots = JSON.parse(process.argv[2]);
for (const [name, args] of Object.entries(shots)) {
  await page.evaluate((a) => window.cam(...a), args);
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `/tmp/tb-shots/${name}.png`, clip: { x: 270, y: 0, width: 1130, height: 900 } });
}
await browser.close();
