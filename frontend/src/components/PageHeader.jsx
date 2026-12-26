import { useState } from "react";
import { ChevronLeft, ChevronRight, HelpCircle } from "lucide-react";
import { ACCENT } from "./accents";

export default function PageHeader({ icon: Icon, title, summary, steps = [], accent = "cyan" }) {
  const [showGuide, setShowGuide] = useState(false);
  const [step, setStep] = useState(0);
  const a = ACCENT[accent];

  return (
    <div className={`glass mb-6 p-6 ${a.glow} animate-fade-up`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          {Icon && (
            <div className={`rounded-2xl border p-3 ${a.soft} ${a.border}`}>
              <Icon className={a.text} size={26} />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-extrabold text-white md:text-3xl">{title}</h1>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-300">
              <span className={`font-semibold ${a.text}`}>In plain English: </span>
              {summary}
            </p>
          </div>
        </div>
        {steps.length > 0 && (
          <button className="btn-ghost" onClick={() => setShowGuide(!showGuide)}>
            <HelpCircle size={16} /> {showGuide ? "Hide guide" : "How this page works"}
          </button>
        )}
      </div>

      {showGuide && steps.length > 0 && (
        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/60 p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Step {step + 1} of {steps.length}
          </div>
          <p className="text-base text-slate-100">{steps[step]}</p>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  aria-label={`Go to step ${i + 1}`}
                  className={`h-2 w-8 rounded-full ${i === step ? a.bar : "bg-white/15"}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-ghost px-3 py-1.5" disabled={step === 0} onClick={() => setStep(step - 1)}>
                <ChevronLeft size={16} /> Back
              </button>
              <button
                className="btn-ghost px-3 py-1.5"
                disabled={step === steps.length - 1}
                onClick={() => setStep(step + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
