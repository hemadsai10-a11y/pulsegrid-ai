import { Printer, X } from "lucide-react";
import { fmtDateTime, rupees } from "../api";

export default function ReceiptModal({ challan, onClose }) {
  if (!challan) return null;
  const paid = challan.status === "PAID";

  const rows = [
    ["Challan number", challan.challan_no],
    ["Date and time", fmtDateTime(challan.created_at)],
    ["Vehicle plate", challan.plate_number],
    ["Owner", challan.owner_name],
    ["Vehicle", `${challan.make_model} (${challan.vehicle_type})`],
    ["Stretch checked", `${challan.from_camera_name} to ${challan.to_camera_name}`],
    ["Distance between cameras", `${challan.distance_km} km`],
    ["Time taken", `${challan.time_seconds} seconds`],
    ["Calculated speed", `${challan.speed_kmph} km/h`],
    ["Speed limit", `${challan.speed_limit} km/h`],
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <div id="receipt-print" className="w-full max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
        <div className="border-b-2 border-dashed border-slate-300 pb-4 text-center">
          <div className="text-xl font-extrabold tracking-tight">PulseGrid AI</div>
          <div className="text-xs uppercase tracking-widest text-slate-500">Smart City e-Challan Receipt</div>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 rounded-lg bg-slate-100 p-3 text-center font-mono text-xs">
          Speed = Distance / Time = {challan.distance_km} km / {challan.time_seconds} s = {challan.speed_kmph} km/h
        </div>

        <div className="mt-4 flex items-center justify-between border-t-2 border-dashed border-slate-300 pt-4">
          <div>
            <div className="text-xs uppercase text-slate-500">Fine amount</div>
            <div className="text-3xl font-extrabold">{rupees(challan.fine_amount)}</div>
          </div>
          <div
            className={`rounded-lg border-2 px-3 py-2 text-center text-xs font-extrabold ${paid ? "border-emerald-600 text-emerald-700" : "border-amber-600 text-amber-700"}`}
          >
            {paid ? "PAID" : "FLAGGED"}
            <div className="font-semibold">{paid ? "FASTag wallet" : challan.flag_reason}</div>
          </div>
        </div>

        {paid && (
          <div className="mt-3 text-center text-xs text-slate-500">
            Transaction ID: <b className="text-slate-800">{challan.transaction_id}</b>
            <br />
            Paid on {fmtDateTime(challan.paid_at)}
          </div>
        )}
        <div className="mt-4 text-center text-[10px] text-slate-400">
          This is a computer-generated receipt. No signature is required.
        </div>

        <div className="no-print mt-5 flex gap-3">
          <button className="btn flex-1 bg-slate-900 text-white hover:bg-slate-700" onClick={() => window.print()}>
            <Printer size={16} /> Print receipt
          </button>
          <button className="btn flex-1 border border-slate-300 text-slate-700 hover:bg-slate-100" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>
      </div>
    </div>
  );
}
