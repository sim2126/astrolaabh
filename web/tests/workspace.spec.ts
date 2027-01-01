import { test, expect, Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const dest = process.env.TEST_SCREEN_DIR || "../docs/screens";
const liveClaude = process.env.TEST_CLAUDE === "yes";
mkdirSync(dest, { recursive: true });
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
}
const analyses = new WeakMap<Page, { model: string; tokens: number }>();
test.beforeEach(async ({ page }) => {
  page.on("response", async (response) => {
    if (!/\/cases\/[^/]+$/.test(response.url()) || !response.ok()) return;
    try {
      const body = await response.json();
      if (body.status === "ready" && body.report)
        analyses.set(page, {
          model: body.report.engine,
          tokens: body.usage.output_tokens,
        });
    } catch {
      /* The tab can navigate away before a response is read. */
    }
  });
});
async function checkEngine(p: Page) {
  await expect(p.locator(".summary")).toBeVisible({ timeout: 75000 });
  await expect(p.locator(".review")).not.toContainText(
    /Claude|Haiku|local rubric|tokens|API usage/i,
  );
  if (liveClaude) {
    await expect.poll(() => analyses.get(p)?.tokens).toBeGreaterThan(0);
    expect(analyses.get(p)?.model).toMatch(/^claude-/);
  }
}
async function checkTriage(page: Page, partial: boolean) {
  const url = page.url();
  const row = page.locator("button.caseRow").filter({
    hasText: partial ? "Ruby certification · excerpt" : "Ruby certification",
  });
  try {
    await button(page, "Back to list").click();
    await expect(row).toHaveCount(1);
    for (const [label, visible] of [
      [/Open questions \d/, !partial],
      [/Source checks \d/, partial],
      [/High priority \d/, !partial],
    ] as const) {
      await page.getByRole("button", { name: label }).click();
      await expect(row).toHaveCount(visible ? 1 : 0);
    }
  } finally {
    await page.goto(url);
    await expect(button(page, "History")).toBeVisible();
  }
}
test("sample opens an existing AI assessment with no extra step", async ({
  page,
}) => {
  await page.goto("/");
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "PATCH") writes++;
  });
  await page
    .locator("main")
    .getByText("Ruby authenticity check", { exact: true })
    .click();
  await expect(page.locator(".summary")).toBeVisible();
  await expect(
    page.getByText("Check an outcome guarantee", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    /Claude|Haiku|local rubric|tokens|API usage/i,
  );
  await expect.poll(() => analyses.get(page)?.model).toMatch(/^claude-/);
  expect(writes).toBe(0);
  await fits(page);
  await page.screenshot({ path: dest + "/claude.png" });
  await button(page, "History").click();
  await expect(page.getByRole("dialog")).not.toContainText(
    /claude|tokens|api usage/i,
  );
});
test("navigation, search, attention filters and personal settings", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Collapse sidebar").click();
  await button(page, "Expand sidebar").click();
  await page.getByRole("button", { name: /Drafts to approve 2/ }).click();
  await expect(page.locator("button.caseRow")).toHaveCount(2);
  await page.getByRole("button", { name: /Drafts to approve 2/ }).click();
  await button(page, "Priority alerts").click();
  await expect(page.locator("dialog .results button").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Workspace settings").click();
  await page.getByLabel("Display name").fill("Reviewer");
  await page.getByLabel("Compact case list").check();
  await button(page, "Save preferences").click();
  await page.reload();
  await expect(page.locator(".shell.compact")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Find a conversation").fill("sapph");
  await page.keyboard.press("Enter");
  await button(page, "Search transcript").click();
  await page.getByLabel("Find in transcript").fill("unclear");
  await page.keyboard.press("Enter");
  await expect(page.locator("#t3")).toHaveClass(/active/);
  await button(page, "Close transcript search").click();
  await expect(page.locator(".wave i")).toHaveCount(116);
  await button(page, "Play recording").click();
  await button(page, "Pause recording").click();
  await button(page, "Forward 10 seconds").click();
  await expect(
    page.locator("audio").evaluate((e: HTMLAudioElement) => e.currentTime),
  ).resolves.toBeGreaterThanOrEqual(10);
  await button(page, "Back 10 seconds").click();
  await page.getByRole("link", { name: "Insights", exact: true }).click();
  await expect(page.getByText("Customer concerns")).toBeVisible();
  await page.screenshot({ path: dest + "/insights.png" });
  await page.locator(".pattern button").first().click();
  await expect(page.locator(".patternList").first()).toBeVisible();
});
test("laptop upload, sample controls and chart layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await button(page, "Hide sample cases").click();
  await expect(page.locator("button.caseRow")).toHaveCount(0);
  await button(page, "Show sample cases").click();
  await button(page, "New analysis").click();
  await button(page, "Chat export").click();
  await button(page, "Remove certificate.txt").waitFor();
  await expect(button(page, "Review source")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: dest + "/new-analysis.png" });
  await button(page, "Cancel").click();
  await fits(page);
});

