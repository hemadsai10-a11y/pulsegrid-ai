import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Receipt, Search } from "lucide-react";
import api, { errorText, fmtDateTime, rupees } from "../api";
import { useAuth } from "../AuthContext";
import useCityFeed from "../hooks/useCityFeed";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import ReceiptModal from "../components/ReceiptModal";
import { Tip } from "../components/Glossary";

export default function Violations() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/challans/?limit=300");
      setRows(data);
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useCityFeed((ev) => {
    if (ev.type === "challan") {
      clearTimeout(timer.current);
      timer.current = setTimeout(load, 400);
    }
  });

  async function payNow(id) {
    setMessage("");
    try {
      await api.post(`/challans/${id}/pay/`);
      setMessage("Payment successful. The fine was taken from the FASTag wallet.");
      load();
    } catch (err) {
      setMessage(errorText(err));
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "ALL" && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.plate_number.toLowerCase().includes(q) ||
        r.challan_no.toLowerCase().includes(q) ||
        r.owner_name.toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const collected = rows.filter((r) => r.status === "PAID").reduce((sum, r) => sum + Number(r.fine_amount), 0);
  const pending = rows.filter((r) => r.status === "FLAGGED").reduce((sum, r) => sum + Number(r.fine_amount), 0);
  const canPay = user.role === "owner" || user.role === "police";

  return (
    <div>
      <PageHeader
        icon={Receipt}
        accent="amber"
        title="e-Challan and FASTag Auto-Debit Ledger"
        summary="Every speeding fine in one list. When a car is too fast between two cameras, the fine is taken from the owner's digital wallet automatically. If that is not possible, the fine is flagged for manual payment."
        steps={[
          "Each row is one speeding fine. Use the tabs or the search box to find a vehicle.",
          "Click a row to open the details: the two cameras, the distance, the time taken and the speed maths.",
          "Green PAID • AUTO-DEBITED means the money was taken from the wallet. Amber FLAGGED means it could not be, for example the wallet balance was too low.",
          "Press Receipt to open a digital receipt that you can print. Flagged fines have a Pay now button once the wallet has funds.",
        ]}
      />

      {message && (
        <div className="mb-4 rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-3 text-sm text-cyan-100">{message}</div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total challans" value={rows.length} icon={Receipt} accent="cyan" tip="echallan" />
        <StatCard label="Collected" value={collected} prefix="₹" accent="emerald" tip="autodebit" />
        <StatCard label="Pending (flagged)" value={pending} prefix="₹" accent="amber" tip="flagged" />
        <StatCard label="Flagged count" value={rows.filter((r) => r.status === "FLAGGED").length} accent="rose" />
      </div>

      <div className="glass mb-4 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex gap-1">
          {[
            ["ALL", "All"],
            ["PAID", "Paid"],
            ["FLAGGED", "Flagged"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`btn px-4 py-2 ${filter === value ? "bg-white/10 text-cyan-300" : "text-slate-400"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-3 text-slate-500" />
          <input
            className="input pl-9"
            placeholder="Search plate, challan no or owner"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading && <div className="p-6 text-center text-slate-400">Loading challans</div>}
      {!loading && visible.length === 0 && (
        <div className="glass p-8 text-center text-slate-400">
          No challans match. Run the simulator or use the Scanner test button to create one.
        </div>
      )}

      <div className="space-y-3">
        {visible.map((r) => {
          const open = openId === r.id;
          return (
            <div key={r.id} className="glass overflow-hidden">
              <button
                onClick={() => setOpenId(open ? null : r.id)}
                className="grid w-full grid-cols-2 items-center gap-3 p-4 text-left md:grid-cols-6"
              >
                <div>
                  <span className="plate text-sm">{r.plate_number}</span>
                  <div className="mt-1 text-xs text-slate-500">{r.challan_no}</div>
                </div>
                <div className="hidden text-sm text-slate-300 md:block">
                  {r.from_camera_name} to {r.to_camera_name}
                </div>
                <div className="text-sm">
                  <b className="text-rose-300">{r.speed_kmph} km/h</b>
                  <span className="text-slate-500"> / {r.speed_limit}</span>
                </div>
                <div className="text-lg font-extrabold text-white">{rupees(r.fine_amount)}</div>
                <div className="col-span-2 md:col-span-1">
                  <StatusBadge challan={r} />
                </div>
                <div className="hidden justify-self-end text-slate-400 md:block">
                  {open ? <ChevronUp /> : <ChevronDown />}
                </div>
              </button>

              {open && (
                <div className="border-t border-white/10 bg-slate-950/50 p-4 text-sm">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Detail label="Owner" value={r.owner_name} />
                    <Detail label="Vehicle" value={`${r.make_model} (${r.vehicle_type})`} />
                    <Detail label="Issued" value={fmtDateTime(r.created_at)} />
                    <Detail label="Transaction ID" value={r.transaction_id || "Not paid yet"} />
                    <Detail label="Camera stretch" value={`${r.from_camera_name} to ${r.to_camera_name}`} />
                    <Detail label="Distance" value={`${r.distance_km} km`} />
                    <Detail label="Time taken" value={`${r.time_seconds} s`} />
                    <Detail label="Speed limit" value={`${r.speed_limit} km/h`} />
                  </div>
                  <div className="mt-3 flex items-center rounded-lg bg-slate-900 p-3 font-mono text-xs text-cyan-200">
                    Speed = Distance / Time = {r.distance_km} km / {r.time_seconds} s = {r.speed_kmph} km/h
                    <Tip k="speed" />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn-ghost" onClick={() => setReceipt(r)}>
                      <Receipt size={16} /> Receipt
                    </button>
                    {r.status === "FLAGGED" && canPay && (
                      <button className="btn-primary" onClick={() => payNow(r.id)}>
                        Pay now from wallet
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ReceiptModal challan={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="font-medium text-slate-200">{value}</div>
    </div>
  );
}
