import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL, canonicalMacros, ROUTES } from "./utils/test-setup";

test.describe("MathJax and TikZ Centering Contract", () => {
  test("verifies MathJax integrity and TikZ centering", async ({ page }) => {
    test.setTimeout(120000);

    for (const route of ROUTES) {
      const targetUrl = `${BASE_URL}${route.path}`;
      await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);

      // 1. MathJax Integrity and Custom Macros check
      const hasMathJax = await page.evaluate(
        () => typeof (window as Record<string, unknown>).MathJax !== "undefined",
      );
      if (hasMathJax) {
        const mathErrors = await page.evaluate(() => {
          const errors: string[] = [];

          // Check for mjx-merror elements
          const merrors = document.querySelectorAll("mjx-merror");
          if (merrors.length > 0) {
            errors.push(`found ${merrors.length} mjx-merror element(s)`);
          }

          // Check for data-mjx-error attributes
          const errorAttrs = document.querySelectorAll("[data-mjx-error]");
          if (errorAttrs.length > 0) {
            errors.push(`found ${errorAttrs.length} element(s) with data-mjx-error attribute`);
          }

          // Check for visible "Misplaced &" text
          const bodyText = document.body.textContent || "";
          if (bodyText.includes("Misplaced &")) {
            errors.push('visible "Misplaced &" text found on the page');
          }

          return errors;
        });

        // Fail if there are any core math compilation errors
        expect(mathErrors, `[${route.path}] MathJax compilation errors detected`).toEqual([]);

        // Validate specific Tier-1 macros
        const errorStrings: string[] = await page.evaluate(() => {
          const merrors = document.querySelectorAll("mjx-merror");
          return Array.from(merrors).map((e) => e.getAttribute("data-mjx-error") || "");
        });
        const macroErrors = errorStrings.filter((e) => canonicalMacros.some((m) => e.includes(m)));
        expect(macroErrors, `[${route.path}] undefined canonical MathJax macros detected`).toEqual(
          [],
        );
      }

      // 2. tikzcd SVG Horizontal Centering check
      const tikzcdContainers = page.locator("span.tikzcd");
      const tikzcdCount = await tikzcdContainers.count();
      if (tikzcdCount > 0) {
        const postContent = page.locator(".post-content").first();
        const contentBox = await postContent.boundingBox();
        expect(contentBox).not.toBeNull();
        const contentCenterX = contentBox!.x + contentBox!.width / 2;

        for (let i = 0; i < tikzcdCount; i++) {
          const container = tikzcdContainers.nth(i);
          const svg = container.locator("svg").first();
          const svgBox = await svg.boundingBox();
          expect(
            svgBox,
            `[${route.path}] tikzcd SVG #${i} should have a bounding box`,
          ).not.toBeNull();
          const svgCenterX = svgBox!.x + svgBox!.width / 2;
          const diff = Math.abs(svgCenterX - contentCenterX);
          expect(
            diff,
            `[${route.path}] tikzcd SVG center X (${svgCenterX.toFixed(1)}) should align with content center X (${contentCenterX.toFixed(1)}), diff=${diff.toFixed(1)}`,
          ).toBeLessThanOrEqual(1.5);
        }
      }
    }
  });
});
