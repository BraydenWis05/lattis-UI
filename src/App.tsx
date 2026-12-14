import { useEffect, useState } from "react";
import { observe, useLive } from "./useLive";
import { Icon, Sidebar } from "./components";
import { RenderWidgets } from "./widgets";
import Review from "./Review";

export default function App() {
  return new URLSearchParams(location.search).get("mode") === "review" ? <Review /> : <Live />;
}

function Live() {
  const [person, setPerson] = useState(() => new URLSearchParams(location.search).get("person") ?? "carrie");
  const [people, setPeople] = useState<{ id: string; name: string; role: string; surface: string }[]>([]);
  const [note, setNote] = useState("");
  const { herd, layout, connected } = useLive(person);

  useEffect(() => { fetch("/api/people").then((r) => r.json()).then(setPeople).catch(() => {}); }, []);
  useEffect(() => { history.replaceState(null, "", `?person=${person}`); }, [person]);

  const devbar = (
    <div className="devbar">
      <span className={`live-dot ${connected ? "" : "off"}`} />{connected ? "LIVE" : "OFFLINE"}
      <select value={person} onChange={(e) => setPerson(e.target.value)}>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.role} · {p.surface}</option>)}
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
        <div className="phone">
          <div className="main"><RenderWidgets specs={layout.main} herd={herd} layout={layout} /></div>
          <button className="mic" aria-label="Say what you saw"
            onClick={() => { const t = prompt("What did you see?"); if (t) observe(t, layout.name); }}>
            <Icon name="mic" size={24} />
          </button>
          <div className="tabbar">
            {[["today", "Today"], ["pets", "Herd"], ["stethoscope", "Vet"], ["map", "Map"]].map(([i, l], n) => (
              <button key={l} className={`tab ${n === 0 ? "active" : ""}`}><Icon name={i} />{l}</button>
            ))}
          </div>
        </div>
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
