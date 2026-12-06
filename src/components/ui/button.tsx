import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-semibold tracking-wide transition-[background-color,color,border-color,scale] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55",
  {
    variants: {
      variant: {
        primary: "bg-leaf text-paper hover:bg-leaf-deep",
        brass: "bg-brass text-white hover:bg-walnut",
        outline: "border border-ink text-ink hover:bg-ink hover:text-paper",
        light: "bg-paper text-ink hover:bg-white",
        ghost: "text-ink hover:bg-ink/6",
        link: "text-ink underline decoration-brass decoration-1 underline-offset-[6px] hover:decoration-2",
        danger: "bg-danger text-white hover:bg-danger/85",
      },
      size: {
        sm: "min-h-9 px-3 text-sm",
        md: "min-h-12 px-6 text-[0.95rem]",
        lg: "min-h-14 px-8 text-base",
        icon: "size-11",
      },
    },
    compoundVariants: [{ variant: "link", className: "min-h-0 px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Variants = VariantProps<typeof buttonStyles>;

export function Button({ variant, size, className, type = "button", ...props }: React.ComponentProps<"button"> & Variants) {
  return <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: React.ComponentProps<typeof Link> & Variants) {
  return <Link className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
