import { Types } from "mongoose";

import { sendColdEmailDraft } from "@/lib/cold-email-send";
import {
  buildFollowUpBody,
  followUpCutoff,
  followUpSubject,
  isFollowUpDue,
  resolveFollowUpSettings,
} from "@/lib/follow-up-rules";
import { connectToDatabase } from "@/lib/mongodb";
import { toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

type SentEmail = {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  leadId: Types.ObjectId;
  to: string;
  subject: string;
  body: string;
  status: string;
  step?: number;
  sentAt?: Date;
};

export type FollowUpRunResult = {
  project: string;
  drafted: number;
  sent: number;
  failed: number;
  skipped?: string;
};

/**
 * One pass of the follow-up sequence. For every sent cold email whose lead
 * hasn't moved past "contacted" and that has had no next email for
 * `followUpDelayDays`, it drafts the next step (up to `followUpMaxSteps`).
 * Drafts land in the Pending Review queue unless `autoSendFollowUps` is on.
 *
 * Safe to run repeatedly: an email that already has a next step is skipped,
 * and discarding a follow-up draft ends the sequence for that lead.
 */
export async function runFollowUpSequence(options: { projectId?: string; now?: Date } = {}) {
  await connectToDatabase();
  const now = options.now ?? new Date();

  const admin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select("_id").lean<{ _id: Types.ObjectId }>();
  if (!admin) {
    return [{ project: "-", drafted: 0, sent: 0, failed: 0, skipped: "no admin user found" }];
  }

  const projectFilter = options.projectId ? { _id: options.projectId } : {};
  const projects = await Project.find(projectFilter).lean();
  const results: FollowUpRunResult[] = [];

  for (const projectDoc of projects) {
    const project = toProjectProfile(projectDoc as Record<string, unknown>);
    const rawSettings = await AiOutreachSettings.findOne({ projectId: project.id }).lean();
    const settings = resolveFollowUpSettings(rawSettings as Record<string, unknown> | null);
    const result: FollowUpRunResult = { project: project.businessName, drafted: 0, sent: 0, failed: 0 };

    if (!settings.followUpEnabled) {
      results.push({ ...result, skipped: "follow-ups turned off" });
      continue;
    }

    const candidates = await ColdEmail.find({
      projectId: project.id,
      status: "sent",
      sentAt: { $lte: followUpCutoff(settings, now) },
      $or: [{ step: { $lt: settings.followUpMaxSteps } }, { step: { $exists: false } }],
    })
      .sort({ sentAt: 1 })
      .limit(200)
      .lean<SentEmail[]>();

    if (candidates.length === 0) {
      results.push(result);
      continue;
    }

    const [followedUp, leads] = await Promise.all([
      ColdEmail.distinct("previousEmailId", { previousEmailId: { $in: candidates.map((c) => c._id) } }),
      Lead.find({ _id: { $in: candidates.map((c) => c.leadId) } })
        .select("name company status")
        .lean<{ _id: Types.ObjectId; name?: string; company?: string; status?: string }[]>(),
    ]);
    const followedUpIds = new Set(followedUp.map(String));
    const leadById = new Map(leads.map((l) => [String(l._id), l]));
    const signer = project.senderName || project.businessName;

    for (const email of candidates) {
      const lead = leadById.get(String(email.leadId));
      const due = isFollowUpDue(
        {
          status: email.status,
          step: email.step,
          sentAt: email.sentAt,
          hasNextEmail: followedUpIds.has(String(email._id)),
          leadStatus: lead?.status,
        },
        settings,
        now,
      );
      if (!due || !lead) continue;

      const step = (email.step ?? 0) + 1;
      let draft;
      try {
        draft = await ColdEmail.create({
          projectId: email.projectId,
          leadId: email.leadId,
          to: email.to,
          subject: followUpSubject(email.subject),
          body: buildFollowUpBody({
            step,
            maxSteps: settings.followUpMaxSteps,
            leadName: lead.name,
            company: lead.company,
            signer,
            previousBody: email.body,
            previousSentAt: email.sentAt,
          }),
          status: "pending",
          step,
          previousEmailId: email._id,
        });
        result.drafted += 1;
      } catch (error) {
        console.error("[follow-up-sequence] could not draft follow-up:", error);
        result.failed += 1;
        continue;
      }

      if (settings.autoSendFollowUps) {
        try {
          await sendColdEmailDraft({ draft, project, sentByUserId: String(admin._id) });
          result.sent += 1;
        } catch {
          result.failed += 1;
        }
      }
    }

    results.push(result);
  }

  return results;
}
