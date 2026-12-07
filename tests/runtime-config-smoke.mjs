import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const scenario = process.argv[2];
const production = scenario === 'prod';
const apiUrl = production ? 'https://admin.malich.dev' : 'https://admin-test.malich.dev';
const frontendUrl = production ? 'https://malich.dev' : 'https://test.malich.dev';
const internalUrl = 'http://api:8080';
process.env.API_URL = apiUrl;
if (scenario === 'public-fallback') delete process.env.API_INTERNAL_URL;
else process.env.API_INTERNAL_URL = internalUrl;
process.env.NG_TRUST_PROXY_HEADERS = 'x-forwarded-host,x-forwarded-proto';
process.env.RUNTIME_TEST_SECRET = 'must-never-be-public';

const project = {
  id: 1, slug: 'runtime-fixture', title: 'Runtime fixture', short_desc: 'Runtime test',
  description: 'SSR and hydration fixture.', thumbnail: 'fixture.png', technologies: [],
  screenshots: [], seo_enabled: true, home_page: true, published: true,
  created_at: '2026-01-01', updated_at: '2026-01-01',
};
const page = { data: [project], current_page: 1, last_page: 1, per_page: 9, total: 1, from: 1, to: 1 };
const slugs = { projects: [], realizations: [], jobs: [], education: [], certifications: [] };
const detailPath = '/api/v1/projects/translated/slug/runtime-fixture';
const fixture = url => url.includes('/slugs') ? slugs
  : url.includes('/paginated') ? page : url.includes('/slug/') ? project : [];

const nativeFetch = globalThis.fetch;
const serverRequests = [];
// No real public or Docker API is needed, but the actual Angular interceptors/cache run.
globalThis.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.startsWith(`${apiUrl}/api/`) || url.startsWith(`${internalUrl}/api/`)) {
    serverRequests.push(url);
    return Promise.resolve(Response.json(fixture(url)));
  }
  return nativeFetch(input, init);
};
const { reqHandler } = await import('../dist/PortfolioFrontend/server/server.mjs');
const result = Promise.withResolvers();
const forwarded = { 'x-forwarded-host': new URL(frontendUrl).host, 'x-forwarded-proto': 'https' };
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/__runtime-result' && req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const report = JSON.parse(Buffer.concat(chunks).toString());
      res.end('ok');
      if (report.error) result.reject(new Error(report.error));
      else result.resolve(report);
    } else if (req.url === '/project/runtime-fixture' && !req.headers['x-raw-ssr']) {
      const response = await nativeFetch(`${origin}${req.url}`, {
        headers: { ...forwarded, 'x-raw-ssr': '1' },
      });
      const html = await response.text();
      assert.equal(response.status, 200, html.slice(0, 1000));
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.ok(html.includes('Runtime fixture'));
      assert.ok(html.includes(`${apiUrl}/storage/fixture.png`));
      assert.ok(html.includes(frontendUrl));
      assert.ok(!html.includes(internalUrl), 'Internal Docker origin leaked into SSR HTML');
      assert.ok(!html.includes('must-never-be-public'), 'Secret leaked into SSR HTML');
      const match = html.match(/<script[^>]*id="[^"]*-state"[^>]*>(.*?)<\/script>/s);
      assert.ok(match, 'Expected Angular TransferState');
      const state = JSON.parse(match[1]);
      assert.deepEqual(state['public-runtime-config'], { apiUrl, frontendUrl });
      // Check Angular's built-in HTTP cache separately from our custom home-summary cache.
      assert.ok(Object.values(state).some(value => value && value.u === `${apiUrl}${detailPath}`),
        'Expected a public URL in the built-in HTTP transfer cache');
      const script = `<script>(${browserProbe})(${JSON.stringify({ apiUrl, detailPath, project, page })})</script>`;
      res.setHeader('Content-Type', 'text/html');
      res.end(html.replace('</head>', `${script}</head>`));
    } else {
      // Forwarding headers are supplied by the test's trusted reverse proxy.
      Object.assign(req.headers, forwarded);
      reqHandler(req, res);
    }
  } catch (error) {
    res.statusCode = 500;
    res.end('Runtime smoke failed');
    result.reject(error);
  }
});

