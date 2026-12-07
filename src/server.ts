import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  createWebRequestFromNodeRequest,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { loadServerRuntimeConfig } from './app/core/config/runtime-config.server';
import { validateOrigin } from './app/core/config/runtime-config.model';
import {join} from 'node:path';

import { generateSitemapXml } from './sitemap-generator';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
// Don't advertise the stack in every response header.
app.disable('x-powered-by');
const angularApp = new AngularNodeAppEngine();

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const config = loadServerRuntimeConfig();
    const trustedHeaders = process.env['NG_TRUST_PROXY_HEADERS']?.split(',').map(header => header.trim());
    const url = new URL(createWebRequestFromNodeRequest(req, trustedHeaders).url);
    const frontendUrl = validateOrigin(url.origin, 'frontendUrl');
    const xml = await generateSitemapXml(config.internalApiUrl, frontendUrl);
    res.header('Content-Type', 'application/xml');
    res.header('Cache-Control', 'no-store');
    res.send(xml);
  } catch (error) {
    console.error('Sitemap generation failed:', error);
    next(); // Fallback to static sitemap.xml
  }
});

app.use((req, res, next) => {
  if (req.aborted || res.destroyed) return;

  // HTML contains deployment configuration and must not survive an environment switch in a cache.
  res.setHeader('Cache-Control', 'no-store');
  angularApp
    .handle(req)
    .then((response) => {
      if (res.destroyed) return;
      return response ? writeResponseToNodeResponse(response, res) : next();
    })
    .catch((error: unknown) => {
      // A client disconnect cancels rendering; there is no response left to send.
      if (error instanceof DOMException && error.name === 'AbortError' && (req.aborted || res.destroyed)) {
        return;
      }
      next(error);
    });
});

/**
 * Start the server if this module is the main entry point.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url)) {
  try {
    // Fail before accepting traffic; builds/route discovery do not require deployment variables.
    loadServerRuntimeConfig();
    const port = process.env['PORT'] || 4000;
    app.listen(port, (error) => {
      if (error) throw error;
      console.log(`Node Express server listening on http://localhost:${port}`);
    });
  } catch (error) {
    // Angular installs an uncaughtException listener; throwing alone can exit with code 0.
    console.error('Invalid runtime configuration:', error instanceof Error ? error.message : 'Unknown error');
    process.exitCode = 1;
  }
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
