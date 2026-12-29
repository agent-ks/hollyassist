// Runs first in the Vercel build. Without working email settings nobody could sign up, so it stops the build and the
// version that is already online stays in place.
import { mailbox } from "../lib/email-transport.mjs";

const stop = (message) => {
  console.error(`${message} See “Set up the email that sends codes” in docs/DEPLOY.md.`);
  process.exit(1);
};

if (process.env.VERCEL_ENV === "production") {
  const box = mailbox();
  if (!box) stop("EMAIL_ADDRESS and EMAIL_APP_PASSWORD must both be set.");
  try {
    await box.transport.verify();
    console.log("Email settings work.");
  } catch (error) {
    if (error.code === "EAUTH") stop("The mailbox refused EMAIL_ADDRESS or EMAIL_APP_PASSWORD.");
    // A passing network fault shouldn't block a release.
    console.warn("The mailbox couldn't be reached to check it:", error.code);
  }
}
