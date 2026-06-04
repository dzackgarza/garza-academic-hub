import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteConfig = JSON.parse(readFileSync(new URL('../../site-config.json', import.meta.url), 'utf8'));

const PORT = 8080;
export const BASE_URL = process.env.TEST_URL || `http://localhost:${PORT}${siteConfig.basePath}`;
export const baseOrigin = new URL(BASE_URL).origin;

const testDir = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.resolve(testDir, '../../.generated/site-manifest.json');
export const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
  routes: Array<{ path: string; type: string }>;
};

export const ROUTES = manifest.routes;

export const canonicalMacros = ['PP', 'ZZ', 'RR', 'CC', 'NN', 'QQ', 'FF', 'GL'];

export function setupConsoleListener(page: any, browserErrors: string[]) {
  page.on('pageerror', (exception: any) => {
    browserErrors.push(
      `[PAGE ERROR] ${exception.message}\nStack:\n${exception.stack}`,
    );
  });

  page.on('response', (response: any) => {
    const url = new URL(response.url());
    if (url.origin === baseOrigin && response.status() >= 400) {
      browserErrors.push(`[HTTP ${response.status()}] ${response.url()}`);
    }
  });

  page.on('console', (message: any) => {
    if (message.type() === 'error') {
      const text = message.text();
      if (text.includes('compute-pressure') || text.includes('Permissions policy violation')) {
        return;
      }
      const sourceUrl = message.location().url;
      if (sourceUrl && new URL(sourceUrl).origin !== baseOrigin) {
        return;
      }
      browserErrors.push(`[CONSOLE ERROR] ${text}`);
    }
  });
}
