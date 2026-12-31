// Capture a fresh local sandbox. Use only synthetic fixtures and an empty test database.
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
  await hold("AstroLaabh   /   A review shift with synthetic conversations", 6);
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
    "1   /   Import an authorized WhatsApp export. Screenshots are supported too.",
    7,
  );
  await click("Review source");
  await button("Edit source").waitFor();
  await hold(
    "Check the original wording and identify who spoke before scoring.",
    5,
  );
  await map("Customer", "Team");
  await hold(
    "Roles and a verified team member are separate. Leave an unknown name blank.",
    6,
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
  await upload("Recording", "../.local/new.wav", "Order details by email");
  await page.getByRole("dialog").getByRole("combobox").selectOption("support");
  await hold("2   /   Upload a new two-voice WAV as a support call.", 5);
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
  await expect(page.locator("audio")).toHaveJSProperty("readyState", 4);
  await hold(
    "3   /   In this hand-aligned sample, the gemstone quantity is unclear.",
    6,
  );
  await click("Customer draft");
  await hold(
    "The draft requests clarification. No quantity has been guessed.",
    6,
  );
  await click("Approve draft");
  await button("Copy approved").waitFor();
  await hold("For this test, approve the clarification-only version first.", 4);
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
    "4   /   Insights shows how many cases contain each concern, with the denominator.",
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
  await context.close();
  await browser.close();
  copyFileSync(await video.path(), "../.local/walk.webm");
}
