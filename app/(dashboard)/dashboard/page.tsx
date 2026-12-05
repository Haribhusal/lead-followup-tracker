import { getServerSession } from "next-auth";
import { Database, Sparkles, Trophy, Users } from "lucide-react";
import { Types } from "mongoose";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityChart, PipelineChart, ScoreChart, SentimentDonut } from "@/components/dashboard/dashboard-charts";
import { OutreachOverview } from "@/components/dashboard/outreach-overview";
import { AiLeadFinder } from "@/components/leads/ai-lead-finder";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { UsersManagement } from "@/components/users/users-management";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProject } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const STATUSES = ["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"];
const SENTIMENTS = ["positive", "neutral", "negative", "unknown"];
const ACTIVITY_DAYS = 30;

/** Day keys (YYYY-MM-DD in the server's time zone) for the last ACTIVITY_DAYS days, oldest first. */
function activityWindow() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (ACTIVITY_DAYS - 1));
  const days = Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return { key, label: day.toLocaleDateString("en-US", { month: "short", day: "numeric" }) };
  });
  return { start, timezone, days };
}

function perDay(field: string, timezone: string) {
  return { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: `$${field}`, timezone } }, count: { $sum: 1 } } };
}

const toMap = (rows: Array<{ _id: unknown; count: number }>) => new Map(rows.map((row) => [String(row._id), row.count]));

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  await connectToDatabase();
  const project = await getActiveProject();
  const projectId = new Types.ObjectId(project.id);

  const { start, timezone, days } = activityWindow();

  const [totalLeads, newLeads, wonLeads, sources, upcomingFollowups, sentiment, statuses, scores, leadsPerDay, emailsPerDay, repliesPerDay] =
    await Promise.all([
    Lead.countDocuments({ projectId }),
    Lead.countDocuments({ projectId, status: "new" }),
    Lead.countDocuments({ projectId, status: "won" }),
    Source.countDocuments({ projectId }),
    Followup.find({ projectId, date: { $gte: new Date() } }).sort({ date: 1 }).limit(5).lean(),
    Lead.aggregate([{ $match: { projectId } }, { $group: { _id: "$sentiment", count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: { projectId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: { projectId, score: { $gte: 1 } } }, { $group: { _id: { $round: ["$score", 0] }, count: { $sum: 1 } } }]),
    Lead.aggregate([{ $match: { projectId, createdAt: { $gte: start } } }, perDay("createdAt", timezone)]),
    ColdEmail.aggregate([{ $match: { projectId, status: "sent", sentAt: { $gte: start } } }, perDay("sentAt", timezone)]),
    Lead.aggregate([{ $match: { projectId, repliedAt: { $gte: start } } }, perDay("repliedAt", timezone)]),
  ]);

  const [leadsByDay, emailsByDay, repliesByDay] = [toMap(leadsPerDay), toMap(emailsPerDay), toMap(repliesPerDay)];
  const activity = days.map((day) => ({
    date: day.label,
    leads: leadsByDay.get(day.key) || 0,
    emails: emailsByDay.get(day.key) || 0,
    replies: repliesByDay.get(day.key) || 0,
  }));
  const statusCounts = toMap(statuses);
  const pipeline = STATUSES.map((label) => ({ label, count: statusCounts.get(label) || 0 }));
  const sentimentCounts = toMap(sentiment);
  const sentimentData = SENTIMENTS.map((label) => ({ label, count: sentimentCounts.get(label) || 0 })).filter((d) => d.count);
  const scoreCounts = toMap(scores);
  const scoreData = Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), count: scoreCounts.get(String(i + 1)) || 0 }));

  const canManageUsers = session?.user?.role === "admin";
  const canFindLeadsWithAi = session?.user?.role === "admin" || session?.user?.role === "manager";
  const users = canManageUsers ? await User.find().sort({ createdAt: -1 }).select("name email role provider createdAt").lean() : [];

  const safeUsers = users.map((user) => ({
    id: String(user._id),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    role: user.role === "admin" || user.role === "manager" || user.role === "member" ? user.role : "member",
    provider: typeof user.provider === "string" ? user.provider : "credentials",
    createdAt: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : undefined,
  }));

  const conversion = totalLeads ? ((wonLeads / totalLeads) * 100).toFixed(1) : "0.0";

  return (
    <main className="space-y-6">
      <PageHeader title="Dashboard" description={`Overview of ${project.businessName}: leads, outreach and what needs you today.`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total leads" value={String(totalLeads)} icon={Users} />
        <StatCard label="New leads" value={String(newLeads)} hint="Status: new" icon={Sparkles} />
        <StatCard label="Conversion rate" value={`${conversion}%`} hint={`${wonLeads} won`} icon={Trophy} />
        <StatCard label="Lead sources" value={String(sources)} icon={Database} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
          <CardDescription>Leads found, emails sent and replies per day, last {ACTIVITY_DAYS} days.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityChart data={activity} />
        </CardContent>
      </Card>

      <OutreachOverview projectId={projectId} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pipeline</CardTitle>
            <CardDescription>Leads in each status right now.</CardDescription>
          </CardHeader>
          <CardContent>
            <PipelineChart data={pipeline} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sentiment</CardTitle>
            <CardDescription>How leads feel, from their replies.</CardDescription>
          </CardHeader>
          <CardContent>
            <SentimentDonut data={sentimentData} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Lead Fit</CardTitle>
            <CardDescription>AI fit score (1–10) across this project&apos;s leads.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreChart data={scoreData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Followups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingFollowups.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming followups.</p> : null}
            {upcomingFollowups.map((item) => (
              <div key={String(item._id)} className="rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="font-medium capitalize">{item.type} • {item.status}</p>
                <p className="text-muted-foreground">{new Date(item.date).toLocaleString()}</p>
                <p className="mt-1 text-muted-foreground">{item.notes || "No notes"}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <AiLeadFinder canUse={canFindLeadsWithAi} />

      <UsersManagement canManage={canManageUsers} initialUsers={safeUsers} />
    </main>
  );
}
