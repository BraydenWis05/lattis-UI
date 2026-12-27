import { useEffect, useState } from "react";
import { useLive } from "./useLive";
import { WebApp } from "./web";
import { PhoneApp, type Tab } from "./phone";
import { MockPanel, areaKey, type Hidden } from "./MockPanel";
import type { Herd, Layout, WidgetSpec } from "./types";

const HIDDEN = "lattis-hidden";
function readHidden(): Hidden { try { return JSON.parse(localStorage.getItem(HIDDEN) ?? "{}"); } catch { return {}; } }

/** The layout without the blocks turned off in the sidebar. */
function withoutHidden(l: Layout, hidden: Hidden): Layout {
  const keep = (area: string, list: WidgetSpec[]) => list.filter((w) => !hidden[areaKey(l, area)]?.includes(w.type));
  return { ...l, main: keep("main", l.main), rail: keep("rail", l.rail),
    tabs: l.tabs && (Object.fromEntries(Object.entries(l.tabs).map(([t, list]) => [t, keep(t, list)])) as Layout["tabs"]) };
}

/** Everyone's screens live on this one page and share one herd; the sidebar picks which one you see. */
export default function App() {
  const [person, setPerson] = useState(() => new URLSearchParams(location.search).get("person") ?? "carrie");
  const [pages, setPages] = useState<Record<string, string>>({});
  const [jump, setJump] = useState<Record<string, { to: string }>>({});
  const [hidden, setHiddenRaw] = useState(readHidden);
  const setHidden = (h: Hidden) => { localStorage.setItem(HIDDEN, JSON.stringify(h)); setHiddenRaw(h); };
  const q0 = new URLSearchParams(location.search);
  const [mock, setMockRaw] = useState(() => (localStorage.getItem("lattis-mock") ?? (q0.has("mock") || q0.has("data") || innerWidth > 1200 ? "open" : "closed")) === "open");
  const setMock = (open: boolean) => { localStorage.setItem("lattis-mock", open ? "open" : "closed"); setMockRaw(open); };
  useEffect(() => { document.body.classList.toggle("has-mock", mock && innerWidth > 900); }, [mock]);
  const side = mock && innerWidth > 900 ? 340 : 0;
  const { herd, layouts, connected, offline } = useLive();
  // Scale the phone frame to fit the window.
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const f = () => setFit(Math.min(1, (innerHeight - 48) / 894, (innerWidth - 32 - (side ? side + 32 : 0)) / 422));
    f(); addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, [side]);
  const [vw, setVw] = useState(innerWidth);
  useEffect(() => { const f = () => setVw(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const framed = vw > 800;
  const webFit = Math.min(1, (vw - 48 - side) / 1440, (innerHeight - 48) / 940);

  useEffect(() => { const q = new URLSearchParams(location.search); q.set("person", person); history.replaceState(null, "", `${location.pathname}?${q}`); }, [person]);

  const layout = layouts.find((l) => l.id === person) ?? layouts[0];
  if (!herd || !layout) return <div className="main t-body">Connecting to Lattis data… (is <code>npm run server</code> running?)</div>;

  return (
    <>
      {/* All of them stay mounted, so each screen keeps its place when you switch away and back. */}
      {layouts.map((l) => (
        <div key={l.id} hidden={l.id !== layout.id}>
          <Screen herd={herd} layout={withoutHidden(l, hidden)} fit={l.surface === "phone" ? fit : webFit} framed={framed} jump={jump[l.id]} page={pages[l.id] ?? "today"}
            onScreen={(s) => setPages((p) => ({ ...p, [l.id]: s }))} />
        </div>
      ))}
      {mock
        ? <MockPanel herd={herd} layout={layout} layouts={layouts} connected={connected} status={connected ? "LIVE" : offline ? "PREVIEW" : "OFFLINE"}
            page={pages[layout.id] ?? "today"} hidden={hidden} setHidden={setHidden}
            onPerson={setPerson} onPage={(to) => setJump((j) => ({ ...j, [layout.id]: { to } }))} onClose={() => setMock(false)} />
        : <button className="mock-tab" onClick={() => setMock(true)} aria-label="Open controls"><span className="icon">keyboard_double_arrow_left</span><span className="mock-tab-label">Controls</span></button>}
    </>
  );
}

function Screen({ herd, layout, fit, framed, jump, page, onScreen }: { herd: Herd; layout: Layout; fit: number; framed: boolean; jump?: { to: string }; page: string; onScreen: (s: string) => void }) {
  if (layout.surface === "phone") {
    return <div className="phone-stage"><div className="phone-fit" style={{ ["--fit" as string]: fit }}><PhoneApp herd={herd} layout={layout} onScreen={onScreen} jump={jump as { to: Tab } | undefined} /></div></div>;
  }
  const web = <WebApp herd={herd} layout={layout} jump={jump} onPage={onScreen} />;
  // On a computer the website sits in a scaled browser-window prototype; on small screens it fills the screen and reflows.
  if (framed) {
    return (
      <div className="proto-stage">
        <div className="browser" style={{ ["--fit" as string]: fit }}>
          <div className="browser-bar"><i /><i /><i /><span>lattis.app/{layout.role === "vet" ? "vet" : "ranch"}/{page}</span></div>
          <div className="browser-body">{web}</div>
        </div>
      </div>
    );
  }
  return web;
}
