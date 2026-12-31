import { test, expect, Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const dest = "../docs/screens";
const liveClaude = process.env.TEST_CLAUDE === "yes";
mkdirSync(dest, { recursive: true });
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
}
async function checkEngine(p: Page) {
  if (liveClaude)
    await expect(p.locator(".summary")).toContainText("Claude Haiku 4.5", {
      timeout: 75000,
    });
}
if (liveClaude) {
  test("confirm a sample and obtain a paid Claude report with usage", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .locator("main")
      .getByText("Ruby authenticity check", { exact: true })
      .click();
    await expect(page.locator(".summary")).toContainText("Local rubric");
    await button(page, "Run with Claude").click();
    await button(page, "Confirm & analyze").click();
    await checkEngine(page);
    await expect(button(page, "Run with Claude")).toHaveCount(0);
    await expect(
      page.getByText("Check an outcome guarantee", { exact: true }),
    ).toBeVisible();
    await fits(page);
    await page.screenshot({ path: dest + "/claude.png" });
    await button(page, "History").click();
    await expect(page.getByRole("dialog")).toContainText(
      /claude-haiku-4-5.*[1-9]\d* input \/ [1-9]\d* output tokens/,
    );
  });
}
test("evidence, correction, approval and reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  await page.screenshot({ path: dest + "/today.png" });
  await page
    .locator("main")
    .getByText("Blue sapphire consultation", { exact: true })
    .click();
  await expect(page.getByRole("article")).toBeVisible();
  await expect(page.locator("audio")).toHaveJSProperty("readyState", 4);
  await page.screenshot({ path: dest + "/case.png" });
  await page
    .getByRole("article")
    .getByText(/unclear\] carats/)
    .click();
  await expect(page.locator("#t3")).toBeFocused();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime),
    )
    .toBeGreaterThan(9);
  await button(page, "Customer draft").click();
  await expect(page.locator(".preview")).not.toContainText(
    /unclear|five carats/i,
  );
  await button(page, "Approve draft").click();
  await expect(button(page, "Copy approved")).toBeVisible();
  await button(page, "Edit draft").click();
  await page.getByLabel("Greeting").selectOption("Hi");
  await button(page, "Save draft").click();
  await expect(
    page.getByText("needs re-approval", { exact: true }),
  ).toBeVisible();
  await button(page, "Approve draft").click();
  await expect(button(page, "Copy approved")).toBeVisible();
  await button(page, "Edit source").click();
  await page.getByLabel("Message t3").fill("Five carats.");
  await page.getByLabel(/Checked · Unclear text/).check();
  await button(page, "Save source").click();
  await expect(page.getByText(/Previous draft retired/)).toBeVisible();
  await expect(button(page, "Copy approved")).toHaveCount(0);
  await button(page, "Confirm & analyze").click();
  await checkEngine(page);
  await expect(
    page.getByRole("heading", { name: "Interaction quality" }),
  ).toBeVisible();
  await button(page, "Customer draft").click();
  await expect(page.locator(".preview")).toContainText("Five carats.");
  await button(page, "Approve draft").click();
  await expect(button(page, "Copy approved")).toBeVisible();
  await page.reload();
  await button(page, "Customer draft").click();
  await button(page, "Copy approved").click();
  await expect(page.getByRole("status")).toContainText("copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Five carats.");
  expect(copied).not.toMatch(
    /score|approval|internal|coach|unclear|priority|risk/i,
  );
  await button(page, "Email").click();
  await button(page, "Copy approved").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Warm regards");
  await page.screenshot({ path: dest + "/draft.png" });
  await button(page, "Follow-up").click();
  await page.getByLabel("Case status").selectOption("waiting");
  await page.getByLabel("Owner").fill("Demo reviewer");
  await page.getByLabel("Internal note").fill("Confirm the size");
  await button(page, "Save follow-up").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Demo reviewer · waiting")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile navigation, evidence and filters", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await fits(page);
  await page.screenshot({ path: dest + "/mobile.png", fullPage: true });
  await page
    .locator("main")
    .getByText("Ruby authenticity check", { exact: true })
    .click();
  await page.getByText("Check an outcome guarantee", { exact: true }).waitFor();
  await fits(page);
  await page
    .getByRole("article")
    .filter({ hasText: "Check an outcome guarantee" })
    .getByRole("button", { name: /10:22.*guarantees/ })
    .click();
  await expect(page.locator("#t2")).toBeFocused();
  await expect(page.locator("#t2")).toBeVisible();
  await fits(page);
  await button(page, "Open menu").click();
  await page.getByRole("link", { name: "Insights", exact: true }).click();
  await expect(page.getByText("Customer concerns")).toBeVisible();
  await page.getByLabel("Channel").selectOption("whatsapp");
  await expect(page.getByText("Small sample.", { exact: false })).toBeVisible();
  await fits(page);
  await page.setViewportSize({ width: 320, height: 620 });
  await fits(page);
});
test("a phone can run a new analysis with the built-in file, without a login", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await button(page, "New analysis").click();
  const modal = page.getByRole("dialog");
  await expect(page.getByLabel("Reviewer key")).toHaveCount(0);
  await button(page, "Chat export").click();
  await expect(modal.getByLabel("Case title")).toHaveValue(
    "Synthetic · Ruby certification",
  );
  await fits(page);
  await modal.getByRole("checkbox", { name: /permission/ }).check();
  await button(page, "Review source").click();
  await button(page, "Confirm & analyze").click();
  await expect(page.getByLabel("Confirm role for Advisor")).toHaveValue("team");
  await expect(page.getByLabel("Confirm role for Customer")).toHaveValue(
    "customer",
  );
  await fits(page);
  await button(page, "Run analysis").click();
  await checkEngine(page);
  await expect(page.getByText("Score breakdown", { exact: false })).toBeVisible(
    { timeout: 65000 },
  );
  await fits(page);
  await button(page, "History").click();
  await button(page, "Delete case").click();
  await button(page, "Delete permanently").click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
});
for (const [label, file, customer, team] of [
  ["WhatsApp", "04-reference.txt", "Customer", "Team"],
  ["WhatsApp", "20-chat.png", "Left", "Right"],
  ["Google Meet", "19-meet.txt", "Customer", "Team"],
  ["Recording", "24-sales.mp4", "", ""],
  ["Recording", "23-noisy.m4a", "", ""],
]) {
  test("new upload " + file, async ({ page }) => {
    if (file === "04-reference.txt")
      await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    await button(page, "New analysis").click();
    await expect(page.getByLabel("Reviewer key")).toHaveCount(0);
    const modal = page.getByRole("dialog");
    await modal.getByRole("button", { name: label }).click();
    await modal.getByLabel("Choose files").setInputFiles("../samples/" + file);
    await modal.getByLabel("Case title").fill("Synthetic QA " + file);
    await expect(button(page, "Review source")).toBeInViewport({ ratio: 1 });
    await modal.getByRole("checkbox", { name: /permission/ }).check();
    await button(page, "Review source").click();
    await expect(
      page.getByRole("heading", { name: "Synthetic QA " + file, exact: true }),
    ).toBeVisible();
    await expect(button(page, "Edit source")).toBeVisible({ timeout: 55000 });
    await button(page, "Edit source").click();
    if (customer) {
      await page
        .getByLabel("Role for " + customer, { exact: true })
        .selectOption("customer");
      await page
        .getByLabel("Role for " + team, { exact: true })
        .selectOption("team");
    } else {
      await page
        .getByLabel("Role t1", { exact: true })
        .selectOption("customer");
      await page.getByLabel("Role t2", { exact: true }).selectOption("team");
    }
    await button(page, "Save source").click();
    await expect(button(page, "Edit source")).toBeVisible();
    await button(page, "Confirm & analyze").click();
    await checkEngine(page);
    await expect(
      page.getByText("Score breakdown", { exact: false }),
    ).toBeVisible({ timeout: 50000 });
    if (label !== "WhatsApp") {
      await button(page, "Customer draft").click();
      await expect(page.locator(".preview")).toContainText("Thank you");
      if (label === "Google Meet") {
        await expect(page.locator(".preview")).toContainText("emerald");
        await button(page, "Approve draft").click();
        await button(page, "Copy approved").click();
        await expect
          .poll(() => page.evaluate(() => navigator.clipboard.readText()))
          .toContain("emerald");
      }
    }
    await button(page, "History").click();
    await button(page, "Delete case").click();
    await button(page, "Delete permanently").click();
    await expect(
      page.getByRole("heading", { name: "Today", exact: true }),
    ).toBeVisible();
  });
}
