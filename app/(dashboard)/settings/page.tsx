import { getServerSession } from "next-auth";

import { AiOutreachSettingsCard } from "@/components/settings/ai-outreach-settings";
import { SuppressionListCard } from "@/components/settings/suppression-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "admin";
  const canManageOutreach = isAdmin || session?.user?.role === "manager";

  return (
    <main className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Theme</CardTitle>
          <CardDescription>Light and dark palettes now use shared semantic color tokens across all pages/components.</CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security Checklist</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>JWT-based sessions via NextAuth</li>
            <li>CSRF protection from NextAuth APIs</li>
            <li>Zod validation on request payloads</li>
            <li>File import type gating on UI and API</li>
          </ul>
        </CardContent>
      </Card>

      {isAdmin ? (
        <div className="md:col-span-2">
          <AiOutreachSettingsCard />
        </div>
      ) : null}

      {canManageOutreach ? (
        <div className="md:col-span-2">
          <SuppressionListCard canRemove={isAdmin} />
        </div>
      ) : null}
    </main>
  );
}
