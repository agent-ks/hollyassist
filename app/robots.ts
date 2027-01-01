import type { MetadataRoute } from "next";
import { SITE_URL } from "@/site/config";

/** The app's own pages aren't listed here: each one says "noindex", which a search engine can only read if it may look. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
