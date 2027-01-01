import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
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
    ];
  },
};

export default config;
