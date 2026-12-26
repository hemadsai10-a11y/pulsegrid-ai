import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Car, Cpu, Plus, Receipt, Wallet } from "lucide-react";
import api, { errorText, fmtDateTime, rupees } from "../api";
import useCityFeed from "../hooks/useCityFeed";
import useCountUp from "../hooks/useCountUp";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import ReceiptModal from "../components/ReceiptModal";
import { Term, Tip } from "../components/Glossary";

function FastagCard({ vehicle }) {
  const balance = useCountUp(vehicle.wallet_balance);
  return (
    <div className="relative overflow-hidden rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/30 via-slate-900 to-emerald-500/30 p-6 shadow-2xl transition duration-500 hover:-rotate-1 hover:scale-[1.02] glow-cyan">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 animate-float rounded-full bg-cyan-300/20 blur-2xl" />
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-200">FASTag</div>
          <div className="text-xs text-slate-300">Auto-Pay Wallet</div>
        </div>
        <Cpu className="text-amber-300" size={34} />
      </div>
      <div className="mt-8 text-xs uppercase text-slate-300">Wallet balance</div>
      <div className="text-5xl font-extrabold tabular-nums text-white">
        ₹{Math.round(balance).toLocaleString("en-IN")}
      </div>
      <div className="mt-6 flex items-end justify-between">
        <div>
          <span className="plate text-sm">{vehicle.plate_number}</span>
          <div className="mt-2 font-mono text-xs text-slate-300">{vehicle.fastag_id}</div>
        </div>
        <div
          className={`rounded-full border px-3 py-1 text-xs font-bold ${vehicle.auto_debit_enabled ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300" : "border-amber-400/50 bg-amber-400/15 text-amber-300"}`}
        >
          AUTO-PAY {vehicle.auto_debit_enabled ? "ACTIVE" : "OFF"}
        </div>
      </div>
    </div>
  );
}

export default function Owner() {
  const [vehicles, setVehicles] = useState([]);
  const [challans, setChallans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);
  const plates = useRef([]);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/wallet/");
      setVehicles(data.vehicles);
      setChallans(data.challans);
      plates.current = data.vehicles.map((v) => v.plate_number);
      setSelectedId((current) => current || (data.vehicles[0] ? data.vehicles[0].id : null));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useCityFeed((ev) => {
    if (ev.type === "challan" && plates.current.includes(ev.plate)) {
      clearTimeout(timer.current);
      timer.current = setTimeout(load, 400);
    }
  });

  const vehicle = vehicles.find((v) => v.id === selectedId);
  const history = vehicle ? challans.filter((c) => c.plate_number === vehicle.plate_number) : [];
  const totalDebited = history.filter((c) => c.status === "PAID").reduce((sum, c) => sum + Number(c.fine_amount), 0);

  async function topUp() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await api.post(`/wallet/${vehicle.id}/topup/`, { amount: 1000 });
      setMessage("₹1,000 added to your FASTag wallet.");
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleAutoDebit() {
    setError("");
    try {
      await api.post(`/wallet/${vehicle.id}/toggle-autodebit/`, { enabled: !vehicle.auto_debit_enabled });
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function payFlagged(id) {
    setMessage("");
    setError("");
    try {
      await api.post(`/challans/${id}/pay/`);
      setMessage("Fine paid from your wallet.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  }

  if (loading) return <div className="p-10 text-center text-slate-400">Loading your wallet</div>;

  return (
    <div>
      <PageHeader
        icon={Wallet}
        accent="amber"
        title="My Vehicles and FASTag Wallet"
        summary="Your cars, the prepaid wallet linked to each one, and every speeding fine that was taken from it. Keep some money in the wallet so fines can be paid automatically."
        steps={[
          "Pick one of your vehicles. The card shows its wallet balance and FASTag number.",
          "Press + Add ₹1,000 Funds to top up instantly.",
          "The Auto-Debit switch decides whether fines are taken from the wallet automatically. If it is off, fines wait for you to pay them.",
          "The list below shows every fine for this vehicle. Open a receipt or pay a flagged fine with one click.",
        ]}
      />

      {error && <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}
      {message && <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-3 text-sm text-emerald-200">{message}</div>}

      {vehicles.length === 0 && <div className="glass p-8 text-center text-slate-400">No vehicles are linked to this account.</div>}

      {vehicle && (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {vehicles.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedId(v.id)}
                className={`btn border ${v.id === selectedId ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-200" : "border-white/10 bg-white/5 text-slate-300"}`}
              >
                <Car size={16} /> {v.plate_number}
              </button>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-2">
              <FastagCard vehicle={vehicle} />

              {vehicle.wallet_balance < 2000 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  Your balance is low. A single fine can be up to ₹4,000, so a big fine may be flagged instead of paid.
                </div>
              )}

              <button className="btn-primary w-full py-3 text-base" disabled={busy} onClick={topUp}>
                <Plus size={18} /> Add ₹1,000 Funds
              </button>

              <div className="glass flex items-center justify-between p-4">
                <div>
                  <div className="flex items-center font-semibold text-white">
                    <Term k="autodebit">Auto-Debit</Term>
                  </div>
                  <div className="text-xs text-slate-400">
                    {vehicle.auto_debit_enabled ? "Fines are paid from the wallet automatically." : "Fines will wait for you to pay them."}
                  </div>
                </div>
                <button
                  role="switch"
                  aria-checked={vehicle.auto_debit_enabled}
                  onClick={toggleAutoDebit}
                  className={`relative h-7 w-14 rounded-full transition ${vehicle.auto_debit_enabled ? "bg-emerald-400" : "bg-slate-600"}`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${vehicle.auto_debit_enabled ? "left-8" : "left-1"}`}
                  />
                </button>
              </div>

              <div className="glass p-4 text-sm text-slate-300">
                <div className="font-semibold text-white">{vehicle.make_model}</div>
                <div className="text-slate-400">
                  {vehicle.vehicle_type} | {vehicle.color} | owner {vehicle.owner_name}
                </div>
                <div className="mt-2">
                  Total auto-debited for this vehicle: <b className="text-amber-300">{rupees(totalDebited)}</b>
                </div>
              </div>
            </div>

            <div className="glass p-5 lg:col-span-3">
              <div className="mb-4 flex items-center text-lg font-bold text-white">
                <Receipt className="mr-2 text-amber-300" size={20} /> Itemised fine history
                <Tip k="echallan" />
              </div>
              {history.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
                  No fines for this vehicle. Keep driving safely.
                </div>
              )}
              <div className="space-y-3">
                {history.map((c) => (
                  <div key={c.id} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xl font-extrabold text-white">{rupees(c.fine_amount)}</div>
                      <StatusBadge challan={c} />
                    </div>
                    <div className="mt-1 text-sm text-slate-300">
                      Speeding: <b className="text-rose-300">{c.speed_kmph} km/h</b> in a {c.speed_limit} km/h zone, between{" "}
                      {c.from_camera_name} and {c.to_camera_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {fmtDateTime(c.created_at)} | {c.challan_no}
                      {c.transaction_id ? ` | Txn ${c.transaction_id}` : ""}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setReceipt(c)}>
                        Receipt
                      </button>
                      {c.status === "FLAGGED" && (
                        <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => payFlagged(c.id)}>
                          Pay now from wallet
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <ReceiptModal challan={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
