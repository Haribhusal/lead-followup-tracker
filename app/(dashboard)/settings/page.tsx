import { getServerSession } from "next-auth";

import { AiOutreachSettingsCard } from "@/components/settings/ai-outreach-settings";
import { DoNotContactCard } from "@/components/settings/do-not-contact";
import { PageHeader } from "@/components/page-header";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "admin";
  const canManage = isAdmin || session?.user?.role === "manager";

  return (
    <main className="space-y-6">
      <PageHeader title="Settings" description="Automatic lead search, sending limits, follow-ups and the do-not-contact list for this project." />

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
