export default function StatusBadge({ challan }) {
  if (challan.status === "PAID") {
    const manual = challan.flag_reason === "PAID MANUALLY";
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
        {manual ? "PAID • FROM WALLET" : "PAID • AUTO-DEBITED"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
      FLAGGED • {challan.flag_reason || "UNPAID"}
    </span>
  );
}
