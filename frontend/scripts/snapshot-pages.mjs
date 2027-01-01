// Post-build: render every prerendered route in a real browser and write the
// rendered app into its dist/<path>/index.html. Without this a crawler that
// doesn't run JavaScript (including ad review) sees only a title, one line of
// description and the nav — i.e. a "low value content" page. The SPA uses
// createRoot(), which replaces #root on mount, so users are unaffected.
// Runs in the deploy workflow after `npm run build` (needs Chromium).
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { fixStaticLinks } from './staticLinks.mjs';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const API_HOST = 'api.fasttypinglab.com';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

// Every prerendered route. The leaderboard is live data only — a snapshot could
// bake in a loading or error message, so it keeps its plain version.
// The sign-in forms have no page content to capture, so they stay plain too.
const SKIP = new Set(['/leaderboard', '/login', '/signup']);
const paths = readdirSync(DIST, { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f === 'index.html' || f.endsWith('/index.html'))
  .map((f) => `/${f.slice(0, -'index.html'.length).replace(/\/$/, '')}`)
  .filter((p) => !SKIP.has(p));
// Read every target up front: the server must keep serving the unmodified shell.
const files = new Map(paths.map((p) => [p, join(DIST, p, 'index.html')]));
const originals = new Map([...files.values()].map((f) => [f, readFileSync(f, 'utf8')]));

// GitHub Pages also serves the home file for every URL that isn't prerendered
// (404.html -> /?p=), so clear the home snapshot there before it paints.
const HOME_GUARD = `<script>if(!/^\\/(index\\.html)?$/.test(location.pathname))document.getElementById('root').innerHTML=''</script>`;

// Top-level JSON-LD types prerender already put in <head>.
const headTypes = (html) =>
  [...html.slice(0, html.indexOf('</head>')).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap((m) => [JSON.parse(m[1])].flat())
    .map((block) => block['@type']);

const server = createServer((req, res) => {
  let file = join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) file = join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(originals.get(file) ?? readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const context = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } });
// Only our own files and read-only API calls: no analytics hits, no writes.
await context.route('**/*', async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  if (url.hostname === '127.0.0.1') return route.continue();
  if (url.hostname === API_HOST && req.method() === 'GET') {
    try {
      const response = await route.fetch({ timeout: 10000 });
      return await route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
    } catch { return route.abort(); }
  }
  return route.abort();
});

let done = 0;
const failed = [];
const pages = new Set(files.keys());
const unlinked = new Set();
for (const [path, file] of files) {
  const page = await context.newPage();
  try {
    await page.goto(base + path, { waitUntil: 'load' });
    // Only React renders <main>; the prerendered fallback already has an <h1>,
    // so waiting on any heading would pass even if the app never started.
    await page.waitForSelector('#root main h1, #root main h2', { state: 'attached', timeout: 15000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
    const source = originals.get(file);
    const rendered = await page.evaluate((inHead) => {
      // <Seo> renders its JSON-LD inside #root; drop what <head> already has.
      for (const el of document.querySelectorAll('#root script[type="application/ld+json"]')) {
        if ([JSON.parse(el.textContent)].flat().every((b) => inHead.includes(b['@type']))) el.remove();
      }
      // Countdowns and "this week" blocks would be frozen at deploy time.
      for (const el of document.querySelectorAll('#root [data-live]')) el.remove();
      // Scroll-reveal animations leave below-the-fold blocks at opacity 0.
      for (const el of document.querySelectorAll('#root [style]')) {
        if (el.style.opacity === '0') { el.style.opacity = ''; el.style.transform = ''; }
      }
      // Never publish a failed live-data widget (e.g. scores when the API is down).
      for (const el of document.querySelectorAll('#root p, #root div')) {
        if (!el.children.length && /^(Could not load|Failed to load|Loading)\b/.test(el.textContent.trim())) el.remove();
      }
      return document.getElementById('root').innerHTML;
    }, headTypes(source));
    const { html, dropped } = fixStaticLinks(rendered, pages);
    dropped.forEach((href) => unlinked.add(href));
    const start = source.indexOf('<div id="root">');
    const end = source.lastIndexOf('</body>');
    if (start === -1 || end === -1) throw new Error('no #root in file');
    const guard = path === '/' ? `\n  ${HOME_GUARD}` : '';
    writeFileSync(file, `${source.slice(0, start)}<div id="root">${html}</div>${guard}\n  ${source.slice(end)}`, 'utf8');
    done++;
  } catch (err) {
    failed.push(`${path}: ${err.message.split('\n')[0]}`);
  }
  await page.close();
}
await browser.close();
server.close();

console.log(`✓ snapshotted ${done}/${files.size} pages`);
if (unlinked.size) console.log(`links with no static page (href removed): ${[...unlinked].join(' ')}`);
if (failed.length) console.warn(`not snapshotted (kept the plain version):\n  ${failed.join('\n  ')}`);
if (done < files.size * 0.9) process.exit(1);
