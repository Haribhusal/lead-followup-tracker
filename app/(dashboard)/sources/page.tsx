import { Card } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  await connectToDatabase();
  const sources = await Source.find().sort({ createdAt: -1 }).lean();

  const sourceWithCount = await Promise.all(
    sources.map(async (source) => ({
      ...source,
      leadCount: await Lead.countDocuments({ sourceId: source._id }),
    })),
  );

  return (
    <main className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">Sources</h2>
        <p className="text-sm text-[var(--text-muted)]">Manage imported data sources and lead totals.</p>
      </Card>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {sourceWithCount.map((source) => (
          <Card key={String(source._id)}>
            <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">{source.type}</p>
            <h3 className="mt-1 text-lg font-semibold">{source.name}</h3>
            <p className="mt-2 text-sm text-[var(--text-muted)]">{source.description || "No description"}</p>
            <p className="mt-3 text-sm">Leads: {source.leadCount}</p>
            <p className="text-xs text-[var(--text-muted)]">Created: {new Date(source.createdAt).toLocaleDateString()}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
