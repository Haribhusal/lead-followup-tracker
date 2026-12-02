import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const sources = await Source.find({ projectId }).sort({ createdAt: -1 }).lean();

  const sourceWithCount = await Promise.all(
    sources.map(async (source) => ({
      ...source,
      leadCount: await Lead.countDocuments({ sourceId: source._id }),
    })),
  );

  return (
    <main className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Sources</CardTitle>
          <CardDescription>Manage imported data sources and lead totals.</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {sourceWithCount.map((source) => (
          <Card key={String(source._id)}>
            <CardContent>
              <p className="text-xs tracking-wide text-muted-foreground uppercase">{source.type}</p>
              <h3 className="mt-1 text-lg font-semibold">{source.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{source.description || "No description"}</p>
              <p className="mt-3 text-sm">Leads: {source.leadCount}</p>
              <p className="text-xs text-muted-foreground">Created: {new Date(source.createdAt).toLocaleDateString()}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
