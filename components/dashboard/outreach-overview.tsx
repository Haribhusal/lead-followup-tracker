import Link from "next/link";
import { Types } from "mongoose";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getOutreachSettings, sentTodayCount } from "@/lib/outreach";
import { sentimentTone, tone } from "@/lib/ui-tones";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";

function timeWindow() {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return { endOfToday, startOfToday, weekAgo: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
}

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

/** Funnel + query performance for the current project, and a Today list across all active projects. */
export async function OutreachOverview({ projectId }: { projectId: Types.ObjectId }) {
  const { endOfToday, startOfToday, weekAgo } = timeWindow();

  const activeProjects = await Project.find({ disabled: { $ne: true } }).select("_id businessName").lean();
  const activeIds = activeProjects.map((p) => p._id);
  const projectName = new Map(activeProjects.map((p) => [String(p._id), String(p.businessName)]));

  const [found, emailed, replied, qualified, won, byQuery, recentReplies, dueFollowups, scheduledToday, sentToday, settings] =
    await Promise.all([
      Lead.countDocuments({ projectId }),
      Lead.countDocuments({ projectId, lastContactedAt: { $exists: true } }),
      Lead.countDocuments({ projectId, repliedAt: { $exists: true } }),
      Lead.countDocuments({ projectId, status: { $in: ["qualified", "proposal", "negotiation", "won"] } }),
      Lead.countDocuments({ projectId, status: "won" }),
      Lead.aggregate([
        { $match: { projectId, "customFields.query": { $type: "string" } } },
        {
          $group: {
            _id: "$customFields.query",
            leads: { $sum: 1 },
            emailed: { $sum: { $cond: [{ $ifNull: ["$lastContactedAt", false] }, 1, 0] } },
            replied: { $sum: { $cond: [{ $ifNull: ["$repliedAt", false] }, 1, 0] } },
            avgScore: { $avg: "$score" },
          },
        },
        { $sort: { leads: -1 } },
        { $limit: 6 },
      ]),
      Lead.find({ projectId: { $in: activeIds }, repliedAt: { $gte: weekAgo }, status: { $nin: ["won", "lost"] } })
        .sort({ repliedAt: -1 })
        .limit(8)
        .select("name company projectId repliedAt replySnippet sentiment")
        .lean(),
      Followup.find({ projectId: { $in: activeIds }, status: "pending", date: { $lte: endOfToday } })
        .sort({ date: 1 })
        .limit(8)
        .populate("leadId", "name company")
        .lean(),
      ColdEmail.countDocuments({ projectId, status: "queued", scheduledFor: { $lte: endOfToday } }),
      sentTodayCount(projectId),
      getOutreachSettings(projectId),
    ]);

  const steps = [
    { label: "Found", value: found },
    { label: "Emailed", value: emailed },
    { label: "Replied", value: replied },
    { label: "Qualified+", value: qualified },
    { label: "Won", value: won },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Today</CardTitle>
          <CardDescription>
            Replies and follow-ups across all active projects. This project: {sentToday}/{settings.dailySendLimit} emails sent
            today, {scheduledToday} more scheduled.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium">Replies to answer ({recentReplies.length})</p>
            {recentReplies.length === 0 ? <p className="text-sm text-muted-foreground">No new replies this week.</p> : null}
            {recentReplies.map((lead) => (
              <Link
                key={String(lead._id)}
                href={`/leads/${String(lead._id)}`}
                className="block rounded-lg border bg-muted/40 p-3 text-sm transition-colors hover:bg-accent"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{String(lead.company || lead.name)}</span>
                  <Badge variant="outline" className={sentimentTone(String(lead.sentiment))}>
                    {String(lead.sentiment)}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {projectName.get(String(lead.projectId))} · {new Date(lead.repliedAt as Date).toLocaleDateString()}
                </p>
                {lead.replySnippet ? <p className="mt-1 line-clamp-2 text-muted-foreground">{String(lead.replySnippet)}</p> : null}
              </Link>
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Follow-ups due ({dueFollowups.length})</p>
            {dueFollowups.length === 0 ? <p className="text-sm text-muted-foreground">Nothing due today.</p> : null}
            {dueFollowups.map((item) => {
              const lead = item.leadId as { _id?: unknown; name?: string; company?: string } | null;
              const overdue = new Date(item.date as Date) < startOfToday;
              return (
                <Link
                  key={String(item._id)}
                  href={lead?._id ? `/leads/${String(lead._id)}` : "/leads"}
                  className="block rounded-lg border bg-muted/40 p-3 text-sm transition-colors hover:bg-accent"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize">
                      {String(item.type)} · {lead?.company || lead?.name || "Lead"}
                    </span>
                    {overdue ? (
                      <Badge variant="outline" className={tone("danger")}>
                        overdue
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {projectName.get(String(item.projectId))} · {new Date(item.date as Date).toLocaleString()}
                  </p>
                  {item.notes ? <p className="mt-1 line-clamp-2 text-muted-foreground">{String(item.notes)}</p> : null}
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Outreach Funnel</CardTitle>
          <CardDescription>This project, all time. Percent is of the previous step.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {steps.map((step, i) => (
            <div key={step.label} className="flex items-center gap-3">
              <div className="w-24 text-sm text-muted-foreground">{step.label}</div>
              <div className="h-2 flex-1 rounded-full bg-muted">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${found ? (step.value / found) * 100 : 0}%` }} />
              </div>
              <div className="w-10 text-right text-sm font-medium tabular-nums">{step.value}</div>
              <div className="w-12 text-right text-xs text-muted-foreground">{i === 0 ? "" : pct(step.value, steps[i - 1].value)}</div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Best Search Queries</CardTitle>
          <CardDescription>Which AI searches bring leads that reply.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {byQuery.length === 0 ? <p className="text-sm text-muted-foreground">No AI searches yet.</p> : null}
          {byQuery.map((row) => (
            <div key={String(row._id)} className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="line-clamp-2">{String(row._id)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {row.leads} leads · {row.emailed} emailed · {row.replied} replied ({pct(row.replied, row.emailed)})
                {typeof row.avgScore === "number" ? ` · avg fit ${row.avgScore.toFixed(1)}` : ""}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
