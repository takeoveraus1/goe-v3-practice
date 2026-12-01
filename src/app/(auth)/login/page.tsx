import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Card } from "@/components/ui/card";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoMode } from "@/config/demo";
import { getCurrentUser } from "@/lib/auth/dal";
import { homePathFor } from "@/lib/auth/session-token";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));
  const { deleted } = await searchParams;
  const showDemo = isDemoMode();

  return (
    <>
      {deleted === "1" ? (
        <p role="status" className="mb-4 rounded-xl bg-good-soft px-4 py-2.5 text-center text-sm text-good">
          Your account has been deleted.
        </p>
      ) : null}
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold">Welcome back</h1>
        <p className="mt-1 text-sm text-ink-3">Log in to your athlete or coach dashboard.</p>
        <LoginForm demo={showDemo ? { accounts: DEMO_ACCOUNTS, password: DEMO_PASSWORD } : undefined} />
      </Card>
      <p className="mt-6 text-center text-sm text-ink-3">
        New here?{" "}
        <Link href="/register" className="font-medium text-accent hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
