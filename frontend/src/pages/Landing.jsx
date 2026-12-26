import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3, Camera, Gauge, Map, Rocket, ScanLine, ShieldAlert, Siren, Wallet, Wifi, WifiOff, Zap, Route as RouteIcon,
} from "lucide-react";
import { useAuth } from "../AuthContext";
import { errorText, homeFor } from "../api";
import useCityFeed from "../hooks/useCityFeed";
import useCountUp from "../hooks/useCountUp";
import { Term, Tip } from "../components/Glossary";
import { TERMS } from "../glossary";

function Metric({ label, value, tip, suffix = "" }) {
  const shown = useCountUp(value, 500);
  return (
    <div className="glass glow-cyan p-4 text-center">
      <div className="text-3xl font-extrabold tabular-nums text-white">
        {Math.round(shown).toLocaleString("en-IN")}
        {suffix}
      </div>
      <div className="mt-1 flex items-center justify-center text-xs uppercase tracking-wide text-slate-400">
        {label}
        {tip && <Tip k={tip} />}
      </div>
    </div>
  );
}

const STEPS = [
  {
    icon: Camera,
    title: "1. Cameras read plates",
    body: "Cameras at six OMR junctions read every number plate that drives past. This is called ANPR.",
    visual: (
      <div className="relative mx-auto w-64 overflow-hidden rounded-xl bg-slate-800 p-6">
        <div className="plate mx-auto">TN 01 AB 1234</div>
        <div className="absolute inset-x-0 h-0.5 animate-scan bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
        <div className="mt-3 text-center text-xs text-emerald-300">Plate read with 96% confidence</div>
      </div>
    ),
  },
  {
    icon: RouteIcon,
    title: "2. Trace the path and the speed",
    body: "When the same plate shows up at the next junction, we know its route and can work out its speed.",
    visual: (
      <div className="mx-auto w-72 rounded-xl bg-slate-800 p-5 text-center">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="rounded-full border border-cyan-400 px-2 py-1">Navalur</span>
          <span className="h-0.5 flex-1 bg-gradient-to-r from-cyan-400 to-amber-400" />
          <span className="rounded-full border border-amber-400 px-2 py-1">Siruseri</span>
        </div>
        <div className="mt-3 font-mono text-xs text-amber-300">2.6 km in 104 s = 90 km/h</div>
        <div className="text-xs text-slate-400">Speed limit here is 60 km/h</div>
      </div>
    ),
  },
  {
    icon: Wallet,
    title: "3. Fine is auto-debited",
    body: "The fine is taken from the owner's FASTag wallet instantly, and a digital receipt is created.",
    visual: (
      <div className="mx-auto w-72 rounded-xl bg-slate-800 p-5 text-center">
        <div className="text-xs text-slate-400">FASTag wallet</div>
        <div className="text-xl font-bold text-white">₹5,000 to ₹3,000</div>
        <div className="mt-2 inline-block rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
          PAID • AUTO-DEBITED
        </div>
        <div className="mt-2 text-xs text-slate-400">Fine: ₹2,000</div>
      </div>
    ),
  },
];

const FEATURES = [
  { icon: Map, title: "Live City Command Map", text: "Watch vehicles move on a real OpenStreetMap of OMR, with colour-coded traffic.", tip: "congestion" },
  { icon: ScanLine, title: "AI Plate Scanner", text: "Upload a car photo and the AI finds and reads the number plate for you.", tip: "ocr" },
  { icon: Zap, title: "Automatic e-Challans", text: "Over the limit? The fine is created in seconds with no paperwork.", tip: "echallan" },
  { icon: Siren, title: "Stolen Vehicle Alerts", text: "Police mark a stolen car and every camera starts looking for it.", tip: "bolo" },
  { icon: BarChart3, title: "City Traffic Insights", text: "See which junctions and which hours are the busiest.", tip: "peak" },
  { icon: Wallet, title: "Owner FASTag Wallet", text: "Owners top up funds and see every fine taken from their wallet.", tip: "autodebit" },
];

