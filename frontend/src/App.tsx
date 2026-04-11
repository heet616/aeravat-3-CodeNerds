import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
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

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/new-case" element={<NewCasePage />} />
          <Route path="/arena" element={<ArenaPage />} />
          <Route path="/simulation" element={<SimulationPage />} />
          <Route path="/memory" element={<MemoryPage />} />
          <Route path="/scribe" element={<ScribePage />} />
          <Route path="/converse" element={<ConversePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
