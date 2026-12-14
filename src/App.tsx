import { useEffect, useState } from "react";
import { bundledPeople, observe, setScenario, useLive } from "./useLive";
import { Sidebar } from "./components";
import { RenderWidgets } from "./widgets";
import { PhoneApp } from "./phone";

export default function App() {
  const [person, setPerson] = useState(() => new URLSearchParams(location.search).get("person") ?? "carrie");
  const [people, setPeople] = useState<{ id: string; name: string; role: string; surface: string }[]>([]);
  const [note, setNote] = useState("");
  const [barOpen, setBarOpen] = useState(false);
  const { herd, layout, connected, offline } = useLive(person);
  // Scale the phone frame to fit the window (leaves room for the dev bar).
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const f = () => setFit(Math.min(1, (innerHeight - 80) / 894, (innerWidth - 32) / 422));
    f(); addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, []);
  const [vw, setVw] = useState(innerWidth);
  useEffect(() => { const f = () => setVw(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const framed = vw > 800;
  const webFit = Math.min(1, (vw - 48) / 1440, (innerHeight - 96) / 940);

  useEffect(() => { fetch("/api/people").then((r) => r.json()).then(setPeople).catch(() => setPeople(bundledPeople)); }, []);
  useEffect(() => { history.replaceState(null, "", `${location.pathname}?person=${person}`); }, [person]);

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
      <form onSubmit={(e) => { e.preventDefault(); if (note.trim() && layout) observe(note, layout.name); setNote(""); }}>
        <input placeholder='Say what you saw: "214 is limping"' value={note} onChange={(e) => setNote(e.target.value)} />
      </form>
    </div>
  );

  if (!herd || !layout) return <div className="main t-body">Connecting to Lattis data… (is <code>npm run server</code> running?){devbar}</div>;

  if (layout.surface === "phone") {
    return (
      <div className="phone-stage">
        <div className="phone-fit" style={{ ["--fit" as string]: fit }}><PhoneApp herd={herd} layout={layout} /></div>
        {devbar}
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
        {devbar}
      </div>
    );
  }
  return <>{web}{devbar}</>;
}
