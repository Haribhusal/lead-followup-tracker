import { findLeadsWithAi } from "@/lib/ai-lead-find";
import { connectToDatabase } from "@/lib/mongodb";
import { ensureProjects, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

export async function runDailyAiOutreach() {
  await connectToDatabase();
  await ensureProjects();

  const admin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
  if (!admin) {
    return [{ ran: false, reason: "no admin user found" }];
  }

  const allSettings = await AiOutreachSettings.find({ enabled: true });
  const results = [];

  for (const settings of allSettings) {
    const projectDoc = await Project.findById(settings.projectId).lean();
    if (!projectDoc) {
      continue;
    }
    const project = toProjectProfile(projectDoc as Record<string, unknown>);

    if (project.disabled) {
      results.push({ project: project.businessName, ran: false, reason: "project is disabled" });
      continue;
    }

    if (!settings.query?.trim()) {
      results.push({ project: project.businessName, ran: false, reason: "no query configured" });
      continue;
    }

    try {
      const result = await findLeadsWithAi({
        project,
        query: settings.query,
        count: settings.count || 5,
        requestedByUserId: String(admin._id),
      });
      settings.lastRunAt = new Date();
      await settings.save();
      results.push({
        project: project.businessName,
        ran: true,
        leads: result.leads.length,
        coldEmailsSent: result.coldEmailsSent,
      });
    } catch (error) {
      console.error(`[ai-outreach-job] ${project.businessName} failed:`, error);
      results.push({ project: project.businessName, ran: false, reason: error instanceof Error ? error.message : "unknown error" });
    }
  }

  return results;
}
