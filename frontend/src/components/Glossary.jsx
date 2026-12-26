import { createContext, useContext, useEffect, useRef, useState } from "react";
import { BookOpen, Info, Search, X } from "lucide-react";
import { TERMS } from "../glossary";

const GlossaryContext = createContext(null);

export function useGlossary() {
  return useContext(GlossaryContext);
}

export function GlossaryProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(null);

  function openGlossary(key = null) {
    setFocus(key);
    setOpen(true);
  }

  return (
    <GlossaryContext.Provider value={{ openGlossary }}>
      {children}
      <GlossaryDrawer open={open} focus={focus} onClose={() => setOpen(false)} />
    </GlossaryContext.Provider>
  );
}

export function Tip({ k }) {
  const { openGlossary } = useGlossary();
  const term = TERMS[k];
  if (!term) return null;
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        onClick={() => openGlossary(k)}
        aria-label={`What is ${term.title}?`}
        className="ml-1 text-cyan-300/80 hover:text-cyan-200"
      >
        <Info size={14} />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 w-64 -translate-x-1/2 rounded-xl border border-cyan-400/30 bg-slate-900/95 p-3 text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-200 opacity-0 shadow-xl backdrop-blur transition group-focus-within:opacity-100 group-hover:opacity-100"
      >
        <b className="mb-1 block text-cyan-300">{term.title}</b>
        {term.plain}
        <span className="mt-1 block text-cyan-400/70">Click (i) to open the glossary</span>
      </span>
    </span>
  );
}

export function Term({ k, children }) {
  return (
    <span className="inline-flex items-center">
      {children}
      <Tip k={k} />
    </span>
  );
}

function GlossaryDrawer({ open, focus, onClose }) {
  const [query, setQuery] = useState("");
  const focusRef = useRef(null);

  useEffect(() => {
    if (open && focus && focusRef.current) {
      focusRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [open, focus]);

  const entries = Object.entries(TERMS).filter(([, t]) =>
    (t.title + " " + t.plain).toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-slate-950/95 p-5 shadow-2xl backdrop-blur-xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <BookOpen className="text-cyan-300" size={20} /> How terms work
          </h2>
          <button onClick={onClose} className="btn-ghost px-2 py-2" aria-label="Close glossary">
            <X size={16} />
          </button>
        </div>
        <p className="mb-3 text-sm text-slate-400">Every technical word in this app, explained in everyday English.</p>
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-3 text-slate-500" />
          <input
            className="input pl-9"
            placeholder="Search a word, e.g. ANPR"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {entries.map(([key, term]) => (
            <div
              key={key}
              ref={key === focus ? focusRef : null}
              className={`rounded-xl border p-3 ${key === focus ? "border-cyan-400/60 bg-cyan-400/10" : "border-white/10 bg-white/5"}`}
            >
              <div className="font-semibold text-cyan-300">{term.title}</div>
              <div className="mt-1 text-sm leading-relaxed text-slate-300">{term.plain}</div>
            </div>
          ))}
          {entries.length === 0 && <div className="text-sm text-slate-500">No matching word found.</div>}
        </div>
      </aside>
    </>
  );
}
