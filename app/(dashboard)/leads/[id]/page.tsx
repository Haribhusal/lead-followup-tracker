import { Types } from "mongoose";
import { notFound } from "next/navigation";

import { LeadNotesEditor } from "@/components/leads/lead-notes-editor";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connectToDatabase();
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    notFound();
  }
  const projectId = await getActiveProjectId();

  const [lead, notes, followups, emails] = await Promise.all([
    Lead.findOne({ _id: id, projectId }).populate("sourceId", "name type description").lean(),
    Note.find({ leadId: id }).sort({ createdAt: -1 }).lean(),
    Followup.find({ leadId: id, projectId }).sort({ date: -1 }).lean(),
    ColdEmail.find({ leadId: id, projectId, status: { $ne: "discarded" } }).sort({ createdAt: -1 }).lean(),
  ]);

  if (!lead) {
    notFound();
  }

  return (
    <main className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-2xl">{lead.name}</CardTitle>
          <CardDescription>{lead.company || "No company"}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 text-sm md:grid-cols-2">
            <p>Email: {lead.email || "-"}</p>
            <p>Phone: {lead.phone || "-"}</p>
            <p>Status: {lead.status}</p>
            <p>Sentiment: {lead.sentiment}</p>
            <p>Location: {lead.location || "-"}</p>
            <p>Source: {(lead.sourceId as { name?: string } | undefined)?.name || "-"}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Followups</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {followups.length === 0 ? <p className="text-sm text-muted-foreground">No followups yet.</p> : null}
          {followups.map((item) => (
            <div key={String(item._id)} className="rounded-md border bg-muted/40 p-3 text-sm">
              <p className="font-medium capitalize">{item.type} • {item.status}</p>
              <p className="text-muted-foreground">{new Date(item.date).toLocaleString()}</p>
              <p className="text-muted-foreground">{item.notes || "No notes"}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Emails</CardTitle>
          <CardDescription>Cold emails and follow-ups for this lead, newest first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {emails.length === 0 ? <p className="text-sm text-muted-foreground">No emails yet.</p> : null}
          {emails.map((email) => (
            <details key={String(email._id)} className="rounded-md border bg-muted/40 p-3 text-sm">
              <summary className="cursor-pointer">
                <span className="font-medium">{email.step ? `Follow-up ${email.step}` : "First email"}</span>
                {" • "}
                <span className="capitalize">{email.status}</span>
                {" • "}
                <span className="text-muted-foreground">
                  {new Date(email.sentAt || email.createdAt).toLocaleString()}
                </span>
                <span className="block text-muted-foreground">{email.subject}</span>
              </summary>
              <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{email.body}</p>
              {email.error ? <p className="mt-2 text-destructive">{email.error}</p> : null}
            </details>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-3 lg:col-span-2">
        <h3 className="text-lg font-semibold">Notes</h3>
        <LeadNotesEditor leadId={String(lead._id)} />
        <div className="space-y-2">
          {notes.map((note) => (
            <Card key={String(note._id)}>
              <CardContent>
                <div className="prose prose-p:text-muted-foreground max-w-none" dangerouslySetInnerHTML={{ __html: note.content }} />
                <p className="mt-3 text-xs text-muted-foreground">{new Date(note.createdAt).toLocaleString()}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
