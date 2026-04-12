import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { clampConfidence, getRandomScenario, type DebateScenario } from "@/data/debateScenarios";

export type DebateChatMessage = {
  from: "user" | "system" | "agent";
  agentName?: string;
  role?: string;
  content: string;
  color?: string;
  type?: "claim" | "challenge" | "response" | "evidence" | "info" | "simulation" | "memory" | "scribe";
  timestamp?: string;
};

export type GraphNodeInstance = {
  id: string;
  scenarioId: string;
  round: number;
  step: number;
  agentName: string;
  role: string;
  color: string;
  confidence: number;
  type: DebateChatMessage["type"];
  status: "active" | "speaking" | "complete";
};

export type GraphEdgeInstance = {
  id: string;
  scenarioId: string;
  round: number;
  step: number;
  sourceId: string;
  targetId: string;
  action: string;
  content: string;
};

export type SubmittedCase = {
  mode: "manual" | "chat" | "voice";
  notes: string;
  transcript: string;
  files: string[];
};

type SimulationState = {
  status: "idle" | "running" | "completed";
  scenario: DebateScenario | null;
  submittedCase: SubmittedCase | null;
  chatMessages: DebateChatMessage[];
  graphNodes: GraphNodeInstance[];
  graphEdges: GraphEdgeInstance[];
  agentConfidence: Record<string, number>;
  diagnosisConfidence: Record<string, number>;
  currentRound: number;
  currentStep: number;
  finalDiagnosis: string;
  finalSummary: string;
  activeHighlights: string[];
  completedAt: string | null;
  simulationRedirected: boolean;
};

type SimulationContextValue = SimulationState & {
  startSimulation: (submission: SubmittedCase) => void;
  resetSimulation: () => void;
  markSimulationRedirected: () => void;
};

const SimulationContext = createContext<SimulationContextValue | null>(null);

const createInitialState = (): SimulationState => ({
  status: "idle",
  scenario: null,
  submittedCase: null,
  chatMessages: [],
  graphNodes: [],
  graphEdges: [],
  agentConfidence: {},
  diagnosisConfidence: {},
  currentRound: 0,
  currentStep: 0,
  finalDiagnosis: "",
  finalSummary: "",
  activeHighlights: [],
  completedAt: null,
  simulationRedirected: false,
});

