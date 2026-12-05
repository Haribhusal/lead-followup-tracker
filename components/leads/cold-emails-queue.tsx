"use client";

import { Fragment, useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type ColdEmailDraft = {
  _id: string;
  to: string;
  subject: string;
  body: string;
  status: "pending" | "queued" | "sent" | "discarded" | "failed" | "skipped";
  step?: number;
  scheduledFor?: string;
  sentAt?: string;
  createdAt?: string;
  error?: string;
  leadId?: { name?: string; company?: string; score?: number; repliedAt?: string } | null;
};

const stepLabel = (step?: number) => (step ? `Follow-up ${step}` : "First email");

export function ColdEmailsQueue() {
  const [all, setAll] = useState<ColdEmailDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function load() {
    setLoading(true);
    fetch("/api/cold-emails")
      .then((res) => res.json())
      .then((payload) => {
        if (payload?.success) {
          setAll(payload.data as ColdEmailDraft[]);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  const sent = all.filter((d) => d.status === "sent").sort((a, b) => (b.sentAt || "").localeCompare(a.sentAt || ""));
  const pending = all
    .filter((d) => d.status === "pending")
    .sort((a, b) => (b.leadId?.score || 0) - (a.leadId?.score || 0));
  const queued = all
    .filter((d) => d.status === "queued")
    .sort((a, b) => (a.scheduledFor || "").localeCompare(b.scheduledFor || ""));
  const failed = all.filter((d) => d.status === "failed");
  const skipped = all.filter((d) => d.status === "skipped");

  function edited(id: string, draft: ColdEmailDraft) {
    return edits[id] || { subject: draft.subject, body: draft.body };
  }

  async function handleSend(id: string) {
    setBusyId(id);
    try {
      const edit = edits[id];
      if (edit) {
        await fetch(`/api/cold-emails/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(edit),
        });
      }
      const res = await fetch(`/api/cold-emails/${id}/send`, { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "Failed to send");
      }
      load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to send");
    } finally {
      setBusyId(null);
    }
  }

  async function setStatus(id: string, status: "discarded" | "queued") {
    setBusyId(id);
    try {
      await fetch(`/api/cold-emails/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(edits[id] || {}), status }),
      });
      load();
    } finally {
      setBusyId(null);
    }
  }

  async function approveAll() {
    for (const draft of pending) {
      await fetch(`/api/cold-emails/${draft._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(edits[draft._id] || {}), status: "queued" }),
      });
    }
    load();
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Emails Sent</CardTitle>
          <CardDescription>Loading...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Emails Sent ({sent.length})</CardTitle>
          <CardDescription>
            Cold emails and follow-ups sent, newest first. Click a row to see the full email. Every email includes an
            unsubscribe link.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent.length === 0 ? (
            <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">No emails sent yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sent</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Lead</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Subject</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sent.map((item) => {
                    const expanded = expandedId === item._id;
                    return (
                      <Fragment key={item._id}>
                        <TableRow className="cursor-pointer" onClick={() => setExpandedId(expanded ? null : item._id)}>
                          <TableCell className="text-muted-foreground">
                            {item.sentAt ? new Date(item.sentAt).toLocaleString() : "-"}
                          </TableCell>
                          <TableCell>{item.to}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.leadId?.company || item.leadId?.name || "-"}
                            {item.leadId?.repliedAt ? <span className="ml-2 text-xs font-medium text-success">replied</span> : null}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{stepLabel(item.step)}</TableCell>
                          <TableCell className="text-muted-foreground">{item.subject}</TableCell>
                        </TableRow>
                        {expanded ? (
                          <TableRow className="bg-muted/40">
                            <TableCell colSpan={5} className="whitespace-normal py-3">
                              <p className="text-sm font-semibold">{item.subject}</p>
                              <p className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">{item.body}</p>
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {queued.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Scheduled ({queued.length})</CardTitle>
            <CardDescription>
              Approved emails and upcoming follow-ups. They go out automatically within the daily limit; follow-ups are
              cancelled if the lead replies. Follow-up text is written by AI when it&apos;s due.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sends</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queued.map((item) => (
                    <TableRow key={item._id}>
                      <TableCell className="text-muted-foreground">
                        {item.scheduledFor && new Date(item.scheduledFor) > new Date()
                          ? new Date(item.scheduledFor).toLocaleString()
                          : "Next in line"}
                      </TableCell>
                      <TableCell>{item.to}</TableCell>
                      <TableCell className="text-muted-foreground">{stepLabel(item.step)}</TableCell>
                      <TableCell className="text-muted-foreground">{item.subject}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" disabled={busyId === item._id} onClick={() => setStatus(item._id, "discarded")}>
                          Cancel
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {failed.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Failed to send ({failed.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {failed.map((item) => (
              <Alert key={item._id} variant="destructive">
                <AlertDescription>
                  To: <span className="font-medium">{item.to}</span> — {item.subject}
                  <br />
                  {item.error}
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {pending.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>Pending Review ({pending.length})</CardTitle>
                <CardDescription>
                  Drafted but not sent yet, best-fit leads first. Approve to queue it (sent within your daily limit), send
                  now, or discard.
                </CardDescription>
              </div>
              {pending.length > 1 ? (
                <Button variant="secondary" onClick={approveAll}>
                  Approve all
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {pending.map((draft) => {
              const current = edited(draft._id, draft);
              const busy = busyId === draft._id;
              return (
                <div key={draft._id} className="rounded-xl border p-4">
                  <p className="text-sm text-muted-foreground">
                    To: <span className="font-medium text-foreground">{draft.to}</span>
                    {draft.leadId?.company ? ` (${draft.leadId.company})` : ""}
                    {draft.leadId?.score ? <span className="ml-2 font-medium text-foreground">Fit {draft.leadId.score}/10</span> : null}
                  </p>
                  <Input
                    className="mt-2"
                    value={current.subject}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [draft._id]: { ...current, subject: e.target.value } }))}
                  />
                  <Textarea
                    className="mt-2"
                    rows={6}
                    value={current.body}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [draft._id]: { ...current, body: e.target.value } }))}
                  />
                  <div className="mt-2 flex gap-2">
                    <Button disabled={busy} onClick={() => setStatus(draft._id, "queued")}>
                      {busy ? "Working..." : "Approve"}
                    </Button>
                    <Button variant="secondary" disabled={busy} onClick={() => handleSend(draft._id)}>
                      Send now
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => setStatus(draft._id, "discarded")}>
                      Discard
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {skipped.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Stopped automatically ({skipped.length})</CardTitle>
            <CardDescription>Not sent because the lead replied, unsubscribed, bounced or was removed.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {skipped.slice(0, 20).map((item) => (
              <p key={item._id} className="text-sm text-muted-foreground">
                <span className="text-foreground">{item.to}</span> — {stepLabel(item.step)}: {item.error || "skipped"}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
