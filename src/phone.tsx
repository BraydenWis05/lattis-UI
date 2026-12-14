// Phone app, matched to Figma "Final Flows" (KpTAmlBTHm3FlJIzwbTiuX), frames 25:4366, 25:4570, 25:5284, 25:6574.
import { useState, type ComponentType, type ReactNode } from "react";
import type { Cow, FeedItem, Herd, Layout, WidgetSpec } from "./types";
import { Icon, LEVEL_RANK } from "./components";
import { observe } from "./useLive";

type Tab = "today" | "herd" | "vet" | "map";
interface P { herd: Herd; layout: Layout; spec: WidgetSpec; go: (t: Tab) => void }

const TAG_COLOR: Record<string, string> = {
  orange: "var(--orange)", blue: "var(--blue)", green: "var(--green)", grey: "var(--grey-4)", light: "var(--grey-6)",
};
const needsLook = (h: Herd) => h.cows.filter((c) => LEVEL_RANK[c.level] >= 2);

function Title({ lead, accent }: { lead: string; accent?: string }) {
  return <p className="ph-title">{lead}{accent && <> <span>{accent}</span></>}</p>;
}

function PhoneHeader({ herd, layout, spec }: P) {
  const n = needsLook(herd).length;
  const look = n === 0 ? undefined : n === 1 ? "1 cow needs a look." : `${n} cows need a look.`;
  const pastures = herd.pastures.map((p) => `${p.name} ${p.count}`).join(" · ");
  const map: Record<string, [string, string, string | undefined, string]> = {
    today: [herd.asOf.date, `Morning, ${layout.name}.`, look, herd.asOf.update],
    herd: ["Herd", `${herd.herdSize} head.`, n ? `${n} needs a look.` : undefined, `${pastures} · ${herd.asOf.update}`],
    vet: ["Care", "Cases.", n ? `${n} needs you right now.` : undefined, herd.phoneCases.summary],
    map: ["Map", `All ${herd.herdSize} in ${herd.pastures.length === 3 ? "three" : herd.pastures.length} pastures.`, undefined, `Vista 1 at 5:50 AM · ${pastures}`],
  };
  const [kicker, lead, accent, sub] = map[String(spec.screen)];
  return (
    <div className="ph-header">
      <p className="ph-kicker">{kicker}</p>
      <Title lead={lead} accent={accent} />
      <p className="ph-sub">{sub}</p>
    </div>
  );
}

function Tabs({ tabs }: { tabs: [string, number | null][] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="ph-tabs">
      {tabs.map(([label, count], i) => (
        <button key={label} className={`ph-tab ${i === active ? "on" : ""}`} onClick={() => setActive(i)}>
          {label}{count != null && <span>{count}</span>}
        </button>
      ))}
    </div>
  );
}

function FilterTabs({ herd }: P) {
  const look = herd.phoneFeed.filter((f) => f.kind === "look").length;
  const fyi = herd.phoneFeed.filter((f) => f.kind === "fyi").length;
  const now = needsLook(herd).length;
  return <Tabs tabs={[["All", now + look + fyi], ["Needs you now", now], ["Needs a look", look], ["For your info", fyi]]} />;
}

function FeatureCow({ herd, go }: P) {
  const cow = [...herd.cows].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level])[0];
  if (!cow || LEVEL_RANK[cow.level] < 2) {
    // All-fine state: no photo, no orange, one calm line saying what was checked.
    return (
      <div className="ph-quiet">
        <Icon name="check_circle" size={20} />
        <div><p className="ph-row-title">Nothing needs you right now</p><p className="ph-row-sub">Vista 1 saw all {herd.herdSize} at 5:50 AM. Next pass 1:00 PM.</p></div>
      </div>
    );
  }
  return (
    <div className="ph-feature">
      <div className="ph-photo"><img src={cow.photo} alt={`Cow ${cow.id}`} /></div>
      <div className="ph-tagline"><span className="mono">Cow {cow.id}</span><span style={{ color: cow.level === "Severe" ? "var(--red)" : "var(--orange)" }}>{cow.level === "Severe" ? "Urgent" : "Needs a look"}</span></div>
      <p className="ph-headline">{cow.headline ?? cow.issue}</p>
      <p className="ph-sub">{cow.detail ?? cow.pasture}</p>
      <button className="ph-btn-filled" onClick={() => go("vet")}><Icon name="folder_open" size={18} />Open her case</button>
    </div>
  );
}

