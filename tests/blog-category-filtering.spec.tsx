import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, ROUTES } from "./utils/test-setup";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const postsJsonPath = path.resolve(__dirname, "../.generated/blog/posts.json");

const CANONICAL_CATEGORY = "Introductory Notes";
const BLOG_ROUTE = ROUTES.find(
  (r) => r.source.endsWith("blog/index.md") || r.source.endsWith("blog.md"),
)!.path;

test.describe("Blog Category Filtering E2E", () => {
  test("applies a category query param to the live blog dataset", async ({ page }) => {
    // 1. Read the posts data directly from the source posts.json database file on disk
    const postsData = JSON.parse(readFileSync(postsJsonPath, "utf8")) as Array<{
      slug: string;
      categories?: string[];
    }>;

    // 2. Find the expected slugs for our canonical category from the source database
    const expectedSlugs = postsData
      .filter((post) => post.categories?.includes(CANONICAL_CATEGORY))
      .map((post) => post.slug)
      .sort();

    // Verify our test fixture is present in the database to ensure we have a valid test
    expect(
      expectedSlugs.length,
      `Expected database posts to have category "${CANONICAL_CATEGORY}"`,
    ).toBeGreaterThan(0);

    // 3. Load the blog page (using the dynamic blog route string)
    await page.goto(`${BASE_URL.replace(/\/$/, "")}${BLOG_ROUTE}`, {
      waitUntil: "domcontentloaded",
    });
    await waitForPageReady(page);

    // 4. Navigate directly to the category-filtered URL
    await page.goto(
      `${BASE_URL.replace(/\/$/, "")}${BLOG_ROUTE}?category=${encodeURIComponent(CANONICAL_CATEGORY)}`,
      { waitUntil: "domcontentloaded" },
    );
    await waitForPageReady(page);

    // 5. Assert the query param is correct in the browser
    await expect
      .poll(() => page.evaluate(() => window.location.search))
      .toBe(`?category=${encodeURIComponent(CANONICAL_CATEGORY)}`);

    // 6. Assert the rendered DOM article count and slugs match the payload data exactly
    const hrefPrefix = `/website${BLOG_ROUTE}/`;
    const renderedPostLinks = page.locator(`main article a[href^="${hrefPrefix}"]`);
    await expect(renderedPostLinks).toHaveCount(expectedSlugs.length);

    const renderedSlugs = (
      await renderedPostLinks.evaluateAll((links) =>
        links.map((link) => {
          const href = (link as HTMLAnchorElement).href;
          return href.split("/").pop() ?? "";
        }),
      )
    ).sort();

    expect(renderedSlugs).toEqual(expectedSlugs);
  });
});
