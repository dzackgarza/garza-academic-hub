import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as TOML from 'smol-toml';
import { BASE_URL, ROUTES } from './utils/test-setup';
import { waitForPageReady } from './utils/readiness';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const galleriesPath = path.resolve(__dirname, '../content/.meta/databases/galleries.toml');

// Resolve route dynamically to avoid hardcoding specific content route literals
const ABOUT_ROUTE = ROUTES.find((r) => r.source === 'content/about.md')!.path;

test.describe('Media Gallery Contract', () => {
  test('renders the about page media gallery with exact data-to-DOM mapping', async ({ page }) => {
    // 1. Parse the galleries database directly from the source galleries.toml file on disk
    const galleriesData = TOML.parse(readFileSync(galleriesPath, 'utf8')) as {
      items: Array<{
        type: 'Image' | 'Video';
        tags: string[];
        src?: string;
        url?: string;
        caption: string;
      }>;
    };
    expect(galleriesData.items.length).toBeGreaterThan(0);

    // 2. Navigate to the page where the media gallery is embedded
    await page.goto(`${BASE_URL.replace(/\/$/, '')}${ABOUT_ROUTE}`, { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // 3. Locate the MediaGallery component island
    const mediaGallery = page.locator('[data-component="MediaGallery"]');
    await expect(mediaGallery).toBeVisible();

    // 4. Assert each item in the source database maps to a corresponding rendered DOM element
    for (const item of galleriesData.items) {
      if (item.type === 'Image') {
        // Images are rendered as buttons with title=caption and containing an img with src
        const button = mediaGallery.locator(`button[title="${item.caption}"]`);
        await expect(button).toBeVisible();
        const img = button.locator('img');
        await expect(img).toBeVisible();
        
        // Assert the image source matches
        const src = await img.getAttribute('src');
        expect(src).toBe(item.src);
      } else if (item.type === 'Video') {
        // Videos are rendered as anchor links with href=url and title=caption
        const link = mediaGallery.locator(`a[href="${item.url}"]`);
        await expect(link).toBeVisible();
        
        // Assert the title attribute matches the caption
        const title = await link.getAttribute('title');
        expect(title).toBe(item.caption);
      }
    }
  });
});

