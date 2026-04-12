import { type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DebateSimulationProvider } from "@/context/DebateSimulationContext";
import { isAuthenticated } from "@/lib/auth";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import DashboardPage from "./pages/DashboardPage";
import NewCasePage from "./pages/NewCasePage";
import ArenaPage from "./pages/ArenaPage";
import SimulationPage from "./pages/SimulationPage";
import MemoryPage from "./pages/MemoryPage";
import ScribePage from "./pages/ScribePage";
import ConversePage from "./pages/ConversePage";
import ProfilePage from "./pages/ProfilePage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <DebateSimulationProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/new-case" element={<ProtectedRoute><NewCasePage /></ProtectedRoute>} />
            <Route path="/arena" element={<ProtectedRoute><ArenaPage /></ProtectedRoute>} />
            <Route path="/simulation" element={<ProtectedRoute><SimulationPage /></ProtectedRoute>} />
            <Route path="/memory" element={<ProtectedRoute><MemoryPage /></ProtectedRoute>} />
            <Route path="/scribe" element={<ProtectedRoute><ScribePage /></ProtectedRoute>} />
            <Route path="/converse" element={<ProtectedRoute><ConversePage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </DebateSimulationProvider>
  </QueryClientProvider>
);

export default App;
