import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip } from "react-leaflet";
import L from "leaflet";
import { Activity, Gauge, Map, Route as RouteIcon, ShieldAlert, Siren, Wifi, WifiOff, X } from "lucide-react";
import api, { errorText, fmtTime } from "../api";
import { useAuth } from "../AuthContext";
import useCityFeed from "../hooks/useCityFeed";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import { Term, Tip } from "../components/Glossary";

const LEVEL_COLORS = { low: "#10b981", medium: "#f59e0b", high: "#ef4444" };
const EMOJI = { car: "🚗", bike: "🏍️", truck: "🚚", bus: "🚌" };

const iconCache = {};
function vehicleIcon(type, stolen, fast) {
  const key = `${type}-${stolen}-${fast}`;
  if (!iconCache[key]) {
    const cls = stolen ? "veh veh-stolen" : fast ? "veh veh-fast" : "veh";
    iconCache[key] = L.divIcon({
      className: "vehicle-icon",
      html: `<div class="${cls}">${EMOJI[type] || "🚗"}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
  }
  return iconCache[key];
}
function pulseIcon(color) {
  const key = `pulse-${color}`;
  if (!iconCache[key]) {
    iconCache[key] = L.divIcon({
      className: "pulse-icon",
      html: `<div class="pulse-ring pulse-${color}"></div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
  }
  return iconCache[key];
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(a));
}

export default function Command() {
  const { user } = useAuth();
  const isPolice = user.role === "police";

  const [cameras, setCameras] = useState([]);
  const [live, setLive] = useState([]);
  const [traffic, setTraffic] = useState({});
  const [reads, setReads] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [violations, setViolations] = useState(0);
  const [boloCount, setBoloCount] = useState(0);
  const [trace, setTrace] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [allVehicles, setAllVehicles] = useState([]);
  const [pick, setPick] = useState("");
  const [error, setError] = useState("");
  const traceRef = useRef(null);

  const loadTrace = useCallback(async (plate) => {
    try {
      const { data } = await api.get(`/trajectory/${plate}/`);
      setTrace(data);
    } catch {
      // ignore
    }
  }, []);

  const loadLists = useCallback(async () => {
    try {
      const [stolen, all] = await Promise.all([api.get("/vehicles/?stolen=1"), api.get("/vehicles/")]);
      setWatchlist(stolen.data);
      setAllVehicles(all.data);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  useEffect(() => {
    api.get("/cameras/").then((res) => setCameras(res.data)).catch((err) => setError(errorText(err)));
    loadLists();
  }, [loadLists]);

  const connected = useCityFeed(
    useCallback(
      (ev) => {
        if (ev.type === "positions") {
          setLive(ev.vehicles);
        } else if (ev.type === "traffic") {
          setTraffic(Object.fromEntries(ev.segments.map((s) => [s.from, s])));
        } else if (ev.type === "sighting") {
          setReads((list) => [ev, ...list].slice(0, 8));
          if (ev.plate === traceRef.current) loadTrace(ev.plate);
        } else if (ev.type === "challan") {
          setAlerts((list) => [ev, ...list].slice(0, 8));
          setViolations((n) => n + 1);
        } else if (ev.type === "bolo") {
          setAlerts((list) => [ev, ...list].slice(0, 8));
          setBolos((list) => [ev, ...list].slice(0, 3));
          setBoloCount((n) => n + 1);
          if (ev.plate === traceRef.current) loadTrace(ev.plate);
        }
      },
      [loadTrace]
    )
  );

  function startTrace(plate) {
    traceRef.current = plate;
    loadTrace(plate);
  }
  function clearTrace() {
    traceRef.current = null;
    setTrace(null);
  }

  async function toggleBolo(id) {
    try {
      await api.post(`/vehicles/${id}/toggle-bolo/`);
      setPick("");
      loadLists();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const liveByPlate = useMemo(() => Object.fromEntries(live.map((v) => [v.plate, v])), [live]);
  const bounds = useMemo(() => cameras.map((c) => [c.latitude, c.longitude]), [cameras]);

  const stretches = useMemo(() => {
    const list = [];
    for (let i = 0; i < cameras.length - 1; i++) {
      const a = cameras[i];
      const b = cameras[i + 1];
      list.push({
        from: a,
        to: b,
        km: haversineKm(a.latitude, a.longitude, b.latitude, b.longitude),
      });
    }
    return list;
  }, [cameras]);

  const avgSpeed = live.length ? live.reduce((sum, v) => sum + v.speed, 0) / live.length : 0;

  const tracePositions = useMemo(() => {
    if (!trace) return [];
    const points = trace.points.map((p) => [p.latitude, p.longitude]);
    const current = liveByPlate[trace.plate];
    if (current) points.push([current.lat, current.lng]);
    return points;
  }, [trace, liveByPlate]);

  const candidates = allVehicles.filter((v) => !v.is_stolen);

  return (
    <div>
      <PageHeader
        icon={Map}
        accent="cyan"
        title="Live City Command Map"
        summary="A live map of the OMR road in Chennai. Each moving icon is a vehicle seen by our plate-reading cameras. Click any vehicle to see the path it has taken."
        steps={[
          "Watch the icons move. The road changes colour: green is free flowing, amber is busy and red is heavy traffic.",
          "A red flashing icon is a stolen vehicle on the BOLO watchlist. A banner appears each time a camera spots it.",
          "Click any vehicle, or press Trace path in the watchlist, to draw its route across junctions as a dashed line.",
          "The pulsing amber circle is the predicted next junction: where that vehicle will probably appear next.",
        ]}
      />

      {error && <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Vehicles on road" value={live.length} icon={Activity} accent="cyan" tip="anpr" />
        <StatCard label="Average speed" value={avgSpeed} decimals={1} suffix=" km/h" icon={Gauge} accent="emerald" tip="limit" />
        <StatCard label="Violations this session" value={violations} icon={ShieldAlert} accent="amber" tip="echallan" />
        <StatCard label="Stolen-car sightings" value={boloCount} icon={Siren} accent="rose" tip="bolo" />
      </div>

      {bolos.length > 0 && (
        <div className="glass glow-rose mb-4 flex flex-wrap items-center justify-between gap-3 border-rose-500/50 bg-rose-500/10 p-4">
          <div className="flex items-center gap-3">
            <Siren className="animate-pulse text-rose-300" />
            <div>
              <div className="font-extrabold text-rose-200">BOLO ALERT: stolen vehicle {bolos[0].plate}</div>
              <div className="text-sm text-rose-100/80">
                Spotted at {bolos[0].camera} at {fmtTime(bolos[0].time)}
                {bolos[0].predicted_next ? `. Likely next junction: ${bolos[0].predicted_next.name}` : ""}
              </div>
            </div>
          </div>
          <button className="btn-danger" onClick={() => startTrace(bolos[0].plate)}>
            <RouteIcon size={16} /> Trace suspect path
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass glow-cyan overflow-hidden p-2 lg:col-span-2">
          <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-400">
            <span className="flex items-center">
              Live feed <Tip k="livefeed" />
            </span>
            <span className={`flex items-center gap-1 font-semibold ${connected ? "text-emerald-300" : "text-amber-300"}`}>
              {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
              {connected ? "Connected" : "Reconnecting. Is Terminal 2 (simulator) running?"}
            </span>
          </div>

          {cameras.length === 0 ? (
            <div className="flex h-[620px] items-center justify-center text-slate-400">Loading cameras. Did you run seed_city?</div>
          ) : (
            <MapContainer bounds={bounds} boundsOptions={{ padding: [50, 50] }} style={{ height: "620px", width: "100%" }}>
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                className="map-tiles"
              />

              {stretches.map((s) => {
                const info = traffic[s.from.code];
                const color = info ? LEVEL_COLORS[info.level] : "#64748b";
                return (
                  <Polyline
                    key={s.from.code}
                    positions={[[s.from.latitude, s.from.longitude], [s.to.latitude, s.to.longitude]]}
                    pathOptions={{ color, weight: 7, opacity: 0.85 }}
                  >
                    <Tooltip sticky>
                      {s.from.name} to {s.to.name}: {s.km.toFixed(1)} km
                      {info ? ` | ${info.count} vehicles, ${info.level} traffic, avg ${info.avg_speed} km/h` : ""}
                    </Tooltip>
                  </Polyline>
                );
              })}

              {cameras.map((c) => (
                <CircleMarker
                  key={c.code}
                  center={[c.latitude, c.longitude]}
                  radius={9}
                  pathOptions={{ color: "#22d3ee", fillColor: "#0f172a", fillOpacity: 1, weight: 3 }}
                >
                  <Tooltip permanent direction="right" offset={[10, 0]} className="cam-label">
                    {c.name}
                  </Tooltip>
                </CircleMarker>
              ))}

              {trace && tracePositions.length > 1 && (
                <Polyline positions={tracePositions} pathOptions={{ color: "#f43f5e", weight: 4, dashArray: "10 8" }} />
              )}
              {trace &&
                trace.points.map((p) => (
                  <CircleMarker
                    key={p.id}
                    center={[p.latitude, p.longitude]}
                    radius={6}
                    pathOptions={{ color: "#f43f5e", fillColor: "#f43f5e", fillOpacity: 1 }}
                  >
                    <Tooltip>
                      {p.camera_name} at {fmtTime(p.timestamp)}
                      {p.speed_kmph ? ` (${p.speed_kmph} km/h)` : ""}
                    </Tooltip>
                  </CircleMarker>
                ))}
              {trace && trace.predicted_next && (
                <>
                  <Marker
                    position={[trace.predicted_next.latitude, trace.predicted_next.longitude]}
                    icon={pulseIcon("amber")}
                    interactive={false}
                  />
                  <CircleMarker
                    center={[trace.predicted_next.latitude, trace.predicted_next.longitude]}
                    radius={7}
                    pathOptions={{ color: "#f59e0b", fillColor: "#f59e0b", fillOpacity: 1 }}
                  >
                    <Tooltip permanent direction="top" offset={[0, -8]}>
                      Predicted next: {trace.predicted_next.name}
                    </Tooltip>
                  </CircleMarker>
                </>
              )}

              {live
                .filter((v) => v.stolen)
                .map((v) => (
                  <Marker key={`ring-${v.plate}`} position={[v.lat, v.lng]} icon={pulseIcon("red")} interactive={false} />
                ))}

              {live.map((v) => (
                <Marker
                  key={v.plate}
                  position={[v.lat, v.lng]}
                  icon={vehicleIcon(v.vehicle_type, v.stolen, v.speed > 60)}
                  zIndexOffset={v.stolen ? 1000 : 0}
                  eventHandlers={{ click: () => startTrace(v.plate) }}
                >
                  <Popup>
                    <b>{v.plate}</b>
                    <br />
                    {v.vehicle_type} heading {v.heading}
                    <br />
                    {v.speed} km/h {v.stolen ? "(STOLEN)" : ""}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}

          <div className="flex flex-wrap items-center gap-4 px-3 py-2 text-xs text-slate-400">
            <span className="flex items-center">
              Road colours <Tip k="congestion" />:
            </span>
            <span className="flex items-center gap-1"><i className="h-2 w-5 rounded bg-emerald-500" /> Free</span>
            <span className="flex items-center gap-1"><i className="h-2 w-5 rounded bg-amber-500" /> Busy</span>
            <span className="flex items-center gap-1"><i className="h-2 w-5 rounded bg-red-500" /> Heavy</span>
            <span className="ml-auto">Amber icon border = over 60 km/h</span>
          </div>
        </div>

        <div className="space-y-4">
          {trace && (
            <div className="glass glow-rose p-4">
              <div className="flex items-center justify-between">
                <div className="font-bold text-rose-200">
                  <Term k="trajectory">Tracing</Term> {trace.plate}
                </div>
                <button className="btn-ghost px-2 py-1" onClick={clearTrace} aria-label="Stop tracing">
                  <X size={14} />
                </button>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {trace.vehicle ? `${trace.vehicle.make_model}, owner ${trace.vehicle.owner_name}` : "Unregistered vehicle"}
              </div>
              <div className="mt-2 text-sm text-slate-300">
                {trace.points.length < 2
                  ? "Waiting for this vehicle to reach another camera."
                  : `Seen at ${trace.points.length} camera points. ${trace.predicted_next ? `Next likely: ${trace.predicted_next.name}.` : "Next junction unknown."}`}
              </div>
            </div>
          )}

          <div className="glass p-4">
            <div className="mb-2 flex items-center font-bold text-white">
              BOLO watchlist <Tip k="watchlist" />
            </div>
            {watchlist.length === 0 && <div className="text-sm text-slate-500">No vehicles on the watchlist.</div>}
            <div className="space-y-2">
              {watchlist.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-xl border border-rose-400/30 bg-rose-400/10 p-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-rose-200">{v.plate_number}</div>
                    <div className="text-xs text-slate-400">{v.make_model}</div>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => startTrace(v.plate_number)}>
                      Trace path
                    </button>
                    {isPolice && (
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => toggleBolo(v.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {isPolice && (
              <div className="mt-3 flex gap-2">
                <select className="input py-2" value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Mark a vehicle as stolen</option>
                  {candidates.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate_number} - {v.make_model}
                    </option>
                  ))}
                </select>
                <button className="btn-danger px-3" disabled={!pick} onClick={() => toggleBolo(pick)}>
                  Add
                </button>
              </div>
            )}
          </div>

          <div className="glass p-4">
            <div className="mb-2 font-bold text-white">Live alerts</div>
            {alerts.length === 0 && <div className="text-sm text-slate-500">Waiting for fines or stolen-car sightings.</div>}
            <div className="space-y-2">
              {alerts.map((ev, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-2 text-xs ${ev.type === "bolo" ? "border-rose-400/40 bg-rose-400/10 text-rose-100" : "border-amber-400/30 bg-amber-400/10 text-amber-100"}`}
                >
                  {ev.type === "bolo" ? (
                    <>
                      <b>BOLO</b> {ev.plate} at {ev.camera}
                    </>
                  ) : (
                    <>
                      <b>{ev.plate}</b> {ev.speed_kmph} km/h (limit {ev.speed_limit}). Fine ₹{ev.fine_amount.toLocaleString("en-IN")}:{" "}
                      {ev.status === "PAID" ? "PAID • AUTO-DEBITED" : `FLAGGED • ${ev.flag_reason}`}
                    </>
                  )}
                  <div className="mt-0.5 text-slate-400">{fmtTime(ev.time)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-4">
            <div className="mb-2 font-bold text-white">Latest camera reads</div>
            {reads.length === 0 && <div className="text-sm text-slate-500">Waiting for the simulator.</div>}
            <div className="space-y-1">
              {reads.map((ev, i) => (
                <div key={i} className="flex justify-between text-xs text-slate-300">
                  <span className="font-mono">{ev.plate}</span>
                  <span>
                    {ev.camera}
                    {ev.speed_kmph ? ` | ${ev.speed_kmph} km/h` : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-4">
            <div className="mb-2 flex items-center font-bold text-white">
              Junction distances <Tip k="junction" />
            </div>
            <div className="space-y-1 text-xs text-slate-300">
              {stretches.map((s) => (
                <div key={s.from.code} className="flex justify-between">
                  <span>
                    {s.from.name} to {s.to.name}
                  </span>
                  <span className="font-mono text-cyan-300">{s.km.toFixed(1)} km</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
