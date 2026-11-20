"use client";

import { useEffect, useState } from "react";
import { Timer } from "@/components/ui/Timer";

export function DemoTimer({
  minutesAgo,
  size = "md",
}: {
  minutesAgo: number;
  size?: "md" | "lg";
}) {
  const [since, setSince] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setSince(new Date(Date.now() - minutesAgo * 60_000).toISOString());
    }, 0);
    return () => clearTimeout(id);
  }, [minutesAgo]);

  if (!since) {
    return <span className="text-base font-semibold text-muted">--:--</span>;
  }

  return <Timer since={since} size={size} />;
}