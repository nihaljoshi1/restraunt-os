import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { brand } from "@/lib/brand";
import { getStaff, homeFor } from "@/lib/staff";
import { Button } from "@/components/ui/Button";
import { signIn, signOut } from "./actions";

export const metadata: Metadata = {
  title: "Staff sign in",
  robots: { index: false },
};

const ERRORS: Record<string, string> = {
  invalid: "Incorrect email or password.",
  noaccess: "This account does not have staff access.",
  forbidden: "Your account cannot open that page.",
  toomany: "Too many attempts. Please wait a few minutes and try again.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const staff = await getStaff();

  if (staff && !error) redirect(homeFor(staff.role));

  const message = error ? ERRORS[error] : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold">{brand.name}</h1>
      <p className="mt-1 text-muted">Staff sign in</p>

      {message && (
        <p
          role="alert"
          className="mt-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3 text-sm"
        >
          {message}
        </p>
      )}

      {staff ? (
        <form action={signOut} className="mt-8">
          <p className="mb-4 text-sm text-muted">
            Signed in as {staff.fullName} ({staff.role}).
          </p>
          <Button type="submit" variant="secondary" className="w-full">
            Sign out
          </Button>
        </form>
      ) : (
        <form action={signIn} className="mt-8 space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="block">
            <span className="text-sm">Email</span>
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              className="mt-1 min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-surface px-3"
            />
          </label>
          <label className="block">
            <span className="text-sm">Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="mt-1 min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-surface px-3"
            />
          </label>
          <Button type="submit" size="lg" className="w-full">
            Sign in
          </Button>
        </form>
      )}
    </main>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Loading...</p>}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}