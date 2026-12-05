"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Send, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Lead page card: AI drafts an answer to the lead's reply; you edit it and send it in the same thread. */
export function ReplyAssistant({ leadId, canSend, isDemo }: { leadId: string; canSend: boolean; isDemo: boolean }) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [message, setMessage] = useState("");

  async function call(payload: Record<string, unknown>) {
    const res = await fetch(`/api/leads/${leadId}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { ok: res.ok, data: await res.json().catch(() => null) };
  }

  async function draft() {
    setBusy("draft");
    setMessage("");
    const { ok, data } = await call({ action: "draft" });
    setBusy(null);
    if (!ok) return setMessage(data?.message || "Could not draft a reply");
    setSubject(data.data.subject);
    setBody(data.data.body);
  }

  async function send() {
    setBusy("send");
    setMessage("");
    const { ok, data } = await call({ action: "send", subject, body });
    setBusy(null);
    setMessage(ok ? "Reply sent." : data?.message || "Could not send");
    if (ok) {
      setBody("");
      router.refresh();
    }
  }

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          Reply assistant
        </CardTitle>
        <CardDescription>
          AI drafts your answer using your pricing and booking link (Settings → Reply assistant). Review it, then send. It goes out in the
          same email thread.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {body ? (
          <>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={9} aria-label="Reply" />
          </>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={body ? "secondary" : "default"} onClick={draft} disabled={busy !== null}>
            <Sparkles />
            {busy === "draft" ? "Writing…" : body ? "Redraft" : "Draft reply with AI"}
          </Button>
          {body ? (
            <Button onClick={send} disabled={busy !== null || !canSend || !subject.trim()}>
              <Send />
              {busy === "send" ? "Sending…" : "Send reply"}
            </Button>
          ) : null}
          {message ? <span className="text-sm text-muted-foreground">{message}</span> : null}
        </div>
        {isDemo ? <p className="text-xs text-muted-foreground">Demo mode: you can draft replies, but sending is off.</p> : null}
        {!isDemo && !canSend ? (
          <p className="text-xs text-muted-foreground">This project is disabled. Turn it on in Projects to send replies.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
