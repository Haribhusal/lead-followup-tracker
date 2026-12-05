"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type SuppressionRow = { _id: string; email: string; reason: "unsubscribed" | "manual"; createdAt: string };

export function SuppressionListCard({ canRemove }: { canRemove: boolean }) {
  const [rows, setRows] = useState<SuppressionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const res = await fetch("/api/suppressions");
    const payload = await res.json().catch(() => null);
    if (payload?.success) setRows(payload.data);
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/suppressions")
      .then((res) => res.json())
      .then((payload) => {
        if (payload?.success) setRows(payload.data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const res = await fetch("/api/suppressions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setMessage(payload?.message || "Could not add address");
      return;
    }
    setEmail("");
    await load();
  }

  async function handleRemove(address: string) {
    if (!window.confirm(`Allow cold emails to ${address} again?`)) return;
    await fetch(`/api/suppressions?${new URLSearchParams({ email: address })}`, { method: "DELETE" });
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Suppression list</CardTitle>
        <CardDescription>
          These addresses never get a cold email from any project. People who click the unsubscribe link are added
          automatically, and you can add an address by hand (for example, when someone replies asking to stop).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          <Button type="submit">Block address</Button>
        </form>
        {message ? <p className="text-sm text-destructive">{message}</p> : null}
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No addresses yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {rows.map((row) => (
              <li key={row._id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate">{row.email}</span>
                <span className="flex items-center gap-3 text-xs text-muted-foreground">
                  {row.reason === "unsubscribed" ? "Unsubscribed" : "Added by hand"} ·{" "}
                  {new Date(row.createdAt).toLocaleDateString()}
                  {canRemove ? (
                    <Button size="sm" variant="ghost" onClick={() => handleRemove(row.email)}>
                      Remove
                    </Button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
