import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import BrutalCard from "@/components/BrutalCard";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="block text-center font-heading font-bold text-3xl text-primary mb-8">CORTEX-X</Link>
        <BrutalCard className="bg-muted">
          <h2 className="text-2xl font-heading mb-6">Login</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-body mb-1">Email</label>
              <BrutalInput type="email" placeholder="doctor@hospital.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-body mb-1">Password</label>
              <BrutalInput type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <BrutalButton type="submit" className="w-full">Login</BrutalButton>
          </form>
          <p className="text-sm font-body text-muted-foreground mt-4 text-center">
            Don't have an account? <Link to="/signup" className="text-primary font-bold hover:underline">Sign Up</Link>
          </p>
        </BrutalCard>
      </div>
    </div>
  );
};

export default LoginPage;
