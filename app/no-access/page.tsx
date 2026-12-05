import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { LogoutButton } from "@/components/logout-button";
import { Card, CardContent } from "@/components/ui/card";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NoAccessPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold">No projects yet</h1>
            <p className="text-sm text-muted-foreground">
              You&apos;re signed in as {session.user.email}, but no project has been shared with you. Ask an admin to give you access to
              a project.
            </p>
          </div>
          <LogoutButton />
        </CardContent>
      </Card>
    </main>
  );
}
