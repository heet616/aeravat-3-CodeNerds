const TypingIndicator = ({ agentName, color }: { agentName: string; color: string }) => (
  <div className="flex items-center gap-3 px-4 py-2">
    <div
      className="w-10 h-10 shrink-0 border-2 border-cortex-black flex items-center justify-center font-heading font-bold text-sm"
      style={{ backgroundColor: color }}
    >
      {agentName[0]}
    </div>
    <div className="flex gap-1">
      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse-dot" style={{ animationDelay: "0s" }} />
      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse-dot" style={{ animationDelay: "0.2s" }} />
      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse-dot" style={{ animationDelay: "0.4s" }} />
    </div>
  </div>
);

export default TypingIndicator;
