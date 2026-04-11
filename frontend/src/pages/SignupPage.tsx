import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import BrutalCard from "@/components/BrutalCard";
import { setAuthenticated } from "@/lib/auth";

const SignupPage = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    try {
      const response = await fetch('http://localhost:8080/api/signUp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: name,
          password: password,
          email: email
        })
      });

      if (response.ok) {
        setError("");
        const token = response.headers.get("Authorization");
        setAuthenticated(token);
        navigate("/dashboard");
      } else {
        const data = await response.json();
        setError(data.message || "Sign up failed");
      }
    } catch (err) {
      setError("Unable to connect to server");
    }
  };

  return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <Link to="/" className="block text-center font-heading font-bold text-3xl text-primary mb-8">CORTEX-X</Link>
          <BrutalCard className="bg-muted">
            <h2 className="text-2xl font-heading mb-6">Sign Up</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-body mb-1">Full Name</label>
                <BrutalInput placeholder="Dr. Jane Smith" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm font-body mb-1">Email</label>
                <BrutalInput type="email" placeholder="doctor@hospital.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm font-body mb-1">Password</label>
                <BrutalInput type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm font-body mb-1">Confirm Password</label>
                <BrutalInput type="password" placeholder="••••••••" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
              {error && <p className="text-sm text-destructive font-body border-2 border-destructive bg-destructive/10 px-3 py-2">{error}</p>}
              <BrutalButton type="submit" className="w-full">Create Account</BrutalButton>
            </form>
            <p className="text-sm font-body text-muted-foreground mt-4 text-center">
              Already have an account? <Link to="/login" className="text-primary font-bold hover:underline">Login</Link>
            </p>
          </BrutalCard>
        </div>
      </div>
  );
};

export default SignupPage;