import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-fg hover:brightness-110",
  secondary: "border border-line bg-raised text-ink hover:bg-surface",
  ghost: "text-ink hover:bg-raised",
  // Black text on purpose: white on this red fails contrast.
  danger: "bg-s-late text-black hover:brightness-110",
};

const sizes: Record<Size, string> = {
  md: "px-5 text-base",
  lg: "px-7 text-lg",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-[var(--tap-min)] items-center justify-center gap-2 rounded-btn font-medium transition",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        "disabled:cursor-not-allowed disabled:opacity-50",
        sizes[size],
        variants[variant],
        className
      )}
      {...props}
    />
  );
}