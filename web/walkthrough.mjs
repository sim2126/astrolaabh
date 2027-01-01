// Capture a fresh browser workspace. Only synthetic fixtures are used.
import { chromium, expect } from "@playwright/test";
import { writeFileSync, copyFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const size = { width: 1440, height: 820 };
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: "../.local", size },
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await context.newPage();
const created = [];
page.on("response", async (r) => {
  const request = r.request();
  if (request.method() !== "POST" || !r.url().endsWith("/cases") || !r.ok())
    return;
  const { id, duplicate } = await r.json();
  const scope = request.headers()["x-demo"];
  if (!duplicate && scope && /^[a-f0-9]{32}$/.test(id))
    created.push({ url: r.url() + "/" + id, scope });
});
page.setDefaultTimeout(95000);
const video = page.video();
const start = Date.now();
const seconds = () => (Date.now() - start) / 1000;
const cues = [];
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const pause = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, process.env.PREFLIGHT ? 150 : ms),
  );
function cue(text) {
  cues.push({ text, at: seconds() });
  console.log(Math.round(seconds()), text);
}
async function hold(text, time = 5) {
  cue(text);
  await pause(time * 1000);
}
async function upload(channel, file, title) {
  await click("New analysis");
  const m = page.getByRole("dialog");
  await m.getByRole("button", { name: channel, exact: true }).click();
  await m.getByLabel("Choose files").setInputFiles(file);
  await m.getByLabel("Case title").fill(title);
  await m.getByRole("checkbox", { name: /permission/ }).check();
}
async function map(a, b) {
  await click("Edit source");
  await page
    .getByLabel("Role for " + a, { exact: true })
    .selectOption("customer");
  await page.getByLabel("Role for " + b, { exact: true }).selectOption("team");
}
async function evaluate() {
  await click("Save source");
  await button("Edit source").waitFor();
  await pause(1600);
  await click("Confirm & analyze");
  await page.getByText("Score breakdown", { exact: false }).waitFor();
}
async function focus(locator) {
  await locator.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "smooth" }),
  );
  await pause(600);
}
let sound;
try {
  await page.goto(process.env.WALK_URL || "http://127.0.0.1:3318");
  await page
    .getByRole("heading", { name: /Good (morning|afternoon|evening)/ })
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
  await hold(
    "AstroLaabh   /   Find customer issues and approve accurate recaps. All examples are synthetic.",
    5,
  );
  await page.getByRole("button", { name: /Open questions 3/ }).click();
  await hold(
    "Start with unanswered questions. Each count filters the saved cases.",
    6,
  );
  await page.getByRole("button", { name: /Open questions 3/ }).click();
  await upload(
    "WhatsApp",
    "../samples/03-guarantee.txt",
    "A question about a new job",
  );
  await hold(
    "1   /   Import a WhatsApp export with permission to review it.",
    5,
  );
  await click("Review source");
  await button("Edit source").waitFor();
  await hold(
    "Check the original wording and identify who spoke before scoring.",
    5,
  );
  await map("Customer", "Team");
  await hold(
    "Roles and identities are separate. Leave an unknown name blank.",
    5,
  );
  await evaluate();
  await hold(
    "The guarantee needs human review. Sales conversion never enters the score.",
    6,
  );
  const claim = page
    .getByRole("article")
    .filter({ hasText: "Check an outcome guarantee" });
  await claim.getByTitle("View evidence in source").first().click();
  await hold("Selecting the finding highlights the exact source message.", 5);
  await page.getByText("Score breakdown", { exact: false }).click();
  await hold(
    "Each scored criterion has evidence. Below 60% coverage, the total is withheld.",
    6,
  );
  await click("Follow-up");
  await page.getByLabel("Case status").selectOption("waiting");
  await page.getByLabel("Owner").fill("Demo reviewer");
  await page
    .getByLabel("Internal note")
    .fill("Check the guarantee with the advisor and agree on a reply.");
  await hold(
    "Set an owner and a private note. A completed report does not close the case.",
    6,
  );
  await click("Save follow-up");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await click("Back to list");
  await upload("WhatsApp", "../samples/20-chat.png", "Price follow-up");
  await hold("2   /   A WhatsApp screenshot can also start a review.", 4);
  await click("Review source");
  cue(
    "The image is read in message order. A screenshot starts as an incomplete conversation.",
  );
  await button("Edit source").waitFor();
  await hold(
    "Compare the extracted messages and times with the original before confirming roles.",
    5,
  );
  await map("Left", "Right");
  await hold(
    "Only visible evidence counts. The reviewer can fix the order or wording.",
    4,
  );
  await evaluate();
  await hold(
    "The price is still open in this excerpt. Check for replies outside the screenshot.",
    5,
  );
  await click("Back to list");
  await upload(
    "Google Meet",
    "../web/public/examples/consultation.txt",
    "Emerald ring consultation",
  );
  await hold(
    "3   /   Google Meet fallback. Import an authorized transcript when live capture is unavailable.",
    6,
  );
  await click("Review source");
  await button("Edit source").waitFor();
  await hold(
    "Check the speaker labels and the reason for recommending an emerald.",
    4,
  );
  await map("Customer", "Advisor");
  await hold(
    "Both call routes use the same source checks and consultation rubric.",
    4,
  );
  await evaluate();
  await hold(
    "The internal quality report links each assessment to the transcript.",
    4,
  );
  await click("Customer draft");
  await expect(page.locator(".preview")).toContainText(/emerald/i);
  await hold(
    "Check the recap for missing details. A flagged passage can also hide a useful next step.",
    5,
  );
  await click("Back to list");
  await upload("Recording", "../.local/new.wav", "Order details by email");
  await page.getByRole("dialog").getByRole("combobox").selectOption("support");
  await hold("4   /   Upload a new two-voice WAV as a support call.", 5);
  await click("Review source");
  cue(
    "FFmpeg normalizes the audio. Local models transcribe and separate the speakers.",
  );
  await button("Edit source").waitFor({ timeout: 80000 });
  await hold("Listen for recognition errors and check each timestamp.", 5);
  await map("Speaker 1", "Speaker 2");
  await hold(
    "The voice clusters are anonymous. A reviewer confirms the roles.",
    5,
  );
  await evaluate();
  await hold("Support calls do not require a gemstone recommendation.", 5);
  await click("Customer draft");
  await hold(
    "The recap includes source excerpts. A reviewer can remove a passage or change the greeting.",
    6,
  );
  await click("Back to list");
  await page
    .locator("main")
    .getByText("Blue sapphire consultation", { exact: true })
    .click();
  await page.getByRole("article").first().waitFor();
  await expect(page.locator("audio")).toHaveJSProperty("readyState", 4, {
    timeout: 25000,
  });
  await hold(
    "5   /   In this hand-aligned sample, the gemstone quantity is unclear.",
    6,
  );
  await click("Customer draft");
  await hold(
    "The draft requests clarification. No quantity has been guessed.",
    6,
  );
  await click("Approve draft");
  await button("Copy approved").waitFor();
  await hold(
    "For this test, approve the version that asks for clarification.",
    4,
  );
  await click("Report");
  await page
    .getByRole("article")
    .filter({ hasText: "Confirm an unclear detail" })
    .getByTitle("View evidence in source")
    .first()
    .click();
  sound = seconds();
  await hold("Listen at 00:10. The synthetic advisor says five carats.", 6);
  await click("Edit source");
  const amount = page.getByLabel("Message t3");
  await focus(amount);
  await amount.fill("Five carats.");
  await page.getByLabel(/Checked.*Unclear text/).check();
  await hold("Correct the source and mark the uncertain detail as checked.", 5);
  await click("Save source");
  await page.getByText(/Previous draft retired/).waitFor();
  await hold("The old approval is retired. Previous edits stay in History.", 6);
  await click("Confirm & analyze");
  await page.getByText("Score breakdown", { exact: false }).waitFor();
  await click("Customer draft");
  await expect(page.locator(".preview")).toContainText("Five carats.");
  await hold(
    "The new draft now includes the confirmed quantity and requires a new approval.",
    6,
  );
  await click("Edit draft");
  await page.getByLabel("Greeting").selectOption("Hello");
  await hold(
    "Select source-backed passages. Private coaching stays outside the recap.",
    5,
  );
  await click("Save draft");
  await button("Approve draft").waitFor();
  await click("Approve draft");
  await button("Copy approved").waitFor();
  await hold(
    "Reviewers approve the current version. There is no automatic delivery.",
    5,
  );
  await page.reload();
  await click("Customer draft");
  await click("Email");
  await click("Copy approved");
  await page
    .getByRole("status")
    .filter({ hasText: /copied/ })
    .waitFor();
  await hold(
    "After reload, the approved recap can be copied as email or WhatsApp text.",
    6,
  );
  await page.getByRole("link", { name: "Insights", exact: true }).click();
  await page.getByText("Customer concerns").waitFor();
  await hold(
    "6   /   Insights shows how many cases contain each concern, with the denominator.",
    6,
  );
  await page.getByLabel("Channel").selectOption("whatsapp");
  await hold(
    "Filter by channel, date or confirmed team member. Small samples need caution.",
    6,
  );
  await page.getByRole("link", { name: /Today/ }).click();
  await hold(
    "Offline evaluation   /   25 synthetic cases. All 123 checked evidence links matched.",
    7,
  );
  await hold(
    "Two clean images had no word errors. Four short audio clips had 13.1% word error.",
    7,
  );
  await hold(
    "Hinglish and quantities still need review. See the evaluation report for limits.",
    6,
  );
  const end = seconds();
  function ts(x) {
    return new Date(Math.round(x * 1000))
      .toISOString()
      .slice(11, 23)
      .replace(".", ",");
  }
  writeFileSync(
    "../.local/walk.srt",
    cues
      .map(
        ({ at, text }, i) =>
          i +
          1 +
          "\n" +
          ts(at) +
          " --> " +
          ts((cues[i + 1]?.at || end) - 0.02) +
          "\n" +
          text +
          "\n",
      )
      .join("\n"),
  );
  writeFileSync("../.local/seek.txt", String(Math.round(sound * 1000)));
} catch (error) {
  await page.screenshot({ path: "../.local/walk-error.png" });
  throw error;
} finally {
  for (const { url, scope } of created) {
    const deleted = await context.request
      .delete(url, { headers: { "X-Demo": scope } })
      .catch(() => null);
    if (!deleted?.ok()) console.warn("Could not remove a synthetic upload.");
  }
  console.log("Temporary synthetic uploads", created.length);
  await context.close();
  await browser.close();
  copyFileSync(await video.path(), "../.local/walk.webm");
}
