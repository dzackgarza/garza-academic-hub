import { test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL } from './utils/test-setup';
import { waitForPageReady } from './utils/readiness';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ManifestRoute {
  path: string;
  type: string;
}

function getRoutes(): { path: string; name: string }[] {
  const manifestPath = path.resolve(
    __dirname,
    '..',
    '.generated',
    'site-manifest.json',
  );
  const raw = readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(raw) as { routes: ManifestRoute[] };
  return manifest.routes.map((r) => ({
    path: r.path,
    name: r.path === '/' ? 'home' : r.path.replace(/^\//, '').replace(/\//g, '-'),
  }));
}

const ROUTES = getRoutes();

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'laptop-half', width: 720, height: 900 },
  { name: 'desktop', width: 1440, height: 900 },
];

test.describe('Spot-Check Artifact Generator (No Assertions / Manual Human Verification Only)', () => {
  for (const viewport of VIEWPORTS) {
    test(`Generate current-build screenshots for ${viewport.name} viewport`, async ({ page }) => {
      // Enable longer timeout for the generation run
      test.setTimeout(240000);

      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      for (const route of ROUTES) {
        // Navigate to the route
        await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
        
        // Wait for page to be ready (hydration and MathJax complete)
        await waitForPageReady(page);
        
        // Save screenshot to test-results/spot-checks/
        const filename = `${route.name}-${viewport.name}.png`;
        const filepath = path.join(__dirname, '..', 'test-results', 'spot-checks', filename);
        
        await page.screenshot({
          path: filepath,
          fullPage: true,
        });
      }
    });
  }
});

