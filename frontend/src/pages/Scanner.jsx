import { useEffect, useRef, useState } from "react";
import { Gauge, ScanLine, ShieldAlert, UploadCloud, Zap } from "lucide-react";
import api, { errorText, rupees } from "../api";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import ReceiptModal from "../components/ReceiptModal";
import { Term, Tip } from "../components/Glossary";

export default function Scanner() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [samples, setSamples] = useState([]);
  const [speed, setSpeed] = useState(120);
  const [testing, setTesting] = useState(false);
  const [demo, setDemo] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    api.get("/scanner/samples/").then((res) => setSamples(res.data)).catch(() => setSamples([]));
  }, []);

  function chooseFile(chosen) {
    if (!chosen) return;
    if (!chosen.type.startsWith("image/")) {
      setError("Please choose an image file (JPG or PNG).");
      return;
    }
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
    setResult(null);
    setDemo(null);
    setError("");
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    chooseFile(e.dataTransfer.files[0]);
  }

  async function useSample(sample) {
    try {
      const response = await fetch(sample.url);
      const blob = await response.blob();
      chooseFile(new File([blob], sample.name, { type: blob.type || "image/png" }));
    } catch {
      setError("Could not load that sample image.");
    }
  }

  async function scan() {
    if (!file) return;
    setScanning(true);
    setError("");
    setDemo(null);
    try {
      const form = new FormData();
      form.append("image", file);
      const { data } = await api.post("/scanner/scan/", form);
      setResult(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setScanning(false);
    }
  }

  async function testViolation() {
    setTesting(true);
    setError("");
    try {
      const body = { speed };
      if (result && result.plate) body.plate = result.plate;
      const { data } = await api.post("/scanner/test-violation/", body);
      setDemo(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setTesting(false);
    }
  }

  const confidence = result ? result.confidence_percent : 0;

  return (
    <div>
      <PageHeader
        icon={ScanLine}
        accent="emerald"
        title="AI License Plate and Speed Scanner"
        summary="Give the AI a photo of a car. It finds the number plate, reads it, and checks whether the vehicle is on the stolen list. You can also test what happens when a car drives too fast."
        steps={[
          "Drag a car photo into the box, or tap one of the sample images below it.",
          "Press Scan plate. The AI draws a green box around the plate and shows what it read, with a confidence score.",
          "If the car is on the BOLO watchlist, a red alert appears and police are notified on the live map.",
          "Move the speed slider and press Test High-Speed Violation to watch the speed maths and the fine being taken from the wallet.",
        ]}
      />

      {error && <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current.click()}
            className={`glass flex min-h-[280px] cursor-pointer flex-col items-center justify-center border-2 border-dashed p-6 text-center ${dragging ? "border-emerald-400 bg-emerald-400/10" : "border-white/20"}`}
          >
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => chooseFile(e.target.files[0])} />
            {preview ? (
              <img src={preview} alt="Selected car" className="max-h-72 rounded-xl" />
            ) : (
              <>
                <UploadCloud size={44} className="text-emerald-300" />
                <div className="mt-3 text-lg font-bold text-white">Drag and drop a car photo here</div>
                <div className="text-sm text-slate-400">or click to choose a file</div>
              </>
            )}
          </div>

          {samples.length > 0 && (
            <div className="glass p-4">
              <div className="mb-2 text-sm font-semibold text-white">No photo handy? Try a sample:</div>
              <div className="flex flex-wrap gap-2">
                {samples.map((s) => (
                  <button key={s.name} onClick={() => useSample(s)} className="overflow-hidden rounded-xl border border-white/10 hover:border-emerald-400/60">
                    <img src={s.url} alt={s.plate} className="h-16 w-28 object-cover" />
                    <div className="bg-slate-900 px-1 py-0.5 font-mono text-[10px] text-slate-300">{s.plate}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <button className="btn-primary w-full py-3" disabled={!file || scanning} onClick={scan}>
            <ScanLine size={18} /> {scanning ? "Reading the plate..." : "Scan plate"}
          </button>
        </div>

        <div className="space-y-4">
          {!result && (
            <div className="glass flex min-h-[280px] items-center justify-center p-6 text-center text-slate-500">
              The scan result will appear here.
            </div>
          )}

          {result && (
            <div className="glass glow-emerald space-y-4 p-5">
              <img src={result.annotated_image} alt="Scan result with plate box" className="w-full rounded-xl" />

              {result.detected ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="mb-1 text-xs uppercase tracking-wide text-slate-400">Plate found</div>
                      <span className="plate text-2xl">{result.plate}</span>
                    </div>
                    <div className="text-right text-xs text-slate-400">
                      <div className="flex items-center justify-end">
                        Method: {result.method} <Tip k="ocr" />
                      </div>
                      <div>Took {result.elapsed_ms} ms</div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                      <span className="flex items-center">
                        Confidence score <Tip k="confidence" />
                      </span>
                      <span className="font-bold text-white">{confidence}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${confidence >= 80 ? "bg-emerald-400" : confidence >= 55 ? "bg-amber-400" : "bg-rose-400"}`}
                        style={{ width: `${Math.min(100, confidence)}%` }}
                      />
                    </div>
                  </div>

                  {result.bolo.is_stolen ? (
                    <div className="glow-rose flex items-start gap-3 rounded-xl border border-rose-500/60 bg-rose-500/15 p-4">
                      <ShieldAlert className="animate-pulse text-rose-300" />
                      <div>
                        <div className="font-extrabold text-rose-200">
                          <Term k="bolo">BOLO ALERT</Term>
                        </div>
                        <div className="text-sm text-rose-100">{result.bolo.message}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">
                      {result.bolo.message}
                    </div>
                  )}

                  {result.registered ? (
                    <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-sm">
                      <div className="font-semibold text-white">{result.vehicle.make_model}</div>
                      <div className="text-slate-400">
                        Owner: {result.vehicle.owner_name} | {result.vehicle.vehicle_type} | {result.vehicle.color}
                      </div>
                      <div className="mt-1 text-slate-300">
                        FASTag wallet: <b className="text-cyan-300">{rupees(result.vehicle.wallet_balance)}</b>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
                      This plate is not in the vehicle registry, so there is no FASTag wallet linked.
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">
                  No number plate could be read in this image. Try one of the sample images on the left.
                </div>
              )}
            </div>
          )}

          <div className="glass glow-amber space-y-4 p-5">
            <div className="flex items-center text-lg font-bold text-white">
              <Gauge className="mr-2 text-amber-300" size={20} /> High-speed violation test
            </div>
            <p className="text-sm text-slate-400">
              Pretend this car raced between two neighbouring cameras. We use <Term k="speed">Speed = Distance / Time</Term> and then
              take the fine from its <Term k="autodebit">FASTag wallet</Term>.
              {result && result.plate ? ` Using plate ${result.plate}.` : " With no scan yet, a random registered car is used."}
            </p>
            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-400">
                <span>Pretend speed</span>
                <span className="font-bold text-amber-300">{speed} km/h (limit 60)</span>
              </div>
              <input type="range" min="40" max="180" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-amber-400" />
            </div>
            <button className="btn-primary w-full" onClick={testViolation} disabled={testing}>
              <Zap size={16} /> {testing ? "Calculating" : "Test High-Speed Violation"}
            </button>

            {demo && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/60 p-4 text-sm">
                <div className="font-semibold text-white">
                  {demo.plate}: {demo.calculation.from_camera} to {demo.calculation.to_camera}
                </div>
                <div className="rounded-lg bg-slate-900 p-3 font-mono text-xs text-cyan-200">{demo.calculation.formula}</div>
                <div className="text-slate-300">
                  Limit here: {demo.calculation.speed_limit} km/h. {demo.message}
                </div>
                {demo.challan && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xl font-extrabold text-white">Fine {rupees(demo.challan.fine_amount)}</div>
                      <StatusBadge challan={demo.challan} />
                    </div>
                    {demo.challan.transaction_id && (
                      <div className="text-xs text-slate-400">Transaction ID: {demo.challan.transaction_id}</div>
                    )}
                    {demo.wallet_balance !== null && (
                      <div className="text-slate-300">
                        Wallet balance now: <b className="text-cyan-300">{rupees(demo.wallet_balance)}</b>
                      </div>
                    )}
                    <button className="btn-ghost w-full" onClick={() => setReceipt(demo.challan)}>
                      Open printable receipt
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReceiptModal challan={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
