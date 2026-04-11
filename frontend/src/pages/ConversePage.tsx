import { useState } from "react";
import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import { motion } from "framer-motion";

const agentOptions = [
  { name: "Cardiac Advocate", color: "#ef4444" },
  { name: "Vascular Advocate", color: "#f97316" },
  { name: "Pulmonary Advocate", color: "#dc2626" },
  { name: "GI Advocate", color: "#06b6d4" },
  { name: "Other Advocate", color: "#eab308" },
];

const mockReplies: Record<string, string> = {
  "Cardiac Advocate": "The troponin kinetics in this case follow a classic STEMI pattern. The rise from 0.04 to 8.7 ng/mL over 6 hours indicates ongoing myocardial necrosis consistent with acute coronary occlusion.",
  "Vascular Advocate": "I flagged the D-dimer because in 15% of cases presenting as STEMI, the underlying cause is actually aortic dissection with coronary involvement. CTA is essential before catheterization.",
  "Pulmonary Advocate": "My role is to prevent premature consensus. In this case, two plausible diagnoses existed with conflicting evidence. Rushing to catheterization without ruling out dissection could be fatal.",
  "GI Advocate": "The expected information value of a CTA was 0.89 — meaning it would resolve 89% of the remaining diagnostic uncertainty. That's well above the 0.6 threshold for recommending additional testing.",
  "Other Advocate": "Under Scenario A (immediate PCI), projected 30-day survival is 94.2%. Under Scenario B (delayed for imaging), it drops to 71.3% if the diagnosis is indeed STEMI due to ongoing ischemia.",
};

const ConversePage = () => {
  const [selectedAgent, setSelectedAgent] = useState(agentOptions[0]);
  const [messages, setMessages] = useState<{ from: "user" | "agent"; text: string }[]>([]);
  const [input, setInput] = useState("");

  const send = () => {
    if (!input.trim()) return;
    const userMsg = input;
    setMessages((prev) => [...prev, { from: "user", text: userMsg }]);
    setInput("");
    setTimeout(() => {
      setMessages((prev) => [...prev, { from: "agent", text: mockReplies[selectedAgent.name] || "I'll need to review the case data to answer that." }]);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-6 mt-5">Converse With Agent</h1>

        {/* Agent selector */}
        <div className="flex flex-wrap gap-2 mb-6">
          {agentOptions.map((a) => (
            <button
              key={a.name}
              onClick={() => { setSelectedAgent(a); setMessages([]); }}
              className={`px-3 py-1.5 text-sm font-body border-2 border-cortex-black transition-all ${
                selectedAgent.name === a.name
                  ? "shadow-brutal-none translate-x-1 translate-y-1"
                  : "shadow-brutal-sm hover:translate-x-1 hover:translate-y-1 hover:shadow-brutal-none"
              }`}
              style={{ backgroundColor: selectedAgent.name === a.name ? a.color : undefined }}
            >
              {a.name}
            </button>
          ))}
        </div>

        <BrutalCard className="bg-muted">
          <div className="h-96 overflow-y-auto space-y-3 mb-4">
            {messages.length === 0 && (
              <p className="text-sm font-body text-muted-foreground text-center py-8">
                Ask {selectedAgent.name} anything about the case...
              </p>
            )}
            {messages.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className={`max-w-[80%] px-4 py-2 border-2 border-cortex-black text-sm font-body ${
                  m.from === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-background"
                }`}>
                  {m.from === "agent" && (
                    <span className="text-xs font-heading block mb-1" style={{ color: selectedAgent.color }}>
                      {selectedAgent.name}
                    </span>
                  )}
                  {m.text}
                </div>
              </motion.div>
            ))}
          </div>
          <div className="flex gap-2">
            <BrutalInput
              placeholder="Why did you choose this diagnosis?"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
            />
            <BrutalButton onClick={send}>Send</BrutalButton>
          </div>
        </BrutalCard>
      </main>
    </div>
  );
};

export default ConversePage;
