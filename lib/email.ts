import { mailbox } from "./email-transport.mjs";
import { AppError } from "./http";

/** Sends a short plain message. The address must already have been checked by emailField. */
export async function sendEmail(to: string, subject: string, text: string) {
  const box = mailbox();
  if (!box) throw new AppError(503, "Emails aren’t set up yet, so codes can’t be sent. Tell the app owner.");
  await send(box, { to: { name: "", address: to }, subject, text }, "The email couldn’t be sent. Check the address, then try again.");
}

/** To the app's own mailbox. Answering the email answers the person. */
export async function sendToOwner(subject: string, text: string, replyTo: string) {
  const box = mailbox();
  if (!box) throw new AppError(503, "Messages can’t be sent at the moment. Please try again later.");
  const message = { to: { name: "", address: box.address }, replyTo: { name: "", address: replyTo }, subject: `[Website] ${subject}`, text };
  await send(box, message, "The message couldn’t be sent. What you wrote is still here, so please try again.");
}

async function send(box: NonNullable<ReturnType<typeof mailbox>>, message: object, failed: string) {
  try {
    await box.transport.sendMail({ from: { name: "Hollyassist", address: box.address }, ...message });
  } catch (error) {
    // Only the reason, so that nobody's address ends up in the logs.
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    console.error("Email not sent:", code, responseCode);
    throw new AppError(502, failed);
  }
}
