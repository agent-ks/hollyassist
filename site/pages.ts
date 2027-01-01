// Every public page. Search engines are told to skip everything that isn't listed here, because the rest is the app.
// Also read by next.config.ts, so it must not import anything that needs the browser or the database.
export const PAGES = ["/", "/features", "/pricing", "/help", "/about", "/contact", "/privacy", "/terms"];
/** Addresses that search engines may show: the pages, the help articles, and the pictures. */
export const PUBLIC_PATHS = [...PAGES, "/help/:slug", "/site/:file*", "/icon.svg", "/icon-192.png", "/icon-512.png", "/apple-icon.png"];
