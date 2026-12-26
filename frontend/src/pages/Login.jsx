import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3, Car, LogIn, Siren, UserPlus } from "lucide-react";
import { useAuth } from "../AuthContext";
import { errorText, homeFor } from "../api";
import { ACCENT } from "../components/accents";
import { Term } from "../components/Glossary";

const ROLES = [
  {
    username: "police",
    title: "Traffic Police Command",
    icon: Siren,
    accent: "cyan",
    plain: "Watch the live city map, scan plates, chase stolen vehicles and review every fine.",
  },
  {
    username: "planner",
    title: "City Urban Planner",
    icon: BarChart3,
    accent: "emerald",
    plain: "Study rush hours, busy junctions and fine revenue to plan better roads.",
  },
  {
    username: "owner",
    title: "Vehicle Owner",
    icon: Car,
    accent: "amber",
    plain: "See your cars, top up your FASTag wallet and check the fines taken from it.",
  },
];

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [creds, setCreds] = useState({ username: "", password: "" });
  const [form, setForm] = useState({
    username: "",
    password: "",
    full_name: "",
    phone: "",
    plate_number: "",
    vehicle_type: "car",
    make_model: "",
  });

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      const user = await action();
      navigate(homeFor(user.role));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function submitLogin(e) {
    e.preventDefault();
    run(() => login(creds.username.trim(), creds.password));
  }

  function submitRegister(e) {
    e.preventDefault();
    run(() => register({ ...form, username: form.username.trim() }));
  }

  function setField(name, value) {
    setForm({ ...form, [name]: value });
  }

  return (
    <div className="grid min-h-[75vh] gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Choose how you want to explore</h1>
          <p className="mt-2 text-slate-400">
            Each <Term k="roles">role</Term> sees different tools. Tap a card for an instant demo login (password{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-cyan-300">pulsegrid123</code>).
          </p>
        </div>
        {ROLES.map((role) => {
          const Icon = role.icon;
          const a = ACCENT[role.accent];
          return (
            <button
              key={role.username}
              disabled={busy}
              onClick={() => run(() => login(role.username, "pulsegrid123"))}
              className={`glass flex w-full items-start gap-4 p-5 text-left hover:-translate-y-1 ${a.glow}`}
            >
              <div className={`rounded-2xl border p-3 ${a.soft} ${a.border}`}>
                <Icon className={a.text} size={26} />
              </div>
              <div className="flex-1">
                <div className="text-lg font-bold text-white">{role.title}</div>
                <div className="mt-1 text-sm text-slate-400">{role.plain}</div>
                <div className={`mt-2 text-xs font-semibold ${a.text}`}>1-click demo login as "{role.username}"</div>
              </div>
            </button>
          );
        })}
      </section>

      <section className="glass glow-cyan self-start p-6">
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-900/70 p-1">
          <button
            onClick={() => { setTab("signin"); setError(""); }}
            className={`btn ${tab === "signin" ? "bg-white/10 text-cyan-300" : "text-slate-400"}`}
          >
            <LogIn size={16} /> Sign in
          </button>
          <button
            onClick={() => { setTab("register"); setError(""); }}
            className={`btn ${tab === "register" ? "bg-white/10 text-cyan-300" : "text-slate-400"}`}
          >
            <UserPlus size={16} /> New citizen
          </button>
        </div>

        {error && <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}

        {tab === "signin" ? (
          <form onSubmit={submitLogin} className="space-y-4">
            <div>
              <label className="label">Username</label>
              <input className="input" value={creds.username} onChange={(e) => setCreds({ ...creds, username: e.target.value })} placeholder="police, planner or owner" required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" value={creds.password} onChange={(e) => setCreds({ ...creds, password: e.target.value })} placeholder="pulsegrid123" required />
            </div>
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? "Signing in" : "Sign in"}
            </button>
          </form>
        ) : (
          <form onSubmit={submitRegister} className="space-y-3">
            <p className="text-sm text-slate-400">
              Register your vehicle plate and get a <Term k="fastag">FASTag</Term> <Term k="wallet">wallet</Term> with ₹500 welcome credit.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Full name</label>
                <input className="input" value={form.full_name} onChange={(e) => setField("full_name", e.target.value)} required />
              </div>
              <div>
                <label className="label">Phone (optional)</label>
                <input className="input" value={form.phone} onChange={(e) => setField("phone", e.target.value)} />
              </div>
              <div>
                <label className="label">Choose a username</label>
                <input className="input" value={form.username} onChange={(e) => setField("username", e.target.value)} required />
              </div>
              <div>
                <label className="label">Password (6+ characters)</label>
                <input className="input" type="password" minLength={6} value={form.password} onChange={(e) => setField("password", e.target.value)} required />
              </div>
              <div>
                <label className="label">Number plate</label>
                <input className="input uppercase" placeholder="TN-09-XY-4455" value={form.plate_number} onChange={(e) => setField("plate_number", e.target.value)} required />
              </div>
              <div>
                <label className="label">Vehicle type</label>
                <select className="input" value={form.vehicle_type} onChange={(e) => setField("vehicle_type", e.target.value)}>
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                  <option value="truck">Truck</option>
                  <option value="bus">Bus</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Make and model (optional)</label>
              <input className="input" placeholder="Hyundai i20" value={form.make_model} onChange={(e) => setField("make_model", e.target.value)} />
            </div>
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? "Creating account" : "Register and open my wallet"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
