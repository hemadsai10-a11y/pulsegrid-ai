import useCountUp from "../hooks/useCountUp";
import { ACCENT } from "./accents";
import { Tip } from "./Glossary";

export default function StatCard({ label, value, prefix = "", suffix = "", decimals = 0, icon: Icon, accent = "cyan", tip, note }) {
  const shown = useCountUp(value);
  const a = ACCENT[accent];

  return (
    <div className={`glass p-5 hover:-translate-y-1 ${a.glow}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
          {tip && <Tip k={tip} />}
        </div>
        {Icon && <Icon size={18} className={a.text} />}
      </div>
      <div className="mt-2 text-3xl font-extrabold tabular-nums text-white">
        {prefix}
        {shown.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
        {suffix}
      </div>
      {note && <div className="mt-1 text-xs text-slate-400">{note}</div>}
    </div>
  );
}
