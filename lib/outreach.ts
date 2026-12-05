import { createHmac, timingSafeEqual } from "crypto";
import { promises as dns } from "dns";
import { Types } from "mongoose";

import { CLAUDE_MODEL, getAnthropicClient, responseText } from "@/lib/anthropic";
import { escapeHtml, plainTextToHtml, sendMail } from "@/lib/mailer";
import { connectToDatabase } from "@/lib/mongodb";
import { buildSenderProfile, type ProjectProfile } from "@/lib/project-fields";
import { toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";
import { Suppression } from "@/models/Suppression";

// ---------- unsubscribe links ----------

function secret() {
  const value = process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value) {
    throw new Error("Missing NEXTAUTH_SECRET (used to sign unsubscribe links)");
  }
  return value;
}

export function appBaseUrl() {
  return (process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function unsubscribeToken(email: string) {
  return createHmac("sha256", secret()).update(email.trim().toLowerCase()).digest("base64url");
}

export function verifyUnsubscribeToken(email: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(token || "");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function unsubscribeUrl(email: string) {
  const e = Buffer.from(email.trim().toLowerCase()).toString("base64url");
  return `${appBaseUrl()}/unsubscribe?e=${e}&t=${unsubscribeToken(email)}`;
}

export function decodeUnsubscribeEmail(e: string) {
  try {
    return Buffer.from(e, "base64url").toString("utf8").trim().toLowerCase();
  } catch {
    return "";
  }
}

// ---------- do-not-contact list ----------

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function isSuppressed(email: string) {
  return Boolean(await Suppression.exists({ email: normalizeEmail(email) }));
}

export async function suppress(email: string, reason: "unsubscribed" | "bounced" | "invalid" | "manual", note = "") {
  const address = normalizeEmail(email);
  if (!address) return;
  await Suppression.updateOne({ email: address }, { $setOnInsert: { email: address, reason, note } }, { upsert: true });
  // Nothing more goes to this address from any project.
  await ColdEmail.updateMany(
    { to: { $regex: `^${address.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }, status: { $in: ["pending", "queued"] } },
    { $set: { status: "skipped", error: `Address is on the do-not-contact list (${reason})` } },
  );
}

// ---------- address check ----------

const mxCache = new Map<string, { ok: boolean; at: number }>();

export async function hasMailServer(email: string) {
  const domain = email.split("@")[1]?.trim().toLowerCase();
  if (!domain) return false;
  const cached = mxCache.get(domain);
  if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1000) return cached.ok;

  let ok = true;
  try {
    const records = await dns.resolveMx(domain);
    ok = records.length > 0;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    // Only a definite "no such domain / no MX" counts as invalid; network hiccups don't block sending.
    ok = !(code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN");
  }
  mxCache.set(domain, { ok, at: Date.now() });
  return ok;
}

// ---------- settings + limits ----------

export async function getOutreachSettings(projectId: Types.ObjectId | string) {
  return AiOutreachSettings.findOneAndUpdate(
    { projectId },
    { $setOnInsert: { projectId } },
    { upsert: true, returnDocument: "after" },
  );
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function sentTodayCount(projectId: Types.ObjectId | string) {
  return ColdEmail.countDocuments({ projectId, status: "sent", sentAt: { $gte: startOfToday() } });
}

// ---------- follow-up writing ----------

async function writeFollowupBody(project: ProjectProfile, lead: Record<string, unknown>, previous: Array<{ subject: string; body: string }>) {
  const signer = project.senderName || project.businessName;
  const history = previous.map((m, i) => `Email ${i + 1} — Subject: ${m.subject}\n${m.body}`).join("\n\n---\n\n");
  const message = await getAnthropicClient().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 800,
    messages: [
      {
        role: "user",
        content: `You write short, polite B2B follow-up emails on behalf of this business:

${buildSenderProfile(project)}

The recipient is ${String(lead.name || "")}${lead.company ? ` at ${String(lead.company)}` : ""}${lead.industry ? ` (${String(lead.industry)})` : ""}. They have not replied to these earlier emails:

${history}

Write follow-up number ${previous.length}. Keep it under 80 words, friendly and specific, add one new small reason or idea
(don't repeat the first email), make it easy to say "not interested", and sign it as ${signer}.
Reply with ONLY the plain-text email body — no subject line, no preamble.`,
      },
    ],
  });
  return responseText(message).trim();
}

// ---------- sending ----------

export type DeliverResult = { ok: true } | { ok: false; message: string; retryLater?: boolean };

const followupSubject = (subject: string) => (/^re:/i.test(subject.trim()) ? subject.trim() : `Re: ${subject.trim()}`);

/**
 * Sends one cold email or follow-up with every safety check applied. Used by the queue worker and the manual
 * "Send" button. Updates the draft, the lead, and schedules the next follow-up.
 */
export async function deliverColdEmail(draftId: Types.ObjectId | string): Promise<DeliverResult> {
  await connectToDatabase();
  const draft = await ColdEmail.findById(draftId);
  if (!draft || !["pending", "queued"].includes(draft.status)) {
    return { ok: false, message: "Draft not found or already handled" };
  }

  const projectDoc = await Project.findById(draft.projectId).lean();
  if (!projectDoc) return { ok: false, message: "Project not found" };
  const project = toProjectProfile(projectDoc as Record<string, unknown>);
  if (project.disabled) {
    return { ok: false, message: `"${project.businessName}" is disabled. Turn it on in Projects to send emails.`, retryLater: true };
  }

  const skip = async (reason: string) => {
    draft.status = "skipped";
    draft.error = reason;
    await draft.save();
    return { ok: false as const, message: reason };
  };

  const lead = await Lead.findById(draft.leadId);
  if (!lead) return skip("Lead was deleted");
  const isReply = draft.kind === "reply";
  if (!isReply && draft.step > 0 && lead.repliedAt) return skip("Lead already replied");
  if (!isReply && ["won", "lost"].includes(lead.status) && draft.step > 0) return skip(`Lead is ${lead.status}`);
  if (await isSuppressed(draft.to)) return skip("Address is on the do-not-contact list");

  if (!(await hasMailServer(draft.to))) {
    await suppress(draft.to, "invalid", "No mail server for this domain");
    draft.status = "failed";
    draft.error = "This address's domain has no mail server — not sent";
    await draft.save();
    return { ok: false, message: draft.error };
  }

  const settings = await getOutreachSettings(draft.projectId);
  if ((await sentTodayCount(draft.projectId)) >= settings.dailySendLimit) {
    return { ok: false, message: `Daily send limit reached (${settings.dailySendLimit}). It will go out tomorrow.`, retryLater: true };
  }

  if (!draft.body?.trim()) {
    const previous = await ColdEmail.find({ leadId: draft.leadId, status: "sent" }).sort({ step: 1 }).select("subject body").lean();
    if (previous.length === 0) return skip("No earlier email to follow up on");
    draft.body = await writeFollowupBody(project, lead.toObject(), previous as Array<{ subject: string; body: string }>);
    if (!draft.body) return skip("AI did not write a follow-up");
  }

  const unsubscribe = unsubscribeUrl(draft.to);
  const text = `${draft.body}\n\n—\nIf you'd rather not hear from us again, unsubscribe here: ${unsubscribe}`;
  const html = `${plainTextToHtml(draft.body)}<br /><br /><p style="font-size:12px;color:#6b7280;">If you'd rather not hear from us again, <a href="${escapeHtml(unsubscribe)}">unsubscribe</a>.</p>`;

  try {
    const messageId = await sendMail({
      to: draft.to,
      subject: draft.subject,
      html,
      text,
      fromName: project.senderName || project.businessName,
      replyTo: project.email,
      unsubscribeUrl: unsubscribe,
      inReplyTo: draft.inReplyTo,
    });
    draft.status = "sent";
    draft.sentAt = new Date();
    draft.messageId = messageId;
    draft.error = undefined;
    await draft.save();
  } catch (error) {
    draft.status = "failed";
    draft.error = error instanceof Error ? error.message : "Failed to send email";
    await draft.save();
    return { ok: false, message: draft.error };
  }

  lead.lastContactedAt = new Date();
  if (lead.status === "new") lead.status = "contacted";
  await lead.save();

  if (!isReply && settings.followupsEnabled && draft.step < settings.maxFollowups) {
    const exists = await ColdEmail.exists({ leadId: draft.leadId, step: draft.step + 1 });
    if (!exists) {
      await ColdEmail.create({
        projectId: draft.projectId,
        leadId: draft.leadId,
        to: draft.to,
        subject: followupSubject(draft.subject),
        body: "",
        status: "queued",
        step: draft.step + 1,
        inReplyTo: draft.messageId,
        scheduledFor: new Date(Date.now() + settings.followupDelayDays * 24 * 60 * 60 * 1000),
      });
    }
  }

  return { ok: true };
}

// ---------- queue worker ----------

declare global {
  var __outreachQueueRunning: boolean | undefined;
}

/** Sends at most one due email per active project per tick, respecting the daily cap and spacing. */
export async function processOutreachQueue() {
  if (globalThis.__outreachQueueRunning) return [];
  globalThis.__outreachQueueRunning = true;
  const results: Array<{ project: string; sent?: string; reason?: string }> = [];
  try {
    await connectToDatabase();
    const projects = await Project.find({ disabled: { $ne: true } }).lean();
    for (const projectDoc of projects) {
      const projectId = projectDoc._id as Types.ObjectId;
      const name = String(projectDoc.businessName);
      const settings = await getOutreachSettings(projectId);

      if ((await sentTodayCount(projectId)) >= settings.dailySendLimit) continue;

      const last = await ColdEmail.findOne({ projectId, status: "sent" }).sort({ sentAt: -1 }).select("sentAt").lean();
      const lastAt = last?.sentAt ? new Date(last.sentAt as Date).getTime() : 0;
      if (Date.now() - lastAt < settings.minutesBetweenSends * 60 * 1000) continue;

      const due = await ColdEmail.findOne({ projectId, status: "queued", scheduledFor: { $lte: new Date() } })
        .sort({ step: -1, scheduledFor: 1 })
        .select("_id to")
        .lean();
      if (!due) continue;

      try {
        const result = await deliverColdEmail(due._id as Types.ObjectId);
        results.push(result.ok ? { project: name, sent: String(due.to) } : { project: name, reason: result.message });
      } catch (error) {
        console.error("[outreach-queue]", error);
        results.push({ project: name, reason: error instanceof Error ? error.message : "unknown error" });
      }
    }
  } finally {
    globalThis.__outreachQueueRunning = false;
  }
  return results;
}
