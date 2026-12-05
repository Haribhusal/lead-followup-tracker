"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Switch } from "@/components/ui/switch";

export function ProjectStatusSwitch({
  projectId,
  disabled,
  canEdit,
}: {
  projectId: string;
  disabled: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(!disabled);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setEnabled(next);
    setBusy(true);
    const res = await fetch(`/api/projects/${projectId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disabled: !next }),
    });
    setBusy(false);
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      setEnabled(!next);
      alert(payload?.message || "Could not change project status");
      return;
    }
    router.refresh();
  }

  const id = `project-status-${projectId}`;
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={enabled} onCheckedChange={toggle} disabled={!canEdit || busy} />
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {enabled ? "Active" : "Disabled"}
      </label>
    </div>
  );
}
