import { BellRing, Check, ClipboardCheck, Flame, Send } from "lucide-react";
import { cn } from "@/lib/cn";

const STEPS = [
  { key: "placed", label: "Placed", Icon: Send },
  { key: "accepted", label: "Accepted", Icon: ClipboardCheck },
  { key: "preparing", label: "Preparing", Icon: Flame },
  { key: "ready", label: "Ready", Icon: BellRing },
] as const;

export type StepperStatus = "placed" | "accepted" | "preparing" | "ready" | "served";

export function OrderStepper({ status }: { status: StepperStatus }) {
  const current =
    status === "served"
      ? STEPS.length
      : STEPS.findIndex((s) => s.key === status);

  return (
    <ol className="flex items-start">
      {STEPS.map((step, i) => {
        const done = i < current;
        const active = i === current;
        const Icon = step.Icon;

        return (
          <li
            key={step.key}
            aria-current={active ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center gap-1.5 text-center"
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2",
                  i <= current ? "bg-brand" : "bg-line"
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-full border-2",
                done && "border-brand bg-brand text-brand-fg",
                active && "border-brand bg-surface text-brand",
                !done && !active && "border-line bg-surface text-muted"
              )}
            >
              {done ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Icon aria-hidden className="size-4" />
              )}
            </span>
            <span
              className={cn(
                "text-xs",
                active ? "font-medium text-ink" : "text-muted"
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}