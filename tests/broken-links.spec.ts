import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';
const testDir = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  readFileSync(path.resolve(testDir, '../.generated/site-manifest.json'), 'utf8'),
) as { routes: Array<{ path: string; title: string; type: string }> };

test.describe('broken links check', () => {
  manifest.routes.forEach((route) => {
    test(`all links on ${route.path} are valid and do not 404`, async ({ page }) => {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
      
      const anchors = page.locator('a');
      const count = await anchors.count();
      const urlsToCheck: string[] = [];
      
      for (let i = 0; i < count; i++) {
        const href = await anchors.nth(i).getAttribute('href');
        if (!href) continue;
        
        // Skip external absolute links, tel/mailto, and same-page anchor hashes
        if (
          href.startsWith('http://') ||
          href.startsWith('https://') ||
          href.startsWith('mailto:') ||
          href.startsWith('tel:') ||
          href.startsWith('#')
        ) {
          continue;
        }
        
        // Resolve target URL relative to the current page
        const resolvedUrl = new URL(href, page.url()).toString();
        urlsToCheck.push(resolvedUrl);
      }
      
      // Ensure all found links do not return 404
      for (const url of urlsToCheck) {
        const response = await page.request.get(url);
        expect(
          response.status(),
          `Link "${url}" found on page ${route.path} returned status ${response.status()}`
        ).toBe(200);
      }
    });
  });
});
