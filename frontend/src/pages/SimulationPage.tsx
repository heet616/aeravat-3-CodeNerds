import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";

const scenarios = [
  {
    title: "Scenario A: Treat Now (Immediate PCI)",
    risk: "LOW",
    riskColor: "bg-cortex-sage text-cortex-black",
    survival: 94,
    details: [
      "Door-to-balloon time: <90 min",
      "Expected recovery: 3-6 weeks",
      "30-day mortality risk: 4.2%",
      "Ejection fraction preservation: likely >45%",
    ],
  },
  {
    title: "Scenario B: Delay Treatment (Observe + CTA)",
    risk: "HIGH",
    riskColor: "bg-destructive text-destructive-foreground",
    survival: 71,
    details: [
      "Delay: 2-4 hours for imaging",
      "Risk of cardiogenic shock: 34%",
      "Potential myocardial salvage lost: ~15%",
      "If dissection: delay is correct approach",
    ],
  },
];

const SimulationPage = () => (
  <div className="min-h-screen bg-background">
    <Navbar variant="app" />
    <main className="pt-14 max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-heading mb-2 mt-5">Patient Trajectory Simulation</h1>
      <p className="text-sm font-body text-muted-foreground mb-8 ">Comparing projected outcomes for Case CX-0047</p>

      <div className="grid md:grid-cols-2 gap-6">
        {scenarios.map((s) => (
          <BrutalCard key={s.title} className="bg-muted">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading text-lg">{s.title}</h3>
              <span className={`text-xs px-2 py-0.5 border-2 border-cortex-black font-heading ${s.riskColor}`}>{s.risk}</span>
            </div>

            {/* Survival bar */}
            <div className="mb-4">
              <div className="flex justify-between text-sm font-body mb-1">
                <span>Survival Probability</span>
                <span className="font-heading">{s.survival}%</span>
              </div>
              <div className="w-full h-4 border-2 border-cortex-black bg-background">
                <div
                  className={`h-full ${s.survival > 80 ? "bg-cortex-sage" : "bg-destructive"}`}
                  style={{ width: `${s.survival}%` }}
                />
              </div>
            </div>

            <ul className="space-y-2">
              {s.details.map((d, i) => (
                <li key={i} className="text-sm font-body flex gap-2">
                  <span className="text-primary font-bold">→</span> {d}
                </li>
              ))}
            </ul>
          </BrutalCard>
        ))}
      </div>

      {/* Timeline */}
      <BrutalCard className="bg-muted mt-8">
        <h3 className="font-heading text-lg mb-4">Projected Timeline Comparison</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-heading text-cortex-sage mb-2">TREAT NOW</p>
            <div className="space-y-2">
              {["0h: PCI initiated", "1h: Reperfusion achieved", "24h: Hemodynamically stable", "72h: Step-down unit", "7d: Discharge"].map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-cortex-sage border border-cortex-black shrink-0" />
                  <span className="text-xs font-body">{t}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-heading text-destructive mb-2">DELAY</p>
            <div className="space-y-2">
              {["0h: CTA ordered", "2h: Imaging results", "3h: PCI (if STEMI)", "24h: Higher troponin peak", "14d: Extended recovery"].map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-destructive border border-cortex-black shrink-0" />
                  <span className="text-xs font-body">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </BrutalCard>
    </main>
  </div>
);

export default SimulationPage;
