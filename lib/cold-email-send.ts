import { plainTextToHtml, sendMail } from "@/lib/mailer";
import type { ProjectProfile } from "@/lib/project-fields";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";

type ColdEmailDoc = InstanceType<typeof ColdEmail>;

/**
 * Sends one pending cold email (first email or a follow-up step) and records it:
 * - the ColdEmail is marked sent with its SMTP Message-ID,
 * - a "new" lead is moved to "contacted",
 * - a completed "email" entry is added to the lead's follow-up history.
 * On failure the ColdEmail is marked failed and the error is rethrown.
 */
export async function sendColdEmailDraft(options: {
  draft: ColdEmailDoc;
  project: ProjectProfile;
  sentByUserId: string;
}) {
  const { draft, project, sentByUserId } = options;

  let inReplyTo: string | undefined;
  let references: string[] | undefined;
  if (draft.previousEmailId) {
    const chain = await previousMessageIds(draft.previousEmailId);
    inReplyTo = chain[chain.length - 1];
    references = chain.length ? chain : undefined;
  }

  try {
    const { messageId } = await sendMail({
      to: draft.to,
      subject: draft.subject,
      html: plainTextToHtml(draft.body),
      text: draft.body,
      fromName: project.senderName || project.businessName,
      replyTo: project.email,
      inReplyTo,
      references,
    });
    draft.status = "sent";
    draft.sentAt = new Date();
    draft.error = undefined;
    if (messageId) draft.messageId = messageId;
    await draft.save();
  } catch (error) {
    draft.status = "failed";
    draft.error = error instanceof Error ? error.message : "Failed to send email";
    await draft.save();
    throw error;
  }

  await recordSentEmail({ draft, sentByUserId });
  return draft;
}

async function previousMessageIds(previousEmailId: unknown): Promise<string[]> {
  const ids: string[] = [];
  let cursor = previousEmailId;
  // Walk back up the chain (bounded) so References lists the whole thread.
  for (let i = 0; cursor && i < 10; i += 1) {
    const prev = await ColdEmail.findById(cursor).select("messageId previousEmailId").lean<{
      messageId?: string;
      previousEmailId?: unknown;
    }>();
    if (!prev) break;
    if (prev.messageId) ids.unshift(prev.messageId);
    cursor = prev.previousEmailId;
  }
  return ids;
}

async function recordSentEmail({ draft, sentByUserId }: { draft: ColdEmailDoc; sentByUserId: string }) {
  try {
    await Lead.updateOne({ _id: draft.leadId, projectId: draft.projectId, status: "new" }, { $set: { status: "contacted" } });
    const step = Number(draft.step) || 0;
    await Followup.create({
      projectId: draft.projectId,
      leadId: draft.leadId,
      date: draft.sentAt || new Date(),
      type: "email",
      status: "done",
      notes: `${step === 0 ? "Cold email sent" : `Follow-up ${step} sent`}: "${draft.subject}"`,
      createdBy: sentByUserId,
    });
  } catch (error) {
    // The email already went out; don't report the send as failed over bookkeeping.
    console.error("[cold-email-send] could not record sent email:", error);
  }
}
