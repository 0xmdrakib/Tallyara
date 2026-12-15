import { PublicAnalytics } from '@/components/public-analytics';
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthConfig, getCurrentUser } from "@/lib/auth";
import { GoogleSignIn } from "@/components/workspace/google-sign-in";

export const metadata: Metadata = {
  title: "Sign in · Tallyara",
  robots: { index: false, follow: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="signin-screen">
      <PublicAnalytics/>
      <section className="signin-card" aria-labelledby="signin-title">
        <div className="signin-brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Tallyara</span>
        </div>
        <h1 id="signin-title">Sign in to your workspace</h1>
        <p>Each Google account has its own private workspace.</p>
        {error && <p className="form-error" role="alert">
          {error === "AccessDenied"
            ? "Choose a Google account with a verified email address."
            : "Google sign-in could not be completed. Please try again."}
        </p>}
        {getAuthConfig()
          ? <GoogleSignIn />
          : <p className="signin-status" role="status">Google sign-in is not configured yet.</p>}
        <Link href="/" className="text-button">Back to home</Link>
      </section>
    </main>
  );
}
