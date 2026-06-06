import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, ROUTES, setupConsoleListener } from "./utils/test-setup";

test.describe("Header Navigation Links Contract", () => {
  test("simulates real user navigation clicking header links", async ({ page }) => {
    test.setTimeout(90000);
    const browserErrors: string[] = [];
    setupConsoleListener(page, browserErrors);

    // Navigate to homepage initially
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const routePaths = new Set(ROUTES.map((r) => r.path));
    const navHrefs = await page
      .locator(".academic-site-nav a")
      .evaluateAll((anchors) =>
        anchors
          .map((anchor) => anchor.getAttribute("href"))
          .filter((href): href is string => href !== null),
      );
    const pageNavLinks = navHrefs
      .map((href) => new URL(href, BASE_URL).pathname.replace(/^\/website/, "") || "/")
      .filter((routePath) => routePath !== "/" && routePaths.has(routePath));

    for (const routePath of pageNavLinks) {
      // Click the header nav link
      await page.locator(`.academic-site-nav a[href="/website${routePath}"]`).first().click();

      // Wait for navigation and hydration to settle
      await page.waitForURL(`**/website${routePath}`);
      await waitForPageReady(page);

      // Verify page loaded successfully without a 404
      const body = await page.locator("body").textContent();
      expect(
        body?.includes("404") || body?.includes("not found"),
        `Navigating to ${routePath} led to a 404 error page`,
      ).toBe(false);

      expect(browserErrors, `Browser errors during navigation to ${routePath}`).toEqual([]);

      // Verify main content is visible
      const content = page.locator(".academic-page-content, .post-content").first();
      await expect(content).toBeVisible();
    }
  });
});
