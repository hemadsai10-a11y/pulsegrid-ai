import { useEffect, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Activity, BarChart3, IndianRupee, Lightbulb, Receipt, Wallet } from "lucide-react";
import api, { errorText } from "../api";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import { Tip } from "../components/Glossary";

const PIE_COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#a78bfa"];
const TOOLTIP_STYLE = {
  background: "#0f172a",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: 12,
  color: "#e2e8f0",
};

function ChartCard({ title, tip, children, className = "" }) {
  return (
    <div className={`glass p-5 ${className}`}>
      <div className="mb-3 flex items-center font-bold text-white">
        {title}
        {tip && <Tip k={tip} />}
      </div>
      <div className="h-64">{children}</div>
    </div>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get("/analytics/summary/");
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(errorText(err));
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (error) return <div className="rounded-xl border border-rose-400/40 bg-rose-400/10 p-4 text-rose-200">{error}</div>;
  if (!data) return <div className="p-10 text-center text-slate-400">Loading city analytics</div>;

  const t = data.totals;
  const peak = data.hourly.reduce((best, h) => (h.count > best.count ? h : best), data.hourly[0]);
  const busiest = data.by_junction.reduce((best, j) => (j.count > best.count ? j : best), data.by_junction[0] || { name: "none", count: 0 });
  const totalReads = data.by_junction.reduce((sum, j) => sum + j.count, 0);
  const share = busiest && totalReads ? Math.round((busiest.count / totalReads) * 100) : 0;
  const worstViolations = data.violations_by_junction.reduce(
    (best, j) => (j.count > best.count ? j : best),
    data.violations_by_junction[0] || { name: "none", count: 0 }
  );

  return (
    <div>
      <PageHeader
        icon={BarChart3}
        accent="violet"
        title="Urban Traffic Analytics and Peak-Hour Insights"
        summary="Charts that show where traffic is heaviest, when the rush hours happen, what kinds of vehicles use the road, and how much money speeding fines have brought in. Planners use this to decide where to improve roads."
        steps={[
          "The four cards at the top give the big numbers: plate reads, money collected, money still pending and total fines.",
          "Traffic by Junction shows which camera sees the most vehicles. Taller bars mean busier junctions.",
          "The rush-hour chart shows traffic by hour of the day. The peaks are the morning and evening rush.",
          "The donut shows the mix of cars, bikes, trucks and buses. Numbers refresh by themselves every 15 seconds.",
        ]}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Plate reads" value={t.sightings} icon={Activity} accent="cyan" tip="anpr" note={`${t.vehicles} registered vehicles`} />
        <StatCard label="Fine revenue collected" value={t.revenue_collected} prefix="₹" icon={IndianRupee} accent="emerald" tip="autodebit" note={`${t.challans_paid} fines paid`} />
        <StatCard label="Revenue pending" value={t.revenue_pending} prefix="₹" icon={Wallet} accent="amber" tip="flagged" note={`${t.challans_flagged} fines flagged`} />
        <StatCard label="Challans issued" value={t.challans} icon={Receipt} accent="violet" tip="echallan" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="Traffic by Junction" tip="junction" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.by_junction}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
              <Bar dataKey="count" name="Vehicles read" fill="#22d3ee" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Vehicle Types">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data.vehicle_types} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                {data.vehicle_types.map((entry, i) => (
                  <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="none" />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Peak Rush-Hour Trends" tip="peak" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.hourly}>
              <defs>
                <linearGradient id="rush" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.7} />
                  <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} interval={2} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Area type="monotone" dataKey="count" name="Vehicles" stroke="#a78bfa" strokeWidth={2} fill="url(#rush)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Speeding Fines by Junction" tip="echallan">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.violations_by_junction} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
              <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={90} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
              <Bar dataKey="count" name="Fines" fill="#fbbf24" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="glass glow-violet p-5 lg:col-span-3">
          <div className="mb-3 flex items-center font-bold text-white">
            <Lightbulb className="mr-2 text-amber-300" size={18} /> What this means, in plain English
          </div>
          <ul className="grid gap-3 text-sm text-slate-300 md:grid-cols-3">
            <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
              The busiest hour is <b className="text-violet-300">{peak.hour}</b>, with {peak.count.toLocaleString("en-IN")} vehicle reads.
              Planning signal timings around this hour will help most.
            </li>
            <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
              <b className="text-cyan-300">{busiest.name}</b> sees the most traffic: about {share}% of all plate reads.
            </li>
            <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
              {worstViolations.count > 0 ? (
                <>
                  Most speeding fines happen at <b className="text-amber-300">{worstViolations.name}</b> ({worstViolations.count} fines). A speed
                  camera or a warning sign there may help.
                </>
              ) : (
                <>No speeding fines yet. Run the simulator to see violations appear.</>
              )}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}