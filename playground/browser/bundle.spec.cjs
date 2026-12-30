const { test, expect } = require("@playwright/test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
test("opening only the exported HTML still displays the graph, examples and source", async ({
  page,
}) => {
  const url = pathToFileURL(path.resolve(__dirname, "../dist/index.html")).href;
  await page.goto(url);
  await expect(page.locator('[data-node="app"]')).toBeVisible();
  await page.locator(".example").last().click();
  await page.locator("#mermaid").click();
  await expect(page.locator("#source")).toContainText("Customers");
});
