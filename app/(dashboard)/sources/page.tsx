import { ImportForm } from "@/components/forms/import-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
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
    <main className="space-y-4">
      <Card id="import">
        <CardHeader>
          <CardTitle>Import Leads</CardTitle>
          <CardDescription>
            Upload CSV, Excel, or JSON. Preview columns and map fields before import. Each import becomes a source below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>

      <div>
        <h2 className="text-lg font-semibold">Sources ({sources.length})</h2>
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
                <p className="text-xs tracking-wide text-muted-foreground uppercase">{source.type}</p>
                <h3 className="mt-1 text-lg font-semibold">{source.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{source.description || "No description"}</p>
                <p className="mt-3 text-sm">Leads: {leadsBySource.get(String(source._id)) || 0}</p>
                <p className="text-xs text-muted-foreground">Created: {new Date(source.createdAt).toLocaleDateString()}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
