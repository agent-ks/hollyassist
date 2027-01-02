import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Consent } from "@/components/consent";
import { PageViews } from "@/components/page-views";
import { KEEP_INSTALL_PROMPT } from "@/components/install-prompt";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hollyassist",
  description: "Family trips, shared.",
  appleWebApp: { capable: true, title: "Hollyassist", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17513f" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_PROMPT }} />
        <Consent />
        {children}
        <PageViews app />
      </body>
    </html>
  );
}