function Row({ f, onClick }: { f: FeedItem; onClick?: () => void }) {
  return (
    <button className="ph-row" onClick={onClick}>
      {f.thumb ? <img className="ph-thumb" src={f.thumb} alt="" /> : <span className="ph-icon-tile"><Icon name={f.icon ?? "info"} size={18} /></span>}
      <span className="ph-row-text">
        <span className="ph-row-meta"><span className="mono">{f.tag}</span><span style={{ color: TAG_COLOR[f.statusColor] ?? "var(--grey-4)" }}>{f.status}</span></span>
        <span className="ph-row-title">{f.title}</span>
        {f.sub && <span className="ph-row-sub">{f.sub}</span>}
      </span>
      <span className="ph-row-right">{f.right && <span>{f.right}</span>}<Icon name="chevron_right" size={18} /></span>
    </button>
  );
}

function FeedList({ herd }: P) {
  return <div className="ph-list">{herd.phoneFeed.map((f) => <Row key={f.id} f={f} />)}</div>;
}

function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="ph-section">
      <div className="ph-section-head"><span>{title}</span>{right != null && <span className="mono-xs">{right}</span>}</div>
      {children}
    </div>
  );
}

function ActivityBar({ herd }: P) {
  const a = herd.activity;
  const total = a.items.reduce((s, i) => s + i.count, 0);
  const shown = a.items.filter((i) => i.label === "Grazing" || i.alert);
  return (
    <Section title="What they’re doing" right={herd.asOf.vista}>
      <div className="ph-bar">{a.items.map((i) => <div key={i.label} style={{ background: i.color, flexGrow: Math.max(i.count / total, 0.009) }} />)}</div>
      <div className="ph-legend">
        {shown.map((i) => (
          <span key={i.label}><i style={{ background: i.color }} /><b style={i.alert ? { color: "var(--orange)" } : undefined}>{i.label}</b><em>{i.count}</em></span>
        ))}
      </div>
      <p className="ph-note">{a.note}<span>{a.noteAlert}</span></p>
    </Section>
  );
}

function CalvingWatch({ herd }: P) {
  const c = herd.calving;
  return (
    <Section title="Calving watch" right={c.source}>
      <p className="ph-big">{c.due.length} due in the next 14 days</p>
      <div className="ph-timeline">
        <div className="line" />
        <i className="dot" style={{ left: 0 }} /><span className="day" style={{ left: 0 }}>Today</span>
        {c.due.map((d) => (
          <div key={d.cow}>
            <i className={`dot ${d.next ? "next" : ""}`} style={{ left: `${d.pos * 100}%` }} />
            <span className="cow" style={{ left: `${d.pos * 100}%`, color: d.next ? "var(--grey-4)" : "var(--ink)" }}>Cow {d.cow}</span>
            <span className="day" style={{ left: `${d.pos * 100}%`, transform: "translateX(-40%)" }}>{d.day}</span>
          </div>
        ))}
        <span className="day" style={{ right: 0 }}>{c.window}</span>
      </div>
    </Section>
  );
}

function cowRow(c: Cow, brief?: boolean): FeedItem {
  const level = LEVEL_RANK[c.level] >= 2;
  return {
    id: c.id, thumb: c.photo, tag: `Cow ${c.id}`,
    status: level ? (c.level === "Severe" ? "Urgent" : "Needs a look") : c.tag ?? c.level,
    statusColor: level ? "orange" : c.tagColor ?? "grey",
    title: c.herdTitle ?? c.issue, sub: brief ? "" : c.herdSub ?? "", right: brief ? undefined : c.right,
  };
}

function WorthKnowing({ herd, spec, go }: P) {
  const ids = (spec.show as string[]) ?? herd.cows.map((c) => c.id);
  // A cow is only "worth knowing" if she has something to say (problem, treatment, calving).
  const cows = ids.map((id) => herd.cows.find((c) => c.id === id))
    .filter((c): c is Cow => !!c && (LEVEL_RANK[c.level] >= 2 || !!c.tag && c.tag !== "Needs a look"));
  if (cows.length === 0) return null;
  return (
    <Section title="Worth knowing">
      {cows.map((c) => <Row key={c.id} f={cowRow(c, !!spec.brief)} onClick={() => go("vet")} />)}
    </Section>
  );
}

