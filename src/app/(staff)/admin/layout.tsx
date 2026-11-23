import { Suspense, type ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <Suspense
        fallback={<div aria-hidden className="h-[73px] border-b border-line" />}
      >
        <AdminNav />
      </Suspense>
      {children}
    </div>
  );
}