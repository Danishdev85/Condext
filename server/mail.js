import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const configured = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const transporter = configured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

/** Sends a one-time code email. Without SMTP settings (local dev), the code is
    printed in the server log instead — the flow stays fully testable. */
export async function sendCodeEmail(to, code, purpose) {
  const subject = purpose === "reset_password" ? "Condext — reset your password" : "Condext — verify your email";
  const text =
    `Your Condext code is ${code}\n\n` +
    (purpose === "reset_password"
      ? "Use it within 15 minutes to set a new password."
      : "Use it within 15 minutes to verify this email for your Condext account.") +
    "\nIf you did not ask for this, ignore this email.";
  if (!transporter) {
    console.log(`[Condext mail:dev] To: ${to} | ${subject} | CODE: ${code}`);
    return { delivered: false, devMode: true };
  }
  try {
    await transporter.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
    return { delivered: true, devMode: false };
  } catch (e) {
    // Never leak SMTP details to the client; log for the owner, code stays valid.
    console.error("[Condext mail] send failed:", e.code || e.message);
    return { delivered: false, devMode: false, failed: true };
  }
}
