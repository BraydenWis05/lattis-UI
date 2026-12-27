import { useContext, type ComponentType } from "react";
import type { Herd, Layout, WidgetSpec } from "./types";
import { Icon, LEVEL_RANK, LEVEL_WORD, ListRow, Status, WebGo } from "./components";

export interface WidgetProps { herd: Herd; layout: Layout; spec: WidgetSpec }
type Part = Pick<WidgetProps, "herd">;

function greetingWord() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}

/** Page title. The orange clause only appears when something needs the person. */
function Greeting({ herd, layout }: WidgetProps) {
  const pool = layout.role === "vet" ? herd.cases : herd.cows;
  const needs = pool.filter((c) => LEVEL_RANK[c.level] >= 2).length;
  const noun = layout.role === "vet" ? (needs === 1 ? "case needs" : "cases need") : (needs === 1 ? "cow needs" : "cows need");
  const date = herd.asOf.date;
  return (
    <header>
      <div className="t-date" style={{ marginBottom: 12 }}>{date}</div>
      <h1 className="t-title">
        {greetingWord()}{layout.role === "all" ? "" : `, ${layout.fullName}`}.{" "}
        {needs > 0 ? <em>{needs} {noun} a look.</em> : <span>All quiet today.</span>}
      </h1>
    </header>
  );
}

function AttentionList({ herd, layout, spec }: WidgetProps) {
  const items = herd.entries
    .filter((e) => layout.role === "all" || e.audience.includes(layout.role))
    .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">{String(spec.title ?? "Today")}</span><span className="t-time">{items.length}</span></div>
      {items.map((e) => <ListRow key={e.id} e={e} compact={layout.surface === "phone"} />)}
    </section>
  );
}

