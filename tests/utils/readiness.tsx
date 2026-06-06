import { type ConsoleMessage, expect, type Page, type Response } from "@playwright/test";

/**
 * Waits for the page to be fully loaded and hydrated:
 * 1. Main content wrapper is visible.
 * 2. All [data-component] React islands have completed hydration (no placeholder comments remain).
 * 3. MathJax startup promise is completed if MathJax is present.
 */
export async function waitForPageReady(page: Page) {
  // 1. Wait for visible .academic-page-content or .post-content
  await page.locator(".academic-page-content, .post-content").first().waitFor({ state: "visible" });

  // 2. Wait for React island hydration (presence of actual rendered child elements)
  await expect
    .poll(
      async () => {
        return await page.evaluate(() => {
          const elements = document.querySelectorAll("[data-component]");
          for (const el of elements) {
            if (!el.firstElementChild) {
              return false; // still waiting for React rendering to mount children
            }
          }
          return true;
        });
      },
      {
        message:
          "React island hydration timed out: some data-component elements do not contain any rendered children",
        timeout: 10000,
      },
    )
    .toBe(true);

  // 3. Wait for MathJax startup promise if it exists
  await page.evaluate(async () => {
    const mathjax = (window as Record<string, unknown>).MathJax as
      | Record<string, unknown>
      | undefined;
    if (mathjax && typeof mathjax === "object" && "startup" in mathjax) {
      const startup = mathjax.startup as Record<string, unknown> | undefined;
      if (startup && typeof startup === "object" && "promise" in startup) {
        await (startup.promise as Promise<unknown>);
      }
    }
  });
}

export async function navigateAndReady(page: Page, url: string) {
  const consoleMsgs: string[] = [];
  const errors: string[] = [];
  const responses: string[] = [];
  const consoleHandler = (msg: ConsoleMessage) => {
    consoleMsgs.push(`[${msg.type()}] ${msg.text()}`);
  };
  const errorHandler = (err: Error) => {
    errors.push(err.stack || err.message);
  };
  const responseHandler = (res: Response) => {
    responses.push(`${res.status()} ${res.url()}`);
  };
  page.on("console", consoleHandler);
  page.on("pageerror", errorHandler);
  page.on("response", responseHandler);

  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);
  } catch (err) {
    console.error(`\n=== navigateAndReady failure diagnostics for ${url} ===`);
    console.error(`Browser console outputs:\n${consoleMsgs.join("\n")}`);
    console.error(`Browser page errors:\n${errors.join("\n")}`);
    console.error(`HTTP Responses:\n${responses.join("\n")}`);
    console.error(`=========================================================\n`);
    throw err;
  } finally {
    page.off("console", consoleHandler);
    page.off("pageerror", errorHandler);
    page.off("response", responseHandler);
  }
}
