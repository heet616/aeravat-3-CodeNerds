import { useState } from "react";
import Navbar from "@/components/Navbar";
import BrutalCard from "@/components/BrutalCard";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";

const ProfilePage = () => {
  const [profile, setProfile] = useState({
    name: "Dr. Priya Gupta",
    email: "priya.gupta@hospital.com",
    specialty: "Cardiology",
    age: "42",
    history: "Hypertension, managed with lisinopril 10mg",
    treatments: "Nonactive",
  });
  const [saved, setSaved] = useState(false);

  const update = (key: string, value: string) => {
    setProfile((p) => ({ ...p, [key]: value }));
    setSaved(false);
  };

  const save = () => {
    localStorage.setItem("cortex-profile", JSON.stringify(profile));
    setSaved(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar variant="app" />
      <main className="pt-14 max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-heading mb-6 mt-5">Profile</h1>
        <BrutalCard className="bg-muted">
          <div className="space-y-4">
            {[
              { key: "name", label: "Full Name" },
              { key: "email", label: "Email" },
              { key: "specialty", label: "Specialty" },
              { key: "age", label: "Age" },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-sm font-body mb-1">{f.label}</label>
                <BrutalInput
                  value={profile[f.key as keyof typeof profile]}
                  onChange={(e) => update(f.key, e.target.value)}
                />
              </div>
            ))}
            <div>
              <label className="block text-sm font-body mb-1">Medical History</label>
              <textarea
                className="w-full border-2 border-cortex-black bg-background text-foreground px-4 py-3 font-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary min-h-[80px] resize-y"
                value={profile.history}
                onChange={(e) => update("history", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-body mb-1">Active Treatments</label>
              <textarea
                className="w-full border-2 border-cortex-black bg-background text-foreground px-4 py-3 font-body placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary min-h-[80px] resize-y"
                value={profile.treatments}
                onChange={(e) => update("treatments", e.target.value)}
              />
            </div>
            <div className="flex items-center gap-3">
              <BrutalButton onClick={save}>Save Profile</BrutalButton>
              {saved && <span className="text-sm font-body text-cortex-sage">✓ Saved locally</span>}
            </div>
          </div>
        </BrutalCard>
      </main>
    </div>
  );
};

export default ProfilePage;
