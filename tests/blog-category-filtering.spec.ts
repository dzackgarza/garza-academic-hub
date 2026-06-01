import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';

test.describe('Blog Category Filtering E2E', () => {
  test('applies a category query param to the live blog dataset', async ({ page }) => {
    await page.goto(`${BASE_URL}/blog`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    const payload = await page
      .locator('[data-component="BlogListing"]')
      .getAttribute('data-json');

    expect(payload).toBeTruthy();

    const blogListing = JSON.parse(payload as string) as {
      posts: Array<{ slug: string; categories?: string[] }>;
    };

    const categoryCounts = new Map<string, number>();
    for (const post of blogListing.posts) {
      for (const value of post.categories ?? []) {
        categoryCounts.set(value, (categoryCounts.get(value) ?? 0) + 1);
      }
    }

    const selectedCategory = Array.from(categoryCounts.entries())
      .sort((left, right) => right[1] - left[1])[0];

    expect(selectedCategory).toBeTruthy();

    const [categoryKey, count] = selectedCategory as [string, number];
    expect(count).toBeGreaterThan(0);

    const expectedSlugs = blogListing.posts
      .filter((post) => post.categories?.includes(categoryKey))
      .map((post) => post.slug)
      .sort();

    await page.goto(
      `${BASE_URL}/blog?category=${encodeURIComponent(categoryKey)}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.waitForTimeout(1500);

    await expect
      .poll(() => page.evaluate(() => window.location.search))
      .toBe(`?category=${encodeURIComponent(categoryKey)}`);

    const renderedPostLinks = page.locator('main article a[href^="/website/blog/"]');
    await expect(renderedPostLinks).toHaveCount(expectedSlugs.length);

    const renderedSlugs = (
      await renderedPostLinks.evaluateAll((links) =>
        links.map((link) => {
          const href = (link as HTMLAnchorElement).href;
          return href.split('/').pop() ?? '';
        }),
      )
    ).sort();

    expect(renderedSlugs).toEqual(expectedSlugs);
  });
});
