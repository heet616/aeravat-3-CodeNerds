import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrutalButton from "@/components/BrutalButton";
import BrutalInput from "@/components/BrutalInput";
import BrutalCard from "@/components/BrutalCard";

const LoginPage = () => {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const navigate = useNavigate();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError("");

		try {
			const response = await fetch('http://localhost:8080/api/login', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					username: username,
					password: password
				})
			});

			if (response.ok) {
				const data = await response.json();
				// Assuming the backend returns a token in the Authorization header or response body
				// Adjust this logic based on your specific backend JWT implementation
				const token = response.headers.get("Authorization");
				if (token) {
					localStorage.setItem("token", token);
				}
				navigate("/dashboard");
			} else {
				setError("Invalid username or password");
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
					<h2 className="text-2xl font-heading mb-6">Login</h2>
					<form onSubmit={handleSubmit} className="space-y-4">
						<div>
							<label className="block text-sm font-body mb-1">Username</label>
							<BrutalInput type="text" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
						</div>
						<div>
							<label className="block text-sm font-body mb-1">Password</label>
							<BrutalInput type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
						</div>
						{error && <p className="text-sm text-destructive font-body border-2 border-destructive bg-destructive/10 px-3 py-2">{error}</p>}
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