import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type StaffRole = "owner" | "kitchen" | "waiter";
export type Staff = { id: string; fullName: string; role: StaffRole };

export const getStaff = cache(async (): Promise<Staff | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;
  return { id: user.id, fullName: profile.full_name, role: profile.role };
});

export async function requireStaff(allowed: StaffRole[]): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/staff/login");
  if (!allowed.includes(staff.role)) redirect("/staff/login?error=forbidden");
  return staff;
}

export function homeFor(role: StaffRole): string {
  return role === "waiter" ? "/waiter" : "/kitchen";
}