import { useEffect, useState } from "react";
import { bundledPeople, observe, setScenario, useLive } from "./useLive";
import { Sidebar } from "./components";
import { RenderWidgets } from "./widgets";
import { PhoneApp } from "./phone";

export default function App() {
  const [person, setPerson] = useState(() => new URLSearchParams(location.search).get("person") ?? "carrie");
  const [people, setPeople] = useState<{ id: string; name: string; role: string; surface: string }[]>([]);
  const [note, setNote] = useState("");
  const { herd, layout, connected, offline } = useLive(person);

  useEffect(() => { fetch("/api/people").then((r) => r.json()).then(setPeople).catch(() => setPeople(bundledPeople)); }, []);
  useEffect(() => { history.replaceState(null, "", `${location.pathname}?person=${person}`); }, [person]);

  const devbar = (
    <div className="devbar">
      <span className={`live-dot ${connected ? "" : "off"}`} />{connected ? "LIVE" : offline ? "PREVIEW" : "OFFLINE"}
      <select value={person} onChange={(e) => setPerson(e.target.value)}>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.role} · {p.surface}</option>)}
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
        <PhoneApp herd={herd} layout={layout} />
        {devbar}
      </div>
    );
  }

  return (
    <div className={`web ${layout.rail.length ? "" : "no-rail"}`}>
      <Sidebar layout={layout} />
      <main className="main"><RenderWidgets specs={layout.main} herd={herd} layout={layout} /></main>
      {layout.rail.length > 0 && <aside className="right-rail"><RenderWidgets specs={layout.rail} herd={herd} layout={layout} /></aside>}
      {devbar}
    </div>
  );
}
