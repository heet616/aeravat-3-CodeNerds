import Navbar from "@/components/Navbar";
import BrutalButton from "@/components/BrutalButton";
import BrutalCard from "@/components/BrutalCard";
import { Link } from "react-router-dom";
import { Brain, Shield, GitBranch, Clock, Activity, Users, Building2, Ambulance, ArrowRight } from "lucide-react";

const features = [
  { icon: GitBranch, title: "Multi-Agent Debate", desc: "Multiple AI advocates argue for different diagnoses simultaneously." },
  { icon: Activity, title: "Patient Simulation", desc: "Simulate alternate futures and treatment outcomes before deciding." },
  { icon: Shield, title: "Explicit Uncertainty", desc: "Disagreement is shown, not hidden. Confidence ranges, not false precision." },
  { icon: Brain, title: "Case Memory", desc: "MNEMOS reviews past cases, identifies biases, and improves over time." },
];

const steps = [
  { num: "01", title: "Submit Case", desc: "Upload patient data, ECGs, reports, and symptoms." },
  { num: "02", title: "Agents Debate", desc: "AI advocates argue for competing diagnoses in real-time." },
  { num: "03", title: "Skeptic Challenges", desc: "A Skeptic agent blocks weak arguments and premature consensus." },
  { num: "04", title: "Consensus Reached", desc: "Only when agents converge does CORTEX-X deliver a diagnosis." },
];

const useCases = [
  { icon: Users, title: "Physicians", desc: "Get a second opinion that shows its reasoning—and its doubts." },
  { icon: Building2, title: "Hospitals", desc: "Reduce diagnostic errors with systematic AI deliberation." },
  { icon: Ambulance, title: "Emergency Care", desc: "Fast, multi-perspective analysis when minutes matter." },
];

const testimonials = [
  { name: "Dr. Sarah Chen", role: "Cardiologist", text: "CORTEX-X caught a diagnosis my team initially missed by surfacing a dissenting opinion. The transparency changed how I trust AI." },
  { name: "Dr. James Okafor", role: "ER Attending", text: "The simulation feature is invaluable in emergency settings. We can see projected outcomes before committing to a treatment path." },
  { name: "Dr. Maria Gutierrez", role: "Internal Medicine", text: "Finally, an AI system that shows me disagreement instead of false confidence. This is what responsible AI looks like." },
];

