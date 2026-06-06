import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, ROUTES, setupConsoleListener } from "./utils/test-setup";

test.describe("Route Crawl and Console/Page Errors Contract", () => {
  test("crawls all manifest routes and checks for shell integrity and console errors", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const browserErrors: string[] = [];
    setupConsoleListener(page, browserErrors);

    for (const route of ROUTES) {
      const targetUrl = `${BASE_URL.replace(/\/$/, "")}${route.path}`;

      // Navigate to the route
      await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);

      // Assert no browser errors occurred
      expect(browserErrors, `Route "${route.path}" had browser/console errors`).toEqual([]);

      // Assert compiled page shell wrapper is injected and visible
      const pageWrapper = page.locator(".academic-page-content, .post-content").first();
      await expect(pageWrapper).toBeVisible();

      // Assert actual page heading (h1) matches the manifest route title exactly
      const heading = page.locator("h1").first();
      await expect(heading).toBeVisible();
      const headingText = (await heading.textContent()) ?? "";
      const normalizeWhitespace = (str: string) => str.replace(/\s+/g, " ").trim();
      expect(normalizeWhitespace(headingText)).toBe(normalizeWhitespace(route.title));

      // Assert browser page title contains the manifest route title
      const pageTitle = await page.title();
      expect(pageTitle).toContain(route.title.trim());

      // Assert site nav and footer are present
      await expect(page.locator(".academic-site-nav")).toBeVisible();
      await expect(page.locator(".academic-site-footer")).toBeVisible();

      // Verify profile card on pages where it should exist (LHS sidebar)
      const profileCard = page.locator(".sidebar");
      if ((await profileCard.count()) > 0) {
        await expect(profileCard).toBeVisible();
        const cardText = (await profileCard.textContent()) ?? "";
        expect(
          cardText.trim().length,
          `${route.path}: profile sidebar should contain text`,
        ).toBeGreaterThan(0);
      }
    }
  });
});