function CaseTabs({ herd }: P) { return <Tabs tabs={herd.phoneCases.tabs} />; }

function MightNeedCase({ herd }: P) {
  const [hidden, setHidden] = useState<string[]>([]);
  const list = herd.suggestions.filter((s) => !hidden.includes(s.id));
  if (list.length === 0) return null; // all-fine state: section disappears
  return (
    <Section title="Might need a case" right={list.length + 1}>
      {list.map((s) => (
        <div key={s.id} className="ph-suggest">
          <img src={s.photo} alt="" />
          <div>
            <p className="mono-xs">{s.source}</p>
            <p className="t15">{s.title}</p>
            <p className="alert">{s.alert}</p>
            <p className="small">{s.detail}</p>
            <div className="btns">
              <button className="ph-btn-sm dark" onClick={() => observe(`${s.title}: ${s.alert}`, "Vista 1")}><Icon name="folder_open" size={16} />Open a case</button>
              <button className="ph-btn-sm" onClick={() => setHidden([...hidden, s.id])}>She’s fine</button>
            </div>
          </div>
        </div>
      ))}
    </Section>
  );
}

function OpenCases({ herd }: P) {
  const c = herd.phoneCases; const f = c.featured;
  return (
    <Section title="Open cases" right={c.openCount}>
      {f && <div className="ph-case">
        <div className="ph-photo"><img src={f.photo} alt="" /><span className="pill"><Icon name="emergency" size={12} />{f.pill}</span></div>
        <p className="mono-xs">{f.updated}</p>
        <p className="t16">{f.title}</p>
        <p className="ph-row-sub">{f.sub}</p>
        <div className="foot">
          <span className="state"><Icon name="stethoscope" size={16} />{f.state}</span>
          <button className="ph-btn-sm">Open <Icon name="arrow_forward" size={16} /></button>
        </div>
      </div>}
      {c.rows.map((r) => <Row key={r.id} f={r} />)}
    </Section>
  );
}

function ClosedLine({ herd }: P) {
  return (
    <div className="ph-closed">
      <span><Icon name="inventory_2" size={16} />{herd.phoneCases.closedThisWeek} closed this week</span>
      <button className="ph-btn-sm">Archive <Icon name="chevron_right" size={16} /></button>
    </div>
  );
}

// Herd dot positions in the North and East pastures, from frame 25:6583.
const NORTH = [[74.4,49.6],[83.08,57.04],[93,47.12],[100.44,60.76],[68.2,64.48],[86.8,69.44],[109.12,52.08],[116.56,64.48],[78.12,76.88],[97.96,79.36],[124,55.8],[59.52,57.04],[105.4,73.16],[132.68,68.2],[90.52,39.68]];
const EAST = [[322.4,74.4],[334.8,81.84],[344.72,68.2],[328.6,93],[356.5,79.36],[313.1,86.8],[347.2,94.24],[365.8,69.44]];

function PastureMap({ herd }: P) {
  const apart = herd.cows.find((c) => LEVEL_RANK[c.level] >= 2);
  // All-fine state: the herd is drawn without a highlighted cow, path or orange legend.
  const a = (src: string, l: number, t: number, w: number, h: number, inset?: string) => (
    <div style={{ position: "absolute", left: l, top: t, width: w, height: h }}>
      <img src={`./assets/map/${src}.svg`} alt="" style={{ position: "absolute", inset: inset ?? 0, width: inset ? undefined : "100%", height: inset ? undefined : "100%", display: "block" }} />
    </div>
  );
  return (
    <div className="ph-map">
      <div className="ph-map-inner">
        {a("north-pasture", 0, 0, 291.4, 186, "-0.17% -0.11%")}
        {a("east-pasture", 235.6, 0, 240.56, 260.4, "-0.12% -0.13%")}
        {a("south-pasture", 0, 155, 266.6, 105.4, "-0.29% -0.12%")}
        {a("creek", 0, 86.8, 476.16, 117.8, "-1.32% -0.33%")}
        {a("fence", 37.2, 18.6, 210.8, 6.2, "-7.5% -0.22%")}
        <span className="lbl" style={{ left: 14.88, top: 12.4 }}>NORTH PASTURE</span>
        <span className="lbl" style={{ left: 372, top: 14.88 }}>EAST PASTURE</span>
        <span className="lbl" style={{ left: 14.88, top: 280.24 }}>SOUTH PASTURE</span>
        <span className="lbl" style={{ left: 396.8, top: 230.64 }}>BARN</span>
        <div className="barn" />
        {[...NORTH, ...EAST].map(([l, t], i) => <img key={i} src="./assets/map/cow-dot.svg" alt="" style={{ position: "absolute", left: l, top: t, width: 4.34, height: 4.34 }} />)}
        {apart && <>
          {a("path-214", 111.6, 68.2, 50.84, 50.84, "-1.22%")}
          <img src="./assets/map/halo-214.svg" alt="" style={{ position: "absolute", left: 145.08, top: 102.92, width: 39.68, height: 39.68 }} />
          <img src="./assets/map/cow214-dot.svg" alt="" style={{ position: "absolute", left: 159.96, top: 117.8, width: 9.92, height: 9.92 }} />
          <div className="tip">{apart.id} · apart</div>
        </>}
        {apart && <><img src="./assets/map/legend-214.svg" alt="" className="lg" style={{ left: 286.44 }} /><span className="lbl" style={{ left: 295.12, top: 280.24 }}>Cow {apart.id}</span></>}
        <img src="./assets/map/legend-herd.svg" alt="" className="lg" style={{ left: 337.9 }} /><span className="lbl" style={{ left: 346.58, top: 280.24 }}>Rest of the herd</span>
        <img src="./assets/map/legend-creek.svg" alt="" className="lg" style={{ left: 429.66 }} /><span className="lbl" style={{ left: 438.34, top: 280.24 }}>Creek</span>
      </div>
    </div>
  );
}

