import Link from "next/link";
import { Types } from "mongoose";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { LeadNotesEditor } from "@/components/leads/lead-notes-editor";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { getActiveProjectId } from "@/lib/projects";
import { emailStatusTone, leadStatusTone, scoreTone, sentimentTone, tone } from "@/lib/ui-tones";
import { ColdEmail } from "@/models/ColdEmail";
import { Followup } from "@/models/Followup";
import { Lead } from "@/models/Lead";
import { Note } from "@/models/Note";

export const dynamic = "force-dynamic";

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <div className="mt-1 text-sm break-words">{value || "-"}</div>
    </div>
  );
}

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
    Followup.find({ leadId: id }).sort({ date: -1 }).lean(),
    ColdEmail.find({ leadId: id, projectId, status: { $ne: "discarded" } }).sort({ step: -1, createdAt: -1 }).lean(),
  ]);

  if (!lead) {
    notFound();
  }

  const website = typeof lead.website === "string" ? lead.website : "";

  return (
    <main className="space-y-6">
      <Link href="/leads" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <ArrowLeft />
        All leads
      </Link>

      <PageHeader
        title={String(lead.name)}
        description={[lead.company, lead.industry, lead.location].filter(Boolean).join(" · ") || "No company details"}
        actions={
          <>
            <Badge variant="outline" className={leadStatusTone(String(lead.status))}>
              {String(lead.status)}
            </Badge>
            <Badge variant="outline" className={sentimentTone(String(lead.sentiment))}>
              {String(lead.sentiment)}
            </Badge>
            {lead.score ? (
              <Badge variant="outline" className={scoreTone(Number(lead.score))}>
                Fit {Number(lead.score)}/10
              </Badge>
            ) : null}
            {lead.repliedAt ? (
              <Badge variant="outline" className={tone("success")}>
                replied
              </Badge>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Email" value={lead.email ? String(lead.email) : undefined} />
            <Field label="Phone" value={lead.phone ? String(lead.phone) : undefined} />
            <Field
              label="Website"
              value={
                website ? (
                  <a href={website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {website.replace(/^https?:\/\/(www\.)?/, "")}
                  </a>
                ) : undefined
              }
            />
            <Field label="Source" value={(lead.sourceId as { name?: string } | undefined)?.name} />
            <Field
              label="Last contacted"
              value={lead.lastContactedAt ? new Date(lead.lastContactedAt as Date).toLocaleString() : undefined}
            />
            <Field label="Replied" value={lead.repliedAt ? new Date(lead.repliedAt as Date).toLocaleString() : undefined} />
            {lead.scoreReason ? (
              <div className="sm:col-span-2">
                <Field label="Why this lead fits" value={String(lead.scoreReason)} />
              </div>
            ) : null}
            {lead.replySnippet ? (
              <div className="sm:col-span-2">
                <Field label="Their reply" value={<span className="whitespace-pre-wrap">{String(lead.replySnippet)}</span>} />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Follow-ups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {followups.length === 0 ? <p className="text-sm text-muted-foreground">No follow-ups yet.</p> : null}
            {followups.map((item) => (
              <div key={String(item._id)} className="rounded-lg border bg-muted/40 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium capitalize">{String(item.type)}</p>
                  <Badge variant="outline" className={tone(item.status === "completed" ? "success" : "neutral")}>
                    {String(item.status)}
                  </Badge>
                </div>
                <p className="text-muted-foreground">{new Date(item.date).toLocaleString()}</p>
                {item.notes ? <p className="mt-1 text-muted-foreground">{String(item.notes)}</p> : null}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Emails</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {emails.length === 0 ? <p className="text-sm text-muted-foreground">No emails for this lead yet.</p> : null}
            {emails.map((email) => {
              const when = email.sentAt || email.scheduledFor || email.createdAt;
              const whenLabel = email.sentAt ? "Sent" : email.scheduledFor ? "Scheduled" : "Created";
              return (
                <details key={String(email._id)} className="rounded-lg border bg-muted/40 p-3 text-sm">
                  <summary className="cursor-pointer list-none">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {email.step ? `Follow-up ${Number(email.step)}` : "First email"}
                        <span className="font-normal text-muted-foreground"> · {String(email.subject)}</span>
                      </p>
                      <Badge variant="outline" className={emailStatusTone(String(email.status))}>
                        {String(email.status)}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {whenLabel} {when ? new Date(when as Date).toLocaleString() : "-"}
                    </p>
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                    {email.body ? String(email.body) : "Written by AI when it falls due."}
                  </p>
                  {email.error ? <p className="mt-2 text-destructive">{String(email.error)}</p> : null}
                </details>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-lg font-semibold tracking-tight">Notes</h2>
          <LeadNotesEditor leadId={String(lead._id)} />
          <div className="space-y-2">
            {notes.map((note) => (
              <Card key={String(note._id)}>
                <CardContent>
                  <div className="text-sm text-muted-foreground [&_p]:my-1 [&_strong]:text-foreground" dangerouslySetInnerHTML={{ __html: note.content }} />
                  <p className="mt-3 text-xs text-muted-foreground">{new Date(note.createdAt).toLocaleString()}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
