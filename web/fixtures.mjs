import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 600, height: 340 } });
for (const [name, left, right] of JSON.parse(
  readFileSync("../samples/expected.json", "utf8"),
).slice(19, 21)) {
  await page.setContent(`<style>body{background:#eee9e0;margin:28px;font:24px Arial}div{padding:24px;border-radius:10px;width:fit-content;background:white;margin-bottom:24px}div+div{background:#d9ffd2;margin-left:auto}small{display:block;text-align:right;font-size:15px;color:#555;margin-top:10px}</style>
  <div>${left}<small>10:42</small></div><div>${right}<small>10:45</small></div>`);
  await page.screenshot({ path: "../samples/" + name });
}
await browser.close();
