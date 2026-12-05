"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Entry = { _id: string; email: string; reason: string; note?: string; createdAt?: string };

export function DoNotContactCard({ canRemove }: { canRemove: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [email, setEmail] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/suppressions")
      .then((res) => res.json())
      .then((payload) => {
        if (payload?.success) setEntries(payload.data);
      });
  }

  useEffect(load, []);

  async function add() {
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/suppressions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setMessage(payload?.message || "Could not add");
      return;
    }
    setEmail("");
    load();
  }

  async function remove(address: string) {
    if (!window.confirm(`Allow emails to ${address} again?`)) return;
    await fetch("/api/suppressions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: address }),
    });
    load();
  }

  const shown = entries.filter((e) => e.email.includes(filter.trim().toLowerCase()));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Do-not-contact list ({entries.length})</CardTitle>
        <CardDescription>
          No project ever emails these addresses. People are added automatically when they unsubscribe, ask to stop in a
          reply, bounce, or have no mail server.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button onClick={add} disabled={busy || !email.trim()}>
            Add
          </Button>
        </div>
        {message ? <p className="text-sm text-destructive">{message}</p> : null}
        {entries.length > 8 ? <Input placeholder="Search..." value={filter} onChange={(e) => setFilter(e.target.value)} /> : null}
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {shown.length === 0 ? <p className="text-sm text-muted-foreground">Nobody on the list yet.</p> : null}
          {shown.map((entry) => (
            <div key={entry._id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-sm">
              <span className="truncate">{entry.email}</span>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="secondary">{entry.reason}</Badge>
                {canRemove ? (
                  <Button size="sm" variant="ghost" onClick={() => remove(entry.email)}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