export function ReadingCards({ herd, spec }: Pick<WidgetProps, "herd" | "spec">) {
  const go = useContext(WebGo);
  // The cow with the biggest problem takes this spot; the named cow shows when nothing is wrong.
  const worst = [...herd.cows].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level])[0];
  const named = herd.cows.find((c) => c.id === spec.cow);
  const cow = worst && LEVEL_RANK[worst.level] >= 2 && (!named || LEVEL_RANK[worst.level] > LEVEL_RANK[named.level]) ? worst : named ?? herd.cows[0];
  if (!cow) return null;
  const scans = cow.temp.scans;
  const last = scans[scans.length - 1];
  // Map temps to the band: band covers normal ±1°F.
  const y = (v: number) => 40 + Math.max(-30, Math.min(30, (cow.temp.normal - v) * 10));
  const pct = Math.round((cow.movement.today / cow.movement.normal) * 100);
  const moveLevel = pct < 50 ? "Elevated" : pct < 75 ? "Watch" : "Normal";
  return (
    <section>
      <div className="section-head">{spec.here ? <span className="t-side-head">Readings</span> : <button className="t-side-head w-plain" onClick={() => go({ cow: cow.id })}>Cow {cow.id}</button>}<Status level={cow.level} variant="tint" /></div>
      <div className="cards">
        <div className="card">
          <div className="card-head"><Icon name="directions_walk" size={18} />Movement · today</div>
          <div className="t-large" style={moveLevel !== "Normal" ? { color: "var(--orange)" } : undefined}>{pct}% of her normal</div>
          <div className="card-sub">{cow.pasture}{cow.issue ? ` · ${cow.issue}` : ""}</div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${Math.min(pct, 130) / 1.3}%`, background: moveLevel === "Normal" ? "var(--blue)" : "var(--orange)" }} />
            <div className="bar-normal" style={{ left: `${100 / 1.3}%` }} />
          </div>
        </div>
        <div className="card">
          <div className="card-head"><Icon name="thermometer" size={18} />Temperature · scans</div>
          <div className="t-large">Not scanned today</div>
          <div className="card-sub">{last ? `Last ${last.value}°F on ${last.date} · her normal is` : "No scans yet · her normal is"} {cow.temp.normal}°F</div>
          <div className="viz">
            <div className="band" /><div className="band-label">normal</div>
            {scans.map((s, i) => {
              const x = ((i + 1) / (scans.length + 1)) * 100;
              return <div key={s.date}><div className="pt" style={{ left: `${x}%`, top: y(s.value) }} /><div className="pt-label" style={{ left: `${x}%` }}>{s.date}</div></div>;
            })}
            <div className="pt today" style={{ left: "calc(100% - 6px)", top: 40 }} />
            <div className="pt-label today" style={{ left: "calc(100% - 16px)" }}>Today</div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HerdTable({ herd }: Part) {
  const go = useContext(WebGo);
  const cows = [...herd.cows].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">Herd</span><span className="t-time">{herd.herdSize} HEAD</span></div>
      <table className="table">
        <thead><tr><th>COW</th><th>PASTURE</th><th>MOVEMENT</th><th>STATUS</th></tr></thead>
        <tbody>
          {cows.map((c) => (
            <tr key={c.id} className="w-click" onClick={() => go({ cow: c.id })}>
              <td className="t-tag" style={{ fontSize: 13 }}><button className="w-plain">Cow {c.id}</button></td>
              <td>{c.pasture}</td>
              <td>{Math.round((c.movement.today / c.movement.normal) * 100)}%</td>
              <td><Status level={c.level} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function CaseList({ herd, layout, spec }: WidgetProps) {
  const go = useContext(WebGo);
  const cases = herd.cases
    .filter((c) => layout.role !== "rancher" || c.ranch === herd.ranch)
    .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">{String(spec.title ?? "Cases")}</span><span className="t-time">{cases.length} OPEN</span></div>
      {cases.map((c) => (
        <button key={c.id} className="row w-row" onClick={() => go({ caseId: c.id, cow: c.cow, ranch: c.ranch })}>
          <div className="row-text">
            <span className="t-kicker">{c.ranch.toUpperCase()} · COW {c.cow}</span>
            <span className="t-list">{c.title}</span>
            <span className="t-body">{c.next} · opened {c.opened}</span>
          </div>
          <Status level={c.level} variant={c.level === "Severe" ? "filled" : "dot"} label={LEVEL_WORD[c.level]} />
        </button>
      ))}
    </section>
  );
}

function DronePanel({ herd }: WidgetProps) {
  const go = useContext(WebGo);
  const f = herd.lastFlight;
  const v = herd.vision;
  const flagged = herd.cows.filter((c) => LEVEL_RANK[c.level] >= 2).length;
  return (
    <section>
      <div className="section-head"><span className="t-side-head">{v?.source ?? f.drone}</span><button className="btn-open" onClick={() => go("Map")}>Open the map</button></div>
      <div className="panel-row"><span className="t-label">Last check</span><span>{v?.time ?? f.time}, {v ? `${v.used} seen by the model` : `${f.seen} of ${herd.herdSize} seen`}</span></div>
      <div className="panel-row"><span className="t-label">Flagged</span><span style={flagged ? { color: "var(--orange)" } : undefined}>{flagged ? `${flagged} ${flagged === 1 ? "cow" : "cows"}` : "None"}</span></div>
      <div className="panel-row"><span className="t-label">Battery</span><span>{f.battery}</span></div>
    </section>
  );
}

/** Add a component here and any person's layout file can use it by name. */
export const registry: Record<string, ComponentType<WidgetProps>> = {
  Greeting, AttentionList, ReadingCards, HerdTable, CaseList, DronePanel,
};

export function RenderWidgets({ specs, herd, layout }: { specs: WidgetSpec[]; herd: Herd; layout: Layout }) {
  return (
    <>
      {specs.map((spec, i) => {
        const W = registry[spec.type];
        if (!W) return <div key={i} className="t-small">Unknown widget “{spec.type}”</div>;
        return <W key={`${spec.type}-${i}`} herd={herd} layout={layout} spec={spec} />;
      })}
    </>
  );
}
