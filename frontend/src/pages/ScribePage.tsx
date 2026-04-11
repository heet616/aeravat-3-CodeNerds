import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";

const ScribePage = () => (
  <div className="min-h-screen bg-background">
    <Navbar variant="app" />
    <main className="pt-14 max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-heading mb-2 mt-5">Scribe Output — Case CX-0047</h1>
      <p className="text-sm font-body text-muted-foreground mb-8">Full deliberation transcript and consensus certificate</p>

      {/* Final Diagnosis */}
      <BrutalCard variant="yellow" className="mb-6">
        <h2 className="font-heading text-xl mb-2">Final Diagnosis</h2>
        <p className="font-heading text-2xl">Acute ST-Elevation Myocardial Infarction (STEMI)</p>
        <div className="flex flex-wrap gap-4 mt-4">
          <div>
            <p className="text-xs font-body">Confidence Range</p>
            <p className="font-heading text-lg">82% — 94%</p>
          </div>
          <div>
            <p className="text-xs font-body">Consensus Level</p>
            <p className="font-heading text-lg">87%</p>
          </div>
          <div>
            <p className="text-xs font-body">Rounds</p>
            <p className="font-heading text-lg">5</p>
          </div>
        </div>
      </BrutalCard>

      {/* Dissenting Opinions */}
      <BrutalCard className="bg-destructive/10 border-destructive mb-6">
        <h3 className="font-heading text-lg mb-3">Dissenting Opinions</h3>
        <div className="space-y-2">
          <div className="text-sm font-body">
            <strong className="text-destructive">Vascular Advocate (13% weight):</strong> Maintains aortic dissection cannot be fully excluded without CTA. Elevated D-dimer remains unexplained by MI alone.
          </div>
        </div>
      </BrutalCard>

      {/* Uncertainty */}
      <BrutalCard className="bg-muted mb-6">
        <h3 className="font-heading text-lg mb-3">Uncertainty Explanation</h3>
        <p className="text-sm font-body">The 6% uncertainty band (82-94%) primarily stems from the unexplained D-dimer elevation. While troponin kinetics strongly favor MI, the Inquisitor's request for CTA was not fulfilled during deliberation. If CTA confirms no dissection, confidence narrows to 91-96%.</p>
      </BrutalCard>

      {/* Timeline */}
      <BrutalCard className="bg-muted">
        <h3 className="font-heading text-lg mb-4">Deliberation Timeline</h3>
        <div className="space-y-3">
          {[
            { time: "14:30", event: "Case submitted. CORTEX assigns 5 advocates.", round: 1 },
            { time: "14:32", event: "Cardiac Advocate claims STEMI based on ECG + troponin.", round: 1 },
            { time: "14:33", event: "Vascular Advocate raises dissection concern citing D-dimer.", round: 1 },
            { time: "14:34", event: "Skeptic challenges both — demands reconciliation of evidence.", round: 2 },
            { time: "14:35", event: "Cardiac responds with troponin kinetics argument.", round: 2 },
            { time: "14:36", event: "Inquisitor requests CTA (EIV: 0.89).", round: 3 },
            { time: "14:37", event: "Skeptic blocks consensus pending imaging.", round: 3 },
            { time: "14:42", event: "Simulator projects 94% survival with immediate PCI.", round: 4 },
            { time: "14:48", event: "Consensus threshold reached at 87%. Vascular files formal dissent.", round: 5 },
          ].map((e, i) => (
            <div key={i} className="flex gap-3 items-start">
              <div className="text-xs font-heading text-primary shrink-0 w-12">{e.time}</div>
              <div className="w-2 h-2 mt-1.5 bg-primary border border-cortex-black shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-body">{e.event}</p>
                <span className="text-xs text-muted-foreground font-body">Round {e.round}</span>
              </div>
            </div>
          ))}
        </div>
      </BrutalCard>
    </main>
  </div>
);

export default ScribePage;
