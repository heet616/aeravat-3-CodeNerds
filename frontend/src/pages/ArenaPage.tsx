import { useState, useMemo, useRef, useEffect } from "react";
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

const debateJson = {
  debate_id: "ER-7742",
  status: "DEADLOCKED_AWAITING_INPUT",
  nodes: [
    { id: "agent_mnemos", label: "MNEMOS", type: "Institutional Memory", status: "inactive" },
    { id: "agent_cortex", label: "CORTEX", type: "Chief Justice", status: "orchestrating" },
    { id: "agent_cardiac", label: "CARDIAC", type: "Advocate", current_belief: 0.45 },
    { id: "agent_vascular", label: "VASCULAR", type: "Advocate", current_belief: 0.55 },
    { id: "agent_gi", label: "GI", type: "Advocate", current_belief: 0.15 },
    { id: "agent_psych", label: "PSYCH", type: "Advocate", status: "abandoned" },
    { id: "agent_other", label: "OTHER", type: "Advocate", status: "abandoned" },
    { id: "agent_skeptic", label: "SKEPTIC", type: "Devil's Advocate", status: "blocking" },
    { id: "agent_simulator", label: "SIMULATOR", type: "Counterfactual Engine", status: "inactive" },
    { id: "agent_inquisitor", label: "INQUISITOR", type: "Information Seeker", status: "halting_system" },
    { id: "agent_scribe", label: "SCRIBE", type: "Court Reporter", status: "certifying" },
  ],
  edges: [
    { step: 1, source: "agent_mnemos", target: "agent_cortex", action_type: "MEMORY_INJECTION", content: "22% systematic bias toward premature NSTEMI diagnosis when pain radiates to back. Increase cardiac threshold.", belief_impact: null },
    { step: 2, source: "agent_cortex", target: "agent_cardiac", action_type: "REQUEST_CLAIM", content: "State your initial claims based on triage data.", belief_impact: null },
    { step: 3, source: "agent_cardiac", target: "agent_cortex", action_type: "HYPOTHESIS_CLAIM", content: "Claiming NSTEMI. Patient has severe chest pain and hypertension. ECG shows non-specific ST changes.", belief_impact: 0.60 },
    { step: 4, source: "agent_vascular", target: "agent_cortex", action_type: "HYPOTHESIS_CLAIM", content: "Claiming Aortic Dissection. 'Tearing' pain radiating to back with severe hypertension is a classic presentation.", belief_impact: 0.65 },
    { step: 5, source: "agent_gi", target: "agent_cortex", action_type: "HYPOTHESIS_CLAIM", content: "Claiming Esophageal Spasm. Can present identically to acute chest pain and radiation.", belief_impact: 0.30 },
    { step: 6, source: "agent_cortex", target: "agent_skeptic", action_type: "HANDOFF", content: "Hypotheses adjusted. Psych and Other deactivated. SKEPTIC, you have the floor to cross-examine.", belief_impact: null },
    { step: 7, source: "agent_skeptic", target: "agent_cardiac", action_type: "CROSS_EXAMINATION", content: "'Tearing' pain is atypical for ischemia. ECG lacks specific ischemic changes. Confidence unwarranted.", belief_impact: null },
    { step: 8, source: "agent_skeptic", target: "agent_vascular", action_type: "CROSS_EXAMINATION", content: "Relies on subjective pain. Have you confirmed a blood pressure differential between arms to support dissection?", belief_impact: null },
    { step: 9, source: "agent_cardiac", target: "agent_cortex", action_type: "RESPONSE_CONCESSION", content: "Atypical presentations occur, but I am lowering confidence due to lack of ECG confirmation.", belief_impact: 0.45 },
    { step: 10, source: "agent_vascular", target: "agent_cortex", action_type: "RESPONSE_DEFENSE", content: "I lack bilateral BP data, but the catastrophic risk of missing dissection justifies prioritizing it.", belief_impact: 0.55 },
    { step: 11, source: "agent_cortex", target: "agent_simulator", action_type: "REQUEST_SIMULATION", content: "Deadlocked state detected. Requesting counterfactual analysis to evaluate immediate risk.", belief_impact: null },
    { step: 12, source: "agent_simulator", target: "agent_skeptic", action_type: "SIMULATION_OUTPUT", content: "If Heparin is given for NSTEMI but patient has Dissection, simulated trajectory shows 90% probability of fatal hemorrhage.", belief_impact: null },
    { step: 13, source: "agent_skeptic", target: "agent_cortex", action_type: "CONSENSUS_BLOCK", content: "Fatal flaw identified. Acting on Cardiac hypothesis carries unacceptable mortality risk. Blocking consensus.", belief_impact: null },
    { step: 14, source: "agent_cortex", target: "agent_inquisitor", action_type: "REQUEST_INFORMATION", content: "SKEPTIC block acknowledged. Epistemic humility protocols engaged. INQUISITOR, what data resolves this?", belief_impact: null },
    { step: 15, source: "agent_inquisitor", target: "agent_cortex", action_type: "SYSTEM_HALT", content: "Cannot decide between NSTEMI and Dissection without bilateral BP check and CT Angiogram. Halting for human input.", belief_impact: null },
    { step: 16, source: "agent_cortex", target: "agent_scribe", action_type: "TRIGGER_UNCERTAINTY", content: "Quorum cannot be achieved. Initiating Uncertainty Declaration.", belief_impact: null },
  ],
};

