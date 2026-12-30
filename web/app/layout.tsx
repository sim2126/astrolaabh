import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "@fontsource/instrument-serif/latin-400.css";
import "./style.css";
export const metadata: Metadata = {
  title: "AstroLaabh · Conversation review",
  description: "Review customer conversations and follow up on open questions.",
  robots: { index: false, follow: false },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
