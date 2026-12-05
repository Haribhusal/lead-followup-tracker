"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const SIGN_IN_ERRORS: Record<string, string> = {
  AccessDenied: "This account doesn't have access. Ask an admin to add you first.",
  OAuthAccountNotLinked: "This email is already registered with a different sign-in method.",
};

export function LoginForm({ initialError, allowSignUp }: { initialError?: string; allowSignUp: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError ? SIGN_IN_ERRORS[initialError] || "Sign-in failed. Please try again." : "");

  async function doSignIn(emailVal: string, passwordVal: string) {
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      email: emailVal,
      password: passwordVal,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Invalid credentials");
      return;
    }

    window.location.href = "/dashboard";
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await doSignIn(email, password);
  }

  async function signInGoogle() {
    await signIn("google", { callbackUrl: "/dashboard" });
  }

  async function quickAdminLogin() {
    setEmail("admin@example.com");
    setPassword("Admin123!");
    await doSignIn("admin@example.com", "Admin123!");
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold">Sign in to QuireLead</h1>
            <p className="text-sm text-muted-foreground">Access your leads, sources and follow-ups.</p>
          </div>

          <form className="space-y-3" onSubmit={onSubmit}>
            <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <Button variant="secondary" className="w-full" onClick={signInGoogle}>
            Continue with Google
          </Button>

          {process.env.NODE_ENV !== "production" ? (
            <Button variant="secondary" className="w-full" disabled={loading} onClick={quickAdminLogin}>
              Quick Admin Login (dev)
            </Button>
          ) : null}

          {allowSignUp ? (
            <p className="text-sm text-muted-foreground">
              First time here? <Link className="font-semibold text-primary" href="/register">Create the admin account</Link>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No account? Ask an admin to invite you.</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
