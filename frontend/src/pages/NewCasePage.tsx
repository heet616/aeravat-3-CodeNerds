import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import BrutalCard from "@/components/BrutalCard";
import { Mic, MessageSquare, Square, Upload } from "lucide-react";
import { useDebateSimulation } from "@/context/DebateSimulationContext";

type InputMode = "manual" | "chat" | "voice";

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const API_BASE = "http://localhost:8082";

const NewCasePage = () => {
  const navigate = useNavigate();
<<<<<<< Updated upstream
  const { startSimulation } = useDebateSimulation();
=======
>>>>>>> Stashed changes
  const [inputMode, setInputMode] = useState<InputMode>("manual");
  const [symptoms, setSymptoms] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState([
    { from: "system", text: "Hello, Doctor. Describe the patient's chief complaint." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechApi =
    (window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    }).SpeechRecognition ||
    (window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    }).webkitSpeechRecognition;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (inputMode !== "voice" && isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript("");
    }
  }, [inputMode, isListening]);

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

  const submitCase = () => {
    const chatSummary = chatMessages
      .map((message) => `${message.from === "user" ? "User" : "System"}: ${message.text}`)
      .join("\n");

    startSimulation({
      mode: inputMode,
      notes:
        inputMode === "chat"
          ? chatSummary
          : symptoms.trim() || "New case submitted from the frontend intake flow.",
      transcript: inputMode === "voice" ? symptoms.trim() : "",
      files,
    });

    navigate("/arena");
  };

  const startListening = () => {
    if (!speechApi) {
      setVoiceError("Voice-to-text is not supported in this browser.");
      return;
    }

    if (!recognitionRef.current) {
      const recognition = new speechApi();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-IN";

      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const transcript = event.results[i][0]?.transcript ?? "";
          if (event.results[i].isFinal) {
            finalText += transcript;
          } else {
            interimText += transcript;
          }
        }

        if (finalText.trim()) {
          setSymptoms((prev) => {
            const trimmedPrev = prev.trim();
            const separator = trimmedPrev.length > 0 ? " " : "";
            return `${trimmedPrev}${separator}${finalText.trim()}`;
          });
        }

        setInterimTranscript(interimText);
      };

      recognition.onerror = (event) => {
        setVoiceError(`Voice recognition error: ${event.error ?? "unknown error"}`);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript("");
      };

      recognitionRef.current = recognition;
    }

    setVoiceError("");
    recognitionRef.current.lang = "en-IN";
    recognitionRef.current.start();
    setIsListening(true);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setInterimTranscript("");
  };

  const buildClinicalText = () => {
    const noteSection = symptoms.trim();
    const fileSection = files.length > 0 ? `Uploaded report files: ${files.join(", ")}` : "";
    const chatSection =
      inputMode === "chat"
        ? chatMessages
            .filter((m) => m.from === "user")
            .map((m) => m.text.trim())
            .filter((text) => text.length > 0)
            .join("\n")
        : "";

    return [noteSection, chatSection, fileSection].filter((section) => section.length > 0).join("\n\n").trim();
  };

  const handleSubmitCase = async () => {
    if (isSubmitting) {
      return;
    }

    const clinicalText = buildClinicalText();
    if (!clinicalText) {
      setSubmitError("Please provide clinical notes, chat details, or uploaded report context before submitting.");
      return;
    }

    const patientId = `P-${Date.now()}`;

    try {
      setIsSubmitting(true);
      setSubmitError("");

      const response = await fetch(`${API_BASE}/api/v1/diagnose/text`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId: patientId,
          clinicalText: clinicalText,
        }),
      });

      if (!response.ok) {
        let message = "Failed to submit case.";
        try {
          const errorPayload = await response.json();
          if (typeof errorPayload?.error === "string") {
            message = errorPayload.error;
          }
        } catch {
          // Ignore non-JSON error payloads.
        }
        throw new Error(message);
      }

      navigate("/arena");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not connect to backend service.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-6 mt-5">New Case</h1>

        <div className="flex gap-2 mb-6 flex-wrap">
          <BrutalButton variant={inputMode === "manual" ? "primary" : "outline"} size="sm" onClick={() => setInputMode("manual")}>
            <Upload className="w-4 h-4 mr-1 inline" /> Manual Input
          </BrutalButton>
          <BrutalButton variant={inputMode === "chat" ? "primary" : "outline"} size="sm" onClick={() => setInputMode("chat")}>
            <MessageSquare className="w-4 h-4 mr-1 inline" /> Guided Chat
          </BrutalButton>
          <BrutalButton variant={inputMode === "voice" ? "primary" : "outline"} size="sm" onClick={() => setInputMode("voice")}>
            <Mic className="w-4 h-4 mr-1 inline" /> Voice to Text
          </BrutalButton>
        </div>

        {inputMode === "manual" && (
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

<<<<<<< Updated upstream
            <BrutalButton size="lg" className="w-full" onClick={submitCase}>Submit Case for Deliberation</BrutalButton>
=======
            {submitError && <div className="text-sm font-body text-destructive">{submitError}</div>}

            <BrutalButton size="lg" className="w-full" onClick={handleSubmitCase} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Case for Deliberation"}
            </BrutalButton>
>>>>>>> Stashed changes
          </div>
        )}

        {inputMode === "chat" && (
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
<<<<<<< Updated upstream
            <BrutalButton size="lg" className="w-full mt-4" onClick={submitCase}>
              Submit Case for Deliberation
=======
            {submitError && <div className="text-sm font-body text-destructive mt-3">{submitError}</div>}
            <BrutalButton size="lg" className="w-full mt-3" onClick={handleSubmitCase} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Case for Deliberation"}
>>>>>>> Stashed changes
            </BrutalButton>
          </BrutalCard>
        )}

        {inputMode === "voice" && (
          <div className="space-y-6">
            <BrutalCard className="bg-muted">
              <h3 className="font-heading text-lg mb-3">Voice Intake</h3>
              <p className="text-sm font-body mb-4 text-muted-foreground">
                Start recording and speak naturally in English or Hindi. Your words will be transcribed into notes below.
              </p>
              <div className="flex gap-2 mb-4 flex-wrap">
                <BrutalButton onClick={startListening} disabled={isListening}>
                  <Mic className="w-4 h-4 mr-1" /> Start Listening
                </BrutalButton>
                <BrutalButton variant="outline" onClick={stopListening} disabled={!isListening}>
                  <Square className="w-4 h-4 mr-1" /> Stop
                </BrutalButton>
              </div>
              <div className="mb-2 text-sm font-body">
                Status: {isListening ? "Listening..." : "Idle"} 
              </div>
              {voiceError && (
                <div className="mb-3 text-sm font-body text-destructive">{voiceError}</div>
              )}
              {interimTranscript && (
                <div className="mb-3 text-sm font-body italic text-muted-foreground">
                  Live: {interimTranscript}
                </div>
              )}
              <textarea
                className="w-full border-2 border-cortex-black bg-background text-foreground px-4 py-3 font-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary min-h-[180px] resize-y"
                placeholder="Voice transcript will appear here..."
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </BrutalCard>

<<<<<<< Updated upstream
            <BrutalButton size="lg" className="w-full" onClick={submitCase}>Submit Case for Deliberation</BrutalButton>
=======
            {submitError && <div className="text-sm font-body text-destructive">{submitError}</div>}

            <BrutalButton size="lg" className="w-full" onClick={handleSubmitCase} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Case for Deliberation"}
            </BrutalButton>
>>>>>>> Stashed changes
          </div>
        )}
      </main>
    </div>
  );
};

export default NewCasePage;
