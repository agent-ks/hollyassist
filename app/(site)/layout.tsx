import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/site/config";
import { Shell } from "@/site/shell";

// The public website. Its code is in /site: this folder only gives each page its address.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Hollyassist",
  appleWebApp: { capable: true, title: "Hollyassist" },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d3f0f0", colorScheme: "light" };

export default function Layout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
