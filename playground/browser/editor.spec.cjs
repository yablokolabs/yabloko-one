const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-node="app"]')).toBeVisible({
    timeout: 8000,
  });
});

test("edit, drag, undo, redo and export the actual graph", async ({ page }) => {
  const api = page.locator('[data-node="app"]');
  await api.click();
  await page.getByLabel("Name", { exact: true }).fill("Orders service");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(api).toContainText("Orders service");
  const box = await api.boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 95, box.y + 35, { steps: 10 });
  await page.mouse.up();
  expect((await api.boundingBox()).x - box.x).toBeGreaterThan(50);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect((await api.boundingBox()).x).toBeCloseTo(box.x, 0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect((await api.boundingBox()).x - box.x).toBeGreaterThan(50);
  for (const [label, ext] of [
    ["SVG", "svg"],
    ["PNG", "png"],
    ["Mermaid", "mmd"],
  ]) {
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#exports button").filter({ hasText: label }).click(),
    ]);
    expect(dl.suggestedFilename()).toMatch(new RegExp("\\." + ext + "$"));
    const bytes = require("node:fs").readFileSync(await dl.path());
    if (ext === "png") expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    else expect(bytes.toString()).toContain("Orders service");
  }
});

test("example, zoom, source, reset and blank brief", async ({ page }) => {
  const i = page.locator("textarea#brief");
  const initial = await i.inputValue();
  await page.locator(".example").nth(1).click();
  expect(await i.inputValue()).not.toBe(initial);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.locator("#zoom")).not.toHaveText("100%");
  await page.getByRole("button", { name: "Fit to view" }).click();
  await page.getByRole("button", { name: "Mermaid", exact: true }).click();
  await expect(page.locator("#source")).toContainText("flowchart");
  await page.getByRole("button", { name: "Diagram", exact: true }).click();
  await i.fill("");
  await expect(page.locator("#generate")).toBeDisabled();
});

test("mobile fits, exposes sample graph and guide", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#generate")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth
    )
  ).toBe(true);
  await page.getByRole("button", { name: "Guide", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("real brief generates a new plan", async ({ page }) => {
  test.setTimeout(125000);
  await page
    .locator("#brief")
    .fill(
      "Studio managers use Studio Flow to approve design work. A web portal saves project details in a database. Users need to upload images and a manager must approve the design before launch."
    );
  await page.locator("#generate").click();
  await expect(page.locator("#project")).toContainText("Studio Flow", {
    timeout: 110000,
  });
  const source = await page.locator("#meta").textContent();
  console.log("Generated plan source", source);
  expect(source).toMatch(/^(Yabloko-FDE-4B|Local draft)/);
  await expect(page.locator('[data-node="files"]')).toBeVisible();
  await expect(page.locator('[data-node="db"]')).toBeVisible();
});

test("add, connect and remove components with undo and a safe title", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add component" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Redis cache");
  await page.getByLabel("Description").fill("Cache");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add node" })
    .click();
  const redis = page.locator('[data-node="custom1"]');
  await expect(redis).toContainText("Redis cache");
  await redis.click();
  await page.getByLabel("New connection to").selectOption("db");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("#source")).toContainText(
    "custom1 -->|Connects| db"
  );
  await page.locator("[data-edge]").last().click();
  await page.getByLabel("Connection label").fill("Updates");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("#source")).toContainText(
    "custom1 -->|Updates| db"
  );
  await redis.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("#source")).not.toContainText("custom1");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(redis).toBeVisible();
  await page.locator("#rename").click();
  await page.getByLabel("Diagram name").fill("<b>Trip</b>");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("#project")).toHaveText("<b>Trip</b>");
  await expect(page.locator("#project b")).toHaveCount(0);
});

test("undo and redo keep the matching example brief", async ({ page }) => {
  const input = page.locator("#brief");
  const old = await input.inputValue();
  await page.locator(".example").nth(1).click();
  const loaded = await input.inputValue();
  await page.locator("#undo").click();
  await expect(input).toHaveValue(old, { timeout: 900 });
  await page.locator("#redo").click();
  await expect(input).toHaveValue(loaded);
});

test("opening a node cancels pending generation and protects the edited draft", async ({
  page,
}) => {
  await page
    .locator("#brief")
    .fill("Teachers use Lesson Planner to create assignments in a web portal.");
  await page.locator("#generate").click();
  await page.locator('[data-node="app"]').click();
  await expect(page.locator("#generate")).toContainText("Generate diagram", {
    timeout: 800,
  });
  await page.getByLabel("Name", { exact: true }).fill("Draft service");
  await page.locator("#save").click();
  await expect(page.locator('[data-node="app"]')).toContainText(
    "Draft service"
  );
});