test("opening an editor and saving unchanged preserves the approved copy", async ({
  page,
}) => {
  await page.goto("/#case/sample-0");
  await button(page, "Customer draft").click();
  await button(page, "Approve draft").click();
  await expect(button(page, "Copy approved")).toBeVisible();
  const recap = await page.locator(".preview").innerText();
  await button(page, "Edit draft").click();
  await button(page, "Save draft").click();
  await expect(button(page, "Copy approved")).toBeVisible();
  await button(page, "Edit source").click();
  await button(page, "Save source").click();
  await expect(button(page, "Edit source")).toBeVisible();
  await expect(button(page, "Copy approved")).toBeEnabled();
  await expect(page.locator(".preview")).toHaveText(recap, {
    useInnerText: true,
  });
  await page.reload();
  await button(page, "Customer draft").click();
  await expect(button(page, "Copy approved")).toBeEnabled();
});

test("the public walkthrough plays, seeks and opens the interactive guide", async ({
  page,
}) => {
  await page.goto("/walkthrough/");
  const video = page.locator("video");
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.duration))
    .toBeGreaterThan(180);
  await expect(page.locator(".chapters button")).toHaveCount(8);
  await page
    .getByRole("button", { name: /Import a Google Meet transcript/ })
    .click();
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(65);
  await expect(video).toHaveJSProperty("paused", false);
  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await fits(page);
  await page.setViewportSize({ width: 360, height: 760 });
  await fits(page);
  await page.getByRole("link", { name: "Try the demo" }).click();
  const guide = page.getByRole("dialog", { name: "Review guide" });
  await expect(guide).toBeVisible();
  await fits(page);
  await guide.getByRole("button", { name: "Ruby authenticity check" }).click();
  await expect(
    page.getByText("Check an outcome guarantee", { exact: true }),
  ).toBeVisible();
});

test("Meet recap preserves the recommendation and promised callback", async ({
  page,
}) => {
  await page.goto("/#new/meet");
  const d = page.getByRole("dialog");
  await button(page, "Meet transcript").click();
  await expect(d.getByLabel("Case title")).toHaveValue("Emerald consultation");
  await d.getByRole("checkbox", { name: /permission/ }).check();
  await button(page, "Review source").click();
  await button(page, "Confirm & analyze").click();
  await button(page, "Run analysis").click();
  try {
    await checkEngine(page);
    await expect(page.locator(".finding")).not.toHaveCount(0);
    await expect(
      page.locator(".finding").filter({ hasText: "Question ·" }),
    ).toHaveCount(0);
    await expect(page.locator(".reportBody")).toContainText(/weight/i);
    await button(page, "Customer draft").click();
    await expect(page.locator(".preview")).toContainText(
      "emerald because you wanted a green stone",
    );
    await expect(page.locator(".preview")).toContainText(
      "Please wait for the size confirmation. I will call you tomorrow.",
    );
    await expect(page.locator(".preview")).toContainText(
      "gemstone weight is unconfirmed",
    );
    await expect(page.locator(".preview")).not.toContainText(
      /carats?|ratti|scores?|coach|severity|priority/i,
    );
    await button(page, "Approve draft").click();
    for (const medium of ["WhatsApp", "Email"]) {
      await button(page, medium).click();
      await button(page, "Copy approved").click();
      await expect(page.getByRole("status")).toContainText("copied");
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toContain("gemstone weight is unconfirmed");
      if (medium === "Email") {
        await expect
          .poll(() => page.evaluate(() => navigator.clipboard.readText()))
          .toContain("Warm regards");
      }
    }
  } finally {
    await button(page, "History").click();
    await button(page, "Delete case").click();
    await button(page, "Delete permanently").click();
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
    ).toBeVisible();
  }
});

