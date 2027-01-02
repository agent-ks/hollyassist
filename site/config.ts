// The few things about the website that are likely to change. Everything it says is in site/content.

/** Vercel gives the address of the live site, and switches to your own domain by itself once one is added. */
export const SITE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "hollyassist-umber.vercel.app"}`;
export const NAME = "Hollyassist";

/** Paste the address of each store page here when the app is published. Until then the badges say "Coming soon". */
export const STORES = { apple: "", google: "" };

/** Planned, and not for sale. Nothing in the app charges anyone. */
export const PRO_PRICE = { currency: "A$", month: "4.99", year: "39", yearAsMonth: "3.25", saving: "35%" };

/** Shown on the privacy page, by the owner's choice. */
export const CONTACT_EMAIL = "yourhollyassist@gmail.com";

/** When the privacy policy or the terms last changed. */
export const LEGAL_DATE = "2 January 2027";
