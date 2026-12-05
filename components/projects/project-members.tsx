"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

type ShareableUser = { id: string; name: string; email: string; role: string };

export function ProjectMembers({
  projectId,
  users,
  initialMemberIds,
}: {
  projectId: string;
  users: ShareableUser[];
  initialMemberIds: string[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(initialMemberIds);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function toggle(id: string, checked: boolean) {
    setMessage("");
    setSelected((current) => (checked ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberIds: selected }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(payload?.message || "Could not update access");
      }
      setMessage("Access updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update access");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Who can see this project</CardTitle>
        <CardDescription>
          Admins and the project owner always have access. Tick anyone else who should see this project&apos;s leads, sources and
          follow-ups.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {users.length === 0 ? (
          <p className="text-sm text-muted-foreground">There are no other users to share with. Admins can add users from the dashboard.</p>
        ) : (
          <ul className="space-y-2">
            {users.map((user) => (
              <li key={user.id}>
                <label className="flex items-center gap-3 text-sm">
                  <Checkbox checked={selected.includes(user.id)} onCheckedChange={(checked) => toggle(user.id, checked === true)} />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{user.name || user.email}</span>
                    <span className="text-muted-foreground"> · {user.email}</span>
                  </span>
                  <Badge variant="secondary">{user.role}</Badge>
                </label>
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        {users.length > 0 ? (
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save access"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