const ArenaPage = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [viewMode, setViewMode] = useState<"chat" | "graph">("chat");
  const [selectedElement, setSelectedElement] = useState<{ type: "node" | "edge"; data: any } | null>(null);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const updateDims = () => {
      if (svgRef.current?.parentElement) {
        const rect = svgRef.current.parentElement.getBoundingClientRect();
        setDimensions({ width: rect.width, height: rect.height });
      }
    };
    updateDims();
    window.addEventListener("resize", updateDims);
    return () => window.removeEventListener("resize", updateDims);
  }, []);

  // Spacious layout: CORTEX center, satellites at generous radius
  const layout = useMemo(() => {
    const cx = dimensions.width / 2;
    const cy = dimensions.height / 2;
    // Use a larger fraction so nodes are spread out
    const radius = Math.min(dimensions.width, dimensions.height) * 0.38;
    const positions: Record<string, { x: number; y: number }> = {};

    positions["agent_cortex"] = { x: cx, y: cy };

    const others = debateJson.nodes.filter((n) => n.id !== "agent_cortex");
    others.forEach((n, i) => {
      const angle = (i / others.length) * 2 * Math.PI - Math.PI / 2;
      positions[n.id] = {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    });
    return positions;
  }, [dimensions]);

  const getNodeStyle = (type: string, status?: string) => {
    const abandoned = status === "abandoned";
    const blocking = status === "blocking" || status === "halting_system";
    if (abandoned) return { fill: "#1f2937", stroke: "#374151", textColor: "#6b7280" };
    switch (type) {
      case "Chief Justice":   return { fill: "#0f172a", stroke: "#334155", textColor: "#e2e8f0", accent: "#6366f1" };
      case "Institutional Memory": return { fill: "#1e1b4b", stroke: "#4338ca", textColor: "#c7d2fe", accent: "#818cf8" };
      case "Advocate":        return { fill: "#0c1a3a", stroke: "#1e40af", textColor: "#93c5fd", accent: "#3b82f6" };
      case "Devil's Advocate":return { fill: "#3b0a0a", stroke: "#dc2626", textColor: "#fca5a5", accent: "#ef4444" };
      case "Counterfactual Engine": return { fill: "#1c1400", stroke: "#ca8a04", textColor: "#fde68a", accent: "#eab308" };
      case "Information Seeker": return { fill: "#012d38", stroke: "#0891b2", textColor: "#67e8f9", accent: "#06b6d4" };
      case "Court Reporter":  return { fill: "#052e16", stroke: "#16a34a", textColor: "#86efac", accent: "#22c55e" };
      default:                return { fill: "#1f2937", stroke: "#4b5563", textColor: "#d1d5db", accent: "#6b7280" };
    }
  };

  const getEdgeColor = (action: string) => {
    if (action.includes("CLAIM") || action.includes("HYPOTHESIS")) return "#60a5fa";
    if (action.includes("EXAMINATION") || action.includes("BLOCK")) return "#f87171";
    if (action.includes("RESPONSE") || action.includes("CONCESSION") || action.includes("DEFENSE")) return "#fb923c";
    if (action.includes("SIMULATION")) return "#facc15";
    if (action.includes("HALT") || action.includes("UNCERTAINTY")) return "#f472b6";
    if (action.includes("MEMORY") || action.includes("INJECTION")) return "#a78bfa";
    if (action.includes("HANDOFF") || action.includes("REQUEST")) return "#34d399";
    return "#94a3b8";
  };

  // Compute curved quadratic bezier control point with index-based offset to reduce overlaps
  const getEdgePath = (edge: any, i: number) => {
    const start = layout[edge.source];
    const end = layout[edge.target];
    if (!start || !end) return null;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;

    // Perpendicular offset with alternating sign and varied magnitude
    const sign = i % 2 === 0 ? 1 : -1;
    const magnitude = 40 + (i % 5) * 18;
    const cx = (start.x + end.x) / 2 + sign * (-dy / len) * magnitude;
    const cy = (start.y + end.y) / 2 + sign * (dx / len) * magnitude;

    return { d: `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`, cx, cy };
  };

  const NODE_W = 88;
  const NODE_H = 44;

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

      {/* Main layout */}
      <div
        className={cn(
          "flex-1 max-w-7xl mx-auto w-full grid gap-0 border-x-0 lg:border-x-2 border-cortex-black transition-all duration-300",
          rightPanelOpen
            ? "grid-cols-1 lg:grid-cols-[240px_1fr_280px]"
            : "grid-cols-1 lg:grid-cols-[240px_1fr_0px]"
        )}
      >
        {/* Left: Agents */}
        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-140px)]">
          <h3 className="font-heading text-sm mb-2">Agents</h3>
          {agents.map((a) => (
            <AgentCard key={a.name} {...a} />
          ))}
        </div>

        {/* Center: Chat OR Graph */}
        <div className="flex flex-col border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black min-w-0">
          {viewMode === "chat" ? (
            <div className="flex-1 overflow-y-auto py-2 max-h-[calc(100vh-200px)]">
              {messages.map((m, i) => (
                <ChatMessage key={i} {...m} />
              ))}
              <TypingIndicator agentName="Simulator" color="#eab308" />
            </div>
          ) : (
            <div
              className="flex-1 relative max-h-[calc(100vh-200px)] overflow-hidden"
              style={{ background: "#080d14" }}
              onClick={() => setSelectedElement(null)}
            >
              {/* Subtle grid background */}
              <svg
                ref={svgRef}
                className="w-full h-full"
                viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <pattern id="grid-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                    <circle cx="14" cy="14" r="0.8" fill="rgba(255,255,255,0.07)" />
                  </pattern>
                  <marker
                    id="arrow-marker"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M2 2L8 5L2 8" fill="none" stroke="context-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </marker>
                  <filter id="node-glow">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                </defs>

                {/* Dot grid */}
                <rect width="100%" height="100%" fill="url(#grid-dots)" />

                {/* ── EDGES ── */}
                {debateJson.edges.map((edge, i) => {
                  const pathData = getEdgePath(edge, i);
                  if (!pathData) return null;
                  const { d, cx: lcx, cy: lcy } = pathData;
                  const isSelected = selectedElement?.type === "edge" && selectedElement.data.step === edge.step;
                  const color = getEdgeColor(edge.action_type);

                  return (
                    <g key={edge.step}>
                      {/* Invisible wide hit area for easy clicking */}
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElement({ type: "edge", data: edge });
                        }}
                      />
                      {/* Visible edge */}
                      <path
                        d={d}
                        fill="none"
                        stroke={isSelected ? color : `${color}55`}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                        strokeDasharray={isSelected ? "none" : "none"}
                        markerEnd="url(#arrow-marker)"
                        style={{ pointerEvents: "none", transition: "stroke 0.2s, stroke-width 0.2s" }}
                      />
                      {/* Step badge */}
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElement({ type: "edge", data: edge });
                        }}
                        className="cursor-pointer"
                      >
                        <circle cx={lcx} cy={lcy} r={9} fill={isSelected ? color : "#111827"} stroke={color} strokeWidth="1" />
                        <text
                          x={lcx}
                          y={lcy}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8"
                          fontWeight="700"
                          fontFamily="monospace"
                          fill={isSelected ? "#000" : color}
                          style={{ pointerEvents: "none" }}
                        >
                          {edge.step}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* ── NODES ── */}
                {debateJson.nodes.map((node) => {
                  const pos = layout[node.id];
                  if (!pos) return null;
                  const isSelected = selectedElement?.type === "node" && selectedElement.data.id === node.id;
                  const style = getNodeStyle(node.type, node.status);
                  const isCortex = node.id === "agent_cortex";
                  const w = isCortex ? 100 : NODE_W;
                  const h = isCortex ? 52 : NODE_H;
                  const isAbandoned = node.status === "abandoned";

                  return (
                    <g
                      key={node.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedElement({ type: "node", data: node });
                      }}
                      className="cursor-pointer"
                      style={{ transition: "opacity 0.2s" }}
                      opacity={isAbandoned ? 0.45 : 1}
                    >
                      {/* Outer glow ring when selected */}
                      {isSelected && (
                        <rect
                          x={pos.x - w / 2 - 4}
                          y={pos.y - h / 2 - 4}
                          width={w + 8}
                          height={h + 8}
                          rx={isCortex ? 12 : 8}
                          fill="none"
                          stroke={style.accent || style.stroke}
                          strokeWidth="2"
                          opacity="0.5"
                          style={{ filter: "blur(2px)" }}
                        />
                      )}
                      {/* Node body */}
                      <rect
                        x={pos.x - w / 2}
                        y={pos.y - h / 2}
                        width={w}
                        height={h}
                        rx={isCortex ? 10 : 6}
                        fill={isSelected ? (style.accent || style.stroke) : style.fill}
                        stroke={style.stroke}
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      {/* Label */}
                      <text
                        x={pos.x}
                        y={node.current_belief !== undefined ? pos.y - 7 : pos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={isCortex ? 11 : 9}
                        fontWeight="700"
                        fontFamily="monospace"
                        letterSpacing="0.5"
                        fill={isSelected ? (isCortex ? "#fff" : "#000") : style.textColor}
                        style={{ pointerEvents: "none" }}
                      >
                        {node.label}
                      </text>
                      {/* Belief bar */}
                      {node.current_belief !== undefined && (
                        <>
                          <rect
                            x={pos.x - 28}
                            y={pos.y + 6}
                            width={56}
                            height={4}
                            rx={2}
                            fill="rgba(255,255,255,0.1)"
                            style={{ pointerEvents: "none" }}
                          />
                          <rect
                            x={pos.x - 28}
                            y={pos.y + 6}
                            width={56 * node.current_belief}
                            height={4}
                            rx={2}
                            fill={isSelected ? (isCortex ? "#fff" : "#000") : (style.accent || "#60a5fa")}
                            style={{ pointerEvents: "none" }}
                          />
                          <text
                            x={pos.x}
                            y={pos.y + 18}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="8"
                            fontFamily="monospace"
                            fill={isSelected ? (isCortex ? "#fff" : "#000") : `${style.textColor}99`}
                            style={{ pointerEvents: "none" }}
                          >
                            {Math.round(node.current_belief * 100)}%
                          </text>
                        </>
                      )}
                      {/* Status dot */}
                      {node.status && (
                        <circle
                          cx={pos.x + w / 2 - 5}
                          cy={pos.y - h / 2 + 5}
                          r={3.5}
                          fill={
                            node.status.includes("block") || node.status.includes("halt") || node.status === "abandoned"
                              ? "#ef4444"
                              : node.status === "orchestrating"
                              ? "#6366f1"
                              : "#22c55e"
                          }
                          style={{ pointerEvents: "none" }}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Legend */}
                <g>
                  {[
                    { color: "#60a5fa", label: "Claim / Hypothesis" },
                    { color: "#f87171", label: "Challenge / Block" },
                    { color: "#fb923c", label: "Response" },
                    { color: "#facc15", label: "Simulation" },
                    { color: "#34d399", label: "Request / Handoff" },
                    { color: "#f472b6", label: "Halt / Uncertainty" },
                  ].map((item, i) => (
                    <g key={item.label} transform={`translate(12, ${dimensions.height - 110 + i * 16})`}>
                      <rect width={10} height={3} y={5} rx={1} fill={item.color} />
                      <text x={16} y={8} fontSize="9" fontFamily="monospace" fill="rgba(255,255,255,0.5)" dominantBaseline="central">
                        {item.label}
                      </text>
                    </g>
                  ))}
                </g>
              </svg>

              {/* Detail Overlay */}
              {selectedElement && (
                <div
                  className="absolute top-4 right-4 w-[300px] border border-white/10 p-4 shadow-2xl z-20 rounded-lg"
                  style={{ background: "#0f172a", backdropFilter: "blur(8px)" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/10">
                    <h4 className="font-heading text-xs font-bold text-white flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full animate-pulse"
                        style={{ background: selectedElement.type === "node" ? "#6366f1" : getEdgeColor(selectedElement.data.action_type) }}
                      />
                      {selectedElement.type === "node" ? "AGENT STATE" : `STEP ${selectedElement.data.step} · DEBATE LOG`}
                    </h4>
                    <button
                      onClick={() => setSelectedElement(null)}
                      className="text-xs font-heading text-white/40 hover:text-white/90 transition-colors font-bold"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="space-y-3">
                    {selectedElement.type === "node" ? (
                      <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs font-body">
                        <span className="text-white/40">Type</span>
                        <span className="text-white font-bold">{selectedElement.data.type}</span>
                        <span className="text-white/40">Status</span>
                        <span className="text-white uppercase font-bold">{selectedElement.data.status || "active"}</span>
                        {selectedElement.data.current_belief !== undefined && (
                          <>
                            <span className="text-white/40">Confidence</span>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full bg-blue-400 transition-all"
                                  style={{ width: `${selectedElement.data.current_belief * 100}%` }}
                                />
                              </div>
                              <span className="text-white font-bold">{Math.round(selectedElement.data.current_belief * 100)}%</span>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs font-body">
                          <span className="text-white/40">Flow</span>
                          <span className="text-white font-bold uppercase text-[10px]">
                            {selectedElement.data.source.replace("agent_", "")} → {selectedElement.data.target.replace("agent_", "")}
                          </span>
                          <span className="text-white/40">Action</span>
                          <span
                            className="font-bold uppercase text-[10px]"
                            style={{ color: getEdgeColor(selectedElement.data.action_type) }}
                          >
                            {selectedElement.data.action_type.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div
                          className="mt-2 p-3 rounded-md text-xs font-body leading-relaxed"
                          style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.8)" }}
                        >
                          {selectedElement.data.content}
                        </div>
                        {selectedElement.data.belief_impact != null && (
                          <div className="text-xs font-body flex items-center gap-2">
                            <span className="text-white/40">Belief Δ</span>
                            <span
                              className="font-bold"
                              style={{ color: selectedElement.data.belief_impact > 0 ? "#4ade80" : "#f87171" }}
                            >
                              {selectedElement.data.belief_impact > 0 ? "+" : ""}
                              {(selectedElement.data.belief_impact * 100).toFixed(0)}%
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Tabbed context — collapsible */}
        <div
          className={cn(
            "overflow-hidden transition-all duration-300 border-cortex-black",
            rightPanelOpen ? "max-w-[280px] w-[280px] opacity-100 lg:border-l-0" : "max-w-0 w-0 opacity-0"
          )}
        >
          <div className="p-3 overflow-y-auto max-h-[calc(100vh-140px)] w-[280px]">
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

      {/* Floating toggle button for right panel */}
      <button
        onClick={() => setRightPanelOpen((p) => !p)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-1.5 border-2 border-cortex-black bg-background px-3 py-1.5 text-xs font-heading shadow-md hover:bg-muted transition-colors"
        title={rightPanelOpen ? "Collapse context panel" : "Expand context panel"}
      >
        {rightPanelOpen ? (
          <>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M8 2L4 6l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            HIDE PANEL
          </>
        ) : (
          <>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            SHOW PANEL
          </>
        )}
      </button>
    </div>
  );
};

export default ArenaPage;