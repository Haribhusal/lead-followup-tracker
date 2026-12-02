import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { ColdEmailsQueue } from "@/components/leads/cold-emails-queue";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ColdEmailsPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "member") {
    redirect("/dashboard");
  }

  return (
    <main>
      <ColdEmailsQueue />
    </main>
  );
}
