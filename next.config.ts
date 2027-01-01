import type { NextConfig } from "next";
import { PUBLIC_PATHS } from "./site/pages";

const config: NextConfig = {
  poweredByHeader: false,
  // The app and the website each have a layout of their own, so neither could hold the page for a wrong address.
  experimental: { globalNotFound: true },
  // The summary PDF: a library that reads its own files, and the fonts it puts in the document.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/api/trips/*/summary": ["./assets/fonts/*.ttf"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Invite and personal links are secrets, so never pass them to other sites or search engines.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      // Only the website is for search engines. A later rule wins over an earlier one.
      ...PUBLIC_PATHS.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "index, follow" }] })),
    ];
  },
};

export default config;
