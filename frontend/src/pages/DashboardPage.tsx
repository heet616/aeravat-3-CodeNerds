import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import { Activity, AlertTriangle, FileText, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import BrutalButton from "@/components/BrutalButton";

const stats = [
  { icon: FileText, label: "Total Cases", value: "47", color: "bg-primary text-primary-foreground" },
  { icon: AlertTriangle, label: "High-Risk", value: "8", color: "bg-destructive text-destructive-foreground" },
  { icon: Activity, label: "Uncertain", value: "12", color: "bg-cortex-sage text-cortex-black" },
];

const recentCases = [
  { id: "CX-0047", patient: "John D., 58M", status: "Consensus Reached", diagnosis: "Acute MI", confidence: 94, risk: "high" },
  { id: "CX-0046", patient: "Maria L., 34F", status: "Deliberating", diagnosis: "Pending", confidence: 62, risk: "medium" },
  { id: "CX-0045", patient: "Robert K., 71M", status: "Consensus Reached", diagnosis: "PE", confidence: 87, risk: "high" },
  { id: "CX-0044", patient: "Anna S., 45F", status: "Consensus Reached", diagnosis: "GERD", confidence: 91, risk: "low" },
  { id: "CX-0043", patient: "David W., 62M", status: "Dissent Filed", diagnosis: "ACS vs Anxiety", confidence: 55, risk: "medium" },
];

const alerts = [
  { text: "CX-0046: Skeptic has raised a formal dissent — review required", type: "warning" },
  { text: "CX-0043: Split consensus — 2 advocates remain opposed", type: "critical" },
  { text: "MNEMOS flagged potential cardiac overdiagnosis pattern", type: "info" },
];

const DashboardPage = () => (
  <div className="min-h-screen bg-background">
    <Navbar variant="app" />
    <main className="pt-14 max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-heading mb-6 mt-5">Dashboard</h1>

      {/* Stats */}
      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {stats.map((s) => (
          <BrutalCard key={s.label} className={s.color}>
            <div className="flex items-center gap-3">
              <s.icon className="w-6 h-6" />
              <div>
                <p className="text-sm font-body">{s.label}</p>
                <p className="text-3xl font-heading">{s.value}</p>
              </div>
            </div>
          </BrutalCard>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent Cases */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-heading">Recent Cases</h2>
            <Link to="/new-case"><BrutalButton size="sm">+ New Case</BrutalButton></Link>
          </div>
          <div className="space-y-3">
            {recentCases.map((c) => (
              <Link to="/arena" key={c.id}>
                <BrutalCard className="bg-muted hover:translate-x-1 hover:translate-y-1 hover:shadow-brutal-none transition-all cursor-pointer mb-3">
                  <div className="flex flex-wrap items-center gap-3 justify-between">
                    <div>
                      <span className="font-heading font-bold text-primary text-sm">{c.id}</span>
                      <span className="text-sm font-body ml-2">{c.patient}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 border-2 border-cortex-black font-body ${
                        c.risk === "high" ? "bg-destructive text-destructive-foreground" :
                        c.risk === "medium" ? "bg-primary text-primary-foreground" :
                        "bg-cortex-sage text-cortex-black"
                      }`}>{c.risk.toUpperCase()}</span>
                      <span className="text-xs font-body text-muted-foreground">{c.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-body">{c.diagnosis}</span>
                    <span className="text-sm font-heading">{c.confidence}%</span>
                  </div>
                </BrutalCard>
              </Link>
            ))}
          </div>
        </div>

        {/* Alerts */}
        <div>
          <h2 className="text-xl font-heading mb-4">Alerts</h2>
          <div className="space-y-3">
            {alerts.map((a, i) => (
              <BrutalCard key={i} className={
                a.type === "critical" ? "bg-destructive/10 border-destructive" :
                a.type === "warning" ? "bg-primary/20" : "bg-muted"
              }>
                <p className="text-sm font-body">{a.text}</p>
              </BrutalCard>
            ))}
          </div>
        </div>
      </div>
    </main>
  </div>
);

export default DashboardPage;
