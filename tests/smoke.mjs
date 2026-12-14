import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT_DIR = path.resolve(process.cwd(), 'out');

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    const fallback =
      process.env.PLAYWRIGHT_CORE_PATH ||
      'C:\\Users\\Austi\\.gemini\\antigravity\\brain\\a640865d-0048-45f1-a12a-9b93fcc15c17\\scratch\\node_modules\\playwright-core\\index.mjs';
    if (fs.existsSync(fallback)) {
      return await import(pathToFileURL(fallback).href);
    }
    throw new Error(
      'playwright-core not found. Install playwright-core or set PLAYWRIGHT_CORE_PATH.',
    );
  }
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(OUT_DIR, reqPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        filePath = path.join(OUT_DIR, '404.html');
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

if (!fs.existsSync(path.join(OUT_DIR, 'index.html'))) {
  throw new Error('Missing out/index.html. Run `npm run build` before `npm run test:e2e`.');
}

const { chromium } = await loadPlaywright();
const executablePath = findBrowserExecutable();
const { server, url } = await startStaticServer();
const browser = await chromium.launch({ executablePath, headless: true });

try {
  // Check static PWA & OG endpoints
  for (const endpoint of ['/manifest.webmanifest', '/sw.js', '/og-image.png']) {
    const res = await fetch(`${url}${endpoint}`);
    if (res.status !== 200) {
      throw new Error(`Expected 200 for ${endpoint}, got ${res.status}`);
    }
  }

  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  // 1. Marketing Home & FAQ
  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('h1');
  await page.goto(`${url}/faq/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('h1:has-text("How Lingual works.")');

  // 2. Studio Dashboard: Heatmap & 5-Min Daily Mix
  await page.goto(`${url}/learn/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=90-Day Study Activity');
  await page.getByRole('button', { name: /5-Min Daily Mix/i }).click();
  await page.waitForSelector('text=Step 1 of');
  await page.getByRole('button', { name: 'Exit Daily Mix' }).click();
  await page.waitForSelector('text=Daily Streak');

  // 3. Flashcards: Custom Card + Listen -> English + Again(1)
  await page.getByRole('button', { name: 'Flashcards' }).first().click();
  await page.getByRole('button', { name: /New Card/i }).click();
  await page.getByPlaceholder(/la cuenta/i).fill('el recibo');
  await page.getByPlaceholder(/the bill/i).fill('the receipt');
  await page.getByRole('button', { name: 'Save Card' }).click();

  // Cycle direction twice: target-to-en -> en-to-target -> audio-to-en
  await page.getByRole('button', { name: /Spanish → English/i }).click();
  await page.getByRole('button', { name: /English → Spanish/i }).click();
  await page.waitForSelector('text=Listen & Recall');

  await page.keyboard.press('Space');
  await page.keyboard.press('1'); // Again (1m)

  // 4. Micro-Stories: tap-to-define + Add to SM-2
  await page.getByRole('button', { name: 'Stories' }).first().click();
  await page.waitForSelector('text=Micro-Stories');
  await page.getByRole('button', { name: 'Hoy' }).first().click();
  await page.getByRole('button', { name: /Add to SM-2/i }).click();
  await page.waitForSelector('text=Added to SM-2');

  // 5. Conjugation: deliberate mistake + Save to Flashcards + verbCards SM-2
  await page.getByRole('button', { name: 'Conjugation' }).first().click();
  const conjInput = page.locator('#conjugation-input');
  await conjInput.fill('zzzzzz');
  await conjInput.press('Enter');
  await page.getByRole('button', { name: /Save to Flashcards/i }).click();
  await page.waitForSelector('text=Saved to Flashcards');

  // 6. Cognates Quick Quiz: answer question -> cognateCards SM-2
  await page.getByRole('button', { name: 'Cognates' }).first().click();
  await page.getByRole('button', { name: /Quick Quiz/i }).click();
  const quizButtons = page.locator('section button').filter({ hasText: /True Cognate|False Friend/i });
  if ((await quizButtons.count()) > 0) {
    await quizButtons.first().click();
  } else {
    // match-fr mode
    await page.locator('section button.rounded-xl').first().click();
  }

  // 7. Settings Modal: Cloud Sync inputs
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.waitForSelector('text=Optional Cloud Sync');
  await page.keyboard.press('Escape');

  // Verify localStorage has customVocab, verbCards, cognateCards
  const stored = await page.evaluate(() => {
    const raw = window.localStorage.getItem('lingual_state_v1');
    return raw ? JSON.parse(raw) : null;
  });
  if (!stored || !stored.progress?.es) {
    throw new Error('Missing persisted lingual_state_v1');
  }
  if ((stored.progress.es.customVocab?.length ?? 0) < 2) {
    throw new Error(`Expected >= 2 customVocab items, got ${stored.progress.es.customVocab?.length}`);
  }
  if (Object.keys(stored.progress.es.verbCards ?? {}).length < 1) {
    throw new Error('Expected verbCards SM-2 entry');
  }
  if (Object.keys(stored.progress.es.cognateCards ?? {}).length < 1) {
    throw new Error('Expected cognateCards SM-2 entry');
  }

  await context.close();
  if (consoleErrors.length || pageErrors.length) {
    throw new Error(
      `Browser errors detected: console=${JSON.stringify(consoleErrors)}, page=${JSON.stringify(pageErrors)}`,
    );
  }
  console.log('PASS: All E2E smoke checks passed with 0 console/page errors.');
} finally {
  await browser.close();
  server.close();
}
