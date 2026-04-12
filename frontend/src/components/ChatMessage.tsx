import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface ChatMessageProps {
  agentName: string;
  role: string;
  content: string;
  color: string;
  timestamp?: string;
  type?: "claim" | "evidence" | "challenge" | "response" | "info" | "simulation" | "memory" | "scribe";
}

const typeBadge: Record<string, string> = {
  claim: "bg-primary text-primary-foreground",
  evidence: "bg-cortex-sage text-cortex-black",
  challenge: "bg-destructive text-destructive-foreground",
  response: "bg-muted text-foreground",
  info: "bg-secondary text-secondary-foreground",
  simulation: "bg-yellow-200 text-cortex-black",
  memory: "bg-violet-200 text-cortex-black",
  scribe: "bg-green-200 text-cortex-black",
};

const ChatMessage = ({ agentName, role, content, color, timestamp, type = "info" }: ChatMessageProps) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.25 }}
    className="flex gap-3 px-4 py-2 hover:bg-muted/50"
  >
    <div
      className="w-10 h-10 shrink-0 border-2 border-cortex-black flex items-center justify-center font-heading font-bold text-sm"
      style={{ backgroundColor: color }}
    >
      {agentName[0]}
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-heading font-bold text-sm" style={{ color }}>{agentName}</span>
        <span className="text-xs text-muted-foreground font-body">{role}</span>
        {type && (
          <span className={cn("text-xs px-2 py-0.5 border border-cortex-black font-body", typeBadge[type])}>
            {type.toUpperCase()}
          </span>
        )}
        {timestamp && <span className="text-xs text-muted-foreground ml-auto">{timestamp}</span>}
      </div>
      <p className="text-sm font-body mt-1 leading-relaxed">{content}</p>
    </div>
  </motion.div>
);

export default ChatMessage;
