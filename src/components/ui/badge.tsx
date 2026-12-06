import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva(
  "inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[0.68rem] font-semibold uppercase leading-none tracking-[0.14em]",
  {
    variants: {
      tone: {
        ink: "bg-ink text-paper",
        brass: "bg-brass text-white",
        paper: "bg-card/95 text-ink ring-1 ring-ink/10",
        outline: "text-ink-soft ring-1 ring-line",
        success: "bg-success/12 text-success ring-1 ring-success/25",
        danger: "bg-danger/10 text-danger ring-1 ring-danger/25",
        warn: "bg-brass-soft/25 text-walnut ring-1 ring-brass/30",
      },
    },
    defaultVariants: { tone: "paper" },
  },
);

export function Badge({ tone, className, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}
