import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { notFound, redirect } from "next/navigation";

import { ProjectForm } from "@/components/projects/project-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { PROJECT_FIELDS, type ProjectFormValues } from "@/lib/project-fields";
import { ensureProjects, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { Project } from "@/models/Project";

export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "member") {
    redirect("/projects");
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    notFound();
  }

  await connectToDatabase();
  await ensureProjects();
  const [doc, settings] = await Promise.all([
    Project.findById(id).lean(),
    AiOutreachSettings.findOne({ projectId: id }).select("query").lean(),
  ]);
  if (!doc) {
    notFound();
  }

  const profile = toProjectProfile(doc as Record<string, unknown>);
  const initialValues = { leadSearchQuery: typeof settings?.query === "string" ? settings.query : "" } as ProjectFormValues;
  for (const field of PROJECT_FIELDS) {
    initialValues[field] = profile[field];
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Edit {profile.businessName}</CardTitle>
          <CardDescription>Update the business details the AI uses to find leads and write cold emails.</CardDescription>
        </CardHeader>
      </Card>
      <ProjectForm mode="edit" projectId={profile.id} initialValues={initialValues} />
    </main>
  );
}
