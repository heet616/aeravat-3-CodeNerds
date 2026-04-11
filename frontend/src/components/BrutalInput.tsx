import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

const BrutalInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "w-full border-2 border-cortex-black bg-muted text-foreground px-4 py-2.5 font-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary",
        className
      )}
      {...props}
    />
  )
);
BrutalInput.displayName = "BrutalInput";
export default BrutalInput;
