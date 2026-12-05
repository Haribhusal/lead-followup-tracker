import { getServerSession } from "next-auth";
import { Database, Sparkles, Trophy, Users } from "lucide-react";
import { Types } from "mongoose";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OutreachOverview } from "@/components/dashboard/outreach-overview";
import { AiLeadFinder } from "@/components/leads/ai-lead-finder";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { UsersManagement } from "@/components/users/users-management";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProject } from "@/lib/projects";
import { cn } from "@/lib/utils";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const SENTIMENT_BAR: Record<string, string> = {
  positive: "bg-success",
  neutral: "bg-info",
  negative: "bg-destructive",
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  await connectToDatabase();
  const project = await getActiveProject();
  const projectId = new Types.ObjectId(project.id);

  const [totalLeads, newLeads, wonLeads, sources, upcomingFollowups, sentiment] = await Promise.all([
    Lead.countDocuments({ projectId }),
    Lead.countDocuments({ projectId, status: "new" }),
    Lead.countDocuments({ projectId, status: "won" }),
    Source.countDocuments({ projectId }),
    Followup.find({ projectId, date: { $gte: new Date() } }).sort({ date: 1 }).limit(5).lean(),
    Lead.aggregate([
      { $match: { projectId } },
      { $group: { _id: "$sentiment", count: { $sum: 1 } } },
      { $project: { _id: 0, label: "$_id", count: 1 } },
    ]),
  ]);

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

      <OutreachOverview projectId={projectId} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sentiment Distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sentiment.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-24 text-sm text-muted-foreground capitalize">{item.label || "unknown"}</div>
                <div className="h-2 flex-1 rounded-full bg-muted">
                  <div
                    className={cn("h-2 rounded-full", SENTIMENT_BAR[item.label] || "bg-muted-foreground/40")}
                    style={{ width: `${totalLeads ? (item.count / totalLeads) * 100 : 0}%` }}
                  />
                </div>
                <div className="w-10 text-right text-sm tabular-nums">{item.count}</div>
              </div>
            ))}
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
