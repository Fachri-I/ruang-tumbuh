import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Tombol UIUX 4: primary, secondary, ghost, danger, danger-outline. Tinggi
 * normal 44 px (`--touch-target`), `sm` 36 px dan tetap 44 px di mobile.
 * Disabled memakai token abu `--color-border`/`--color-text-subtle`.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-[var(--space-2)]",
    "rounded-[var(--radius-lg)] font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    "disabled:cursor-not-allowed disabled:bg-border disabled:text-text-subtle disabled:shadow-none",
    "aria-disabled:cursor-not-allowed aria-disabled:bg-border aria-disabled:text-text-subtle",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary shadow-sm hover:bg-primary-hover",
        secondary:
          "border border-border-strong bg-surface text-text shadow-sm hover:bg-canvas",
        ghost: "text-text-muted hover:bg-primary-soft hover:text-primary-ink",
        danger: "bg-danger text-on-primary shadow-sm hover:bg-danger-hover",
        "danger-outline":
          "border border-danger-border bg-surface text-danger-ink hover:bg-danger-bg",
      },
      size: {
        default: "h-11 px-[var(--space-4)] text-body",
        sm: "h-9 px-[var(--space-3)] text-small max-md:h-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;
export type ButtonSize = NonNullable<
  VariantProps<typeof buttonVariants>["size"]
>;

export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