const formatTime = (step: number) => {
  const baseHour = 9 + Math.floor(step / 6);
  const minutes = 8 + step * 2;
  return `${String(baseHour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

export const DebateSimulationProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<SimulationState>(createInitialState);
  const runIdRef = useRef(0);

  const resetSimulation = useCallback(() => {
    runIdRef.current += 1;
    setState(createInitialState());
  }, []);

  const markSimulationRedirected = useCallback(() => {
    setState((prev) => (prev.simulationRedirected ? prev : { ...prev, simulationRedirected: true }));
  }, []);

  const startSimulation = useCallback((submission: SubmittedCase) => {
    const scenario = getRandomScenario();
    runIdRef.current += 1;
    const runId = runIdRef.current;
    const initialConfidence = Object.fromEntries(scenario.agents.map((agent) => [agent.name, agent.confidence]));
    const initialDiagnosisConfidence = { ...scenario.diagnosisScores };

    setState({
      ...createInitialState(),
      status: "running",
      scenario,
      submittedCase: submission,
      agentConfidence: initialConfidence,
      diagnosisConfidence: initialDiagnosisConfidence,
      chatMessages: [
        { from: "system", content: scenario.initialPrompt },
        {
          from: "user",
          content: submission.notes || submission.transcript || "Case submitted from the New Case workflow.",
          timestamp: "submitted",
        },
      ],
      activeHighlights: [scenario.caseSummary],
      simulationRedirected: false,
    });

    const applyStep = (stepIndex: number) => {
      const step = scenario.steps[stepIndex];
      if (!step || runIdRef.current !== runId) {
        return;
      }

      setState((prev) => {
        if (!prev.scenario || prev.scenario.id !== scenario.id || runIdRef.current !== runId) {
          return prev;
        }

        const previousNode = prev.graphNodes[prev.graphNodes.length - 1];
        const nodeId = `${scenario.id}-${step.id}`;
        const nextConfidence = { ...prev.agentConfidence };
        Object.entries(step.confidenceDelta ?? {}).forEach(([agentName, delta]) => {
          nextConfidence[agentName] = clampConfidence((nextConfidence[agentName] ?? 0) + delta);
        });

        const nextDiagnosisConfidence = { ...prev.diagnosisConfidence };
        Object.entries(step.diagnosisDelta ?? {}).forEach(([diagnosis, delta]) => {
          nextDiagnosisConfidence[diagnosis] = clampConfidence((nextDiagnosisConfidence[diagnosis] ?? 0) + delta);
        });

        const node: GraphNodeInstance = {
          id: nodeId,
          scenarioId: scenario.id,
          round: step.round,
          step: step.step,
          agentName: step.speaker,
          role: step.role,
          color: scenario.agents.find((agent) => agent.name === step.speaker)?.color ?? "#64748b",
          confidence: nextConfidence[step.speaker] ?? scenario.agents.find((agent) => agent.name === step.speaker)?.confidence ?? 0,
          type: step.type,
          status: "speaking",
        };

        const edge: GraphEdgeInstance | null = previousNode
          ? {
              id: `${previousNode.id}→${nodeId}`,
              scenarioId: scenario.id,
              round: step.round,
              step: step.step,
              sourceId: previousNode.id,
              targetId: nodeId,
              action: step.type.toUpperCase(),
              content: step.content,
            }
          : null;

        return {
          ...prev,
          status: "running",
          currentRound: step.round,
          currentStep: step.step,
          graphNodes: [
            ...prev.graphNodes.map((candidate) =>
              candidate.id === previousNode?.id ? { ...candidate, status: "complete" } : candidate
            ),
            node,
          ],
          graphEdges: edge ? [...prev.graphEdges, edge] : prev.graphEdges,
          chatMessages: [
            ...prev.chatMessages,
            {
              from: "agent",
              agentName: step.speaker,
              role: step.role,
              content: step.content,
              color: node.color,
              type: step.type,
              timestamp: formatTime(step.step),
            },
          ],
          agentConfidence: nextConfidence,
          diagnosisConfidence: nextDiagnosisConfidence,
          activeHighlights: [
            ...prev.activeHighlights,
            step.evidence?.join(" | ") ?? step.memoryUpdate ?? step.simulationNote ?? step.infoRequest ?? step.scribeNote ?? step.content,
          ].slice(-6),
        };
      });
    };

    let delay = 2000;
    scenario.steps.forEach((_, index) => {
      window.setTimeout(() => applyStep(index), delay);
      delay += Math.max(scenario.steps[index].delayMs ?? 2000, 2000);
    });

    window.setTimeout(() => {
      if (runIdRef.current !== runId) {
        return;
      }

      setState((prev) => {
        const winner =
          Object.entries(prev.diagnosisConfidence).sort((a, b) => b[1] - a[1])[0]?.[0] ?? scenario.finalDiagnosis;

        return {
          ...prev,
          status: "completed",
          finalDiagnosis: winner,
          finalSummary: scenario.scribeOutput.summary,
          completedAt: new Date().toISOString(),
          chatMessages: [
            ...prev.chatMessages,
            {
              from: "system",
              content: `Debate complete. Winning diagnosis: ${winner}.`,
              timestamp: "final",
            },
          ],
        };
      });
    }, delay + 150);
  }, []);

  const value = useMemo<SimulationContextValue>(
    () => ({
      ...state,
      startSimulation,
      resetSimulation,
      markSimulationRedirected,
    }),
    [markSimulationRedirected, resetSimulation, startSimulation, state]
  );

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
};

export const useDebateSimulation = () => {
  const context = useContext(SimulationContext);
  if (!context) {
    throw new Error("useDebateSimulation must be used within a DebateSimulationProvider");
  }
  return context;
};
