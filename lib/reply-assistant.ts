import { Types } from "mongoose";

import { CLAUDE_MODEL, extractJson, getAnthropicClient, responseText } from "@/lib/anthropic";
import { connectToDatabase } from "@/lib/mongodb";
import { deliverColdEmail, type DeliverResult } from "@/lib/outreach";
import { buildSenderProfile } from "@/lib/project-fields";
import { toProjectProfile } from "@/lib/projects";
import type { WebsiteAudit } from "@/lib/website-audit";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";
import { Project } from "@/models/Project";

/**
 * Reply assistant: when a lead answers, Claude drafts the response (with the booking link and rates from the
 * project profile). The user edits and sends it; it goes out in the same email thread.
 */

const reSubject = (subject: string) => (/^re:/i.test(subject) ? subject : `Re: ${subject}`);

async function loadContext(leadId: string, projectId: Types.ObjectId) {
  await connectToDatabase();
  const lead = await Lead.findOne({ _id: leadId, projectId }).lean();
  if (!lead) throw new Error("Lead not found");
  const projectDoc = await Project.findById(projectId).lean();
  if (!projectDoc) throw new Error("Project not found");
  const lastSent = await ColdEmail.findOne({ leadId, status: "sent" }).sort({ sentAt: -1 }).lean();
  return { lead, project: toProjectProfile(projectDoc as Record<string, unknown>), lastSent };
}

export async function draftReply(leadId: string, projectId: Types.ObjectId) {
  const { lead, project, lastSent } = await loadContext(leadId, projectId);
  if (!lead.replySnippet) throw new Error("This lead hasn't replied yet");

  const audit = lead.audit as WebsiteAudit | undefined;
  const prompt = `You write short, warm email replies for a freelancer/small agency.

About the sender:
${buildSenderProfile(project)}

The lead: ${lead.name}${lead.company ? ` (${lead.company})` : ""}${lead.industry ? `, ${lead.industry}` : ""}${lead.location ? `, ${lead.location}` : ""}.
${audit?.issues.length ? `Website check found: ${audit.issues.slice(0, 3).map((i) => i.title).join("; ")}.` : ""}

Our last email to them:
"""${(lastSent?.body || "").slice(0, 1500)}"""

Their reply:
"""${String(lead.replySnippet).slice(0, 1500)}"""

Write the reply. Rules:
- Answer exactly what they asked. If they ask about price, give the relevant range from "Pricing / rates" (never invent numbers; if no pricing is given, offer to send a quote after a quick call).
- If they're interested, suggest a short call and include the booking link if one is given.
- If they decline or ask to stop, reply in one or two polite sentences, with no pitch.
- Under 120 words, plain text, no hype. Sign as the sender.

Return JSON only: {"body": "..."}`;

  const message = await getAnthropicClient().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 700,
    messages: [{ role: "user", content: prompt }],
  });
  const parsed = extractJson(responseText(message)) as { body?: unknown } | null;
  const body = typeof parsed?.body === "string" ? parsed.body.trim() : "";
  if (!body) throw new Error("AI did not return a reply");

  return { subject: reSubject(lastSent?.subject || `Following up with ${lead.company || lead.name}`), body };
}

export async function sendReply(
  leadId: string,
  projectId: Types.ObjectId,
  input: { subject: string; body: string },
  userId: string,
): Promise<DeliverResult> {
  const { lead, lastSent } = await loadContext(leadId, projectId);
  if (!lead.email) return { ok: false, message: "This lead has no email address" };

  const draft = await ColdEmail.create({
    projectId,
    leadId,
    to: lead.email,
    subject: input.subject,
    body: input.body,
    kind: "reply",
    status: "pending",
    step: (lastSent?.step ?? 0) + 1,
    inReplyTo: lastSent?.messageId,
  });
  const result = await deliverColdEmail(draft._id);
  if (result.ok) {
    await Note.create({
      leadId,
      content: `<p><strong>Replied:</strong> ${input.body.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c] as string).replace(/\n/g, "<br />")}</p>`,
      createdBy: new Types.ObjectId(userId),
    });
  } else {
    // Not sent (e.g. project disabled or daily limit): drop the unsent copy so it isn't picked up later.
    await ColdEmail.deleteOne({ _id: draft._id, status: "pending" });
  }
  return result;
}
