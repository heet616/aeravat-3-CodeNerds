import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import { useDebateSimulation } from "@/context/DebateSimulationContext";

const SimulationPage = () => {
  const { scenario, status, finalDiagnosis, diagnosisConfidence, graphNodes, graphEdges, chatMessages, currentRound, currentStep } = useDebateSimulation();
  const simulationItems = scenario?.simulation ?? [];
  const confidenceRows = Object.entries(diagnosisConfidence).sort((a, b) => b[1] - a[1]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-5xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-2 mt-5">Patient Trajectory Simulation</h1>
        <p className="text-sm font-body text-muted-foreground mb-8">Comparing projected outcomes for {scenario?.caseId ?? "the active case"}</p>

        <BrutalCard className="bg-muted mb-6">
          <h3 className="font-heading text-lg mb-3">Simulation Result</h3>
          <p className="text-sm font-body">{status === "completed" ? `${finalDiagnosis} is leading with ${Math.max(...Object.values(diagnosisConfidence), 0)}% confidence.` : "The debate is still running. Results will appear as the simulation completes."}</p>
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div>
              <p className="text-xs text-muted-foreground font-body">Rounds</p>
              <p className="font-heading text-lg">{currentRound} / {scenario?.scribeOutput.rounds ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-body">Steps</p>
              <p className="font-heading text-lg">{currentStep} / {scenario?.steps.length ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-body">Graph Growth</p>
              <p className="font-heading text-lg">{graphNodes.length}N / {graphEdges.length}E</p>
            </div>
          </div>
        </BrutalCard>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <BrutalCard className="bg-muted">
            <h3 className="font-heading text-lg mb-3">Diagnosis Confidence</h3>
            <div className="space-y-2">
              {confidenceRows.map(([diagnosis, score]) => (
                <div key={diagnosis}>
                  <div className="flex justify-between text-sm font-body mb-1">
                    <span>{diagnosis}</span>
                    <span className="font-heading">{score}%</span>
                  </div>
                  <div className="w-full h-3 border-2 border-cortex-black bg-background">
                    <div className="h-full bg-primary" style={{ width: `${score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </BrutalCard>

          <BrutalCard className="bg-muted">
            <h3 className="font-heading text-lg mb-3">Info Requests</h3>
            <div className="space-y-2">
              {scenario?.infoRequests.map((item) => (
                <div key={item.title} className="border-2 border-cortex-black bg-background px-3 py-2">
                  <p className="text-sm font-body font-bold">{item.title}</p>
                  <p className="text-xs font-body text-muted-foreground mt-1">{item.detail}</p>
                  <span className="inline-block mt-2 text-xs px-2 py-0.5 border-2 border-cortex-black bg-primary text-primary-foreground">{item.status}</span>
                </div>
              ))}
            </div>
          </BrutalCard>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {simulationItems.map((item, index) => (
            <BrutalCard key={`${item.title}-${index}`} className="bg-muted">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading text-lg">{item.title}</h3>
                <span className={`text-xs px-2 py-0.5 border-2 border-cortex-black font-heading ${index === 0 ? "bg-cortex-sage text-cortex-black" : "bg-destructive text-destructive-foreground"}`}>
                  {index === 0 ? "LOW" : "HIGH"}
                </span>
              </div>
              <p className="text-sm font-body">{item.detail}</p>
            </BrutalCard>
          ))}
        </div>

        <BrutalCard className="bg-muted mt-8">
          <h3 className="font-heading text-lg mb-4">Projected Timeline</h3>
          <div className="space-y-2">
            {scenario?.scribeOutput.timeline.map((entry) => (
              <div key={entry.time} className="flex items-start gap-3">
                <div className="w-2 h-2 bg-primary border border-cortex-black shrink-0 mt-1.5" />
                <div>
                  <p className="text-sm font-body">{entry.time}: {entry.event}</p>
                </div>
              </div>
            ))}
          </div>
        </BrutalCard>

        <BrutalCard className="bg-muted mt-8">
          <h3 className="font-heading text-lg mb-4">Debate Transcript Output</h3>
          <div className="max-h-72 overflow-y-auto space-y-2">
            {chatMessages.map((message, index) => (
              <div key={`${message.from}-${index}`} className="border-2 border-cortex-black bg-background px-3 py-2">
                <p className="text-xs font-heading text-primary">{message.from === "agent" ? message.agentName : message.from.toUpperCase()}</p>
                <p className="text-sm font-body mt-1">{message.content}</p>
              </div>
            ))}
          </div>
        </BrutalCard>
      </main>
    </div>
  );
};

export default SimulationPage;
