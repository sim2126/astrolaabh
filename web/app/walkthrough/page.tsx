import type { Metadata } from "next";
import Walkthrough from "./walkthrough";
import "./watch.css";

export const metadata: Metadata = {
  title: "Product walkthrough · AstroLaabh",
  description:
    "Follow a chat, a screenshot, an imported Google Meet transcript and a recorded call through a quality review.",
};

export default function Page() {
  return <Walkthrough />;
}
