import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { ColdEmailsQueue } from "@/components/leads/cold-emails-queue";
import { PageHeader } from "@/components/page-header";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ColdEmailsPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "member") {
    redirect("/dashboard");
  }

  return (
    <main className="space-y-6">
      <PageHeader
        title="Cold Emails"
        description="Review drafts, see what's scheduled, and every email and follow-up that went out."
      />
      <ColdEmailsQueue />
    </main>
  );
}