const LandingPage = () => (
  <div className="min-h-screen bg-background">
    <Navbar variant="landing" />

    {/* Hero */}
    <section className="pt-7">
      <div className="bg-primary dot-pattern-light pl-14">
        <div className="max-w-7xl mx-auto px-4 py-24 md:py-32">
          <div className="max-w-3xl">
            <div className="inline-block border-2 border-cortex-black bg-background text-foreground px-3 py-1 text-sm font-body mb-6 shadow-brutal-sm">
              🧠 AI That Argues Before It Diagnoses
            </div>
            <h1 className="text-5xl md:text-7xl font-heading font-bold text-cortex-black leading-[1.05] mb-6">
              Diagnosis Through<br />Deliberation
            </h1>
            <p className="text-lg md:text-xl font-body text-cortex-black/80 mb-8 max-w-xl">
              CORTEX-X deploys multiple AI agents that debate, challenge, and simulate—delivering diagnoses only when consensus is real, not assumed.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/signup"><BrutalButton size="lg">Start Deliberation</BrutalButton></Link>
              <Link to="/login"><BrutalButton variant="outline" size="lg" className="bg-cortex-white">Login</BrutalButton></Link>
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* Problem vs Solution */}
    <section className="max-w-7xl mx-auto px-4 py-20">
      <div className="grid md:grid-cols-2 gap-6">
        <BrutalCard className="bg-destructive/10 border-destructive">
          <h3 className="text-2xl font-heading mb-4 text-destructive">❌ The Problem</h3>
          <ul className="space-y-3 font-body text-sm">
            <li className="flex gap-2"><span className="text-destructive font-bold">•</span> 12 million diagnostic errors in the US each year</li>
            <li className="flex gap-2"><span className="text-destructive font-bold">•</span> AI systems give single answers with false confidence</li>
            <li className="flex gap-2"><span className="text-destructive font-bold">•</span> Disagreement is hidden, uncertainty is ignored</li>
            <li className="flex gap-2"><span className="text-destructive font-bold">•</span> No mechanism to challenge or verify AI reasoning</li>
          </ul>
        </BrutalCard>
        <BrutalCard variant="yellow">
          <h3 className="text-2xl font-heading mb-4">✓ The Solution</h3>
          <ul className="space-y-3 font-body text-sm">
            <li className="flex gap-2"><span className="font-bold">•</span> Multiple AI agents argue for competing diagnoses</li>
            <li className="flex gap-2"><span className="font-bold">•</span> A Skeptic blocks premature consensus</li>
            <li className="flex gap-2"><span className="font-bold">•</span> Uncertainty is explicit and measurable</li>
            <li className="flex gap-2"><span className="font-bold">•</span> Diagnosis only when real agreement is reached</li>
          </ul>
        </BrutalCard>
      </div>
    </section>

    {/* Features */}
    <section className="bg-muted border-y-2 border-cortex-black">
      <div className="max-w-7xl mx-auto px-4 py-20">
        <h2 className="text-4xl md:text-5xl font-heading mb-12 text-center">Core Capabilities</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f) => (
            <BrutalCard key={f.title} className="bg-background">
              <f.icon className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-heading text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground font-body">{f.desc}</p>
            </BrutalCard>
          ))}
        </div>
      </div>
    </section>

    {/* How it Works */}
    <section className="max-w-7xl mx-auto px-4 py-20">
      <h2 className="text-4xl md:text-5xl font-heading mb-12 text-center">How It Works</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {steps.map((s) => (
          <div key={s.num} className="relative">
            <BrutalCard className="bg-background h-full">
              <span className="text-5xl font-heading text-primary/30">{s.num}</span>
              <h3 className="font-heading text-lg mt-2 mb-2">{s.title}</h3>
              <p className="text-sm text-muted-foreground font-body">{s.desc}</p>
            </BrutalCard>
          </div>
        ))}
      </div>
    </section>

    {/* Use Cases */}
    <section className="bg-primary dot-pattern-light border-y-2 border-cortex-black">
      <div className="max-w-7xl mx-auto px-4 py-20">
        <h2 className="text-4xl md:text-5xl font-heading mb-12 text-center text-cortex-black">Who It's For</h2>
        <div className="grid sm:grid-cols-3 gap-5">
          {useCases.map((u) => (
            <BrutalCard key={u.title} className="bg-cortex-white">
              <u.icon className="w-8 h-8 mb-3" />
              <h3 className="font-heading text-lg mb-2 text-cortex-black">{u.title}</h3>
              <p className="text-sm font-body text-cortex-black/70">{u.desc}</p>
            </BrutalCard>
          ))}
        </div>
      </div>
    </section>

    {/* Testimonials */}
    <section className="max-w-7xl mx-auto px-4 py-20">
      <h2 className="text-4xl md:text-5xl font-heading mb-12 text-center">What Doctors Say</h2>
      <div className="grid sm:grid-cols-3 gap-5">
        {testimonials.map((t) => (
          <BrutalCard key={t.name} className="bg-muted">
            <p className="text-sm font-body mb-4 italic">"{t.text}"</p>
            <div>
              <p className="font-heading font-bold text-sm">{t.name}</p>
              <p className="text-xs text-muted-foreground font-body">{t.role}</p>
            </div>
          </BrutalCard>
        ))}
      </div>
    </section>

    {/* Final CTA */}
    <section className="border-t-2 border-cortex-black bg-primary dot-pattern-light">
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-4xl md:text-5xl font-heading text-cortex-black mb-6">Ready to See AI Deliberate?</h2>
        <p className="text-lg font-body text-cortex-black/80 mb-8">
          Stop trusting single-answer AI. Start using a system that argues, challenges, and proves.
        </p>
        <Link to="/signup">
          <BrutalButton size="lg" className="mx-auto">
            Get Started <ArrowRight className="inline ml-2 w-5 h-5" />
          </BrutalButton>
        </Link>
      </div>
    </section>

    {/* Footer */}
    <footer className="border-t-2 border-cortex-black bg-background py-8">
      <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4">
        <span className="font-heading font-bold text-primary">CORTEX-X</span>
        <span className="text-xs text-muted-foreground font-body">© 2026 CORTEX-X. Deliberative AI for Healthcare.</span>
      </div>
    </footer>
  </div>
);

export default LandingPage;
