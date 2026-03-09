import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { DashboardSidebarNav } from "@/components/dashboard-sidebar-nav";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { authOptions } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen w-full p-4 md:p-6">
      <div className="grid w-full gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="sticky top-0 flex h-screen flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">Lead Management</p>
            <h1 className="mt-1 text-xl font-bold">QuireLead</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{session.user.email}</p>
          </div>

          <div className="flex-1">
            <DashboardSidebarNav />
          </div>

          <div className="mt-6 space-y-2 border-t border-[var(--border)] pt-4">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </aside>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-6">{children}</section>
      </div>
    </div>
  );
}
