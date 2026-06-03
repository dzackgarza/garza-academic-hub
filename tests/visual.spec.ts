import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';
const baseOrigin = new URL(BASE_URL).origin;
const testDir = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  readFileSync(path.resolve(testDir, '../.generated/site-manifest.json'), 'utf8'),
) as { routes: Array<{ path: string; type: string }> };

const ROUTES = manifest.routes;

// Tier-1 MathJax macros that appear in blog content
const canonicalMacros = ['PP', 'ZZ', 'RR', 'CC', 'NN', 'QQ', 'FF', 'GL'];

test.describe('Site Crawl Integrity, Layout, and Math Verification', () => {
  test('crawls all manifest routes in a single session with comprehensive validations', async ({ page }) => {
    // 3-minute timeout for the entire crawling traversal
    test.setTimeout(180000);

    const browserErrors: string[] = [];

    // Listen to unhandled exceptions
    page.on('pageerror', (exception) => {
      browserErrors.push(
        `[PAGE ERROR] ${exception.message}\nStack:\n${exception.stack}`,
      );
    });

    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.origin === baseOrigin && response.status() >= 400) {
        browserErrors.push(`[HTTP ${response.status()}] ${response.url()}`);
      }
    });

    // Listen to console errors
    page.on('console', (message) => {
      if (message.type() === 'error') {
        const text = message.text();
        if (text.includes('compute-pressure') || text.includes('Permissions policy violation')) {
          return;
        }
        const sourceUrl = message.location().url;
        if (sourceUrl && new URL(sourceUrl).origin !== baseOrigin) {
          return;
        }
        if (text.startsWith('Failed to load resource:')) {
          return;
        }
        browserErrors.push(`[CONSOLE ERROR] ${text}`);
      }
    });

    const visitedUrls = new Set<string>();
    const discoveredLinks = new Set<string>();

    for (const route of ROUTES) {
      const targetUrl = `${BASE_URL}${route.path}`;
      visitedUrls.add(targetUrl);

      // 1. Navigate to the route
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      
      // Let layout and MathJax settle
      await page.waitForTimeout(800);

      // 2. Assert no browser errors occurred
      expect(browserErrors, `Route "${route.path}" had browser errors`).toEqual([]);

      // 3. Assert compiled page shell wrapper is injected and visible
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

      // 9. MathJax Integrity and Custom Macros check
      const hasMathJax = await page.evaluate(() => typeof (window as any).MathJax !== 'undefined');
      if (hasMathJax) {
        // Wait for MathJax to complete processing
        await page.evaluate(() => (window as any).MathJax?.startup?.promise || Promise.resolve());

        const mathErrors = await page.evaluate(() => {
          const errors: string[] = [];
          
          // Check for mjx-merror elements
          const merrors = document.querySelectorAll('mjx-merror');
          if (merrors.length > 0) {
            errors.push(`found ${merrors.length} mjx-merror element(s)`);
          }

          // Check for data-mjx-error attributes
          const errorAttrs = document.querySelectorAll('[data-mjx-error]');
          if (errorAttrs.length > 0) {
            errors.push(`found ${errorAttrs.length} element(s) with data-mjx-error attribute`);
          }

          // Check for visible "Misplaced &" text
          const bodyText = document.body.textContent || '';
          if (bodyText.includes('Misplaced &')) {
            errors.push('visible "Misplaced &" text found on the page');
          }

          return errors;
        });

        // Fail if there are any core math compilation errors
        expect(mathErrors, `[${route.path}] MathJax compilation errors detected`).toEqual([]);

        // Validate specific Tier-1 macros
        const errorStrings: string[] = await page.evaluate(() => {
          const merrors = document.querySelectorAll('mjx-merror');
          return Array.from(merrors).map((e) => e.getAttribute('data-mjx-error') || '');
        });
        const macroErrors = errorStrings.filter((e) => canonicalMacros.some((m) => e.includes(m)));
        expect(macroErrors, `[${route.path}] undefined canonical MathJax macros detected`).toEqual([]);
      }

      // 10. tikzcd SVG Horizontal Centering check
      const tikzcdContainers = page.locator('span.tikzcd');
      const tikzcdCount = await tikzcdContainers.count();
      if (tikzcdCount > 0) {
        const postContent = page.locator('.post-content');
        const contentBox = await postContent.boundingBox();
        expect(contentBox).not.toBeNull();
        const contentCenterX = contentBox!.x + contentBox!.width / 2;

        for (let i = 0; i < tikzcdCount; i++) {
          const container = tikzcdContainers.nth(i);
          const svg = container.locator('svg').first();
          const svgBox = await svg.boundingBox();
          expect(svgBox, `[${route.path}] tikzcd SVG #${i} should have a bounding box`).not.toBeNull();
          const svgCenterX = svgBox!.x + svgBox!.width / 2;
          const diff = Math.abs(svgCenterX - contentCenterX);
          expect(
            diff,
            `[${route.path}] tikzcd SVG center X (${svgCenterX.toFixed(1)}) should align with content center X (${contentCenterX.toFixed(1)}), diff=${diff.toFixed(1)}`,
          ).toBeLessThanOrEqual(1.5);
        }
      }

      // 11. Pandoc Table of Contents (TOC) Position Check
      const toc = page.locator('nav.toc-card');
      if (await toc.count() > 0) {
        const header = page.locator('.post-header');
        const firstBody = page.locator('.post-content > :not(header):not(nav):not(:empty)').first();

        await expect(header).toBeVisible();
        await expect(toc).toBeVisible();
        await expect(firstBody).toBeVisible();

        const headerBox = await header.boundingBox();
        const tocBox = await toc.boundingBox();
        const bodyBox = await firstBody.boundingBox();

        if (headerBox && tocBox && bodyBox) {
          // TOC must sit below the header
          expect(
            tocBox.y,
            `[${route.path}] TOC should start after header bottom`,
          ).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 5);

          // Body text must sit below the TOC
          expect(
            bodyBox.y,
            `[${route.path}] body content should start below TOC bottom`,
          ).toBeGreaterThanOrEqual(tocBox.y + tocBox.height - 5);
        }
      }

      // 12. Responsive Sidebar and Sticky layout check
      const sidebarCard = page.locator('.academic-profile-card');
      const mainContent = page.locator('.post-content, .academic-page-content');
      if (await sidebarCard.count() > 0 && await mainContent.count() > 0) {
        // A. Verify desktop responsive layout
        await page.setViewportSize({ width: 1200, height: 900 });
        await page.waitForTimeout(100);

        const position = await sidebarCard.evaluate((el) => window.getComputedStyle(el).position);
        expect(position, `[${route.path}] sidebar should be sticky on desktop`).toBe('sticky');

        const sb = await sidebarCard.boundingBox();
        const cb = await mainContent.boundingBox();
        if (sb && cb) {
          expect(
            sb.x + sb.width,
            `[${route.path}] sidebar should end before page content starts on desktop`,
          ).toBeLessThanOrEqual(cb.x + 20);
        }

        // B. Verify TOC visibility at intermediate viewport
        const tocCard = page.locator('nav.toc-card');
        if (await tocCard.count() > 0) {
          await page.setViewportSize({ width: 800, height: 900 });
          await page.waitForTimeout(100);
          await expect(tocCard).toBeVisible();
        }

        // Restore default layout size
        await page.setViewportSize({ width: 1280, height: 720 });
      }

      // 13. Collect internal links for parallel HTTP validation
      const anchors = page.locator('a');
      const anchorCount = await anchors.count();
      for (let i = 0; i < anchorCount; i++) {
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

        const resolvedUrl = new URL(href, page.url()).toString();
        discoveredLinks.add(resolvedUrl);
      }
    }

    // 14. Lightweight Link Checker (Validate all gathered links via fast HTTP GET requests)
    console.log(`Checking ${discoveredLinks.size} unique internal links via HTTP...`);
    for (const url of discoveredLinks) {
      if (visitedUrls.has(url)) continue; // Already validated via live browser navigation
      const response = await page.request.get(url);
      expect(
        response.status(),
        `Link "${url}" returned bad HTTP status code ${response.status()}`,
      ).toBe(200);
    }
  });

  test('simulates real user navigation clicking header links', async ({ page }) => {
    // Increase test timeout for slow virtualized environments
    test.setTimeout(90000);

    const browserErrors: string[] = [];
    page.on('pageerror', (exception) => {
      browserErrors.push(`[PAGE ERROR] ${exception.message}\nStack:\n${exception.stack}`);
    });
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.origin === baseOrigin && response.status() >= 400) {
        browserErrors.push(`[HTTP ${response.status()}] ${response.url()}`);
      }
    });
    page.on('console', (message) => {
      if (message.type() === 'error') {
        const text = message.text();
        if (text.includes('compute-pressure') || text.includes('Permissions policy violation')) {
          return;
        }
        const sourceUrl = message.location().url;
        if (sourceUrl && new URL(sourceUrl).origin !== baseOrigin) {
          return;
        }
        if (text.startsWith('Failed to load resource:')) {
          return;
        }
        browserErrors.push(`[CONSOLE ERROR] ${text}`);
      }
    });

    // Navigate to homepage initially
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    const routePaths = new Set(ROUTES.map((r) => r.path));
    const navHrefs = await page.locator('.academic-site-nav a').evaluateAll((anchors) =>
      anchors
        .map((anchor) => anchor.getAttribute('href'))
        .filter((href): href is string => href !== null),
    );
    const pageNavLinks = navHrefs
      .map((href) => new URL(href, BASE_URL).pathname.replace(/^\/website/, '') || '/')
      .filter((routePath) => routePath !== '/' && routePaths.has(routePath));

    for (const routePath of pageNavLinks) {
      // Click the header nav link
      await page.locator(`.academic-site-nav a[href="/website${routePath}"]`).first().click();
      
      // Wait for navigation and hydration to settle
      await page.waitForURL(`**/website${routePath}`);
      await page.waitForLoadState('networkidle');

      // Verify page loaded successfully without a 404
      const body = await page.locator('body').textContent();
      expect(
        body?.includes('404') || body?.includes('not found'),
        `Navigating to ${routePath} led to a 404 error page`,
      ).toBe(false);

      expect(browserErrors, `Browser errors during navigation to ${routePath}`).toEqual([]);

      // Verify main content is visible
      const content = page.locator('.academic-page-content, .post-content');
      await expect(content).toBeVisible();
    }
  });
});
