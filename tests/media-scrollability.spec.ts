import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';

test.describe('Media Gallery Scrollability', () => {
  test('should render the media gallery in a scrollable view with page navigation', async ({ page }) => {
    // 1. Navigate to the Media page
    await page.goto(`${BASE_URL}/media`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // 2. Assert that the scroller component is present on the page
    const scroller = page.locator('.group\\/scroller');
    await expect(scroller).toBeVisible();

    // 3. Assert that the scroll navigation affordances exist (e.g. Page dots for gallery pages)
    const pageDots = page.locator('[aria-label="Gallery pages"]');
    await expect(pageDots).toBeVisible();

    // 4. Assert that we have more than 1 page button, showing pagination works for 42 items
    const pageButtons = pageDots.locator('button');
    const buttonCount = await pageButtons.count();
    expect(buttonCount).toBeGreaterThan(1);
  });
});