function Layers({ herd }: P) {
  const [on, setOn] = useState(herd.map.layers.map((l) => l.on));
  return (
    <Section title="Layers">
      {herd.map.layers.map((l, i) => (
        <div key={l.label} className="ph-layer">
          <img src={l.dot} alt="" width={8} height={8} /><span>{l.label}</span>
          <button onClick={() => setOn(on.map((v, j) => (j === i ? !v : v)))} aria-pressed={on[i]} className={`ph-toggle ${on[i] ? "" : "off"}`}>
            <img src="./assets/toggle-on.svg" alt="" width={32} height={18} />
          </button>
        </div>
      ))}
    </Section>
  );
}

function VistaLink({ herd }: P) {
  return <button className="ph-vista"><Icon name="flight" size={18} />{herd.map.vista}<Icon name="chevron_right" size={16} /></button>;
}

const phoneRegistry: Record<string, ComponentType<P>> = {
  PhoneHeader, FilterTabs, FeatureCow, FeedList, ActivityBar, CalvingWatch, WorthKnowing,
  CaseTabs, MightNeedCase, OpenCases, ClosedLine, PastureMap, Layers, VistaLink,
};

const NAV: [Tab, string][] = [["today", "Today"], ["herd", "Herd"], ["vet", "Vet"], ["map", "Map"]];

export function PhoneApp({ herd, layout }: { herd: Herd; layout: Layout }) {
  const [tab, setTab] = useState<Tab>("today");
  const specs = layout.tabs?.[tab] ?? layout.main;
  return (
    <div className="phone2" data-screen={tab}>
      <div className="ph-status"><span>9:10</span><span className="lv"><img src="./assets/wifi.svg" width={19.333} height={14.333} alt="" /><img src="./assets/battery.svg" width={29.333} height={13.667} alt="" /></span></div>
      <div className="ph-scroll">
        <div className="ph-content">
          {specs.map((s, i) => {
            const W = phoneRegistry[s.type];
            return W ? <W key={`${tab}-${s.type}-${i}`} herd={herd} layout={layout} spec={s} go={setTab} /> : null;
          })}
        </div>
      </div>
      <div className="ph-backdrop" />
      <nav className="ph-nav">
        {NAV.map(([t, label]) => t === tab ? (
          <span key={t} className="ph-nav-on"><img src={`./assets/nav-${t}-active.svg`} width={24} height={24} alt="" />{label}</span>
        ) : (
          <button key={t} className="ph-nav-btn" onClick={() => setTab(t)} aria-label={label}><img src={`./assets/nav-${t}.svg`} width={24} height={24} alt="" /></button>
        ))}
      </nav>
      <button className="ph-mic" aria-label="Say what you saw" onClick={() => { const t = prompt("What did you see?"); if (t) observe(t, layout.name); }}>
        <Icon name="mic" size={28} />
      </button>
    </div>
  );
}
