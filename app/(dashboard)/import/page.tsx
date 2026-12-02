import { ImportForm } from "@/components/forms/import-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ImportPage() {
  return (
    <main className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Import Leads</CardTitle>
          <CardDescription>Upload CSV, Excel, or JSON. Preview columns and map fields before import.</CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>
    </main>
  );
}
