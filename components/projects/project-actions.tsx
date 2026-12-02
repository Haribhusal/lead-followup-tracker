"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightLeft, Pencil, Trash2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

export function ProjectActions({
  projectId,
  projectName,
  isActive,
  canEdit,
  canDelete,
}: {
  projectId: string;
  projectName: string;
  isActive: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [busy, setBusy] = useState(false);

  async function switchToProject() {
    setBusy(true);
    const res = await fetch("/api/projects/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
    });
    if (!res.ok) {
      setBusy(false);
      alert("Could not switch project");
      return;
    }
    window.location.assign("/dashboard");
  }

  async function deleteProject() {
    const confirmed = window.confirm(
      `Delete "${projectName}" and ALL of its leads, sources, followups, notes and cold emails? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setBusy(false);
      alert(payload?.message || "Could not delete project");
      return;
    }
    window.location.assign("/projects");
  }

  return (
    <div className="flex flex-wrap gap-2">
      {!isActive ? (
        <Button size="sm" onClick={switchToProject} disabled={busy}>
          <ArrowRightLeft />
          Switch to project
        </Button>
      ) : null}
      {canEdit ? (
        <Link href={`/projects/${projectId}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
          <Pencil />
          Edit
        </Link>
      ) : null}
      {canDelete ? (
        <Button size="sm" variant="destructive" onClick={deleteProject} disabled={busy}>
          <Trash2 />
          Delete
        </Button>
      ) : null}
    </div>
  );
}
