import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { ProjectForm } from "@/components/projects/project-form";
import { PageHeader } from "@/components/page-header";
import { authOptions } from "@/lib/auth";
import { emptyProjectForm } from "@/lib/project-fields";

export default async function NewProjectPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "member") {
    redirect("/projects");
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="New project" description="Add the business you want to find leads for. Start with the website and let AI fill in the rest." />
      <ProjectForm mode="create" initialValues={emptyProjectForm()} />
    </main>
  );
}
