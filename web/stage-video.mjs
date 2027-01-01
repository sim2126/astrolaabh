// Keep one copy of the walkthrough and its poster in source control.
import { copyFileSync } from "node:fs";
copyFileSync("../docs/walkthrough.mp4", "public/walkthrough.mp4");
copyFileSync("../docs/screens/today.png", "public/walkthrough-cover.png");
