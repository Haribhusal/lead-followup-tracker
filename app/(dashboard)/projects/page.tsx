import Link from "next/link";
import { Types } from "mongoose";
import { Plus } from "lucide-react";

import { ProjectActions } from "@/components/projects/project-actions";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveProject, getViewer, listProjects } from "@/lib/projects";
import { Project } from "@/models/Project";
import { ColdEmail } from "@/models/ColdEmail";
import { Lead } from "@/models/Lead";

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
    <main className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Manage Projects</CardTitle>
            <CardDescription className="mt-1">
              Each project is a separate business with its own leads, sources, cold emails and AI outreach settings.
            </CardDescription>
          </div>
          {canCreate ? (
            <Link href="/projects/new" className={buttonVariants()}>
              <Plus />
              New project
            </Link>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => {
          const isActive = project.id === active.id;
          return (
            <Card key={project.id} className={isActive ? "ring-2 ring-primary" : undefined}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="truncate">{project.businessName}</CardTitle>
                  {isActive ? <Badge>Active</Badge> : null}
                </div>
                <CardDescription className="truncate">{project.website || project.companyName || "No website"}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="line-clamp-3 text-sm text-muted-foreground">{project.description || "No description yet."}</p>
                <div className="flex gap-4 text-sm">
                  <span>
                    <span className="font-semibold">{leadsBy.get(project.id) || 0}</span> leads
                  </span>
                  <span>
                    <span className="font-semibold">{sentBy.get(project.id) || 0}</span> emails sent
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
