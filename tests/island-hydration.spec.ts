import { test, expect } from '@playwright/test';
import { BASE_URL, ROUTES } from './utils/test-setup';
import { navigateAndReady } from './utils/readiness';

test.describe('React Island Hydration Contract', () => {
  test('verifies all routes hydrate dynamic components successfully', async ({ page }) => {
    test.setTimeout(120000);

    for (const route of ROUTES) {
      const targetUrl = `${BASE_URL}${route.path}`;
      await navigateAndReady(page, targetUrl);

      const componentPlaceholders = page.locator('[data-component]');
      const count = await componentPlaceholders.count();
      
      for (let i = 0; i < count; i++) {
        const el = componentPlaceholders.nth(i);
        const name = await el.getAttribute('data-component');
        // Assert that the island DOM contains children/rendered content
        const hasChildren = await el.evaluate((node) => node.firstElementChild !== null);
        expect(
          hasChildren,
          `[${route.path}] React island data-component="${name}" did not render any DOM children (failed hydration)`,
        ).toBe(true);
      }
    }
  });
});
