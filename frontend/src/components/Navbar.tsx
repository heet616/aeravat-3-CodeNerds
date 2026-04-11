import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import BrutalButton from "./BrutalButton";
import { Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import { authEventName, clearAuthenticated, isAuthenticated } from "@/lib/auth";

interface NavbarProps {
  variant?: "landing" | "app";
}

const appLinks = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/new-case", label: "New Case" },
  { to: "/arena", label: "Arena" },
  { to: "/simulation", label: "Simulation" },
  { to: "/memory", label: "Memory" },
  { to: "/scribe", label: "Scribe" },
  { to: "/converse", label: "Converse" },
  { to: "/profile", label: "Profile" },
];


const Navbar = ({ variant = "landing" }: NavbarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const syncAuthState = () => setIsLoggedIn(isAuthenticated());
    syncAuthState();
    window.addEventListener("storage", syncAuthState);
    window.addEventListener(authEventName, syncAuthState);

    return () => {
      window.removeEventListener("storage", syncAuthState);
      window.removeEventListener(authEventName, syncAuthState);
    };
  }, []);

  const handleLogout = () => {
    clearAuthenticated();
    setIsLoggedIn(false);
    navigate("/login");
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b-2 border-cortex-black bg-background">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
        <Link to={variant === "app" ? "/dashboard" : "/"} className="font-heading font-bold text-xl text-primary">
          CORTEX-X
        </Link>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-1">
          {variant === "app" && isLoggedIn ? (
            <>
              {appLinks.map((l) => (
                l.label === "Profile" ? (
                  <div key={l.to} className="flex items-center gap-2">
                    <Link
                      to={l.to}
                      className={cn(
                        "px-3 py-1.5 text-sm font-body font-medium hover:bg-muted transition-colors",
                        location.pathname === l.to && "bg-primary text-primary-foreground"
                      )}
                    >
                      {l.label}
                    </Link>
                    <BrutalButton
                      variant="outline"
                      size="sm"
                      className="ml-1 border-cortex-black/80 bg-background/80 hover:bg-muted rounded-full transition-all duration-300 ease-out shadow-brutal-sm px-4 py-1.5"
                      onClick={handleLogout}
                    >
                      Logout
                    </BrutalButton>
                  </div>
                ) : (
                  <Link
                    key={l.to}
                    to={l.to}
                    className={cn(
                      "px-3 py-1.5 text-sm font-body font-medium hover:bg-muted transition-colors",
                      location.pathname === l.to && "bg-primary text-primary-foreground"
                    )}
                  >
                    {l.label}
                  </Link>
                )
              ))}
            </>
          ) : variant === "app" ? (
            <div className="flex gap-2">
              <Link to="/login"><BrutalButton variant="outline" size="sm">Login</BrutalButton></Link>
              <Link to="/signup"><BrutalButton size="sm">Sign Up</BrutalButton></Link>
            </div>
          ) : (
            <div className="flex gap-2">
              <Link to="/login"><BrutalButton variant="outline" size="sm">Login</BrutalButton></Link>
              <Link to="/signup"><BrutalButton size="sm">Sign Up</BrutalButton></Link>
            </div>
          )}
        </div>

        {/* Mobile toggle */}
        <button className="md:hidden p-2" onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden border-t-2 border-cortex-black bg-background px-4 py-3 flex flex-col gap-1">
          {variant === "app" && isLoggedIn
            ? appLinks.map((l) => (
                l.label === "Profile" ? (
                  <div key={l.to} className="flex items-center gap-2">
                    <Link
                      to={l.to}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "px-3 py-2 text-sm font-body hover:bg-muted",
                        location.pathname === l.to && "bg-primary text-primary-foreground"
                      )}
                    >
                      {l.label}
                    </Link>
                    <BrutalButton
                      variant="outline"
                      size="sm"
                      className="ml-1 border-cortex-black/80 bg-background/80 hover:bg-muted rounded-full transition-all duration-300 ease-out shadow-brutal-sm px-4 py-1.5"
                      onClick={() => { setOpen(false); handleLogout(); }}
                    >
                      Logout
                    </BrutalButton>
                  </div>
                ) : (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "px-3 py-2 text-sm font-body hover:bg-muted",
                      location.pathname === l.to && "bg-primary text-primary-foreground"
                    )}
                  >
                    {l.label}
                  </Link>
                )
              ))
            : variant === "app"
            ? (
              <>
                <Link to="/login" onClick={() => setOpen(false)}><BrutalButton variant="outline" size="sm" className="w-full">Login</BrutalButton></Link>
                <Link to="/signup" onClick={() => setOpen(false)}><BrutalButton size="sm" className="w-full mt-1">Sign Up</BrutalButton></Link>
              </>
            )
            : (
              <>
                <Link to="/login" onClick={() => setOpen(false)}><BrutalButton variant="outline" size="sm" className="w-full">Login</BrutalButton></Link>
                <Link to="/signup" onClick={() => setOpen(false)}><BrutalButton size="sm" className="w-full mt-1">Sign Up</BrutalButton></Link>
              </>
            )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
