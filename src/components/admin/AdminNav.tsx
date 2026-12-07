"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/kitchen", label: "Kitchen" },
  { href: "/waiter", label: "Waiter" },
  { href: "/admin/menu", label: "Menu" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/tables", label: "Tables and QR" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Owner navigation"
      className="flex flex-wrap gap-2 border-b border-line px-5 py-3"
    >
      {LINKS.map((link) => {
        const active =
          pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[var(--tap-min)] items-center rounded-btn px-4 text-sm font-medium",
              active ? "bg-raised text-ink" : "text-muted hover:bg-raised"
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}