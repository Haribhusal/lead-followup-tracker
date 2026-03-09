import { Card } from "@/components/ui/card";
import { LeadCarousel } from "@/components/leads/lead-carousel";
import { connectToDatabase } from "@/lib/mongodb";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await connectToDatabase();

  const [totalLeads, newLeads, wonLeads, sources, upcomingFollowups, sentiment] = await Promise.all([
    Lead.countDocuments(),
    Lead.countDocuments({ status: "new" }),
    Lead.countDocuments({ status: "won" }),
    Source.countDocuments(),
    Followup.find({ date: { $gte: new Date() } }).sort({ date: 1 }).limit(5).lean(),
    Lead.aggregate([
      { $group: { _id: "$sentiment", count: { $sum: 1 } } },
      { $project: { _id: 0, label: "$_id", count: 1 } },
    ]),
  ]);

  const conversion = totalLeads ? ((wonLeads / totalLeads) * 100).toFixed(1) : "0.0";

  return (
    <main className="space-y-6">
      <LeadCarousel
        items={[
          { title: "Total Leads", value: String(totalLeads) },
          { title: "New Leads", value: String(newLeads) },
          { title: "Conversion Rate", value: `${conversion}%` },
          { title: "Lead Sources", value: String(sources) },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Sentiment Distribution</h2>
          <div className="space-y-2">
            {sentiment.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-24 text-sm capitalize text-[var(--text-muted)]">{item.label || "unknown"}</div>
                <div className="h-3 flex-1 rounded-full bg-[var(--surface-muted)]">
                  <div className="h-3 rounded-full bg-[var(--primary)]" style={{ width: `${totalLeads ? (item.count / totalLeads) * 100 : 0}%` }} />
                </div>
                <div className="w-10 text-right text-sm">{item.count}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Upcoming Followups</h2>
          <div className="space-y-2">
            {upcomingFollowups.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No upcoming followups.</p> : null}
            {upcomingFollowups.map((item) => (
              <div key={String(item._id)} className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">
                <p className="font-medium capitalize">{item.type} • {item.status}</p>
                <p className="text-[var(--text-muted)]">{new Date(item.date).toLocaleString()}</p>
                <p className="mt-1 text-[var(--text-muted)]">{item.notes || "No notes"}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </main>
  );
}
