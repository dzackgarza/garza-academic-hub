import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';

test.describe('Media Gallery', () => {
  test('renders the about page media gallery from the live gallery dataset', async ({ page }) => {
    await page.goto(`${BASE_URL}/about`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    await expect(page.getByRole('heading', { name: 'Media' })).toBeVisible();

    const mediaGallery = page.locator('[data-component="MediaGallery"]');
    await expect(mediaGallery).toBeVisible();

    const imageTiles = mediaGallery.getByRole('button');
    const videoLinks = mediaGallery.getByRole('link');
    const renderedItems = (await imageTiles.count()) + (await videoLinks.count());
    expect(renderedItems).toBeGreaterThan(1);
  });
});
