// Connects to the mailbox that sends codes. Used by the app, and by scripts/check-settings.mjs during the build.
import nodemailer from "nodemailer";

/** Null when the settings are missing. */
export function mailbox() {
  const address = process.env.EMAIL_ADDRESS?.trim();
  // Google shows app passwords in groups of four, so ignore the spaces.
  const password = process.env.EMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!address || !password) return null;
  const server = new URL(process.env.EMAIL_SERVER || "smtps://smtp.gmail.com:465");
  const transport = nodemailer.createTransport({
    host: server.hostname,
    port: Number(server.port),
    secure: server.protocol === "smtps:",
    auth: { user: address, pass: password },
    // Shorter than the 20 seconds that the app waits for an answer.
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
  });
  return { address, transport };
}
