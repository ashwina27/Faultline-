/** Draws the 3D feature icons again: `npm run icons`. Needs Chrome. The pictures are saved in public/icons. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

interface Icons { names: string[]; draw(n: string): string }
const server = await createServer({ configFile: false, root: '.', server: { port: 4391 }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.message)); await page.goto(`${server.resolvedUrls!.local[0]}scripts/icons/index.html`);
await page.waitForFunction(() => (window as never as { icons?: Icons }).icons, null, { timeout: 60000 });
mkdirSync('public/icons', { recursive: true });
for (const name of await page.evaluate(() => (window as never as { icons: Icons }).icons.names)) {
  const url = await page.evaluate((n) => (window as never as { icons: Icons }).icons.draw(n), name); writeFileSync(`public/icons/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
