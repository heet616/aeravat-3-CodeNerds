import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import { useDebateSimulation } from "@/context/DebateSimulationContext";

const MemoryPage = () => {
  const { scenario, finalDiagnosis, diagnosisConfidence } = useDebateSimulation();
  const pastCases = scenario?.pastCases ?? [];
  const memoryUpdates = scenario?.memoryUpdates ?? [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-5xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-2 mt-5">MNEMOS — Case Memory</h1>
        <p className="text-sm font-body text-muted-foreground mb-8">Hardcoded memory updates generated from the active simulated debate</p>

        <h2 className="text-xl font-heading mb-4">Similar Past Cases</h2>
        <div className="grid sm:grid-cols-2 gap-4 mb-10">
          {pastCases.map((c) => (
            <BrutalCard key={c.id} className="bg-muted">
              <div className="flex justify-between items-start mb-2">
                <span className="font-heading font-bold text-primary">{c.id}</span>
                <span className="text-sm font-heading border-2 border-cortex-black px-2 py-0.5 bg-primary text-primary-foreground">{c.match}% match</span>
              </div>
              <p className="text-sm font-body font-bold">{c.diagnosis}</p>
              <p className="text-xs font-body text-muted-foreground mt-1">{c.outcome}</p>
            </BrutalCard>
          ))}
        </div>

        <h2 className="text-xl font-heading mb-4">Post-Debate Learning</h2>
        <div className="space-y-3">
          {memoryUpdates.map((update) => (
            <BrutalCard
              key={update.label}
              className={
                update.severity === "positive"
                  ? "bg-cortex-sage/20"
                  : update.severity === "moderate"
                  ? "bg-primary/20"
                  : "bg-muted"
              }
            >
              <div className="flex items-start gap-3">
                <span
                  className={`text-xs px-2 py-0.5 border-2 border-cortex-black font-heading shrink-0 ${
                    update.severity === "positive"
                      ? "bg-cortex-sage text-cortex-black"
                      : update.severity === "moderate"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  {update.severity.toUpperCase()}
                </span>
                <div>
                  <p className="text-sm font-body font-bold">{update.label}</p>
                  <p className="text-sm font-body mt-1">{update.detail}</p>
                </div>
              </div>
            </BrutalCard>
          ))}
        </div>

        <BrutalCard className="bg-muted mt-8">
          <h3 className="font-heading text-lg mb-3">Latest Debate Memory Snapshot</h3>
          <p className="text-sm font-body">Winning diagnosis captured in memory: <strong>{finalDiagnosis || scenario?.finalDiagnosis || "Pending"}</strong></p>
          <div className="mt-3 space-y-2">
            {Object.entries(diagnosisConfidence)
              .sort((a, b) => b[1] - a[1])
              .map(([diagnosis, score]) => (
                <div key={diagnosis} className="text-sm font-body flex justify-between border-2 border-cortex-black bg-background px-3 py-2">
                  <span>{diagnosis}</span>
                  <span className="font-heading">{score}%</span>
                </div>
              ))}
          </div>
        </BrutalCard>
      </main>
    </div>
  );
};

export default MemoryPage;
