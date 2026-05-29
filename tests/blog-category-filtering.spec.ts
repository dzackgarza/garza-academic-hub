import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'http://localhost/website';

test.describe('Blog Category Filtering E2E', () => {
  test('correctly filters and renders posts matching secondary category "Resources"', async ({ page }) => {
    // Navigate to the blog page with the Resources category query parameter
    await page.goto(`${BASE_URL}/blog?category=Resources`, { waitUntil: 'domcontentloaded' });
    
    // Wait for the React component to mount and filter the posts
    await page.waitForTimeout(1500);

    // Assert that the post card "Recommendations: Undergraduate Resources" is visible
    const postLink = page.locator('a', { hasText: 'Recommendations: Undergraduate Resources' });
    await expect(postLink).toBeVisible();
  });
});
