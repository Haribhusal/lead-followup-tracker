import nodemailer from "nodemailer";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("Missing GMAIL_USER or GMAIL_APP_PASSWORD in environment variables");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });
  }

  return transporter;
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function plainTextToHtml(text: string) {
  return escapeHtml(text).replace(/\n/g, "<br />");
}

export async function sendMail(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  replyTo?: string;
  unsubscribeUrl?: string;
  inReplyTo?: string;
}): Promise<string | undefined> {
  const address = process.env.GMAIL_USER as string;
  const name = options.fromName?.replace(/["\r\n<>]/g, "").trim();
  const info = await getTransporter().sendMail({
    from: name ? { name, address } : address,
    replyTo: options.replyTo || undefined,
    to: options.to,
    subject: options.subject.replace(/[\r\n]/g, " "),
    html: options.html,
    text: options.text,
    inReplyTo: options.inReplyTo || undefined,
    references: options.inReplyTo || undefined,
    // RFC 8058 one-click unsubscribe: Gmail and Outlook show their own "Unsubscribe" button for this.
    ...(options.unsubscribeUrl
      ? {
          list: { unsubscribe: { url: options.unsubscribeUrl, comment: "Unsubscribe" } },
          headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        }
      : {}),
  });
  return typeof info.messageId === "string" ? info.messageId : undefined;
}
