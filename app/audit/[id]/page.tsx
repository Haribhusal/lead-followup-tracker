import type { Metadata } from "next";
import { Types } from "mongoose";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleAlert, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { connectToDatabase } from "@/lib/mongodb";
import { tone } from "@/lib/ui-tones";
import { verifyAuditToken, type Severity, type WebsiteAudit } from "@/lib/website-audit";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Website check report", robots: { index: false, follow: false } };

const SEVERITY: Record<Severity, { label: string; tone: Parameters<typeof tone>[0] }> = {
  high: { label: "Fix first", tone: "danger" },
  medium: { label: "Worth fixing", tone: "warning" },
  low: { label: "Nice to have", tone: "info" },
};

function scoreTone(score: number) {
  return score >= 80 ? "text-success" : score >= 50 ? "text-warning-foreground" : "text-destructive";
}

/** Public, token-protected report a lead opens from the email. Shows the findings and who prepared them. */
export default async function AuditReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ id }, { t = "" }] = await Promise.all([params, searchParams]);
  if (!Types.ObjectId.isValid(id) || !verifyAuditToken(id, t)) notFound();

  await connectToDatabase();
  const lead = await Lead.findById(id).select("name company website audit projectId").lean();
  const audit = lead?.audit as WebsiteAudit | undefined;
  if (!lead || !audit) notFound();
  const project = await Project.findById(lead.projectId).select("businessName senderName email website").lean();

  const domain = audit.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
  const who = String(project?.senderName || project?.businessName || "");
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 p-4 py-10 md:p-8">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">Free website check{project?.businessName ? ` by ${project.businessName}` : ""}</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{String(lead.company || domain)}</h1>
        <p className="text-sm text-muted-foreground">
          {domain} · checked {new Date(audit.checkedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
        </p>
      </header>

      <Card>
        <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative size-32 shrink-0">
            <svg viewBox="0 0 120 120" className="size-32 -rotate-90">
              <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--muted)" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - audit.score / 100)}
                className={scoreTone(audit.score)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-semibold tabular-nums ${scoreTone(audit.score)}`}>{audit.score}</span>
              <span className="text-xs text-muted-foreground">out of 100</span>
            </div>
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <p className="text-lg font-medium">
              {audit.issues.length === 0
                ? "Your homepage passed every check. Nice work!"
                : `We found ${audit.issues.length} thing${audit.issues.length === 1 ? "" : "s"} that could be costing you customers.`}
            </p>
            <p className="text-sm text-muted-foreground">
              We checked speed, mobile layout, security, Google search basics and how easy it is to contact you. Most of these
              are quick fixes.
            </p>
          </div>
        </CardContent>
      </Card>

      {audit.issues.length ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">What to improve</h2>
          {audit.issues.map((issue) => (
            <Card key={issue.id}>
              <CardContent className="flex gap-3">
                {issue.severity === "high" ? (
                  <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                ) : (
                  <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{issue.title}</p>
                    <Badge variant="outline" className={tone(SEVERITY[issue.severity].tone)}>
                      {SEVERITY[issue.severity].label}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{issue.detail}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}

      {audit.passed.length ? (
        <Card>
          <CardHeader>
            <CardTitle>What&apos;s already good</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {audit.passed.map((item) => (
              <p key={item} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 shrink-0 text-success" />
                {item}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {project ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle>Want these fixed?</CardTitle>
            <CardDescription>
              {who} can sort these out for {String(lead.company || "you")}, usually within a couple of weeks. Just reply to the
              email{project.email ? ", or write to " : "."}
              {project.email ? (
                <a href={`mailto:${String(project.email)}`} className="font-medium text-primary hover:underline">
                  {String(project.email)}
                </a>
              ) : null}
              {project.email ? "." : null}
            </CardDescription>
          </CardHeader>
          {project.website ? (
            <CardContent>
              <a href={String(project.website)} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
                {String(project.website).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </a>
            </CardContent>
          ) : null}
        </Card>
      ) : null}

      <p className="text-center text-xs text-muted-foreground">
        This automated check looks at the homepage only. Results are a starting point, not a full audit.
      </p>
    </main>
  );
}
