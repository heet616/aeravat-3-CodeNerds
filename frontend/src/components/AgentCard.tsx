import { cn } from "@/lib/utils";

interface AgentCardProps {
  name: string;
  role: string;
  color: string;
  confidence: number;
  status: "active" | "idle" | "speaking";
}

const AgentCard = ({ name, role, color, confidence, status }: AgentCardProps) => (
  <div className={cn(
    "border-2 border-cortex-black p-3 shadow-brutal-sm transition-all",
    status === "active" ? "bg-muted" : "bg-background opacity-70"
  )}>
    <div className="flex items-center gap-2">
      <div
        className="w-8 h-8 border-2 border-cortex-black flex items-center justify-center font-heading font-bold text-xs"
        style={{ backgroundColor: color }}
      >
        {name[0]}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-heading font-bold text-sm truncate">{name}</p>
        <p className="text-xs text-muted-foreground font-body">{role}</p>
      </div>
      <div className={cn(
        "w-2 h-2 rounded-full",
        status === "active" ? "bg-green-400" : status === "speaking" ? "bg-primary animate-pulse-dot" : "bg-muted-foreground"
      )} />
    </div>
    <div className="mt-2">
      <div className="flex justify-between text-xs font-body mb-1">
        <span>Confidence</span>
        <span>{confidence}%</span>
      </div>
      <div className="w-full h-2 border border-cortex-black bg-background">
        <div className="h-full bg-primary" style={{ width: `${confidence}%` }} />
      </div>
    </div>
  </div>
);

export default AgentCard;
