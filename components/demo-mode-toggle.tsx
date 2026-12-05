"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Header switch: on = seed a sample-data project and switch to it; off = delete it and go back. */
export function DemoModeToggle({ active }: { active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setBusy(true);
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    setBusy(false);
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      alert(payload?.message || "Could not change demo mode");
      return;
    }
    router.refresh();
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1",
        active ? "border-warning/40 bg-warning/10" : "border-transparent",
      )}
    >
      <Switch id="demo-mode" checked={active} onCheckedChange={toggle} disabled={busy} />
      <label htmlFor="demo-mode" className={cn("text-sm whitespace-nowrap", active ? "font-medium text-warning-foreground" : "text-muted-foreground")}>
        {busy ? (active ? "Leaving demo…" : "Loading demo…") : "Demo mode"}
      </label>
    </div>
  );
}
