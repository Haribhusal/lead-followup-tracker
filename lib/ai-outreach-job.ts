import { findLeadsWithAi } from "@/lib/ai-lead-find";
import { connectToDatabase } from "@/lib/mongodb";
import { ensureProjects, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

// A project that ran within this window is skipped, so a duplicate cron delivery (Vercel can
// deliver the same cron event more than once) never sends a second batch of cold emails.
const MIN_HOURS_BETWEEN_RUNS = 20;

type JobResult = { project?: string; ran: boolean; reason?: string; leads?: number; coldEmailsSent?: number };

export async function runDailyAiOutreach(): Promise<JobResult[]> {
  await connectToDatabase();
  await ensureProjects();

  const admin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
  if (!admin) {
    return [{ ran: false, reason: "no admin user found" }];
  }

  const allSettings = await AiOutreachSettings.find({ enabled: true });

  // Projects run in parallel so the whole job fits in one serverless invocation.
  return Promise.all(
    allSettings.map(async (settings): Promise<JobResult> => {
      const projectDoc = await Project.findById(settings.projectId).lean();
      if (!projectDoc) {
        return { ran: false, reason: `project ${String(settings.projectId)} not found` };
      }
      const project = toProjectProfile(projectDoc as Record<string, unknown>);

      if (!settings.query?.trim()) {
        return { project: project.businessName, ran: false, reason: "no query configured" };
      }

      // Claim today's run atomically before doing anything with side effects.
      const now = new Date();
      const cutoff = new Date(now.getTime() - MIN_HOURS_BETWEEN_RUNS * 60 * 60 * 1000);
      const previousRunAt = settings.lastRunAt ?? null;
      const claimed = await AiOutreachSettings.findOneAndUpdate(
        {
          _id: settings._id,
          $or: [{ lastRunAt: { $exists: false } }, { lastRunAt: null }, { lastRunAt: { $lt: cutoff } }],
        },
        { $set: { lastRunAt: now } },
      );
      if (!claimed) {
        return { project: project.businessName, ran: false, reason: `already ran in the last ${MIN_HOURS_BETWEEN_RUNS}h` };
      }

      try {
        const result = await findLeadsWithAi({
          project,
          query: settings.query,
          count: settings.count || 5,
          requestedByUserId: String(admin._id),
        });
        return {
          project: project.businessName,
          ran: true,
          leads: result.leads.length,
          coldEmailsSent: result.coldEmailsSent,
        };
      } catch (error) {
        console.error(`[ai-outreach-job] ${project.businessName} failed:`, error);
        // Release the claim so a manual re-run of the cron route can retry this project today.
        await AiOutreachSettings.updateOne({ _id: settings._id, lastRunAt: now }, { $set: { lastRunAt: previousRunAt } });
        return { project: project.businessName, ran: false, reason: error instanceof Error ? error.message : "unknown error" };
      }
    }),
  );
}
