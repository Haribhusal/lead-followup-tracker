import { ImportForm } from "@/components/forms/import-form";
import { Card } from "@/components/ui/card";

export default function ImportPage() {
  return (
    <main className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">Import Leads</h2>
        <p className="text-sm text-[var(--text-muted)]">Upload CSV, Excel, or JSON. Preview columns and map fields before import.</p>
      </Card>

      <Card>
        <ImportForm />
      </Card>
    </main>
  );
}