test("the public service design separates guidance from account access", async ({
  page,
}) => {
  await page.goto("/?example=public-services");
  await expect(page.locator('[data-node="identity"]')).toBeVisible({
    timeout: 1800,
  });
  await expect(page.locator("#source")).toContainText(
    "ai -->|Read only| content"
  );
  await expect(page.locator("#source")).not.toContainText(
    "ai -->|Authorized| services"
  );
  await page.getByRole("button", { name: "Review assumptions" }).click();
  await expect(page.getByRole("dialog")).toContainText("OWASP");
  await page.keyboard.press("Escape");
  await page.locator("#scope").selectOption("public");
  await expect(page.locator('[data-node="identity"]')).toHaveCount(0);
  await expect(page.locator('[data-node="services"]')).toHaveCount(0);
  await expect(page.locator('[data-node="ai"]')).toHaveCount(1);
  await page.locator("#undo").click();
  await expect(page.locator('[data-node="identity"]')).toHaveCount(1);
  await expect(page.locator("#scope")).toHaveValue("personal");
});

test("a short bank brief runs locally and has editable account and transfer scope", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (req) => {
    if (req.url().includes("hf.space")) requests.push(req.url());
  });
  await page.locator("#brief").fill("a bank");
  await expect(page.locator("#generate")).toBeEnabled({ timeout: 900 });
  await page.locator("#generate").click();
  await expect(page.locator("#meta")).toContainText(
    "Local draft + design rules"
  );
  await expect(page.locator("#scope")).toHaveValue("personal");
  await expect(page.locator("#source")).toContainText("Core banking");
  await expect(page.locator("#source")).not.toContainText("Payment service");
  await page.locator("#scope").selectOption("transfers");
  await expect(page.locator("#source")).toContainText("Payment service");
  await page.locator("#review-assumptions").click();
  await expect(page.getByRole("dialog")).toContainText("payee");
  await expect(page.getByRole("dialog")).not.toContainText("assistant");
  await page.keyboard.press("Escape");
  await page.locator("#scope").selectOption("public");
  await expect(page.locator("#source")).not.toContainText("Core banking");
  await page.locator("#undo").click();
  await expect(page.locator("#scope")).toHaveValue("transfers");
  expect(requests).toEqual([]);
});

test("bank example separates AI from customer accounts and restores ordinary examples", async ({
  page,
}) => {
  await page.goto("/?example=banking");
  await expect(page.locator("#source")).toContainText("Core banking", {
    timeout: 1000,
  });
  await expect(page.locator("#source")).toContainText(
    "ai -->|Read only| content"
  );
  await page.locator("#scope").selectOption("public");
  await expect(page.locator("#source")).not.toContainText("Identity provider");
  await page.locator(".example").nth(2).click();
  await expect(page.locator("#scope option[value=transfers]")).toHaveCount(0);
  await expect(page.locator("#source")).toContainText("Agency services");
});

test("unknown sparse briefs show guidance on how to get a more useful diagram", async ({
  page,
}) => {
  await page.route("https://*.hf.space/**", (route) => route.abort());
  await page.locator("#brief").fill("Design a system for the neighborhood.");
  await page.locator("#generate").click();
  await expect(page.locator("#meta")).toContainText("Local draft");
  await expect(page.locator("#brief-hint")).toBeVisible({ timeout: 1000 });
  await page.locator(".example").first().click();
  await expect(page.locator("#brief-hint")).toBeHidden();
});

test("healthcare adopting AI generates an editable design with local workflow changes", async ({
  page,
}) => {
  let submissions = 0;
  await page.route("https://*.hf.space/**", (route) => {
    submissions++;
    return route.abort();
  });
  await page.locator("#brief").fill("healthcare adopting AI");
  await page.locator("#generate").click();
  await expect(page.locator("#meta")).toContainText(
    "Local draft + design rules",
    { timeout: 1500 }
  );
  await expect(page.locator("#source")).toContainText("Human review");
  await expect(page.locator("#scope")).toHaveValue("assistant");
  await page.locator("#review-assumptions").click();
  await expect(page.getByRole("dialog")).toContainText("patient records");
  await page.keyboard.press("Escape");
  await page.locator("#scope").selectOption("analysis");
  await expect(page.locator("#source")).toContainText("Prediction");
  await page.locator("#scope").selectOption("documents");
  await expect(page.locator("#source")).toContainText("Document extraction");
  await page.locator("#undo").click();
  await expect(page.locator("#scope")).toHaveValue("analysis");
  await page.locator("#scope").selectOption("public");
  await expect(page.locator("#source")).not.toContainText("Identity provider");
  await page.locator("#scope").selectOption("assistant");
  await expect(page.locator("#source")).toContainText("Human review");
  expect(submissions).toBe(1);
  await page.goto("/?example=healthcare");
  await expect(page.locator("#project")).toContainText("Healthcare");
});
test("short non-bank briefs stay local and keep their industry", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (r) => {
    if (r.url().includes("hf.space")) requests.push(r.url());
  });
  for (const brief of ["AI in HR", "AI at sea", "Retail"]) {
    await page.locator("#brief").fill(brief);
    await expect(page.locator("#generate")).toBeEnabled({ timeout: 900 });
    await page.locator("#generate").click();
    await expect(page.locator("#meta")).toContainText(
      "Local draft + design rules"
    );
    await expect(page.locator("#source")).toContainText("review", {
      ignoreCase: true,
    });
    await expect(page.locator("#project")).toContainText(
      brief.split(" ").at(-1),
      { ignoreCase: true }
    );
  }
  expect(requests).toEqual([]);
});
