import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import AgentCard from "@/components/AgentCard";
import ChatMessage from "@/components/ChatMessage";
import TypingIndicator from "@/components/TypingIndicator";
import BrutalCard from "@/components/BrutalCard";
import { cn } from "@/lib/utils";
import { useDebateSimulation, type GraphEdgeInstance, type GraphNodeInstance } from "@/context/DebateSimulationContext";

const rightTabs = ["Evidence", "Simulation", "Info Requests", "Past Cases"] as const;

const roleStyle = (role: string) => {
  if (role.includes("Memory")) return { fill: "#1e1b4b", stroke: "#4338ca", textColor: "#c7d2fe", accent: "#818cf8" };
  if (role.includes("Orchestrator")) return { fill: "#0f172a", stroke: "#334155", textColor: "#e2e8f0", accent: "#6366f1" };
  if (role.includes("Challenger")) return { fill: "#3b0a0a", stroke: "#dc2626", textColor: "#fca5a5", accent: "#ef4444" };
  if (role.includes("Info")) return { fill: "#012d38", stroke: "#0891b2", textColor: "#67e8f9", accent: "#06b6d4" };
  if (role.includes("Forecaster")) return { fill: "#1c1400", stroke: "#ca8a04", textColor: "#fde68a", accent: "#eab308" };
  if (role.includes("Court")) return { fill: "#052e16", stroke: "#16a34a", textColor: "#86efac", accent: "#22c55e" };
  return { fill: "#0c1a3a", stroke: "#1e40af", textColor: "#93c5fd", accent: "#3b82f6" };
};

<<<<<<< Updated upstream
const edgeColor = (action: string) => {
  if (action.includes("MEMORY")) return "#a78bfa";
  if (action.includes("SIMULATION")) return "#facc15";
  if (action.includes("INFO")) return "#34d399";
  if (action.includes("SCRIBE")) return "#22c55e";
  if (action.includes("CHALLENGE")) return "#f87171";
  if (action.includes("CLAIM")) return "#60a5fa";
  return "#94a3b8";
};

const hashString = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
};

type SelectedElement =
  | { type: "node"; data: GraphNodeInstance }
  | { type: "edge"; data: GraphEdgeInstance }
  | null;

