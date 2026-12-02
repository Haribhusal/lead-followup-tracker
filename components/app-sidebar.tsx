"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Database, Download, FolderKanban, LayoutDashboard, Mail, Settings } from "lucide-react";

import { LogoutButton } from "@/components/logout-button";
import { ProjectSwitcher, type SwitcherProject } from "@/components/project-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: BarChart3 },
  { href: "/sources", label: "Sources", icon: Database },
  { href: "/import", label: "Import", icon: Download },
  { href: "/cold-emails", label: "Cold Emails", icon: Mail },
  { href: "/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({
  userEmail,
  projects,
  activeProjectId,
  canManageProjects,
}: {
  userEmail?: string;
  projects: SwitcherProject[];
  activeProjectId: string;
  canManageProjects: boolean;
}) {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <ProjectSwitcher projects={projects} activeProjectId={activeProjectId} canManage={canManageProjects} />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive={isActive(pathname, "/projects")} tooltip="Manage Projects" render={<Link href="/projects" />}>
              <FolderKanban />
              <span>Manage Projects</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Project workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton isActive={isActive(pathname, item.href)} tooltip={item.label} render={<Link href={item.href} />}>
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 group-data-[collapsible=icon]:hidden">
        {userEmail ? <p className="truncate px-2 text-xs text-muted-foreground">{userEmail}</p> : null}
        <ThemeToggle />
        <LogoutButton />
      </SidebarFooter>
    </Sidebar>
  );
}
