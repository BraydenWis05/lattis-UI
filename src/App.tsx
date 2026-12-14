import { useEffect, useState } from "react";
import { bundledPeople, observe, sendVision, setScenario, useLive } from "./useLive";
import visionRuns from "../data/vision-samples/runs.json";
import { Sidebar } from "./components";
import { RenderWidgets } from "./widgets";
import { PhoneApp } from "./phone";
import { MockPanel } from "./MockPanel";

export default function App() {
  const [person, setPerson] = useState(() => new URLSearchParams(location.search).get("person") ?? "carrie");
  const [people, setPeople] = useState<{ id: string; name: string; role: string; surface: string }[]>([]);
  const [note, setNote] = useState("");
  const [barOpen, setBarOpen] = useState(false);
  const [screen, setScreen] = useState("today");
  const q0 = new URLSearchParams(location.search);
  const [mock, setMockRaw] = useState(() => (localStorage.getItem("lattis-mock") ?? (q0.has("mock") || q0.has("data") || innerWidth > 1200 ? "open" : "closed")) === "open");
  const setMock = (open: boolean) => { localStorage.setItem("lattis-mock", open ? "open" : "closed"); setMockRaw(open); };
  useEffect(() => { document.body.classList.toggle("has-mock", mock && innerWidth > 900); }, [mock]);
  const side = mock && innerWidth > 900 ? 340 : 0;
  const { herd, layout, connected, offline } = useLive(person);
  // Scale the phone frame to fit the window (leaves room for the dev bar).
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const f = () => setFit(Math.min(1, (innerHeight - 80) / 894, (innerWidth - 32 - (side ? side + 32 : 0)) / 422));
    f(); addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, [side]);
  const [vw, setVw] = useState(innerWidth);
  useEffect(() => { const f = () => setVw(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const framed = vw > 800;
  const webFit = Math.min(1, (vw - 48 - side) / 1440, (innerHeight - 96) / 940);

  useEffect(() => { fetch("/api/people").then((r) => r.json()).then(setPeople).catch(() => setPeople(bundledPeople)); }, []);
  useEffect(() => { const q = new URLSearchParams(location.search); q.set("person", person); history.replaceState(null, "", `${location.pathname}?${q}`); }, [person]);

  const devbar = (
    <div className={`devbar ${barOpen ? "open" : ""}`}>
      <button className="devbar-toggle" aria-label="Preview controls" onClick={() => setBarOpen(!barOpen)}><span className="icon">{barOpen ? "close" : "tune"}</span></button>
      <span className={`live-dot ${connected ? "" : "off"}`} />{connected ? "LIVE" : offline ? "PREVIEW" : "OFFLINE"}
      <select value={person} onChange={(e) => setPerson(e.target.value)}>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.role} {p.surface}</option>)}
      </select>
      <select value={herd?.scenario ?? "problem"} onChange={(e) => setScenario(e.target.value as "fine" | "problem")}>
        <option value="problem">Something needs you</option>
        <option value="fine">All fine</option>
      </select>
      <select value="" onChange={(e) => { const r = (visionRuns as Record<string, { run: { detections: unknown[] } }>)[e.target.value]; if (r) sendVision(r.run); }} aria-label="Send a vision run">
        <option value="">Vision model…</option>
        {Object.entries(visionRuns).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
      </select>
      <form onSubmit={(e) => { e.preventDefault(); if (note.trim() && layout) observe(note, layout.name); setNote(""); }}>
        <input placeholder='Say what you saw: "214 is limping"' value={note} onChange={(e) => setNote(e.target.value)} />
      </form>
    </div>
  );

  const panel = herd && layout && (mock
    ? <MockPanel herd={herd} layout={layout} person={person} page={layout.surface === "phone" ? screen : `web-${layout.role}`} onClose={() => setMock(false)} />
    : <button className="mock-tab" onClick={() => setMock(true)} aria-label="Open prototype data"><span className="icon">keyboard_double_arrow_left</span><span className="mock-tab-label">Prototype data</span></button>);

  if (!herd || !layout) return <div className="main t-body">Connecting to Lattis data… (is <code>npm run server</code> running?){devbar}</div>;

  if (layout.surface === "phone") {
    return (
      <div className="phone-stage">
        <div className="phone-fit" style={{ ["--fit" as string]: fit }}><PhoneApp herd={herd} layout={layout} onScreen={setScreen} /></div>
        {devbar}{panel}
      </div>
    );
  }

  const web = (
    <div className={`web ${layout.rail.length ? "" : "no-rail"}`}>
      <Sidebar layout={layout} />
      <main className="main"><RenderWidgets specs={layout.main} herd={herd} layout={layout} /></main>
      {layout.rail.length > 0 && <aside className="right-rail"><RenderWidgets specs={layout.rail} herd={herd} layout={layout} /></aside>}
    </div>
  );
  // On a computer the website sits in a scaled browser-window prototype; on small screens it fills the screen and reflows.
  if (framed) {
    return (
      <div className="proto-stage">
        <div className="browser" style={{ ["--fit" as string]: webFit }}>
          <div className="browser-bar"><i /><i /><i /><span>lattis.app/{layout.role === "vet" ? "vet" : "ranch"}/today</span></div>
          <div className="browser-body">{web}</div>
        </div>
        {devbar}{panel}
      </div>
    );
  }
  return <>{web}{devbar}{panel}</>;
}
