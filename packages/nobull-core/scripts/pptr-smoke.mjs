import puppeteer from 'puppeteer';
import fs from 'fs/promises';

await fs.mkdir('tmp', { recursive: true });

const b = await puppeteer.launch(); // bundled Chromium
const p = await b.newPage();
await p.goto('https://example.com', { waitUntil: 'domcontentloaded' });
await p.screenshot({ path: 'tmp/example.png' });
console.log('SMOKE_OK tmp/example.png');
await b.close();