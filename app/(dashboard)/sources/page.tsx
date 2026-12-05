import { ImportForm } from "@/components/forms/import-form";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { tone } from "@/lib/ui-tones";
import { Lead } from "@/models/Lead";
import { Source } from "@/models/Source";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  await connectToDatabase();
  const projectId = await getActiveProjectId();
  const [sources, counts] = await Promise.all([
    Source.find({ projectId }).sort({ createdAt: -1 }).lean(),
    Lead.aggregate([{ $match: { projectId } }, { $group: { _id: "$sourceId", count: { $sum: 1 } } }]),
  ]);
  const leadsBySource = new Map(counts.map((row) => [String(row._id), row.count as number]));

  return (
    <main className="space-y-6">
      <PageHeader title="Sources & Import" description="Bring leads in from a file and see where every lead came from." />

      <Card id="import">
        <CardHeader>
          <CardTitle>Import leads</CardTitle>
          <CardDescription>
            Upload CSV, Excel, or JSON. Preview columns and map fields before import. Each import becomes a source below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>

      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">Sources ({sources.length})</h2>
        <p className="text-sm text-muted-foreground">Where this project&apos;s leads came from, with lead totals.</p>
      </div>

      {sources.length === 0 ? (
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          No sources yet. Import a file above or find leads with AI on the dashboard.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sources.map((source) => (
            <Card key={String(source._id)}>
              <CardContent>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate font-semibold">{source.name}</h3>
                  <Badge variant="outline" className={tone("primary")}>
                    {source.type}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{source.description || "No description"}</p>
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-sm text-muted-foreground">
                  <span>
                    <span className="font-semibold text-foreground tabular-nums">{leadsBySource.get(String(source._id)) || 0}</span> leads
                  </span>
                  <span className="text-xs">Created {new Date(source.createdAt).toLocaleDateString()}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