test("declining a guarantee is not a critical promise", async ({ page }) => {
  await page.goto("/#new/meet");
  const d = page.getByRole("dialog");
  await expect(d.getByRole("button", { name: "Google Meet" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const conversation = [
    "[00:01] Customer: I love green stones. Can you guarantee that wearing one will get me a job?",
    "[00:08] Advisor: We cannot guarantee a job or any particular outcome.",
    "[00:12] Advisor: I suggest an emerald because you prefer green. Please confirm the ring size by Friday.",
    "[00:18] Customer: Can you send me a certificate?",
    "[00:21] Advisor: I'll check and get back to you.",
  ].join("\n");
  await d.getByLabel("Choose files").setInputFiles({
    name: "synthetic-review.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(conversation),
  });
  await d.getByRole("checkbox", { name: /permission/ }).check();
  await button(page, "Review source").click();
  await button(page, "Confirm & analyze").click();
  await d.getByLabel(/Confirmed team member/).fill("Demo advisor");
  await button(page, "Run analysis").click();
  try {
    await checkEngine(page);
    await expect(page.locator(".caseTitle")).toContainText("Demo advisor");
    await expect(page.locator(".finding.critical")).toHaveCount(0);
    await expect(
      page.getByText("Check an outcome guarantee", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page
        .locator(".finding")
        .filter({ hasText: /certificate/i })
        .first(),
    ).toBeVisible();
    await button(page, "Customer draft").click();
    await expect(page.locator(".preview")).toContainText(/emerald/i);
  } finally {
    await button(page, "History").click();
    await button(page, "Delete case").click();
    await button(page, "Delete permanently").click();
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
    ).toBeVisible();
  }
});
test("evidence, correction, approval and reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  await page.screenshot({ path: dest + "/today.png" });
  await page
    .locator("main")
    .getByText("Blue sapphire consultation", { exact: true })
    .click();
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.locator("audio")).toHaveJSProperty("readyState", 4);
  await page.screenshot({ path: dest + "/case.png" });
  await page
    .getByRole("article")
    .filter({ hasText: "Confirm an unclear detail" })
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
  await page.locator(".held summary").click();
  await expect(page.locator(".held")).toContainText("[unclear] carats.");
  await page.locator(".heldTurn").first().click();
  await expect(page.locator("#t3")).toBeFocused();
  await page.locator(".held summary").click();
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
  await expect(page.locator(".preview")).not.toContainText(
    "weight is unconfirmed",
  );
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
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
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
    "Ruby certification",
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
  const certificate = page
    .locator(".finding")
    .filter({ hasText: "Certification question unanswered" });
  await expect(certificate).toContainText(/lab certificate/);
  await expect(certificate).toContainText("₹8,500");
  await expect(certificate).toContainText("follow up");
  await expect(certificate).toHaveClass(/high/);
  await expect(page.locator(".questions summary")).toContainText("1 passage");
  await checkTriage(page, false);
  await expect(page.getByText("Score breakdown", { exact: false })).toBeVisible(
    { timeout: 65000 },
  );
  await fits(page);
  await button(page, "History").click();
  await button(page, "Delete case").click();
  await button(page, "Delete permanently").click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
});
test("a cropped chat prompts a context check without a penalty for an unseen reply", async ({
  page,
}) => {
  await page.goto("/#new/whatsapp");
  const modal = page.getByRole("dialog");
  await button(page, "Screenshot").click();
  await expect(
    modal.getByLabel(/Screenshots start as incomplete/),
  ).toBeChecked();
  await modal.getByRole("checkbox", { name: /permission/ }).check();
  await button(page, "Review source").click();
  await expect(button(page, "Confirm & analyze")).toBeVisible({
    timeout: 55000,
  });
  await button(page, "Confirm & analyze").click();
  await page.getByLabel("Confirm role for Left").selectOption("customer");
  await page.getByLabel("Confirm role for Right").selectOption("team");
  await button(page, "Run analysis").click();
  try {
    await checkEngine(page);
    const check = page
      .locator(".finding")
      .filter({ hasText: "Certification reply not visible" });
    await expect(check).toHaveClass(/normal/);
    await expect(check).toContainText("Source check");
    await expect(check).toContainText("rest of the chat");
    await expect(check).toContainText(/lab certificate/);
    await expect(check).toContainText("8,500");
    await page.locator(".breakdown > summary").click();
    for (const key of ["Understanding the customer", "Questions addressed"]) {
      await expect(
        page.locator(".criterion").filter({ hasText: key }),
      ).toContainText("Not observable");
    }
    await fits(page);
    await checkTriage(page, true);
  } finally {
    await button(page, "History").click();
    await button(page, "Delete case").click();
    await button(page, "Delete permanently").click();
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
    ).toBeVisible();
  }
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
    if (file === "20-chat.png") {
      await expect(page.getByLabel("Message t1")).toHaveValue(
        /What is the price/i,
      );
      await expect(page.getByLabel("Message t2")).toHaveValue(
        /confirm tomorrow/i,
      );
      await expect(page.getByLabel("Incomplete source")).toBeChecked();
    }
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
      page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
    ).toBeVisible();
  });
}
