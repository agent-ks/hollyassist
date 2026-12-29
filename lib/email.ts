import { mailbox } from "./email-transport.mjs";
import { AppError } from "./http";

/** Sends a short plain message. The address must already have been checked by emailField. */
export async function sendEmail(to: string, subject: string, text: string) {
  const box = mailbox();
  if (!box) throw new AppError(503, "Emails aren’t set up yet, so codes can’t be sent. Tell the app owner.");
  try {
    await box.transport.sendMail({
      from: { name: "Hollyassist", address: box.address },
      to: { name: "", address: to },
      subject,
      text,
    });
  } catch (error) {
    // Only the reason, so that nobody's address ends up in the logs.
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    console.error("Email not sent:", code, responseCode);
    throw new AppError(502, "The email couldn’t be sent. Check the address, then try again.");
  }
}
