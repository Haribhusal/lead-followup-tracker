"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Check, ChevronsUpDown, FolderKanban, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";

export type SwitcherProject = { id: string; businessName: string; website: string };

function hostnameOf(website: string) {
  try {
    return new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function ProjectMark({ name, className }: { name: string; className: string }) {
  return <div className={className}>{(name.trim()[0] || "P").toUpperCase()}</div>;
}

export function ProjectSwitcher({
  projects,
  activeProjectId,
  canManage,
}: {
  projects: SwitcherProject[];
  activeProjectId: string;
  canManage: boolean;
}) {
  const { isMobile } = useSidebar();
  const pathname = usePathname();
  const [switching, setSwitching] = useState(false);
  const active = projects.find((project) => project.id === activeProjectId) ?? projects[0];

  async function switchTo(projectId: string) {
    if (projectId === active?.id || switching) {
      return;
    }
    setSwitching(true);
    const res = await fetch("/api/projects/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
    });
    if (!res.ok) {
      setSwitching(false);
      alert("Could not switch project");
      return;
    }
    window.location.assign(/^\/leads\/.+/.test(pathname) ? "/leads" : pathname);
  }

  if (!active) {
    return null;
  }

  const triggerContent = (
    <>
      <ProjectMark
        name={active.businessName}
        className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground"
      />
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-semibold">{switching ? "Switching…" : active.businessName}</span>
        <span className="truncate text-xs text-muted-foreground">{hostnameOf(active.website) || "Project"}</span>
      </div>
      <ChevronsUpDown className="ml-auto" />
    </>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                disabled={switching}
                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
              />
            }
          >
            {triggerContent}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-60" align="start" side={isMobile ? "bottom" : "right"} sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Projects</DropdownMenuLabel>
              {projects.map((project) => (
                <DropdownMenuItem key={project.id} className="gap-2 p-2" onClick={() => switchTo(project.id)}>
                  <ProjectMark
                    name={project.businessName}
                    className="flex size-6 items-center justify-center rounded-md border text-xs font-semibold"
                  />
                  <span className="truncate">{project.businessName}</span>
                  {project.id === active.id ? <Check className="ml-auto" /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 p-2" render={<Link href="/projects" />}>
              <FolderKanban />
              Manage projects
            </DropdownMenuItem>
            {canManage ? (
              <DropdownMenuItem className="gap-2 p-2" render={<Link href="/projects/new" />}>
                <Plus />
                New project
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
