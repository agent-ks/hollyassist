import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import * as contact from "@/app/api/contact/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { db } from "@/lib/db";
import { CURRENCIES } from "@/lib/options";
import config from "@/next.config";
import { proxy } from "@/proxy";
import { SITE_URL } from "@/site/config";
import { ARTICLES, CATEGORIES, search } from "@/site/content/help";
import { FEATURE_GROUPS } from "@/site/content/features";
import { PAGES, PUBLIC_PATHS } from "@/site/pages";
import { Phone } from "./helpers";

const outbox = vi.hoisted(() => [] as { subject: string; text: string; replyTo: string }[]);
vi.mock("@/lib/email", () => ({
  sendEmail: async () => {},
  sendToOwner: async (subject: string, text: string, replyTo: string) => void outbox.push({ subject, text, replyTo }),
}));
const everyone = createHash("sha256").update("all messages").digest("hex");
beforeEach(() => {
  outbox.length = 0;
  return db.query("delete from login_attempts where caller = $1", [everyone]);
});

const message = (change = {}) => ({ name: "Bo", email: `${randomUUID()}@example.com`, topic: "A problem", message: "My code hasn’t arrived.", website: "", ...change });
const send = async (body: object) => (await new Phone().call(contact.POST, {}, body)).status;

test("the contact form emails the owner, who can reply to the person", async () => {
  const sent = message();
  expect(await send(sent)).toBe(200);
  expect(outbox).toEqual([{ subject: "A problem, from Bo", text: expect.stringContaining("My code hasn’t arrived."), replyTo: sent.email }]);
});

test("the contact form refuses mistakes, programs and floods", async () => {
  for (const wrong of [{ name: " " }, { email: "bo" }, { email: "a@b.com, c@d.com" }, { message: "Hi" }, { message: "x".repeat(4001) }]) {
    expect(await send(message(wrong))).toBe(400);
  }
  expect(await send(message({ website: "https://example.com" }))).toBe(200);
  expect(outbox).toEqual([]);
  // A line break in the name can't add anything to the email's headers.
  await send(message({ name: "Bo\r\nBcc: x@example.com", topic: "Something else" }));
  expect(outbox[0].subject).toBe("A question, from Bo Bcc: x@example.com");

  const { email } = message();
  const answers = [];
  for (let i = 0; i < 6; i++) answers.push(await send(message({ email })));
  expect(answers).toEqual([200, 200, 200, 200, 200, 429]);
});

test("search engines are shown every public page, and none of the app", async () => {
  const folders = readdirSync("app/(site)", { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => `/${f.name}`);
  expect([...PAGES].sort()).toEqual(["/", ...folders].sort());
  const listed = sitemap().map((p) => p.url.replace(SITE_URL, "") || "/");
  expect(listed).toEqual([...PAGES, ...ARTICLES.map((a) => `/help/${a.slug}`)]);
  expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`);

  const [first, ...others] = await config.headers!();
  expect(first).toMatchObject({ source: "/:path*", headers: expect.arrayContaining([{ key: "X-Robots-Tag", value: "noindex, nofollow" }]) });
  expect(others.map((rule) => rule.source)).toEqual(PUBLIC_PATHS);
  for (const screen of readdirSync("app/(app)")) expect(PUBLIC_PATHS.some((p) => p.startsWith(`/${screen}`))).toBe(false);
});

test("every link and picture on the website leads somewhere", () => {
  const screens = ["/login", "/signup", "/trips"];
  const known = new Set([...PAGES, ...ARTICLES.map((a) => `/help/${a.slug}`), ...screens]);
  const files = ["site", "app/(site)"].flatMap((d) => readdirSync(d, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && f !== "pages.ts").map((f) => `${d}/${f}`));
  const text = files.map((f) => readFileSync(f, "utf8")).join("\n");
  const links = [...text.matchAll(/(?:href="|\]\(|", ")(\/[^"#?)]*)/g)].map((m) => m[1]);
  expect(links.length).toBeGreaterThan(40);
  for (const link of links) expect(known.has(link), link).toBe(true);
  const pictures = [...text.matchAll(/screen(?:: |=)"(\w+)"/g)].map((m) => m[1]);
  for (const name of [...pictures, "year"]) expect(existsSync(`public/site/${name}.webp`), name).toBe(true);
});

test("the help search finds the right article first", () => {
  expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length);
  for (const a of ARTICLES) expect(CATEGORIES).toContain(a.category);
  const first = (typed: string) => search(typed)[0]?.slug;
  expect([first("split"), first("forgot my password"), first("RECEIPT"), first("can't log in"), first("who owes"), first("wifi"), first("invit")])
    .toEqual(["add-an-expense", "password-and-codes", "receipts", "password-and-codes", "settle-up", "stay-and-weather", "invite-families"]);
  expect(search("  ")).toEqual([]);
  expect(search("zebra")).toEqual([]);
});

test("what the website says about the app is true", () => {
  const coins = FEATURE_GROUPS.flatMap((g) => g.features).find((f) => f.title.includes("currencies"))!;
  expect(coins.title).toBe(`${CURRENCIES.length} currencies`);
});

test("the front page opens My trips for somebody this device remembers, unless they came from our own pages", () => {
  const visit = (headers: Record<string, string>) => proxy(new NextRequest("http://localhost/", { headers })).headers.get("location");
  expect(visit({})).toBeNull();
  expect(visit({ cookie: "hollyassist_key=x" })).toBe("http://localhost/trips");
  expect(visit({ cookie: "hollyassist_key=x", "sec-fetch-site": "same-origin" })).toBeNull();
});

test("the privacy page explains analytics, and nothing still says there is none", () => {
  const files = ["site", "app/(site)"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => `${dir}/${f}`)).filter((f) => /\.tsx?$/.test(f));
  expect(files.map((f) => readFileSync(f, "utf8")).join("\n")).not.toMatch(/no tracking|one cookie\b(?! that)|that’s the only one/i);
  const privacy = readFileSync("app/(site)/privacy/page.tsx", "utf8");
  for (const needed of ["PostHog", "Google Analytics", "https://posthog.com/privacy", "https://policies.google.com/privacy", "https://policies.google.com/technologies/partner-sites", "outside Australia", "for about a year", "for two months", "<AnalyticsSettings"]) {
    expect(privacy).toContain(needed);
  }
  for (const file of ["components/account.tsx", "components/consent.tsx"]) expect(readFileSync(file, "utf8")).toContain('href="/privacy"');
});

test("the public website names only the weather provider that the live app uses", () => {
  const files = ["site", "app/(site)"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => `${dir}/${f}`)).filter((f) => /\.tsx?$/.test(f));
  const text = files.map((f) => readFileSync(f, "utf8")).join("\n");
  expect(text).toContain("Visual Crossing");
  expect(text).not.toMatch(/open-?meteo/i);
});
