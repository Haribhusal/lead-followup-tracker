import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { z } from "zod";

import { CLAUDE_MODEL, extractJson, getAnthropicClient, responseText } from "@/lib/anthropic";
import { connectToDatabase } from "@/lib/mongodb";
import { normalizeEmail, suppress } from "@/lib/outreach";
import { ColdEmail } from "@/models/ColdEmail";
import { InboundMessage } from "@/models/InboundMessage";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";
import { User } from "@/models/User";

const classificationSchema = z.object({
  sentiment: z.enum(["positive", "neutral", "negative"]).catch("neutral"),
  optOut: z.boolean().catch(false),
  summary: z.string().catch(""),
});

/** Keeps only the new text of a reply, dropping the quoted earlier email. */
function stripQuoted(text: string) {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (const line of lines) {
    if (/^On .+wrote:\s*$/i.test(line.trim()) || /^-{2,}\s*Original Message/i.test(line.trim()) || /^From: /.test(line)) break;
    if (line.trim().startsWith(">")) continue;
    out.push(line);
  }
  return out.join("\n").trim().slice(0, 2000);
}

async function classifyReply(text: string) {
  try {
    const message = await getAnthropicClient().messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: `Classify this reply to a B2B cold email.
- sentiment: "positive" (interested, wants to talk, asks a question), "neutral" (not now, auto-reply, redirect) or "negative" (not interested, annoyed).
- optOut: true if they ask not to be contacted again (unsubscribe, remove me, stop emailing).
- summary: one short sentence.

Reply:
"""
${text.slice(0, 1500)}
"""

Respond with ONLY a fenced json block: \`\`\`json {"sentiment": "", "optOut": false, "summary": ""} \`\`\``,
        },
      ],
    });
    return classificationSchema.parse(extractJson(responseText(message)));
  } catch (error) {
    console.error("[inbox] classify failed", error);
    return { sentiment: "neutral" as const, optOut: false, summary: "" };
  }
}

function failedRecipients(mail: ParsedMail) {
  const header = mail.headers.get("x-failed-recipients");
  const fromHeader = typeof header === "string" ? header.split(",") : [];
  const fromBody = [...(mail.text || "").matchAll(/Final-Recipient:\s*rfc822;\s*([^\s<>]+@[^\s<>]+)/gi)].map((m) => m[1]);
  return [...new Set([...fromHeader, ...fromBody].map((e) => normalizeEmail(e)).filter((e) => e.includes("@")))];
}

async function handleReply(mail: ParsedMail, from: string, messageId: string) {
  const refs = [mail.inReplyTo, ...(Array.isArray(mail.references) ? mail.references : mail.references ? [mail.references] : [])]
    .filter((v): v is string => Boolean(v));

  const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const sent =
    (refs.length ? await ColdEmail.findOne({ messageId: { $in: refs }, status: "sent" }) : null) ||
    (await ColdEmail.findOne({ to: { $regex: `^${escaped}$`, $options: "i" }, status: "sent" }).sort({ sentAt: -1 }));
  if (!sent) return "ignored" as const;

  const lead = await Lead.findById(sent.leadId);
  if (!lead) return "ignored" as const;

  const text = stripQuoted(mail.text || "") || (mail.subject ?? "");
  const verdict = await classifyReply(text);
  const receivedAt = mail.date || new Date();

  lead.repliedAt = lead.repliedAt || receivedAt;
  lead.replySnippet = text.slice(0, 500);
  lead.sentiment = verdict.sentiment;
  if (lead.status === "new" || lead.status === "contacted") {
    lead.status = verdict.sentiment === "positive" ? "qualified" : "contacted";
  }
  if (verdict.sentiment === "negative" && verdict.optOut) {
    lead.status = "lost";
  }
  await lead.save();

  // A reply stops the sequence.
  await ColdEmail.updateMany(
    { leadId: lead._id, status: { $in: ["pending", "queued"] } },
    { $set: { status: "skipped", error: "Lead replied" } },
  );
  if (verdict.optOut) {
    await suppress(from, "unsubscribed", "Asked not to be contacted in a reply");
  }

  const admin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select("_id");
  if (admin) {
    await Note.create({
      leadId: lead._id,
      createdBy: admin._id,
      content: `<p><strong>Email reply (${verdict.sentiment}${verdict.optOut ? ", opted out" : ""})</strong>${
        verdict.summary ? ` — ${verdict.summary.replace(/</g, "&lt;")}` : ""
      }</p><p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br />")}</p>`,
    });
  }

  await InboundMessage.create({ messageId, from, kind: "reply", leadId: lead._id, projectId: lead.projectId, receivedAt });
  return "reply" as const;
}

declare global {
  var __inboxCheckRunning: boolean | undefined;
}

/** Reads recent inbox mail and records replies and bounces from leads. Safe to run often. */
export async function checkInbox(days = 3) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass || globalThis.__inboxCheckRunning) return { replies: 0, bounces: 0 };
  globalThis.__inboxCheckRunning = true;

  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
  let replies = 0;
  let bounces = 0;
  try {
    await connectToDatabase();
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const uids = (await client.search({ since }, { uid: true })) || [];
      if (!uids.length) return { replies, bounces };

      const envelopes: Array<{ uid: number; messageId: string; from: string }> = [];
      for await (const msg of client.fetch(uids, { uid: true, envelope: true }, { uid: true })) {
        const messageId = msg.envelope?.messageId || `uid-${msg.uid}`;
        const from = normalizeEmail(msg.envelope?.from?.[0]?.address || "");
        if (from && from !== normalizeEmail(user)) envelopes.push({ uid: msg.uid, messageId, from });
      }

      const seen = new Set(
        (await InboundMessage.find({ messageId: { $in: envelopes.map((e) => e.messageId) } }).select("messageId").lean()).map((d) =>
          String(d.messageId),
        ),
      );

      for (const env of envelopes) {
        if (seen.has(env.messageId)) continue;
        const isBounce = /mailer-daemon|postmaster/i.test(env.from);
        const isLead = isBounce || (await ColdEmail.exists({ to: { $regex: `^${env.from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }, status: "sent" }));
        if (!isLead) continue; // ordinary inbox mail: leave it alone, don't even download it

        const full = await client.fetchOne(String(env.uid), { source: true }, { uid: true });
        if (!full || !full.source) continue;
        const mail = await simpleParser(full.source);

        if (isBounce) {
          const failed = failedRecipients(mail);
          for (const address of failed) {
            await suppress(address, "bounced", (mail.subject || "").slice(0, 200));
          }
          await InboundMessage.create({ messageId: env.messageId, from: env.from, kind: failed.length ? "bounce" : "ignored", receivedAt: mail.date });
          if (failed.length) bounces += 1;
          continue;
        }

        const kind = await handleReply(mail, env.from, env.messageId);
        if (kind === "reply") replies += 1;
        else await InboundMessage.create({ messageId: env.messageId, from: env.from, kind: "ignored", receivedAt: mail.date });
      }
    } finally {
      lock.release();
    }
  } catch (error) {
    console.error("[inbox] check failed", error);
  } finally {
    await client.logout().catch(() => undefined);
    globalThis.__inboxCheckRunning = false;
  }
  return { replies, bounces };
}
