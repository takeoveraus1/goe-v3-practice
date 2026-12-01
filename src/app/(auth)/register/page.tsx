import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/dal";
import { homePathFor } from "@/lib/auth/session-token";
import { isTier } from "@/config/tiers";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));
  const { code, plan } = await searchParams;

  return (
    <>
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold">Create your account</h1>
        <p className="mt-1 text-sm text-ink-3">Athletes track their development. Coaches evaluate and guide it.</p>
        {/* /register?plan=self_directed preselects a plan, e.g. from a pricing page. */}
        <RegisterForm defaultInviteCode={typeof code === "string" ? code : ""} defaultTier={isTier(plan) ? plan : null} />
      </Card>
      <p className="mt-6 text-center text-sm text-ink-3">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
