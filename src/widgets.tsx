import type { ComponentType } from "react";
import type { Herd, Layout, WidgetSpec } from "./types";
import { Icon, LEVEL_RANK, LEVEL_WORD, ListRow, Status } from "./components";

export interface WidgetProps { herd: Herd; layout: Layout; spec: WidgetSpec }

function greetingWord() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}

/** Page title. The orange clause only appears when something needs the person. */
function Greeting({ herd, layout }: WidgetProps) {
  const pool = layout.role === "vet" ? herd.cases : herd.cows;
  const needs = pool.filter((c) => LEVEL_RANK[c.level] >= 2).length;
  const noun = layout.role === "vet" ? (needs === 1 ? "case needs" : "cases need") : (needs === 1 ? "cow needs" : "cows need");
  const date = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  return (
    <header>
      <div className="t-date" style={{ marginBottom: 12 }}>{date}</div>
      <h1 className="t-title">
        {greetingWord()}, {layout.fullName}.{" "}
        {needs > 0 ? <em>{needs} {noun} a look.</em> : <span>All quiet today.</span>}
      </h1>
    </header>
  );
}

function AttentionList({ herd, layout, spec }: WidgetProps) {
  const items = herd.entries
    .filter((e) => e.audience.includes(layout.role))
    .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">{String(spec.title ?? "Today")}</span><span className="t-time">{items.length}</span></div>
      {items.map((e) => <ListRow key={e.id} e={e} compact={layout.surface === "phone"} />)}
    </section>
  );
}

function ReadingCards({ herd, spec }: WidgetProps) {
  const cow = herd.cows.find((c) => c.id === spec.cow) ?? herd.cows[0];
  const scans = cow.temp.scans;
  const last = scans[scans.length - 1];
  // Map temps to the band: band covers normal ±1°F.
  const y = (v: number) => 40 + Math.max(-30, Math.min(30, (cow.temp.normal - v) * 10));
  const pct = Math.round((cow.movement.today / cow.movement.normal) * 100);
  const moveLevel = pct < 50 ? "Elevated" : pct < 75 ? "Watch" : "Normal";
  return (
    <section>
      <div className="section-head"><span className="t-side-head">Cow #{cow.id}</span><Status level={cow.level} variant="tint" /></div>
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
          <div className="card-sub">Last {last.value}°F on {last.date} · her normal is {cow.temp.normal}°F</div>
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

function HerdTable({ herd }: WidgetProps) {
  const cows = [...herd.cows].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">Herd</span><span className="t-time">{herd.herdSize} HEAD</span></div>
      <table className="table">
        <thead><tr><th>COW</th><th>PASTURE</th><th>MOVEMENT</th><th>STATUS</th></tr></thead>
        <tbody>
          {cows.map((c) => (
            <tr key={c.id}>
              <td className="t-tag" style={{ fontSize: 13 }}>Cow #{c.id}</td>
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
  const cases = herd.cases
    .filter((c) => layout.role === "vet" || c.ranch === herd.ranch)
    .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">{String(spec.title ?? "Cases")}</span><span className="t-time">{cases.length} OPEN</span></div>
      {cases.map((c) => (
        <div key={c.id} className="row" style={{ minHeight: 0 }}>
          <div className="row-text">
            <span className="t-kicker">{c.ranch.toUpperCase()} · COW #{c.cow}</span>
            <span className="t-list">{c.title}</span>
            <span className="t-body">{c.next} · opened {c.opened}</span>
          </div>
          <Status level={c.level} variant={c.level === "Severe" ? "filled" : "dot"} label={LEVEL_WORD[c.level]} />
        </div>
      ))}
    </section>
  );
}

function DronePanel({ herd }: WidgetProps) {
  const f = herd.lastFlight;
  return (
    <section>
      <div className="t-side-head" style={{ marginBottom: 8 }}>{f.drone}</div>
      <div className="panel-row"><span className="t-label">Last check</span><span>{f.time}, {f.seen} of {herd.herdSize} seen</span></div>
      <div className="panel-row"><span className="t-label">Battery</span><span>{f.battery}</span></div>
    </section>
  );
}

/** Live head count from the drone's vision model: seen vs expected. */
function DroneCount({ herd, layout }: WidgetProps) {
  const f = herd.lastFlight;
  const missing = herd.herdSize - f.seen;
  const pct = Math.min(100, (f.seen / herd.herdSize) * 100);
  return (
    <section>
      <div className="section-head"><span className="t-side-head">Head count · {f.drone}</span><span className="t-time">{f.time}</span></div>
      <div className={layout.surface === "phone" ? "t-large" : "t-large"} style={missing > 0 ? { color: "var(--orange)" } : undefined}>
        {f.seen.toLocaleString()} of {herd.herdSize.toLocaleString()} seen{missing > 0 ? ` · ${missing} missing` : ""}
      </div>
      <div className="bar-track" style={{ marginTop: 12 }}>
        <div className="bar-fill" style={{ width: `${pct}%`, background: missing > 0 ? "var(--orange)" : "var(--blue)" }} />
      </div>
    </section>
  );
}

/** Add a component here and any person's layout file can use it by name. */
export const registry: Record<string, ComponentType<WidgetProps>> = {
  Greeting, DroneCount, AttentionList, ReadingCards, HerdTable, CaseList, DronePanel,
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
