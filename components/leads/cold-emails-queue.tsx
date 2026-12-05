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
  status: "pending" | "sent" | "discarded" | "failed";
  sentAt?: string;
  createdAt?: string;
  error?: string;
  step?: number;
  leadId?: { name?: string; company?: string } | null;
};

function stepLabel(step?: number) {
  return step ? `Follow-up ${step}` : "First email";
}

export function ColdEmailsQueue() {
  const [all, setAll] = useState<ColdEmailDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState("");

  async function handleCheckFollowUps() {
    setChecking(true);
    setCheckMessage("");
    try {
      const res = await fetch("/api/cold-emails/follow-ups", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || "Could not check follow-ups");
      }
      const { drafted = 0, sent = 0, skipped } = payload.data || {};
      setCheckMessage(skipped ? `Follow-ups skipped: ${skipped}.` : `${drafted} follow-up(s) drafted, ${sent} sent.`);
      load();
    } catch (error) {
      setCheckMessage(error instanceof Error ? error.message : "Could not check follow-ups");
    } finally {
      setChecking(false);
    }
  }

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
  const pending = all.filter((d) => d.status === "pending");
  const failed = all.filter((d) => d.status === "failed");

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

  async function handleDiscard(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/cold-emails/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "discarded" }),
      });
      load();
    } finally {
      setBusyId(null);
    }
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
            Cold emails and follow-ups that have gone out, newest first. Click a row to see the full email.
          </CardDescription>
          <div className="flex items-center gap-3 pt-2">
            <Button variant="secondary" size="sm" disabled={checking} onClick={handleCheckFollowUps}>
              {checking ? "Checking..." : "Check for due follow-ups"}
            </Button>
            {checkMessage ? <span className="text-sm text-muted-foreground">{checkMessage}</span> : null}
          </div>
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
                    <TableHead>Step</TableHead>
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
                          <TableCell className="text-muted-foreground">{item.leadId?.company || item.leadId?.name || "-"}</TableCell>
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
            <CardTitle>Pending Review ({pending.length})</CardTitle>
            <CardDescription>Drafted but not sent yet — review and send, or discard.</CardDescription>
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
                    {" · "}
                    {stepLabel(draft.step)}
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
                    <Button disabled={busy} onClick={() => handleSend(draft._id)}>
                      {busy ? "Working..." : "Send"}
                    </Button>
                    <Button variant="secondary" disabled={busy} onClick={() => handleDiscard(draft._id)}>
                      Discard
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
