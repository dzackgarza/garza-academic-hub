import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';
const testDir = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  readFileSync(path.resolve(testDir, '../.generated/site-manifest.json'), 'utf8'),
) as { routes: Array<{ path: string; type: string }> };

const ROUTES = manifest.routes;

test.describe('Site Integrity and User Navigation Flow', () => {
  test('navigates through all manifest routes in a single session and asserts integrity', async ({ page }) => {
    test.setTimeout(120000); // 2 minute timeout for the entire crawl

    const consoleErrors: string[] = [];

    // Listen to unhandled exceptions
    page.on('pageerror', (exception) => {
      consoleErrors.push(
        `[PAGE ERROR] ${exception.message}\nStack:\n${exception.stack}`,
      );
    });

    // Listen to console errors
    page.on('console', (message) => {
      if (message.type() === 'error') {
        const text = message.text();
        if (text.includes('compute-pressure') || text.includes('Permissions policy violation')) {
          return;
        }
        consoleErrors.push(`[CONSOLE ERROR] ${text}`);
      }
    });

    // Traverse every route in the manifest sequentially in the same browser context
    for (const route of ROUTES) {
      // 1. Navigate to the route
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500); // Allow brief rendering settling

      // 2. Assert no browser errors occurred
      expect(consoleErrors, `Route "${route.path}" had browser errors`).toEqual([]);

      // 3. Assert compiled page shell wrapper is injected
      const pageWrapper = page.locator('.academic-page-content, .post-content');
      await expect(pageWrapper).toBeVisible();

      // 4. Assert actual page text rendered
      const wrapperText = (await pageWrapper.textContent()) ?? '';
      expect(
        wrapperText.trim().length,
        `${route.path}: page wrapper should contain rendered text`,
      ).toBeGreaterThan(0);

      // 5. Assert site nav and footer are present
      await expect(page.locator('.academic-site-nav')).toBeVisible();
      await expect(page.locator('.academic-site-footer')).toBeVisible();

      // 6. Verify profile card on pages where it should exist (LHS sidebar)
      const profileCard = page.locator('.sidebar');
      if ((await profileCard.count()) > 0) {
        await expect(profileCard).toBeVisible();
        const cardText = (await profileCard.textContent()) ?? '';
        expect(cardText.trim().length, `${route.path}: profile sidebar should contain text`).toBeGreaterThan(0);
      }

      // 7. Verify dynamic React island hydration
      const componentPlaceholders = page.locator('[data-component]');
      const count = await componentPlaceholders.count();
      for (let i = 0; i < count; i++) {
        const el = componentPlaceholders.nth(i);
        const name = await el.getAttribute('data-component');
        const innerHtml = await el.innerHTML();
        expect(
          innerHtml.trim(),
          `[${route.path}] React island data-component="${name}" did not hydrate successfully`,
        ).not.toMatch(/<!--\s*.*placeholder\s*-->/i);
      }

      // 8. Assert SEO Heading structure (single <h1> per page for static routes)
      if (route.type === 'page') {
        const h1Elements = page.locator('h1');
        const h1Count = await h1Elements.count();
        expect(
          h1Count,
          `[${route.path}] should have exactly one <h1> heading for SEO but found ${h1Count}`,
        ).toBe(1);
      }
    }
  });

  test('simulates real user navigation clicking header links', async ({ page }) => {
    // Navigate to homepage initially
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    const pageNavLinks = ROUTES.filter((r) => r.path !== '/' && r.type === 'page');

    for (const { path } of pageNavLinks) {
      // Click the header nav link
      await page.locator(`.academic-site-nav a[href="/website${path}"]`).first().click();
      await page.waitForTimeout(1000);

      // Verify routing state matches URL path
      await expect.poll(() => page.evaluate(() => window.location.pathname)).toBe(`/website${path}`);

      // Verify page loaded successfully without a 404
      const body = await page.locator('body').textContent();
      expect(
        body?.includes('404') || body?.includes('not found'),
        `Navigating to ${path} led to a 404 error page`,
      ).toBe(false);

      // Verify main content is visible
      const content = page.locator('.academic-page-content, .post-content');
      await expect(content).toBeVisible();
    }
  });
});
