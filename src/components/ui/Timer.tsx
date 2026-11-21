"use client";

import { useEffect, useState } from "react";
import { Clock, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export type TimerState = "ok" | "warn" | "late";

export function getTimerState(
  elapsedSec: number,
  warnAfterMin: number,
  lateAfterMin: number
): TimerState {
  if (elapsedSec >= lateAfterMin * 60) return "late";
  if (elapsedSec >= warnAfterMin * 60) return "warn";
  return "ok";
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const tone: Record<TimerState, string> = {
  ok: "text-ink",
  warn: "text-s-preparing",
  late: "text-s-late",
};

type TimerProps = {
  since: string; // ISO timestamp, e.g. orders.placed_at
  warnAfterMin?: number;
  lateAfterMin?: number;
  size?: "md" | "lg";
  offsetMs?: number; // server time minus device time
  className?: string;
};

export function Timer({
  since,
  warnAfterMin = 10,
  lateAfterMin = 20,
  size = "md",
  offsetMs = 0,
  className,
}: TimerProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const startedAt = new Date(since).getTime();
  const elapsed =
    now === null
      ? 0
      : Math.max(0, Math.floor((now + offsetMs - startedAt) / 1000));
  const state = getTimerState(elapsed, warnAfterMin, lateAfterMin);
  const Icon = state === "late" ? TriangleAlert : Clock;

  return (
    <span
      role="timer"
      className={cn(
        "inline-flex items-center gap-2 font-semibold tabular-nums",
        size === "lg" ? "text-3xl" : "text-base",
        tone[state],
        className
      )}
    >
      <Icon aria-hidden className={size === "lg" ? "size-6" : "size-4"} />
      {now === null ? "--:--" : formatElapsed(elapsed)}
      {state === "late" && <span className="text-sm font-medium">Late</span>}
    </span>
  );
}