const ArenaPage = () => {
  const {
    scenario,
    status,
    chatMessages,
    graphNodes,
    graphEdges,
    agentConfidence,
    diagnosisConfidence,
    submittedCase,
    finalDiagnosis,
    finalSummary,
    currentRound,
    currentStep,
    simulationRedirected,
    markSimulationRedirected,
  } = useDebateSimulation();
  const navigate = useNavigate();
=======
const API_BASE = "http://localhost:8082";

const toLegacyDebateJson = (payload: any) => {
  if (!payload) {
    return debateJson;
  }

  const graph = payload.graph ?? payload;
  const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph.edges) ? graph.edges : [];

  if (nodes.length === 0 && edges.length === 0) {
    return debateJson;
  }

  const mappedNodes = nodes.map((n: any, i: number) => ({
    id: `agent_${String(n.id ?? n.label ?? i).toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    label: String(n.label ?? n.id ?? `Node ${i + 1}`),
    type: String(n.role ?? "Advocate"),
    status: "active",
    current_belief: typeof n.confidence === "number" ? n.confidence / 100 : undefined,
  }));

  const idByLabel: Record<string, string> = {};
  mappedNodes.forEach((n: any) => {
    idByLabel[n.label] = n.id;
  });

  const mappedEdges = edges.map((e: any, i: number) => ({
    step: i + 1,
    source: idByLabel[String(e.from ?? "")] ?? "agent_cortex",
    target: idByLabel[String(e.to ?? "")] ?? "agent_cortex",
    action_type: String(e.label ?? "FLOW").toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
    content: String(e.label ?? "post-scribe flow"),
    belief_impact: typeof e.weight === "number" ? Math.min(1, e.weight / 10) : null,
  }));

  return {
    debate_id: payload.caseId ?? payload.id ?? "LIVE",
    status: mappedEdges.length > 0 ? "IN_PROGRESS" : "IDLE",
    nodes: mappedNodes,
    edges: mappedEdges,
  };
};

const ArenaPage = () => {
  const [liveDebateJson, setLiveDebateJson] = useState(debateJson);
>>>>>>> Stashed changes
  const [activeTab, setActiveTab] = useState(0);
  const [viewMode, setViewMode] = useState<"chat" | "graph">("chat");
  const [selectedElement, setSelectedElement] = useState<SelectedElement>(null);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const updateDimensions = () => {
      if (svgRef.current?.parentElement) {
        const rect = svgRef.current.parentElement.getBoundingClientRect();
        setDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  useEffect(() => {
<<<<<<< Updated upstream
    if (status !== "completed" || simulationRedirected) {
      return;
    }

    markSimulationRedirected();
    const timeoutId = window.setTimeout(() => {
      navigate("/simulation");
    }, 1400);

    return () => window.clearTimeout(timeoutId);
  }, [markSimulationRedirected, navigate, simulationRedirected, status]);

=======
    let mounted = true;

    const load = async () => {
      try {
        const currentRes = await fetch(`${API_BASE}/api/v1/debate/current`);
        const current = await currentRes.json();

        const hasCurrent = current && typeof current === "object" && Object.keys(current).length > 0;
        if (hasCurrent) {
          if (mounted) {
            setLiveDebateJson(toLegacyDebateJson(current));
          }
          return;
        }

        const lastRes = await fetch(`${API_BASE}/api/v1/debate/last-complete`);
        const last = await lastRes.json();
        if (mounted) {
          setLiveDebateJson(toLegacyDebateJson(last));
        }
      } catch {
        if (mounted) {
          setLiveDebateJson(debateJson);
        }
      }
    };

    load();
    const timer = window.setInterval(load, 5000);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  // Spacious layout: CORTEX center, satellites at generous radius
>>>>>>> Stashed changes
  const layout = useMemo(() => {
    const positions: Record<string, { x: number; y: number }> = {};
    const width = dimensions.width || 800;
    const columns = Math.max(3, Math.min(5, graphNodes.length || 1));
    const columnSpacing = Math.max(160, (width - 180) / Math.max(1, columns - 1));

<<<<<<< Updated upstream
    graphNodes.forEach((node, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const spread = ((hashString(node.id) % 7) - 3) * 10;
      const roleLift = node.role.includes("Info") ? -18 : node.role.includes("Forecaster") ? 16 : node.role.includes("Memory") ? -10 : 0;
      positions[node.id] = {
        x: 90 + column * columnSpacing + spread,
        y: 110 + row * 120 + roleLift + ((hashString(node.agentName) % 5) - 2) * 7,
=======
    positions["agent_cortex"] = { x: cx, y: cy };

    const others = liveDebateJson.nodes.filter((n) => n.id !== "agent_cortex");
    others.forEach((n, i) => {
      const angle = (i / others.length) * 2 * Math.PI - Math.PI / 2;
      positions[n.id] = {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
>>>>>>> Stashed changes
      };
    });

    return positions;
  }, [dimensions.width, graphNodes]);

  const maxDiagnosis = useMemo(() => {
    const entries = Object.entries(diagnosisConfidence);
    if (!entries.length) {
      return { label: "Waiting for debate", score: 0 };
    }
    const [label, score] = entries.sort((a, b) => b[1] - a[1])[0];
    return { label, score };
  }, [diagnosisConfidence]);

  const getEdgePath = (edge: GraphEdgeInstance, index: number) => {
    const start = layout[edge.sourceId];
    const end = layout[edge.targetId];
    if (!start || !end) {
      return null;
    }

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const bend = 36 + (index % 4) * 14;
    const sign = index % 2 === 0 ? 1 : -1;
    const controlX = (start.x + end.x) / 2 + (-dy / len) * bend * sign;
    const controlY = (start.y + end.y) / 2 + (dx / len) * bend * sign;

    return { d: `M ${start.x} ${start.y} Q ${controlX} ${controlY} ${end.x} ${end.y}`, controlX, controlY };
  };

  const evidenceItems = scenario?.evidence ?? [];
  const simulationItems = scenario?.simulation ?? [];
  const infoItems = scenario?.infoRequests ?? [];
  const pastCases = scenario?.pastCases ?? [];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar variant="app" />

      <div className="pt-14 border-b-2 border-cortex-black bg-muted">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4 md:gap-8">
          <div>
            <div className="font-heading font-bold text-sm">CORTEX CONTROL</div>
            <div className="text-xs text-muted-foreground font-body">{scenario ? `${scenario.caseId} · ${scenario.title}` : "No active simulation"}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Round</span>
            <span className="border-2 border-cortex-black bg-background px-2 py-0.5 font-heading text-sm">{currentRound || 0} / {scenario?.scribeOutput.rounds || 0}</span>
          </div>
          {/* <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Step</span>
            <span className="border-2 border-cortex-black bg-background px-2 py-0.5 font-heading text-sm">{currentStep || 0} / {scenario?.steps.length || 0}</span>
          </div> */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Winner</span>
            <span className="border-2 border-cortex-black bg-primary text-primary-foreground px-2 py-0.5 font-heading text-xs">
              {status === "completed" ? `${finalDiagnosis} (${Math.round(maxDiagnosis.score)}%)` : "RUNNING"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-body text-muted-foreground">Conflict</span>
            <span className="border-2 border-cortex-black bg-destructive text-destructive-foreground px-2 py-0.5 font-heading text-xs">
              {status === "completed" ? "RESOLVED" : "ACTIVE"}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1 border-2 border-cortex-black bg-background">
            <button
              onClick={() => setViewMode("chat")}
              className={cn("px-3 py-1 text-xs font-heading transition-colors", viewMode === "chat" ? "bg-primary text-primary-foreground" : "bg-transparent hover:bg-muted/50")}
            >
              CHAT
            </button>
            <button
              onClick={() => setViewMode("graph")}
              className={cn("px-3 py-1 text-xs font-heading transition-colors", viewMode === "graph" ? "bg-primary text-primary-foreground" : "bg-transparent hover:bg-muted/50")}
            >
              GRAPH
            </button>
          </div>
        </div>
      </div>

      <div className={cn("flex-1 max-w-7xl mx-auto w-full grid gap-0 border-x-0 lg:border-x-2 border-cortex-black transition-all duration-300", rightPanelOpen ? "grid-cols-1 lg:grid-cols-[240px_1fr_280px]" : "grid-cols-1 lg:grid-cols-[240px_1fr_0px]") }>
        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-140px)]">
          <h3 className="font-heading text-sm mb-2">Agents</h3>
          {scenario ? (
            scenario.agents.map((agent) => (
              <AgentCard
                key={agent.name}
                name={agent.name}
                role={agent.role}
                color={agent.color}
                confidence={Math.round(agentConfidence[agent.name] ?? agent.confidence)}
                status={agent.status}
              />
            ))
          ) : (
            <BrutalCard className="bg-muted">
              <p className="text-sm font-body">Submit a case in New Case to launch a simulated debate.</p>
            </BrutalCard>
          )}
        </div>

        <div className="flex flex-col border-b-2 lg:border-b-0 lg:border-r-2 border-cortex-black min-w-0">
          {status === "completed" && (
            <div className="px-4 pt-4">
              <BrutalCard variant="yellow" className="bg-yellow-100/80">
                <p className="text-xs font-body text-muted-foreground">Final winning diagnosis</p>
                <p className="font-heading text-2xl">{finalDiagnosis}</p>
                <p className="text-sm font-body mt-2">{finalSummary}</p>
              </BrutalCard>
            </div>
          )}

          {viewMode === "chat" ? (
            <div className="flex-1 overflow-y-auto py-2 max-h-[calc(100vh-200px)]">
              {chatMessages.length === 0 ? (
                <p className="text-sm font-body text-muted-foreground text-center py-8">The council will appear here after a case is submitted.</p>
              ) : (
                chatMessages.map((message, index) =>
                  message.from === "agent" ? (
                    <ChatMessage
                      key={`${message.agentName ?? "agent"}-${index}`}
                      agentName={message.agentName ?? "Agent"}
                      role={message.role ?? "Agent"}
                      content={message.content}
                      color={message.color ?? "#64748b"}
                      timestamp={message.timestamp}
                      type={message.type}
                    />
                  ) : (
                    <motion.div
                      key={`${message.from}-${index}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${message.from === "user" ? "justify-end" : "justify-start"} px-4 py-2`}
                    >
                      <div className={`max-w-[80%] px-4 py-2 border-2 border-cortex-black text-sm font-body ${message.from === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                        {message.content}
                      </div>
                    </motion.div>
                  )
                )
              )}
              {status === "running" && <TypingIndicator agentName="Simulator" color="#eab308" />}
            </div>
          ) : (
            <div className="flex-1 relative max-h-[calc(100vh-200px)] overflow-hidden" style={{ background: "#080d14" }} onClick={() => setSelectedElement(null)}>
              <svg ref={svgRef} className="w-full h-full" viewBox={`0 0 ${dimensions.width} ${Math.max(dimensions.height, 620)}`} preserveAspectRatio="xMidYMid meet">
                <defs>
                  <pattern id="grid-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                    <circle cx="14" cy="14" r="0.8" fill="rgba(255,255,255,0.07)" />
                  </pattern>
                  <marker id="arrow-marker" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                    <path d="M2 2L8 5L2 8" fill="none" stroke="context-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </marker>
                </defs>

                <rect width="100%" height="100%" fill="url(#grid-dots)" />

<<<<<<< Updated upstream
                {graphEdges.map((edge, index) => {
                  const path = getEdgePath(edge, index);
                  if (!path) {
                    return null;
                  }
                  const selected = selectedElement?.type === "edge" && (selectedElement.data as GraphEdgeInstance).id === edge.id;
                  const color = edgeColor(edge.action);
=======
                {/* ── EDGES ── */}
                {liveDebateJson.edges.map((edge, i) => {
                  const pathData = getEdgePath(edge, i);
                  if (!pathData) return null;
                  const { d, cx: lcx, cy: lcy } = pathData;
                  const isSelected = selectedElement?.type === "edge" && selectedElement.data.step === edge.step;
                  const color = getEdgeColor(edge.action_type);
>>>>>>> Stashed changes

                  return (
                    <g key={edge.id}>
                      <path
                        d={path.d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        className="cursor-pointer"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedElement({ type: "edge", data: edge });
                        }}
                      />
                      <path d={path.d} fill="none" stroke={selected ? color : `${color}66`} strokeWidth={selected ? 2.5 : 1.5} markerEnd="url(#arrow-marker)" style={{ pointerEvents: "none" }} />
                      <g
                        className="cursor-pointer"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedElement({ type: "edge", data: edge });
                        }}
                      >
                        <circle cx={path.controlX} cy={path.controlY} r={9} fill={selected ? color : "#111827"} stroke={color} strokeWidth="1" />
                        <text x={path.controlX} y={path.controlY} textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fontFamily="monospace" fill={selected ? "#000" : color} style={{ pointerEvents: "none" }}>
                          {edge.step}
                        </text>
                      </g>
                    </g>
                  );
                })}

<<<<<<< Updated upstream
                {graphNodes.map((node) => {
                  const position = layout[node.id];
                  if (!position) {
                    return null;
                  }
                  const style = roleStyle(node.role);
                  const selected = selectedElement?.type === "node" && (selectedElement.data as GraphNodeInstance).id === node.id;
=======
                {/* ── NODES ── */}
                {liveDebateJson.nodes.map((node) => {
                  const pos = layout[node.id];
                  if (!pos) return null;
                  const isSelected = selectedElement?.type === "node" && selectedElement.data.id === node.id;
                  const style = getNodeStyle(node.type, node.status);
                  const isCortex = node.id === "agent_cortex";
                  const w = isCortex ? 100 : NODE_W;
                  const h = isCortex ? 52 : NODE_H;
                  const isAbandoned = node.status === "abandoned";
>>>>>>> Stashed changes

                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedElement({ type: "node", data: node });
                      }}
                    >
                      {selected && <rect x={position.x - 52} y={position.y - 30} width={104} height={60} rx={12} fill="none" stroke={style.accent} strokeWidth="2" opacity="0.5" />}
                      <rect x={position.x - 44} y={position.y - 24} width={88} height={48} rx={10} fill={selected ? style.accent : style.fill} stroke={style.stroke} strokeWidth={selected ? 2 : 1} />
                      <text x={position.x} y={position.y - 2} textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fontFamily="monospace" fill={selected ? "#fff" : style.textColor} style={{ pointerEvents: "none" }}>
                        {node.agentName}
                      </text>
                      <text x={position.x} y={position.y + 12} textAnchor="middle" dominantBaseline="central" fontSize="8" fontFamily="monospace" fill={selected ? "#fff" : `${style.textColor}99`} style={{ pointerEvents: "none" }}>
                        {Math.round(node.confidence)}%
                      </text>
                    </g>
                  );
                })}
              </svg>

              {selectedElement && (
                <div className="absolute top-4 right-4 w-[300px] border border-white/10 p-4 shadow-2xl z-20 rounded-lg" style={{ background: "#0f172a", backdropFilter: "blur(8px)" }} onClick={(event) => event.stopPropagation()}>
                  <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/10">
                    <h4 className="font-heading text-xs font-bold text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: selectedElement.type === "node" ? "#6366f1" : edgeColor((selectedElement.data as GraphEdgeInstance).action) }} />
                      {selectedElement.type === "node" ? "AGENT STATE" : `STEP ${(selectedElement.data as GraphEdgeInstance).step} · DEBATE LOG`}
                    </h4>
                    <button onClick={() => setSelectedElement(null)} className="text-xs font-heading text-white/40 hover:text-white/90 transition-colors font-bold">✕</button>
                  </div>
                  {selectedElement.type === "node" ? (
                    <div className="space-y-2 text-xs font-body text-white/80">
                      <div className="grid grid-cols-2 gap-y-2 gap-x-3">
                        <span className="text-white/40">Agent</span>
                        <span className="text-white font-bold">{selectedElement.data.agentName}</span>
                        <span className="text-white/40">Role</span>
                        <span className="text-white font-bold">{selectedElement.data.role}</span>
                        <span className="text-white/40">Confidence</span>
                        <span className="text-white font-bold">{Math.round(selectedElement.data.confidence)}%</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs font-body">
                        <span className="text-white/40">Action</span>
                        <span className="text-white font-bold uppercase text-[10px]">{(selectedElement.data as GraphEdgeInstance).action.replace(/_/g, " ")}</span>
                        <span className="text-white/40">Step</span>
                        <span className="text-white font-bold uppercase text-[10px]">{(selectedElement.data as GraphEdgeInstance).step}</span>
                      </div>
                      <div className="mt-2 p-3 rounded-md text-xs font-body leading-relaxed" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.8)" }}>
                        {(selectedElement.data as GraphEdgeInstance).content}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className={cn("overflow-hidden transition-all duration-300 border-cortex-black", rightPanelOpen ? "max-w-[280px] w-[280px] opacity-100 lg:border-l-0" : "max-w-0 w-0 opacity-0")}>
          <div className="p-3 overflow-y-auto max-h-[calc(100vh-140px)] w-[280px]">
            <div className="mb-3 space-y-2">
              <BrutalCard className="bg-muted">
                <p className="text-xs font-body text-muted-foreground">Final diagnosis</p>
                <p className="font-heading text-lg">{status === "completed" ? finalDiagnosis : "Simulation in progress"}</p>
                <p className="text-xs font-body text-muted-foreground mt-1">{status === "completed" ? finalSummary : submittedCase?.notes || scenario?.caseSummary || "Submit a case to begin."}</p>
              </BrutalCard>
            </div>

            <div className="flex flex-wrap border-b-2 border-cortex-black mb-3">
              {rightTabs.map((tab, index) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(index)}
                  className={cn("px-3 py-1.5 text-xs font-heading border-b-2 -mb-[2px] transition-colors", activeTab === index ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
                >
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === 0 && (
              <div className="space-y-2">
                {evidenceItems.map((item) => (
                  <BrutalCard key={item.title} className="bg-muted">
                    <p className="text-xs font-body"><strong>{item.title}:</strong> {item.detail}</p>
                  </BrutalCard>
                ))}
              </div>
            )}

            {activeTab === 1 && (
              <div className="space-y-2">
                {simulationItems.map((item) => (
                  <BrutalCard key={item.title} variant="yellow">
                    <p className="text-xs font-body font-bold">{item.title}</p>
                    <p className="text-xs font-body mt-1">{item.detail}</p>
                  </BrutalCard>
                ))}
              </div>
            )}

            {activeTab === 2 && (
              <div className="space-y-2">
                {infoItems.map((item) => (
                  <BrutalCard key={item.title} className="bg-muted">
                    <p className="text-xs font-body font-bold">{item.title}</p>
                    <p className="text-xs font-body text-muted-foreground mt-1">{item.detail}</p>
                    <span className="inline-block mt-2 text-xs px-2 py-0.5 bg-primary text-primary-foreground border-2 border-cortex-black font-body">{item.status}</span>
                  </BrutalCard>
                ))}
              </div>
            )}

            {activeTab === 3 && (
              <div className="space-y-2">
                {pastCases.map((item) => (
                  <BrutalCard key={item.id} className="bg-muted">
                    <p className="text-xs font-body font-bold">{item.id}: {item.diagnosis}</p>
                    <p className="text-xs font-body text-muted-foreground mt-1">{item.outcome}</p>
                    <p className="text-xs font-body mt-1">Match: {item.match}%</p>
                  </BrutalCard>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <button
        onClick={() => setRightPanelOpen((current) => !current)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-1.5 border-2 border-cortex-black bg-background px-3 py-1.5 text-xs font-heading shadow-md hover:bg-muted transition-colors"
        title={rightPanelOpen ? "Collapse context panel" : "Expand context panel"}
      >
        {rightPanelOpen ? "HIDE PANEL" : "SHOW PANEL"}
      </button>
    </div>
  );
};

export default ArenaPage;
