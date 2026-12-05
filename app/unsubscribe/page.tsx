import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { decodeUnsubscribeEmail, verifyUnsubscribeToken } from "@/lib/outreach";

export const dynamic = "force-dynamic";

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; t?: string; done?: string }>;
}) {
  const { e = "", t = "", done } = await searchParams;
  const email = decodeUnsubscribeEmail(e);
  const valid = Boolean(email) && verifyUnsubscribeToken(email, t);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{done ? "You're unsubscribed" : "Unsubscribe"}</CardTitle>
          <CardDescription>
            {done
              ? "You won't receive any more emails from us. Sorry for the bother."
              : valid
                ? `Stop all emails to ${email}?`
                : "This unsubscribe link is invalid or incomplete. Reply to the email with \"unsubscribe\" and we'll remove you."}
          </CardDescription>
        </CardHeader>
        {!done && valid ? (
          <CardContent>
            {/* A button (not an automatic GET) so link scanners can't unsubscribe people by accident. */}
            <form method="POST" action={`/api/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}`}>
              <Button type="submit">Unsubscribe me</Button>
            </form>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