export default function Landing() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState("");
  const [metrics, setMetrics] = useState({ reads: 18420, fines: 127, bolo: 2, speed: 46 });

  useEffect(() => {
    const timer = setInterval(() => {
      setMetrics((m) => ({
        ...m,
        reads: m.reads + 1 + Math.floor(Math.random() * 5),
        speed: 40 + Math.floor(Math.random() * 14),
      }));
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 5000);
    return () => clearInterval(timer);
  }, []);

  const connected = useCityFeed((ev) => {
    if (ev.type === "sighting") setMetrics((m) => ({ ...m, reads: m.reads + 1 }));
    if (ev.type === "challan") setMetrics((m) => ({ ...m, fines: m.fines + 1 }));
    if (ev.type === "bolo") setMetrics((m) => ({ ...m, bolo: m.bolo + 1 }));
  });

  async function launchDemo() {
    setError("");
    if (user) {
      navigate(homeFor(user.role));
      return;
    }
    setLaunching(true);
    try {
      const loggedIn = await login("police", "pulsegrid123");
      navigate(homeFor(loggedIn.role));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLaunching(false);
    }
  }

  const active = STEPS[step];

  return (
    <div className="space-y-16">
      <section className="relative pt-8 text-center animate-fade-up">
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-xs font-semibold text-cyan-300">
          {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
          {connected ? "LIVE FEED CONNECTED" : "Demo numbers (start the backend for the live feed)"}
        </div>
        <h1 className="mx-auto max-w-4xl text-4xl font-extrabold leading-tight text-white md:text-6xl">
          Every plate. Every junction. <span className="gradient-text">Every fine, automatic.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
          PulseGrid AI uses cameras that read number plates (<Term k="anpr">ANPR</Term>) to follow vehicles across Chennai's OMR,
          catch speeding, raise stolen-car alerts, and deduct fines from the owner's <Term k="fastag">FASTag</Term> wallet.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button className="btn-primary px-6 py-3 text-base" onClick={launchDemo} disabled={launching}>
            <Rocket size={18} /> {launching ? "Starting the demo" : "Launch Live Command Demo"}
          </button>
          <button className="btn-ghost px-6 py-3 text-base" onClick={() => navigate("/login")}>
            Choose a role
          </button>
        </div>
        {error && <div className="mx-auto mt-4 max-w-xl rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}

        <div className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-4 md:grid-cols-4">
          <Metric label="Plates read today" value={metrics.reads} tip="anpr" />
          <Metric label="Avg speed" value={metrics.speed} suffix=" km/h" tip="limit" />
          <Metric label="Fines issued" value={metrics.fines} tip="echallan" />
          <Metric label="Stolen-car alerts" value={metrics.bolo} tip="bolo" />
        </div>
        <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-72 -translate-x-1/2 animate-float rounded-full bg-gradient-to-br from-cyan-400/30 to-emerald-400/20 blur-3xl" />
      </section>

      <section>
        <h2 className="text-center text-3xl font-extrabold text-white">How PulseGrid AI works</h2>
        <p className="mt-2 text-center text-slate-400">Three simple steps. Click a step to see it in action.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <button
                key={s.title}
                onClick={() => setStep(i)}
                className={`glass p-5 text-left hover:-translate-y-1 ${i === step ? "glow-cyan border-cyan-400/50" : ""}`}
              >
                <Icon className={i === step ? "text-cyan-300" : "text-slate-400"} size={26} />
                <div className="mt-3 text-lg font-bold text-white">{s.title}</div>
                <div className="mt-1 text-sm text-slate-400">{s.body}</div>
              </button>
            );
          })}
        </div>
        <div key={step} className="glass mt-4 animate-fade-up p-8">
          <div className="mb-4 text-center text-sm font-semibold text-cyan-300">{active.title}</div>
          {active.visual}
        </div>
      </section>

      <section>
        <h2 className="text-center text-3xl font-extrabold text-white">Everything in one city dashboard</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass p-5 hover:-translate-y-1 hover:glow-emerald">
                <div className="mb-3 inline-flex rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-2.5">
                  <Icon className="text-emerald-300" size={22} />
                </div>
                <div className="flex items-center text-lg font-bold text-white">
                  {f.title}
                  <Tip k={f.tip} />
                </div>
                <p className="mt-1 text-sm text-slate-400">{f.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="glass glow-amber p-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <Gauge className="text-amber-300" /> Four words, explained simply
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {["anpr", "trajectory", "bolo", "autodebit"].map((key) => (
            <div key={key} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
              <div className="font-bold text-amber-200">{TERMS[key].title}</div>
              <div className="mt-1 text-sm text-slate-300">{TERMS[key].plain}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="pb-6 text-center">
        <ShieldAlert className="mx-auto mb-3 text-cyan-300" size={32} />
        <h2 className="text-2xl font-extrabold text-white">Ready to see it live?</h2>
        <button className="btn-primary mt-5 px-6 py-3 text-base" onClick={launchDemo} disabled={launching}>
          <Rocket size={18} /> Launch Live Command Demo
        </button>
      </section>
    </div>
  );
}
