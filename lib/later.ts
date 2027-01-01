import { after } from "next/server";

/** Runs once the answer has been sent, so that a slow provider never holds up saving. */
export const later = (work: () => Promise<void>) => after(work);
