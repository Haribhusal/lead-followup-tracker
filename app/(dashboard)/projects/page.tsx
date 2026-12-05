import Link from "next/link";
import { Types } from "mongoose";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { ProjectActions } from "@/components/projects/project-actions";
import { ProjectStatusSwitch } from "@/components/projects/project-status-switch";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { tone } from "@/lib/ui-tones";
import { getActiveProject, getViewer, listProjects } from "@/lib/projects";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";
import { Project } from "@/models/Project";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const viewer = await getViewer();
  const role = viewer?.role;
  const canCreate = role === "admin" || role === "manager";
  const canDelete = role === "admin";

  const [projects, active] = await Promise.all([listProjects(), getActiveProject()]);
  const ids = projects.map((project) => new Types.ObjectId(project.id));
  const owners = await Project.find({ _id: { $in: ids } }).select("createdBy").lean();
  const ownerBy = new Map(owners.map((doc) => [String(doc._id), String(doc.createdBy || "")]));
  const canEditProject = (id: string) => role === "admin" || (role === "manager" && ownerBy.get(id) === viewer?.id);

  const [leadCounts, sentCounts] = await Promise.all([
    Lead.aggregate([{ $match: { projectId: { $in: ids } } }, { $group: { _id: "$projectId", count: { $sum: 1 } } }]),
    ColdEmail.aggregate([
      { $match: { projectId: { $in: ids }, status: "sent" } },
      { $group: { _id: "$projectId", count: { $sum: 1 } } },
    ]),
  ]);
  const leadsBy = new Map(leadCounts.map((row) => [String(row._id), row.count as number]));
  const sentBy = new Map(sentCounts.map((row) => [String(row._id), row.count as number]));

  return (
    <main className="space-y-6">
      <PageHeader
        title="Projects"
        description="Each project is a separate business with its own leads, sources, emails and AI outreach settings. Only active projects find new leads and send emails."
        actions={
          canCreate ? (
            <Link href="/projects/new" className={buttonVariants()}>
              <Plus />
              New project
            </Link>
          ) : null
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => {
          const isActive = project.id === active.id;
          return (
            <Card
              key={project.id}
              className={[isActive ? "ring-2 ring-primary" : "", project.disabled ? "opacity-70" : ""].join(" ").trim() || undefined}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <CardTitle className="truncate">{project.businessName}</CardTitle>
                    {isActive ? <Badge variant="outline" className={tone("primary")}>Current</Badge> : null}
                    {project.isDemo ? <Badge variant="outline" className={tone("warning")}>Demo</Badge> : null}
                  </div>
                  {project.isDemo ? null : (
                    <ProjectStatusSwitch projectId={project.id} disabled={project.disabled} canEdit={canEditProject(project.id)} />
                  )}
                </div>
                <CardDescription className="truncate">{project.website || project.companyName || "No website"}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="line-clamp-3 min-h-[3.75rem] text-sm text-muted-foreground">{project.description || "No description yet."}</p>
                <div className="flex gap-4 border-t pt-3 text-sm text-muted-foreground">
                  <span>
                    <span className="font-semibold text-foreground tabular-nums">{leadsBy.get(project.id) || 0}</span> leads
                  </span>
                  <span>
                    <span className="font-semibold text-foreground tabular-nums">{sentBy.get(project.id) || 0}</span> emails sent
                  </span>
                </div>
                <ProjectActions
                  projectId={project.id}
                  projectName={project.businessName}
                  isActive={isActive}
                  canEdit={canEditProject(project.id)}
                  canDelete={canDelete && projects.length > 1}
                />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
