import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

interface BrutalButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
}

const BrutalButton = forwardRef<HTMLButtonElement, BrutalButtonProps>(
  ({ className, variant = "primary", size = "md", children, ...props }, ref) => {
    const base =
      "font-heading font-bold border-2 border-cortex-black transition-all duration-100 active:translate-x-1 active:translate-y-1 active:shadow-brutal-none hover:translate-x-1 hover:translate-y-1 hover:shadow-brutal-none cursor-pointer select-none";
    const variants = {
      primary: "bg-primary text-primary-foreground shadow-brutal-sm",
      outline: "bg-transparent text-foreground shadow-brutal-sm",
      ghost: "bg-transparent text-foreground border-transparent shadow-none",
    };
    const sizes = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-5 py-2.5 text-base",
      lg: "px-8 py-3.5 text-lg",
    };
    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);
BrutalButton.displayName = "BrutalButton";
export default BrutalButton;
