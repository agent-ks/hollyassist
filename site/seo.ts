import type { Metadata } from "next";
import { NAME, SITE_URL } from "./config";

const PICTURE = { url: "/site/share.png", width: 1200, height: 630, alt: "Hollyassist: plan family trips together and split the costs fairly" };

/** What search engines and shared links show for a page. */
export function seo(path: string, title: string, description: string): Metadata {
  const full = path === "/" ? title : `${title} | ${NAME}`;
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: NAME, locale: "en_AU", url: path, title: full, description, images: [PICTURE] },
    twitter: { card: "summary_large_image", title: full, description, images: [PICTURE] },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
  };
}
/** Where a page sits, shown by some search engines in place of its address. */
export const trail = (...steps: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE_URL + path })),
});
