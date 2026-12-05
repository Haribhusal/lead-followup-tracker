import Link from "next/link";

import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardContent } from "@/components/ui/card";
import { isSignUpOpen } from "@/lib/signup";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (await isSignUpOpen()) {
    return <RegisterForm />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold">Sign-up is closed</h1>
            <p className="text-sm text-muted-foreground">New accounts are added by an admin. Ask your admin to invite you.</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Already have an account? <Link className="font-semibold text-primary" href="/login">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
