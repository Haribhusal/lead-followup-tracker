import { getServerSession } from "next-auth";

import { AiOutreachSettingsCard } from "@/components/settings/ai-outreach-settings";
import { DoNotContactCard } from "@/components/settings/do-not-contact";
import { ReplySettingsCard } from "@/components/settings/reply-settings";
import { PageHeader } from "@/components/page-header";
import { authOptions } from "@/lib/auth";
import { getActiveProject } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [session, project] = await Promise.all([getServerSession(authOptions), getActiveProject()]);
  const isAdmin = session?.user?.role === "admin";
  const canManage = isAdmin || session?.user?.role === "manager";

  return (
    <main className="space-y-6">
      <PageHeader title="Settings" description="Reply assistant, automatic lead search, sending limits, follow-ups and the do-not-contact list for this project." />

      {canManage ? (
        <ReplySettingsCard
          projectId={project.id}
          projectName={project.businessName}
          bookingLink={project.bookingLink}
          pricing={project.pricing}
        />
      ) : null}

      {isAdmin ? <AiOutreachSettingsCard /> : null}

      {canManage ? <DoNotContactCard canRemove={isAdmin} /> : null}

      {!canManage ? (
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Only admins and managers can change outreach settings.
        </p>
      ) : null}
    </main>
  );
}
