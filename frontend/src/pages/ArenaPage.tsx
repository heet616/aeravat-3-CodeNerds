import { useState } from "react";
import Navbar from "@/components/Navbar";
import AgentCard from "@/components/AgentCard";
import ChatMessage from "@/components/ChatMessage";
import TypingIndicator from "@/components/TypingIndicator";
import BrutalCard from "@/components/BrutalCard";
import { cn } from "@/lib/utils";

const agents = [
  { name: "Cardiac Advocate", role: "Advocate", color: "#ef4444", confidence: 87, status: "active" as const },
  { name: "Pulmonary Advocate", role: "Advocate", color: "#3b82f6", confidence: 45, status: "idle" as const },
  { name: "GI Advocate", role: "Advocate", color: "#22c55e", confidence: 23, status: "idle" as const },
  { name: "Psych Advocate", role: "Advocate", color: "#a855f7", confidence: 15, status: "idle" as const },
  { name: "Vascular Advocate", role: "Advocate", color: "#f97316", confidence: 62, status: "active" as const },
  { name: "Skeptic", role: "Challenger", color: "#dc2626", confidence: 0, status: "speaking" as const },
  { name: "Inquisitor", role: "Info Seeker", color: "#06b6d4", confidence: 0, status: "active" as const },
  { name: "Simulator", role: "Forecaster", color: "#eab308", confidence: 0, status: "idle" as const },
];

const messages = [
  { agentName: "Cardiac Advocate", role: "Advocate", color: "#ef4444", content: "Patient presents with acute substernal chest pain radiating to left arm, diaphoresis, and ST-elevation in leads V1-V4. ECG findings are highly consistent with anterior STEMI. I propose Acute Myocardial Infarction as primary diagnosis.", type: "claim" as const, timestamp: "14:32" },
  { agentName: "Vascular Advocate", role: "Advocate", color: "#f97316", content: "The sudden onset and tearing quality of the pain described initially could also indicate aortic dissection. D-dimer was elevated at 2.4 μg/mL. I urge we consider Type A dissection before catheterization.", type: "claim" as const, timestamp: "14:33" },
  { agentName: "Skeptic", role: "Challenger", color: "#dc2626", content: "Hold on. The ST-elevation pattern is regional, not diffuse—which weakens the dissection argument. However, Cardiac Advocate has not addressed the elevated D-dimer. Both of you need to reconcile this conflicting evidence.", type: "challenge" as const, timestamp: "14:34" },
  { agentName: "Cardiac Advocate", role: "Advocate", color: "#ef4444", content: "D-dimer elevation can occur in acute MI due to fibrinolysis activation. The troponin trend (0.04 → 2.1 → 8.7 ng/mL over 6 hours) is classic for evolving MI. Dissection would not typically show this troponin kinetic.", type: "response" as const, timestamp: "14:35" },
  { agentName: "Inquisitor", role: "Info Seeker", color: "#06b6d4", content: "REQUEST: Has a CT angiogram been performed? The expected information value is high (0.89) and would definitively differentiate STEMI from dissection. Current data is insufficient for safe consensus.", type: "evidence" as const, timestamp: "14:36" },
  { agentName: "Skeptic", role: "Challenger", color: "#dc2626", content: "I agree with Inquisitor. Blocking consensus until imaging resolves the D-dimer discrepancy. Current confidence spread is too wide for a safe diagnosis.", type: "challenge" as const, timestamp: "14:37" },
];

const rightTabs = ["Evidence", "Simulation", "Info Requests", "Past Cases"];