let browser;
let profile;
let timeout;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  var origin = `http://127.0.0.1:${server.address().port}`;
  const sitemap = await nativeFetch(`${origin}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  assert.ok((await sitemap.text()).includes(`<loc>${frontendUrl}</loc>`));
  const home = await nativeFetch(`${origin}/`);
  const homeHtml = await home.text();
  assert.equal(home.status, 200);
  assert.ok(!homeHtml.includes(internalUrl), 'Internal origin leaked into homepage cache keys');
  const homeState = JSON.parse(homeHtml.match(/<script[^>]*id="[^"]*-state"[^>]*>(.*?)<\/script>/s)[1]);
  const homeKeys = Object.keys(homeState).filter(key => key.startsWith('home-summary:'));
  assert.equal(homeKeys.length, 5, 'Expected all five custom homepage cache entries');
  assert.ok(homeKeys.every(key => key.includes(`${apiUrl}/api/v1/`)));
  const chrome = process.env.CHROME_BIN || [
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
  ].find(existsSync);
  assert.ok(chrome, 'Set CHROME_BIN to a Chromium/Chrome executable');
  profile = await mkdtemp(join(tmpdir(), 'portfolio-runtime-chrome-'));
  browser = spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`,
    '--window-size=1440,1000', `${origin}/project/runtime-fixture`,
  ], { stdio: 'ignore' });
  browser.once('error', result.reject);
  timeout = setTimeout(() => result.reject(new Error('Browser hydration timed out')), 40_000);
  const report = await result.promise;
  assert.ok(report.publicRequests.some(url => url.includes('/paginated')), 'Expected a public API call after client navigation');
  assert.ok(serverRequests.some(url => url.endsWith(detailPath)), 'SSR did not request the detail API');
  const transport = scenario === 'public-fallback' ? apiUrl : internalUrl;
  assert.ok(serverRequests.every(url => url.startsWith(`${transport}/api/`)), JSON.stringify(serverRequests));
  console.log(`${scenario}: SSR transport, public snapshot, SEO, sitemap, HTTP cache and browser navigation passed.`);
} finally {
  clearTimeout(timeout);
  if (browser && browser.exitCode === null) {
    browser.kill();
    await once(browser, 'exit');
  }
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  globalThis.fetch = nativeFetch;
  if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}

function browserProbe({ apiUrl, detailPath, project, page }) {
  const realFetch = window.fetch.bind(window);
  const publicRequests = [];
  const errors = [];
  window.addEventListener('error', event => errors.push(event.message));
  window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
  const realError = console.error;
  console.error = (...args) => { errors.push(args.join(' ')); realError(...args); };
  window.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes('api:8080')) {
      errors.push('Browser attempted to call Docker API');
      return Promise.reject(new Error(errors.at(-1)));
    }
    if (url.startsWith(`${apiUrl}/api/`)) {
      publicRequests.push(url);
      return Promise.resolve(Response.json(url.includes('/paginated') ? page : url.includes('/slug/') ? project : []));
    }
    // Keep asset/image requests local to this self-contained test.
    if (url.startsWith(`${apiUrl}/storage/`)) return Promise.resolve(new Response(''));
    return realFetch(input, init);
  };
  const waitFor = async (predicate, description) => {
    const end = Date.now() + 20_000;
    while (!predicate()) {
      if (Date.now() > end) throw new Error(`Timed out: ${description}; ${errors.join('; ')}`);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  };
  window.addEventListener('DOMContentLoaded', async () => {
    try {
      const host = document.querySelector('app-project-details-page');
      const heading = host?.querySelector('h1');
      if (!host || !heading) throw new Error('Expected server-rendered detail page');
      await waitFor(() => !document.querySelector('app-root')?.hasAttribute('ngh') &&
        !host.hasAttribute('ngh'), 'detail hydration');
      await new Promise(resolve => setTimeout(resolve, 500));
      if (host.querySelector('h1') !== heading) throw new Error('Hydration replaced SSR nodes');
      if (publicRequests.some(url => url.endsWith(detailPath))) throw new Error('Hydration refetched a cached detail request');
      const link = document.querySelector('app-detail-more a[href="/projects"]');
      if (!link) throw new Error('Expected a client-side navigation link');
      link.click();
      await waitFor(() => publicRequests.some(url => url.includes('/paginated')), 'public API after navigation');
      if (errors.length) throw new Error(errors.join('; '));
      await realFetch('/__runtime-result', { method: 'POST', body: JSON.stringify({ publicRequests }) });
    } catch (error) {
      await realFetch('/__runtime-result', { method: 'POST', body: JSON.stringify({ error: String(error) }) });
    }
  });
}
