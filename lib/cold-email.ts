import { escapeHtml, plainTextToHtml, sendMail } from "@/lib/mailer";
import { buildUnsubscribeUrls, isSuppressed } from "@/lib/unsubscribe";

export type ColdEmailSendResult = { status: "sent" } | { status: "suppressed" };

/**
 * The only path that should send a cold email to a lead. It refuses suppressed
 * addresses and always adds an unsubscribe link plus List-Unsubscribe headers.
 */
export async function sendColdEmail(options: {
  to: string;
  subject: string;
  body: string;
  fromName?: string;
  replyTo?: string;
}): Promise<ColdEmailSendResult> {
  if (await isSuppressed(options.to)) {
    return { status: "suppressed" };
  }

  const { pageUrl, oneClickUrl } = buildUnsubscribeUrls(options.to);
  const text = `${options.body}\n\n--\nDon't want emails like this? Unsubscribe: ${pageUrl}`;
  const html =
    `${plainTextToHtml(options.body)}` +
    `<br /><br /><p style="font-size:12px;color:#888">Don't want emails like this? ` +
    `<a href="${escapeHtml(pageUrl)}">Unsubscribe</a>.</p>`;

  await sendMail({
    to: options.to,
    subject: options.subject,
    html,
    text,
    fromName: options.fromName,
    replyTo: options.replyTo,
    headers: {
      "List-Unsubscribe": `<${oneClickUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
  return { status: "sent" };
}
