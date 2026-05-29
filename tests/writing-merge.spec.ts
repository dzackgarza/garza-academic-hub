import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';

test.describe('Writing Page Consolidated Collection', () => {
  test('should merge Archive and Expository into a single collection', async ({ page }) => {
    // 1. Visit the Writing page
    await page.goto(`${BASE_URL}/writing`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // 2. Assert that the old headings "Archive" and "Expository" do not exist
    const archiveHeading = page.locator('h2', { hasText: 'Archive' });
    await expect(archiveHeading).not.toBeVisible();

    const expositoryHeading = page.locator('h2', { hasText: 'Expository' });
    await expect(expositoryHeading).not.toBeVisible();

    // 3. Assert that the single collection component is visible and hydrated
    const collection = page.locator('[data-component="AcademicCollection"]');
    await expect(collection).toBeVisible();
  });
});
