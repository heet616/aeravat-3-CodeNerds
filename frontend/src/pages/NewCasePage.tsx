import { useState } from "react";
import Navbar from "@/components/Navbar";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import BrutalCard from "@/components/BrutalCard";
import { Upload, MessageSquare } from "lucide-react";

const NewCasePage = () => {
  const [symptoms, setSymptoms] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [chatMode, setChatMode] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { from: "system", text: "Hello, Doctor. Describe the patient's chief complaint." },
  ]);
  const [chatInput, setChatInput] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files).map((f) => f.name));
    }
  };

  const sendChat = () => {
    if (!chatInput.trim()) return;
    setChatMessages((prev) => [
      ...prev,
      { from: "user", text: chatInput },
      { from: "system", text: "Got it. Any relevant medical history or medications?" },
    ]);
    setChatInput("");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-6 mt-5">New Case</h1>

        <div className="flex gap-2 mb-6">
          <BrutalButton variant={chatMode ? "outline" : "primary"} size="sm" onClick={() => setChatMode(false)}>
            <Upload className="w-4 h-4 mr-1 inline" /> Manual Input
          </BrutalButton>
          <BrutalButton variant={chatMode ? "primary" : "outline"} size="sm" onClick={() => setChatMode(true)}>
            <MessageSquare className="w-4 h-4 mr-1 inline" /> Guided Chat
          </BrutalButton>
        </div>

        {!chatMode ? (
          <div className="space-y-6">
            <BrutalCard className="bg-muted">
              <h3 className="font-heading text-lg mb-3">Upload Reports</h3>
              <label className="block border-2 border-dashed border-cortex-black p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                <span className="text-sm font-body text-muted-foreground">Click to upload ECG, lab reports, imaging</span>
                <input type="file" multiple className="hidden" onChange={handleFileChange} />
              </label>
              {files.length > 0 && (
                <div className="mt-3 space-y-1">
                  {files.map((f) => (
                    <div key={f} className="text-sm font-body px-3 py-1 bg-background border-2 border-cortex-black">{f}</div>
                  ))}
                </div>
              )}
            </BrutalCard>

            <BrutalCard className="bg-muted">
              <h3 className="font-heading text-lg mb-3">Symptoms & Notes</h3>
              <textarea
                className="w-full border-2 border-cortex-black bg-background text-foreground px-4 py-3 font-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary min-h-[150px] resize-y"
                placeholder="Describe symptoms, onset, duration, severity..."
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </BrutalCard>

            <BrutalButton size="lg" className="w-full">Submit Case for Deliberation</BrutalButton>
          </div>
        ) : (
          <BrutalCard className="bg-muted">
            <div className="h-80 overflow-y-auto space-y-3 mb-4">
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] px-4 py-2 border-2 border-cortex-black text-sm font-body ${
                    m.from === "user" ? "bg-primary text-primary-foreground" : "bg-background"
                  }`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <BrutalInput
                placeholder="Type your response..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendChat()}
              />
              <BrutalButton onClick={sendChat}>Send</BrutalButton>
            </div>
          </BrutalCard>
        )}
      </main>
    </div>
  );
};

export default NewCasePage;
