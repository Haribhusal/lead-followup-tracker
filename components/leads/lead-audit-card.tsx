"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, ExternalLink, RefreshCw, ScanSearch } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { tone } from "@/lib/ui-tones";

type Issue = { id: string; severity: "high" | "medium" | "low"; title: string };
export type AuditSummary = {
  score: number;
  issues: Issue[];
  passedCount: number;
  checkedAt: string;
  reachable: boolean;
};

const SEVERITY_TONE = {
  high: "danger",
  medium: "warning",
  low: "info",
} as const;

export function LeadAuditCard({
  leadId,
  hasWebsite,
  audit,
  reportUrl,
}: {
  leadId: string;
  hasWebsite: boolean;
  audit: AuditSummary | null;
  reportUrl: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function run() {
    setBusy(true);
    const res = await fetch(`/api/leads/${leadId}/audit`, { method: "POST" });
    setBusy(false);
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      alert(payload?.message || "Could not audit the website");
      return;
    }
    router.refresh();
  }

  async function copy() {
    if (!reportUrl) return;
    await navigator.clipboard.writeText(reportUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const scoreClass = !audit
    ? ""
    : audit.score >= 80
      ? "text-success"
      : audit.score >= 50
        ? "text-warning-foreground"
        : "text-destructive";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>Website audit</CardTitle>
            <CardDescription>
              {audit
                ? `Checked ${new Date(audit.checkedAt).toLocaleDateString()}`
                : "Find real problems to mention in your pitch."}
            </CardDescription>
          </div>
          {audit ? (
            <span
              className={`text-2xl font-semibold tabular-nums ${scoreClass}`}
            >
              {audit.score}
            </span>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasWebsite ? (
          <p className="text-sm text-muted-foreground">
            No website on file. That alone is a good reason to reach out.
          </p>
        ) : null}

        {audit ? (
          <ul className="space-y-1.5">
            {audit.issues.slice(0, 5).map((issue) => (
              <li
                key={issue.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="min-w-0 truncate">{issue.title}</span>
                <Badge
                  variant="outline"
                  className={tone(SEVERITY_TONE[issue.severity])}
                >
                  {issue.severity}
                </Badge>
              </li>
            ))}
            {audit.issues.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                No problems found.
              </li>
            ) : null}
            <li className="text-xs text-muted-foreground">
              {audit.issues.length} issue{audit.issues.length === 1 ? "" : "s"},{" "}
              {audit.passedCount} checks passed
            </li>
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {hasWebsite ? (
            <Button
              size="sm"
              variant={audit ? "secondary" : "default"}
              onClick={run}
              disabled={busy}
            >
              {audit ? (
                <RefreshCw className={busy ? "animate-spin" : ""} />
              ) : (
                <ScanSearch />
              )}
              {busy ? "Checking…" : audit ? "Re-run" : "Run audit"}
            </Button>
          ) : null}
          {reportUrl ? (
            <>
              <Button size="sm" variant="secondary" onClick={copy}>
                <Copy />
                {copied ? "Copied" : "Copy report link"}
              </Button>
              <a
                href={reportUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ size: "sm", variant: "ghost" })}
              >
                <ExternalLink />
                Open report
              </a>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
