import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const outDir = path.resolve('artifacts');
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});

const errors = [];
const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
desktop.on('console', (message) => {
  if (message.type() === 'error') errors.push(`desktop console: ${message.text()}`);
});
desktop.on('pageerror', (error) => errors.push(`desktop page error: ${error.message}`));
await desktop.goto(url, { waitUntil: 'networkidle' });
await desktop.evaluate(() => document.fonts.ready);
await desktop.screenshot({ path: path.join(outDir, 'desktop-top.png'), fullPage: false });
await desktop.screenshot({ path: path.join(outDir, 'desktop-full.png'), fullPage: true });
console.log('desktop title:', await desktop.title());
console.log('desktop body height:', await desktop.evaluate(() => document.body.scrollHeight));

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
mobile.on('console', (message) => {
  if (message.type() === 'error') errors.push(`mobile console: ${message.text()}`);
});
mobile.on('pageerror', (error) => errors.push(`mobile page error: ${error.message}`));
await mobile.goto(url, { waitUntil: 'networkidle' });
await mobile.evaluate(() => document.fonts.ready);
await mobile.screenshot({ path: path.join(outDir, 'mobile-full.png'), fullPage: true });
await mobile.screenshot({ path: path.join(outDir, 'mobile-top.png'), fullPage: false });
console.log('mobile body height:', await mobile.evaluate(() => document.body.scrollHeight));
console.log('mobile overflow:', await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
console.log('errors:', errors);

await browser.close();
