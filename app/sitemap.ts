import type { MetadataRoute } from "next";
import { SITE_URL } from "@/site/config";
import { ARTICLES } from "@/site/content/help";
import { PAGES } from "@/site/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...ARTICLES.map((a) => `/help/${a.slug}`)].map((path) => ({ url: SITE_URL + (path === "/" ? "" : path) }));
}
