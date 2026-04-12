import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import { useDebateSimulation } from "@/context/DebateSimulationContext";

const ScribePage = () => {
  const { scenario, finalDiagnosis, diagnosisConfidence, graphNodes, graphEdges, chatMessages } = useDebateSimulation();
  const timeline = scenario?.scribeOutput.timeline ?? [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-2 mt-5">Scribe Output — {scenario?.caseId ?? "Pending"}</h1>
        <p className="text-sm font-body text-muted-foreground mb-8">Structured final report from the active simulated debate</p>

        <BrutalCard variant="yellow" className="mb-6">
          <h2 className="font-heading text-xl mb-2">Final Diagnosis</h2>
          <p className="font-heading text-2xl">{finalDiagnosis || scenario?.finalDiagnosis || "No result yet"}</p>
          <div className="flex flex-wrap gap-4 mt-4">
            <div>
              <p className="text-xs font-body">Top Confidence</p>
              <p className="font-heading text-lg">{Math.max(...Object.values(diagnosisConfidence), 0)}%</p>
            </div>
            <div>
              <p className="text-xs font-body">Rounds</p>
              <p className="font-heading text-lg">{scenario?.scribeOutput.rounds ?? 0}</p>
            </div>
            <div>
              <p className="text-xs font-body">Confidence Band</p>
              <p className="font-heading text-lg">{scenario?.scribeOutput.confidenceBand ?? "Pending"}</p>
            </div>
          </div>
        </BrutalCard>

        <BrutalCard className="bg-destructive/10 border-destructive mb-6">
          <h3 className="font-heading text-lg mb-3">Certificate</h3>
          <p className="text-sm font-body">{scenario?.scribeOutput.certificate ?? "Awaiting active simulation."}</p>
        </BrutalCard>

        <BrutalCard className="bg-muted mb-6">
          <h3 className="font-heading text-lg mb-3">Scribe Summary</h3>
          <p className="text-sm font-body">{scenario?.scribeOutput.summary ?? "Run a case to generate a structured report."}</p>
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div>
              <p className="text-xs text-muted-foreground font-body">Transcript Entries</p>
              <p className="font-heading text-lg">{chatMessages.length}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-body">Graph Nodes</p>
              <p className="font-heading text-lg">{graphNodes.length}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-body">Graph Edges</p>
              <p className="font-heading text-lg">{graphEdges.length}</p>
            </div>
          </div>
        </BrutalCard>

        <BrutalCard className="bg-muted">
          <h3 className="font-heading text-lg mb-4">Deliberation Timeline</h3>
          <div className="space-y-3">
            {timeline.map((entry, index) => (
              <div key={`${entry.time}-${index}`} className="flex gap-3 items-start">
                <div className="text-xs font-heading text-primary shrink-0 w-12">{entry.time}</div>
                <div className="w-2 h-2 mt-1.5 bg-primary border border-cortex-black shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-body">{entry.event}</p>
                </div>
              </div>
            ))}
          </div>
        </BrutalCard>

        <BrutalCard className="bg-muted mt-6">
          <h3 className="font-heading text-lg mb-3">Diagnosis Scoreboard</h3>
          <div className="space-y-2">
            {Object.entries(diagnosisConfidence)
              .sort((a, b) => b[1] - a[1])
              .map(([diagnosis, score]) => (
                <div key={diagnosis} className="border-2 border-cortex-black bg-background px-3 py-2">
                  <div className="flex justify-between text-sm font-body">
                    <span>{diagnosis}</span>
                    <span className="font-heading">{score}%</span>
                  </div>
                </div>
              ))}
          </div>
        </BrutalCard>
      </main>
    </div>
  );
};

export default ScribePage;
