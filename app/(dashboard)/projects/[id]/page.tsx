import { Types } from "mongoose";
import { notFound, redirect } from "next/navigation";

import { ProjectForm } from "@/components/projects/project-form";
import { ProjectMembers } from "@/components/projects/project-members";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PROJECT_FIELDS, type ProjectFormValues } from "@/lib/project-fields";
import { canManageProject, findAccessibleProject, getViewer, toProjectProfile } from "@/lib/projects";
import { AiOutreachSettings } from "@/models/AiOutreachSettings";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) {
    redirect("/login");
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    notFound();
  }

  const doc = await findAccessibleProject(viewer, id);
  if (!doc) {
    notFound();
  }
  if (!canManageProject(viewer, doc)) {
    redirect("/projects");
  }
  const [settings, users] = await Promise.all([
    AiOutreachSettings.findOne({ projectId: id }).select("query").lean(),
    User.find({ role: { $ne: "admin" } }).sort({ name: 1 }).select("name email role").lean(),
  ]);
  const ownerId = String(doc.createdBy || "");
  const memberIds = Array.isArray(doc.memberIds) ? doc.memberIds.map(String) : [];
  const shareableUsers = users
    .filter((user) => String(user._id) !== ownerId)
    .map((user) => ({ id: String(user._id), name: String(user.name || ""), email: String(user.email || ""), role: String(user.role || "member") }));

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
      <ProjectMembers projectId={profile.id} users={shareableUsers} initialMemberIds={memberIds} />
    </main>
  );
}
