import type { ReactNode } from "react";

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <div data-surface="kitchen" className="min-h-dvh bg-canvas text-ink">
      {children}
    </div>
  );
}