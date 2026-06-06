import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, ROUTES } from "./utils/test-setup";

test.describe("Internal Link Validity Contract", () => {
  test("crawls all pages, collects internal links, and validates them via HTTP GET", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const visitedUrls = new Set<string>();
    const discoveredLinks = new Set<string>();

    for (const route of ROUTES) {
      const targetUrl = `${BASE_URL}${route.path}`;
      visitedUrls.add(targetUrl);

      await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);

      // Collect internal links
      const anchors = page.locator("a");
      const anchorCount = await anchors.count();
      for (let i = 0; i < anchorCount; i++) {
        const href = await anchors.nth(i).getAttribute("href");
        if (!href) continue;

        // Skip external absolute links, tel/mailto, and same-page anchor hashes
        if (
          href.startsWith("http://") ||
          href.startsWith("https://") ||
          href.startsWith("mailto:") ||
          href.startsWith("tel:") ||
          href.startsWith("#")
        ) {
          continue;
        }

        const resolvedUrl = new URL(href, page.url()).toString();
        discoveredLinks.add(resolvedUrl);
      }
    }

    // Validate all gathered links via fast HTTP GET requests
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
});
