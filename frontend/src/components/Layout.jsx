import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, BookOpen, LogOut, Map, Radar, Receipt, ScanLine, Wallet } from "lucide-react";
import { useAuth } from "../AuthContext";
import { useGlossary } from "./Glossary";
import { homeFor } from "../api";

const LINKS = [
  { to: "/command", label: "Live Command", icon: Map, roles: ["police", "planner"] },
  { to: "/scanner", label: "AI Scanner", icon: ScanLine, roles: ["police"] },
  { to: "/violations", label: "e-Challans", icon: Receipt, roles: ["police", "planner", "owner"] },
  { to: "/analytics", label: "Analytics", icon: BarChart3, roles: ["police", "planner"] },
  { to: "/owner", label: "My Wallet", icon: Wallet, roles: ["owner"] },
];

const ROLE_NAMES = {
  police: "Traffic Police Command",
  planner: "City Urban Planner",
  owner: "Vehicle Owner",
};

export default function Layout() {
  const { user, logout } = useAuth();
  const { openGlossary } = useGlossary();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  const visibleLinks = user ? LINKS.filter((link) => link.roles.includes(user.role)) : [];

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-white">
            <span className="rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 p-1.5 text-slate-950">
              <Radar size={20} />
            </span>
            Pulse<span className="gradient-text">Grid</span> AI
          </Link>

          <nav className="flex flex-1 items-center justify-center gap-1 overflow-x-auto">
            {visibleLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-white/10 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-white"}`
                }
              >
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button className="btn-ghost px-3 py-2" onClick={() => openGlossary()}>
              <BookOpen size={16} /> <span className="hidden sm:inline">Glossary</span>
            </button>
            {user ? (
              <>
                <div className="hidden text-right text-xs leading-tight md:block">
                  <div className="font-semibold text-white">{user.first_name || user.username}</div>
                  <div className="text-slate-400">{ROLE_NAMES[user.role]}</div>
                </div>
                <button className="btn-ghost px-3 py-2" onClick={() => navigate(homeFor(user.role))} title="Home">
                  <Map size={16} />
                </button>
                <button className="btn-ghost px-3 py-2" onClick={handleLogout} title="Log out">
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <Link to="/login" className="btn-primary">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500">
        PulseGrid AI - Smart City ANPR Trajectory Tracking, Urban Analytics and Automated FASTag e-Challan Platform.
        Demo project running locally in VS Code.
      </footer>
    </div>
  );
}
