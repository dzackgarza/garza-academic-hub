import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { waitForPageReady } from "./utils/readiness";
import { BASE_URL } from "./utils/test-setup";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ManifestRoute {
  path: string;
  type: string;
}

function getRoutes(): { path: string; name: string }[] {
  const manifestPath = path.resolve(__dirname, "..", ".generated", "site-manifest.json");
  const raw = readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(raw) as { routes: ManifestRoute[] };
  return manifest.routes.map((r) => {
    let name = r.path.replace(/^\/+|\/+$/g, "");
    name = name === "" ? "home" : name.replace(/\//g, "-");
    return {
      path: r.path,
      name,
    };
  });
}

const ROUTES = getRoutes();

test.describe("Visual Regression Tests", () => {
  ROUTES.forEach((route) => {
    test(`Screenshot: ${route.name}`, async ({ page }) => {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);
      await expect(page).toHaveScreenshot(`${route.name}.png`, {
        maxDiffPixelRatio: 0.02,
      });
    });
  });
});
