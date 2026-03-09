import { notFound } from "next/navigation";

import { LeadNotesEditor } from "@/components/leads/lead-notes-editor";
import { Card } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connectToDatabase();
  const { id } = await params;

  const [lead, notes, followups] = await Promise.all([
    Lead.findById(id).populate("sourceId", "name type description").lean(),
    Note.find({ leadId: id }).sort({ createdAt: -1 }).lean(),
    Followup.find({ leadId: id }).sort({ date: -1 }).lean(),
  ]);

  if (!lead) {
    notFound();
  }

  return (
    <main className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <h2 className="text-2xl font-bold">{lead.name}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{lead.company || "No company"}</p>

        <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
          <p>Email: {lead.email || "-"}</p>
          <p>Phone: {lead.phone || "-"}</p>
          <p>Status: {lead.status}</p>
          <p>Sentiment: {lead.sentiment}</p>
          <p>Location: {lead.location || "-"}</p>
          <p>Source: {(lead.sourceId as { name?: string } | undefined)?.name || "-"}</p>
        </div>
      </Card>

      <Card>
        <h3 className="mb-3 text-lg font-semibold">Followups</h3>
        <div className="space-y-2">
          {followups.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No followups yet.</p> : null}
          {followups.map((item) => (
            <div key={String(item._id)} className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">
              <p className="font-medium capitalize">{item.type} • {item.status}</p>
              <p className="text-[var(--text-muted)]">{new Date(item.date).toLocaleString()}</p>
              <p className="text-[var(--text-muted)]">{item.notes || "No notes"}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="lg:col-span-2 space-y-3">
        <h3 className="text-lg font-semibold">Notes</h3>
        <LeadNotesEditor leadId={String(lead._id)} />
        <div className="space-y-2">
          {notes.map((note) => (
            <Card key={String(note._id)}>
              <div className="prose max-w-none prose-p:text-[var(--text-muted)]" dangerouslySetInnerHTML={{ __html: note.content }} />
              <p className="mt-3 text-xs text-[var(--text-muted)]">{new Date(note.createdAt).toLocaleString()}</p>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
