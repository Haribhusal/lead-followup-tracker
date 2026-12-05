import { LoginForm } from "@/components/auth/login-form";
import { isSignUpOpen } from "@/lib/signup";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  return <LoginForm initialError={typeof error === "string" ? error : undefined} allowSignUp={await isSignUpOpen()} />;
}
