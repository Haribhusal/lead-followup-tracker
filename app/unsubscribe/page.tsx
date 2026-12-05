import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";

export const dynamic = "force-dynamic";

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; t?: string; status?: string }>;
}) {
  const { e = "", t = "", status } = await searchParams;

  let title = "Unsubscribe";
  let description = "";
  let showForm = false;

  if (status === "done") {
    title = "You're unsubscribed";
    description = "You won't receive any more emails like this from us.";
  } else if (status === "invalid" || !verifyUnsubscribeToken(e, t)) {
    title = "This link isn't valid";
    description = "The unsubscribe link is incomplete or has been changed. Reply to the email and ask to be removed, and we will take you off the list.";
  } else {
    description = `Stop all future outreach emails to ${e}?`;
    showForm = true;
  }

  const action = `/api/unsubscribe?${new URLSearchParams({ e, t })}`;

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {showForm ? (
          <CardContent>
            <form method="post" action={action}>
              <input type="hidden" name="confirm" value="1" />
              <Button type="submit">Unsubscribe</Button>
            </form>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
