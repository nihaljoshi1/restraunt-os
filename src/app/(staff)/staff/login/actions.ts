"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeFor, type StaffRole } from "@/lib/staff";
import { rateLimit } from "@/lib/rate-limit";

function safeNext(value: string): string | null {
  return /^\/(kitchen|waiter|admin)(\/|$)/.test(value) ? value : null;
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!email || !password) redirect("/staff/login?error=invalid");
  // Login attempts: 10 per 10 minutes per IP
  const limit = await rateLimit("staff-login", 10, 600);
  if (!limit.allowed) redirect("/staff/login?error=toomany");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) redirect("/staff/login?error=invalid");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile) {
    await supabase.auth.signOut();
    redirect("/staff/login?error=noaccess");
  }

  redirect(next ?? homeFor(profile.role as StaffRole));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/staff/login");
}