import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const svg = await readFile('public/yevmiye-icon.svg', 'utf8');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const size of [48, 96, 512]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: `public/yevmiye-icon-${size}.png`, omitBackground: true });
  }
  const png = await readFile('public/yevmiye-icon-48.png');
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
  header[6] = 48; header[7] = 48; header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
  await writeFile('public/favicon.ico', Buffer.concat([header, png]));
  await copyFile('public/yevmiye-icon.svg', 'public/favicon.svg');
} finally { await browser.close(); }
