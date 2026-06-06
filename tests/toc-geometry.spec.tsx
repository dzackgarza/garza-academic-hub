import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, ROUTES } from "./utils/test-setup";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

test.describe("TOC Geometry and Sidebar Responsive Contract", () => {
  test("verifies Table of Contents geometry and sticky/responsive sidebar layout", async ({
    page,
  }) => {
    test.setTimeout(120000);

    for (const route of ROUTES) {
      const routeCast = route as { path: string; output: string };
      const htmlPath = path.resolve(repoRoot, routeCast.output);

      let expectsTOC = false;
      let expectsSidebar = false;

      if (existsSync(htmlPath)) {
        const htmlContent = readFileSync(htmlPath, "utf8");
        expectsTOC = htmlContent.includes("toc-card");
        expectsSidebar = htmlContent.includes("academic-profile-card");
      }

      const targetUrl = `${BASE_URL.replace(/\/$/, "")}${routeCast.path}`;
      await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);

      // 1. Pandoc Table of Contents (TOC) Position Check
      const toc = page.locator("nav.toc-card");

      if (expectsTOC) {
        await expect(toc).toBeVisible();

        const header = page.locator(".post-header").first();
        const firstBody = page.locator(".post-content > :not(header):not(nav):not(:empty)").first();

        await expect(header).toBeVisible();
        await expect(firstBody).toBeVisible();

        const headerBox = await header.boundingBox();
        const tocBox = await toc.boundingBox();
        const bodyBox = await firstBody.boundingBox();

        if (headerBox && tocBox && bodyBox) {
          // TOC must sit below the header
          expect(
            tocBox.y,
            `[${routeCast.path}] TOC should start after header bottom`,
          ).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 5);

          // Body text must sit below the TOC
          expect(
            bodyBox.y,
            `[${routeCast.path}] body content should start below TOC bottom`,
          ).toBeGreaterThanOrEqual(tocBox.y + tocBox.height - 5);
        }

        // Verify all TOC links point to valid IDs on the page
        const tocAnchors = await page.locator(".toc-card a").all();
        expect(
          tocAnchors.length,
          `[${routeCast.path}] TOC card exists but contains no links`,
        ).toBeGreaterThan(0);
        for (const anchor of tocAnchors) {
          const href = await anchor.getAttribute("href");
          const text = await anchor.textContent();

          expect(href, `[${routeCast.path}] TOC link "${text}" has missing href`).not.toBeNull();
          expect(
            href!.startsWith("#"),
            `[${routeCast.path}] TOC link "${text}" href "${href}" must be a page-relative hash`,
          ).toBe(true);

          const targetId = href!.substring(1);
          const escapedId = targetId.replace(/([#;?%&,.+*~\':"!^$[\]()=>|/\\@])/g, "\\$1");
          const targetExists = (await page.locator(`#${escapedId}`).count()) > 0;
          expect(
            targetExists,
            `[${routeCast.path}] Broken TOC link: "${text.trim()}" points to href="${href}" but no element with id="${targetId}" exists on the page`,
          ).toBe(true);
        }
      } else {
        await expect(toc).not.toBeVisible();
      }

      // 2. Responsive Sidebar and Sticky layout check
      const sidebarCard = page.locator(".academic-profile-card");
      const mainContent = page.locator(".post-content, .academic-page-content").first();

      if (expectsSidebar) {
        await expect(sidebarCard).toBeVisible();
        await expect(mainContent).toBeVisible();

        // A. Verify desktop responsive layout
        await page.setViewportSize({ width: 1200, height: 900 });

        const position = await sidebarCard.evaluate((el) => window.getComputedStyle(el).position);
        expect(position, `[${routeCast.path}] sidebar should be sticky on desktop`).toBe("sticky");

        const sb = await sidebarCard.boundingBox();
        const cb = await mainContent.boundingBox();
        if (sb && cb) {
          expect(
            sb.x + sb.width,
            `[${routeCast.path}] sidebar should end before page content starts on desktop`,
          ).toBeLessThanOrEqual(cb.x + 20);
        }

        // B. Verify TOC visibility at intermediate viewport
        if (expectsTOC) {
          await page.setViewportSize({ width: 800, height: 900 });
          await expect(toc).toBeVisible();
        }

        // Restore default layout size
        await page.setViewportSize({ width: 1280, height: 720 });
      } else {
        await expect(sidebarCard).not.toBeVisible();
      }
    }
  });
});
