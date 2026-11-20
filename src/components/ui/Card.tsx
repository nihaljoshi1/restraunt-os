import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardProps = HTMLAttributes<HTMLDivElement> & { raised?: boolean };

export function Card({ raised = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-line",
        raised ? "bg-raised" : "bg-surface",
        className
      )}
      {...props}
    />
  );
}