const ArenaPage = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [viewMode, setViewMode] = useState<"chat" | "graph">("chat");

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar variant="app" />

      {/* CORTEX Control Bar */}
      <div className="pt-14 border-b-2 border-cortex-black bg-muted">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4 md:gap-8">
          <div className="font-heading font-bold text-sm">CORTEX CONTROL</div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Round</span>
            <span className="border-2 border-cortex-black bg-background px-2 py-0.5 font-heading text-sm">3 / 5</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Consensus</span>
            <div className="w-24 h-3 border-2 border-cortex-black bg-background">
              <div className="h-full bg-primary" style={{ width: "62%" }} />
            </div>
            <span className="font-heading text-sm">62%</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Conflict</span>
            <span className="border-2 border-cortex-black bg-destructive text-destructive-foreground px-2 py-0.5 font-heading text-xs">HIGH</span>
          </div>
          {/* View Toggle */}
          <div className="ml-auto flex items-center gap-1 border-2 border-cortex-black bg-background">
            <button
              onClick={() => setViewMode("chat")}
              className={cn(
                "px-3 py-1 text-xs font-heading transition-colors",
                viewMode === "chat" ? "bg-primary text-primary-foreground" : "bg-transparent hover:bg-muted/50"
              )}
            >
              CHAT
            </button>
            <button
              onClick={() => setViewMode("graph")}
              className={cn(
                "px-3 py-1 text-xs font-heading transition-colors",
                viewMode === "graph" ? "bg-primary text-primary-foreground" : "bg-transparent hover:bg-muted/50"
              )}
            >
              GRAPH
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-col layout */}
      <div className="flex-1 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-[240px_1fr_280px] gap-0 border-x-0 lg:border-x-2 border-cortex-black">
        {/* Left: Agents */}
        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-140px)]">
          <h3 className="font-heading text-sm mb-2">Agents</h3>
          {agents.map((a) => (
            <AgentCard key={a.name} {...a} />
          ))}
        </div>

        {/* Center: Chat OR Graph */}
        <div className="flex flex-col border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black">
          {viewMode === "chat" ? (
            <div className="flex-1 overflow-y-auto py-2 max-h-[calc(100vh-200px)]">
              {messages.map((m, i) => (
                <ChatMessage key={i} {...m} />
              ))}
              <TypingIndicator agentName="Simulator" color="#eab308" />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-4 bg-muted max-h-[calc(100vh-200px)]">
              <div className="w-full h-full border-2 border-cortex-black bg-background relative overflow-hidden">
                {/* Improved Debate Graph */}
                <svg className="w-full h-full" viewBox="0 0 640 420" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="graph-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="1"/>
                    </pattern>
                    <marker id="arr-red" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#ef4444"/>
                    </marker>
                    <marker id="arr-orange" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#f97316"/>
                    </marker>
                    <marker id="arr-cyan" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#06b6d4"/>
                    </marker>
                    <marker id="arr-yellow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#eab308"/>
                    </marker>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#graph-grid)" />
                  
                  {/* Edges */}
                  <path d="M110 80 Q180 130 270 150" fill="none" stroke="#ef4444" strokeWidth="2.5" markerEnd="url(#arr-red)"/>
                  <text x="175" y="110" fontSize="10" fill="#ef4444" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">CLAIM</text>

                  <path d="M530 80 Q460 130 370 150" fill="none" stroke="#f97316" strokeWidth="2.5" markerEnd="url(#arr-orange)"/>
                  <text x="465" y="110" fontSize="10" fill="#f97316" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">CLAIM</text>

                  <path d="M320 190 Q220 210 190 250" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="6,3" markerEnd="url(#arr-red)"/>
                  <text x="220" y="220" fontSize="10" fill="#dc2626" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">CHALLENGE</text>

                  <path d="M190 290 Q250 310 300 330" fill="none" stroke="#ef4444" strokeWidth="2.5" markerEnd="url(#arr-red)"/>
                  <text x="245" y="320" fontSize="10" fill="#ef4444" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">RESPONSE</text>

                  <path d="M490 290 Q430 310 360 330" fill="none" stroke="#06b6d4" strokeWidth="2" strokeDasharray="4,4" markerEnd="url(#arr-cyan)"/>
                  <text x="410" y="320" fontSize="10" fill="#06b6d4" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">EVIDENCE REQ</text>

                  <path d="M320 370 L320 410" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="6,3" markerEnd="url(#arr-red)"/>
                  <text x="335" y="395" fontSize="10" fill="#dc2626" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#fff" strokeWidth="3">CONSENSUS BLOCK</text>

                  {/* Nodes */}
                  <g>
                    <rect x="70" y="50" width="80" height="30" rx="2" fill="#ef4444" stroke="#000" strokeWidth="2"/>
                    <text x="110" y="70" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">CA</text>
                  </g>
                  <g>
                    <rect x="490" y="50" width="80" height="30" rx="2" fill="#f97316" stroke="#000" strokeWidth="2"/>
                    <text x="530" y="70" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">VA</text>
                  </g>
                  <g>
                    <rect x="280" y="140" width="80" height="40" rx="2" fill="#dc2626" stroke="#000" strokeWidth="2"/>
                    <text x="320" y="165" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">SK</text>
                  </g>
                  <g>
                    <rect x="150" y="250" width="80" height="40" rx="2" fill="#ef4444" stroke="#000" strokeWidth="2"/>
                    <text x="190" y="275" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">CA₂</text>
                  </g>
                  <g>
                    <rect x="450" y="250" width="80" height="40" rx="2" fill="#06b6d4" stroke="#000" strokeWidth="2"/>
                    <text x="490" y="275" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">IQ</text>
                  </g>
                  <g>
                    <rect x="280" y="330" width="80" height="40" rx="2" fill="#dc2626" stroke="#000" strokeWidth="2"/>
                    <text x="320" y="355" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold" fontFamily="sans-serif">SK₂</text>
                  </g>
                  <g>
                    <rect x="280" y="410" width="80" height="30" rx="2" fill="#eab308" stroke="#000" strokeWidth="2"/>
                    <text x="320" y="430" textAnchor="middle" fill="#000" fontSize="12" fontWeight="bold" fontFamily="sans-serif">CX</text>
                  </g>

                  {/* Legend */}
                  <g transform="translate(16, 16)">
                    <rect width="140" height="110" fill="rgba(255,255,255,0.9)" stroke="#000" strokeWidth="1.5" rx="2"/>
                    <text x="10" y="20" fontSize="11" fontWeight="bold" fontFamily="sans-serif" fill="#000">LEGEND</text>
                    <line x1="10" y1="35" x2="40" y2="35" stroke="#ef4444" strokeWidth="2.5" markerEnd="url(#arr-red)"/>
                    <text x="50" y="39" fontSize="10" fontFamily="monospace" fill="#333">Claim / Response</text>
                    <line x1="10" y1="55" x2="40" y2="55" stroke="#dc2626" strokeWidth="2" strokeDasharray="6,3" markerEnd="url(#arr-red)"/>
                    <text x="50" y="59" fontSize="10" fontFamily="monospace" fill="#333">Challenge / Block</text>
                    <line x1="10" y1="75" x2="40" y2="75" stroke="#06b6d4" strokeWidth="2" strokeDasharray="4,4" markerEnd="url(#arr-cyan)"/>
                    <text x="50" y="79" fontSize="10" fontFamily="monospace" fill="#333">Evidence Request</text>
                    <text x="10" y="98" fontSize="9" fontFamily="monospace" fill="#666">Nodes = Agents</text>
                    <text x="10" y="109" fontSize="9" fontFamily="monospace" fill="#666">Edges = Argument Flow</text>
                  </g>
                </svg>
              </div>
            </div>
          )}
        </div>

        {/* Right: Tabbed context */}
        <div className="p-3 overflow-y-auto max-h-[calc(100vh-140px)]">
          <div className="flex flex-wrap border-b-2 border-cortex-black mb-3">
            {rightTabs.map((t, i) => (
              <button
                key={t}
                onClick={() => setActiveTab(i)}
                className={cn(
                  "px-3 py-1.5 text-xs font-heading border-b-2 -mb-[2px] transition-colors",
                  activeTab === i ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {activeTab === 0 && (
            <div className="space-y-2">
              <BrutalCard className="bg-muted"><p className="text-xs font-body"><strong>ECG:</strong> ST-elevation V1-V4, reciprocal changes in II, III, aVF</p></BrutalCard>
              <BrutalCard className="bg-muted"><p className="text-xs font-body"><strong>Troponin:</strong> 0.04 → 2.1 → 8.7 ng/mL (6hr trend)</p></BrutalCard>
              <BrutalCard className="bg-muted"><p className="text-xs font-body"><strong>D-dimer:</strong> 2.4 μg/mL (elevated)</p></BrutalCard>
              <BrutalCard className="bg-muted"><p className="text-xs font-body"><strong>BP:</strong> 145/92 mmHg, equal bilaterally</p></BrutalCard>
            </div>
          )}
          {activeTab === 1 && (
            <div className="space-y-2">
              <BrutalCard variant="yellow">
                <p className="text-xs font-body font-bold">Scenario A: Immediate PCI</p>
                <p className="text-xs font-body mt-1">Survival: 94% | Recovery: 3-6 weeks</p>
              </BrutalCard>
              <BrutalCard className="bg-destructive/10 border-destructive">
                <p className="text-xs font-body font-bold">Scenario B: Delayed Treatment</p>
                <p className="text-xs font-body mt-1">Survival: 71% | Risk of cardiogenic shock: 34%</p>
              </BrutalCard>
            </div>
          )}
          {activeTab === 2 && (
            <div className="space-y-2">
              <BrutalCard className="bg-muted">
                <p className="text-xs font-body font-bold">CT Angiogram</p>
                <p className="text-xs font-body text-muted-foreground mt-1">Expected Info Value: 0.89 — would differentiate STEMI from dissection</p>
                <span className="inline-block mt-2 text-xs px-2 py-0.5 bg-primary text-primary-foreground border-2 border-cortex-black font-body">PENDING</span>
              </BrutalCard>
            </div>
          )}
          {activeTab === 3 && (
            <div className="space-y-2">
              <BrutalCard className="bg-muted">
                <p className="text-xs font-body font-bold">CX-0031: Male, 54, Chest Pain</p>
                <p className="text-xs font-body text-muted-foreground mt-1">Dx: STEMI → Confirmed at cath | Match: 82%</p>
              </BrutalCard>
              <BrutalCard className="bg-muted">
                <p className="text-xs font-body font-bold">CX-0019: Male, 61, Acute Chest Pain</p>
                <p className="text-xs font-body text-muted-foreground mt-1">Dx: Initially STEMI, revised to Type A Dissection | Match: 71%</p>
              </BrutalCard>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ArenaPage;