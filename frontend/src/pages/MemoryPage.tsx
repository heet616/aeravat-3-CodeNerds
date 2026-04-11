import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";

const pastCases = [
  { id: "CX-0031", diagnosis: "STEMI", outcome: "Confirmed at catheterization", match: 82 },
  { id: "CX-0019", diagnosis: "Type A Aortic Dissection", outcome: "Initially misdiagnosed as STEMI, corrected by Skeptic", match: 71 },
  { id: "CX-0038", diagnosis: "Pericarditis", outcome: "Resolved with NSAIDs, no intervention needed", match: 54 },
  { id: "CX-0012", diagnosis: "Pulmonary Embolism", outcome: "Treated with anticoagulation, full recovery", match: 48 },
];

const biases = [
  { text: "System tends to overdiagnose cardiac causes in male patients under 50", severity: "moderate" },
  { text: "Pulmonary Advocate has 12% lower accuracy when chest X-ray is unavailable", severity: "low" },
  { text: "Skeptic intervention improved final accuracy by 23% in ambiguous cases", severity: "positive" },
];

const MemoryPage = () => (
  <div className="min-h-screen bg-background">
    <Navbar variant="app" />
    <main className="pt-14 max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-heading mb-2 mt-5">MNEMOS — Case Memory</h1>
      <p className="text-sm font-body text-muted-foreground mb-8">Similar past cases and systematic bias analysis</p>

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

      <h2 className="text-xl font-heading mb-4">Systematic Bias Analysis</h2>
      <div className="space-y-3">
        {biases.map((b, i) => (
          <BrutalCard key={i} className={
            b.severity === "positive" ? "bg-cortex-sage/20" :
            b.severity === "moderate" ? "bg-primary/20" : "bg-muted"
          }>
            <div className="flex items-start gap-3">
              <span className={`text-xs px-2 py-0.5 border-2 border-cortex-black font-heading shrink-0 ${
                b.severity === "positive" ? "bg-cortex-sage text-cortex-black" :
                b.severity === "moderate" ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}>{b.severity.toUpperCase()}</span>
              <p className="text-sm font-body">{b.text}</p>
            </div>
          </BrutalCard>
        ))}
      </div>
    </main>
  </div>
);

export default MemoryPage;
