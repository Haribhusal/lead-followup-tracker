import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { authOptions } from "@/lib/auth";
import { getActiveProject, listProjects } from "@/lib/projects";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const [projects, activeProject] = await Promise.all([listProjects(), getActiveProject()]);
  const role = session.user.role;

  return (
    <SidebarProvider>
      <AppSidebar
        userEmail={session.user.email ?? undefined}
        projects={projects.map((project) => ({ id: project.id, businessName: project.businessName, website: project.website }))}
        activeProjectId={activeProject.id}
        canManageProjects={role === "admin" || role === "manager"}
      />
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-7 data-vertical:self-center" />
          <p className="truncate text-sm font-medium">{activeProject.businessName}</p>
        </header>
        <div className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
