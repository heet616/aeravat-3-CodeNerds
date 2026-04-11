import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BrutalCardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "yellow" | "sage";
}

const BrutalCard = ({ children, className, variant = "default" }: BrutalCardProps) => {
  const variants = {
    default: "bg-muted",
    yellow: "bg-primary text-primary-foreground",
    sage: "bg-secondary text-secondary-foreground",
  };
  return (
    <div className={cn("border-2 border-cortex-black shadow-brutal-sm p-5", variants[variant], className)}>
      {children}
    </div>
  );
};

export default BrutalCard;
