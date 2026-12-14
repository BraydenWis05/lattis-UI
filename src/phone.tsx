// Phone app, matched to Figma "Final Flows" (KpTAmlBTHm3FlJIzwbTiuX), frames 25:4366, 25:4570, 25:5284, 25:6574.
import { createContext, useContext, useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { Cow, FeedItem, Herd, Layout, WidgetSpec } from "./types";
import { Icon, LEVEL_RANK } from "./components";
import { observe } from "./useLive";

type Tab = "today" | "herd" | "vet" | "map";
export type Dest = Tab | { cow: string } | { item: FeedItem } | { page: "coming" };
interface P { herd: Herd; layout: Layout; spec: WidgetSpec; go: (d: Dest) => void }
// Anything tappable opens a page: rows and buttons call go() from this context.
const Go = createContext<(d: Dest) => void>(() => {});

const TAG_COLOR: Record<string, string> = {
  orange: "var(--orange)", blue: "var(--blue)", green: "var(--green)", grey: "var(--grey-4)", light: "var(--grey-6)",
};
// The last pass, from the vision model if it has reported, else from the dataset.
const lastPass = (h: Herd) => (h.vision?.time ? `${h.vision.source ?? "Vista 1"} · ${h.vision.time}` : h.asOf.vista);
const worstCow = (h: Herd) => [...h.cows].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]).find((c) => LEVEL_RANK[c.level] >= 2);
// Case counts worked out from the cases themselves, not typed in.
function caseCounts(h: Herd) {
  const rows = h.phoneCases.rows;
  const urgent = rows.filter((r) => r.status === "Urgent").length + (h.phoneCases.featured ? 1 : 0);
  const withVet = rows.filter((r) => /dr\.|vet|sent/i.test(`${r.status} ${r.sub}`)).length + h.cases.filter((c) => c.id.startsWith("v-")).length;
  const home = rows.length - rows.filter((r) => /dr\.|vet|sent/i.test(`${r.status} ${r.sub}`)).length;
  const open = rows.length + (h.phoneCases.featured ? 1 : 0);
  return { urgent, withVet, home, open, closed: h.phoneCases.closedThisWeek };
}
const needsLook = (h: Herd) => h.cows.filter((c) => LEVEL_RANK[c.level] >= 2);

function Title({ lead, accent }: { lead: string; accent?: string }) {
  return <p className="ph-title">{lead}{accent && <> <span>{accent}</span></>}</p>;
}

function vetSummary(h: Herd) {
  const c = caseCounts(h);
  const flagged = h.cows.filter((x) => (x as { source?: string }).source === "vision" && LEVEL_RANK[x.level] >= 2).length;
  return [`${c.open} open`, c.withVet ? `${c.withVet} with the vet` : "", flagged ? `${h.vision?.source ?? "Vista"} flagged ${flagged} at ${h.vision?.time}` : ""].filter(Boolean).join(" · ");
}

function PhoneHeader({ herd, layout, spec, go }: P) {
  const n = needsLook(herd).length;
  const look = n === 0 ? undefined : n === 1 ? "1 cow needs a look." : `${n} cows need a look.`;
  const pastures = herd.pastures.map((p) => `${p.name} ${p.count}`).join(" · ");
  const worst = worstCow(herd);
  const map: Record<string, [string, string, string | undefined, string]> = {
    today: [herd.asOf.date, `Morning, ${layout.name}.`, look, herd.asOf.update],
    herd: ["Herd", `${herd.herdSize.toLocaleString("en-US")} head.`, n ? `${n} ${n === 1 ? "needs" : "need"} a look.` : undefined, `${pastures} · ${herd.asOf.update}`],
    vet: ["Care", "Cases.", n ? `${n} ${n === 1 ? "needs" : "need"} you right now.` : undefined, vetSummary(herd)],
    map: ["Map", `All ${herd.herdSize.toLocaleString("en-US")} in ${herd.pastures.length === 1 ? "one pasture" : `${["", "one", "two", "three", "four", "five"][herd.pastures.length] ?? herd.pastures.length} pastures`}.`, worst ? `Cow ${worst.id} is in the ${worst.pasture.replace(/ pasture$/i, "")}.` : undefined, `${lastPass(herd)} · ${pastures}`],
  };
  const [kicker, lead, accent, sub] = map[String(spec.screen)];
  return (
    <div className="ph-header">
      {spec.screen === "today" ? <button className="ph-kicker ph-link" onClick={() => go({ page: "coming" })}>{kicker} <Icon name="calendar_month" size={14} /></button> : <p className="ph-kicker">{kicker}</p>}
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
        <div><p className="ph-row-title">Nothing needs you right now</p><p className="ph-row-sub">{lastPass(herd)}: all {herd.herdSize.toLocaleString("en-US")} seen. Nothing out of the ordinary.</p></div>
      </div>
    );
  }
  return (
    <div className="ph-feature">
      {cow.photo && <button className="ph-photo ph-plain" onClick={() => go({ cow: cow.id })}><img src={cow.photo} alt={`Cow ${cow.id}`} /></button>}
      <div className="ph-tagline"><span className="mono">Cow {cow.id}</span><span style={{ color: cow.level === "Severe" ? "var(--red)" : "var(--orange)" }}>{cow.level === "Severe" ? "Urgent" : "Needs a look"}</span></div>
      <p className="ph-headline">{cow.headline ?? cow.issue}</p>
      <p className="ph-sub">{cow.detail ?? cow.pasture}</p>
      <button className="ph-btn-filled" onClick={() => go("vet")}><Icon name="folder_open" size={18} />Open her case</button>
    </div>
  );
}

function Row({ f, onClick }: { f: FeedItem; onClick?: () => void }) {
  const go = useContext(Go);
  return (
    <button className="ph-row" onClick={onClick ?? (() => go(f.id.startsWith("v-") ? { cow: f.id.split("-").pop()! } : { item: f }))}>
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
    <Section title="What they’re doing" right={lastPass(herd).toUpperCase()}>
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

// A timeline label is drawn only if it sits far enough from the last drawn one; the rest are listed below.
function labelled(due: { pos: number }[], i: number) {
  let last = -1;
  for (let j = 0; j <= i; j++) {
    const ok = due[j].pos >= 0.1 && (last < 0 || due[j].pos - due[last].pos >= 0.18);
    if (ok) { if (j === i) return true; last = j; }
  }
  return false;
}

function CalvingWatch({ herd }: P) {
  const c = herd.calving;
  return (
    <Section title="Calving watch" right={c.source}>
      <p className="ph-big">{c.due.length} due in the next 14 days</p>
      <div className="ph-timeline">
        <div className="line" />
        <i className="dot" style={{ left: 0 }} /><span className="day" style={{ left: 0 }}>Today</span>
        {c.due.map((d, i) => { return (
          <div key={d.cow} className={labelled(c.due, i) ? "" : "nolabel"}>
            <i className={`dot ${d.next ? "next" : ""}`} style={{ left: `${d.pos * 100}%` }} />
            <CowLink id={d.cow} className="cow" style={{ left: `${d.pos * 100}%`, color: d.next ? "var(--grey-4)" : "var(--ink)" }} />
            <span className="day" style={{ left: `${d.pos * 100}%`, transform: "translateX(-40%)" }}>{d.day}</span>
          </div>
        ); })}
        <span className="day" style={{ right: 0 }}>{c.window}</span>
      </div>
      {c.due.some((_, i) => !labelled(c.due, i)) && <p className="ph-row-sub">Also due: {c.due.filter((_, i) => !labelled(c.due, i)).map((d) => `Cow ${d.cow} ${d.day}`).join(" · ")}</p>}
    </Section>
  );
}

function CowLink({ id, className, style }: { id: string; className?: string; style?: React.CSSProperties }) {
  const go = useContext(Go);
  return <button className={`${className ?? ""} ph-plain`} style={style} onClick={() => go({ cow: id })}>Cow {id}</button>;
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
  // Any cow with a problem always shows, worst first; the listed ones follow.
  const flagged = [...herd.cows].filter((c) => LEVEL_RANK[c.level] >= 2).sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]).map((c) => c.id);
  const ids = [...new Set([...flagged, ...((spec.show as string[]) ?? herd.cows.map((c) => c.id))])];
  // A cow is only "worth knowing" if she has something to say (problem, treatment, calving).
  const cows = ids.map((id) => herd.cows.find((c) => c.id === id))
    .filter((c): c is Cow => !!c && (LEVEL_RANK[c.level] >= 2 || !!c.tag && c.tag !== "Needs a look"));
  if (cows.length === 0) return null;
  return (
    <Section title="Worth knowing">
      {cows.map((c) => <Row key={c.id} f={cowRow(c, !!spec.brief)} onClick={() => go({ cow: c.id })} />)}
    </Section>
  );
}

function CaseTabs({ herd }: P) {
  const c = caseCounts(herd);
  const label = (i: number, fallback: string) => herd.phoneCases.tabs[i]?.[0] ?? fallback;
  return <Tabs tabs={[[label(0, "Recent"), null], [label(1, "With the vet"), c.withVet], [label(2, "At home"), c.home], [label(3, "Archive"), c.closed]]} />;
}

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

function OpenCases({ herd, go }: P) {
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
          <button className="ph-btn-sm" onClick={() => go({ item: { id: "case-feat", thumb: f.photo, tag: f.updated, status: f.pill, statusColor: "orange", title: f.title, sub: f.sub, kind: "case" } })}>Open <Icon name="arrow_forward" size={16} /></button>
        </div>
      </div>}
      {c.rows.map((r) => <Row key={r.id} f={r} />)}
      {!f && !c.rows.length && <p className="ph-row-sub">No open cases.</p>}
    </Section>
  );
}

function ClosedLine({ herd, go }: P) {
  return (
    <div className="ph-closed">
      <span><Icon name="inventory_2" size={16} />{herd.phoneCases.closedThisWeek ? `${herd.phoneCases.closedThisWeek} closed this week` : "Nothing closed this week"}</span>
      <button className="ph-btn-sm" onClick={() => go({ item: { id: "archive", icon: "inventory_2", tag: "Archive", status: "Closed", statusColor: "grey", title: `${herd.phoneCases.closedThisWeek} case closed this week`, sub: "Closed cases stay here with their notes and treatments.", kind: "case" } })}>Archive <Icon name="chevron_right" size={16} /></button>
    </div>
  );
}

// Herd dot positions in the North and East pastures, from frame 25:6583.
const NORTH = [[74.4,49.6],[83.08,57.04],[93,47.12],[100.44,60.76],[68.2,64.48],[86.8,69.44],[109.12,52.08],[116.56,64.48],[78.12,76.88],[97.96,79.36],[124,55.8],[59.52,57.04],[105.4,73.16],[132.68,68.2],[90.52,39.68]];
const EAST = [[322.4,74.4],[334.8,81.84],[344.72,68.2],[328.6,93],[356.5,79.36],[313.1,86.8],[347.2,94.24],[365.8,69.44]];

function PastureMap({ herd }: P) {
  const apart = worstCow(herd);
  // Where to draw her: the pasture she's in. The walking path is Figma art for the North pasture only.
  const spot = !apart ? null : /east/i.test(apart.pasture) ? { x: 392, y: 160, path: false } : /south/i.test(apart.pasture) ? { x: 120, y: 222, path: false } : { x: 165, y: 123, path: true };
  const word = apart ? (apart.level === "Severe" ? "urgent" : /apart/i.test(apart.issue) ? "apart" : "look") : "";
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
        {apart && spot && <>
          {spot.path && a("path-214", 111.6, 68.2, 50.84, 50.84, "-1.22%")}
          <img src="./assets/map/halo-214.svg" alt="" style={{ position: "absolute", left: spot.x - 19.84, top: spot.y - 19.84, width: 39.68, height: 39.68 }} />
          <img src="./assets/map/cow214-dot.svg" alt="" style={{ position: "absolute", left: spot.x - 4.96, top: spot.y - 4.96, width: 9.92, height: 9.92 }} />
          <div className="tip" style={{ left: spot.x + 14, top: spot.y - 10 }}>{apart.id} · {word}</div>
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

function VistaLink({ herd, go }: P) {
  return <button className="ph-vista" onClick={() => go({ item: { id: "vista", icon: "flight", tag: "Vista 1", status: "Flying", statusColor: "blue", title: herd.map.vista, sub: herd.asOf.vista } })}><Icon name="flight" size={18} />{herd.map.vista}<Icon name="chevron_right" size={16} /></button>;
}

const phoneRegistry: Record<string, ComponentType<P>> = {
  PhoneHeader, FilterTabs, FeatureCow, FeedList, ActivityBar, CalvingWatch, WorthKnowing,
  CaseTabs, MightNeedCase, OpenCases, ClosedLine, PastureMap, Layers, VistaLink,
};

const NAV: [Tab, string][] = [["today", "Today"], ["herd", "Herd"], ["vet", "Vet"], ["map", "Map"]];

// ---- Detail pages (Final Flows 25:4707 Cow, 25:4470 Coming up). Built from data, for any cow or item.

function Back({ crumb }: { crumb?: string }) {
  const back = useContext(BackCtx);
  return <div className="ph-top"><button className="ph-back" onClick={back}><Icon name="arrow_back" size={18} />Back</button>{crumb && <span className="mono-xs">{crumb}</span>}</div>;
}
const BackCtx = createContext<() => void>(() => {});

function Pill({ level }: { level: Cow["level"] }) {
  const n = LEVEL_RANK[level];
  if (n < 2) return <span className="ph-pill calm">{level === "Watch" ? "Watching" : "Fine"}</span>;
  return <span className={`ph-pill ${level === "Severe" ? "red" : ""}`}><i />{level === "Severe" ? "Urgent" : "Needs a look"}</span>;
}

function CowPage({ herd, id, go }: { herd: Herd; id: string; go: (d: Dest) => void }) {
  const cow = herd.cows.find((c) => c.id === id);
  const due = herd.calving.due.find((d) => d.cow === id);
  const [tab, setTab] = useState("Now");
  if (!cow) return (
    <>
      <div className="ph-header"><Back crumb={`Herd / Cow ${id}`} /><p className="ph-title">Cow {id}</p>
        <p className="ph-sub">{due ? `Due to calve ${due.day}. Nothing else needs you.` : "Nothing needs you about her."}</p></div>
      <div className="ph-quiet"><Icon name="check_circle" size={20} /><div><p className="ph-row-title">Seen on the last Vista pass</p><p className="ph-row-sub">{herd.asOf.vista}</p></div></div>
    </>
  );
  const pct = Math.round((cow.movement.today / cow.movement.normal) * 100);
  const low = pct < 75;
  const scans = cow.temp.scans;
  const last = scans[scans.length - 1];
  const loT = cow.temp.normal - 2, hiT = cow.temp.normal + 2;
  const tTop = (v: number) => 40 - ((v - loT) / (hiT - loT)) * 30;
  const tabs: [string, number | null][] = [["Now", null], ["Her record", null], ["History", scans.length], ["Cases", LEVEL_RANK[cow.level] >= 2 ? 1 : 0]];
  return (
    <>
      <div className="ph-header">
        <Back crumb={`Herd / Cow ${cow.id}`} />
        <div className="ph-titlerow"><p className="ph-title">Cow {cow.id}</p><Pill level={cow.level} /></div>
        <p className="ph-sub">{[cow.issue, cow.pasture, due && `Due to calve ${due.day}`].filter(Boolean).join(" · ")}</p>
      </div>
      {cow.photo && <div className="ph-photo ph-media"><img src={cow.photo} alt={`Cow ${cow.id}`} /><span className="chip">{cow.photoChip ?? `COW ${cow.id}`}</span><span className="play"><Icon name="play_arrow" size={24} /></span></div>}
      <div className="ph-tabs">{tabs.map(([t, n]) => <button key={t} className={`ph-tab ${t === tab ? "on" : ""}`} onClick={() => setTab(t)}>{t}{n != null && <span className="mono-xs">{n}</span>}</button>)}</div>
      {tab === "Now" && <>
        <div className="ph-seen"><p className="mono-xs">LAST SEEN · {herd.asOf.vista.toUpperCase()}</p>
          <div className="row"><span className="t16">{cow.pasture}</span><button className="ph-link orange" onClick={() => go("map")}>Open in Map →</button></div></div>
        <Section title="Recent activity">
          <div className="ph-act"><i className={low ? "o" : ""} /><div><p className="mono-xs">TODAY</p><p>{cow.headline ?? cow.issue}</p></div></div>
          <div className="ph-act"><i className={low ? "o" : ""} /><div><p className="mono-xs">TODAY</p><p>Moving {pct}% of her normal</p></div></div>
        </Section>
        <div className="ph-actions">
          <button className="ph-btn-filled" onClick={() => { observe(`Cow ${cow.id}: open a case`, "Phone"); go("vet"); }}><Icon name="add_notes" size={18} />Open a case</button>
          <div className="two">
            <button className="ph-btn-soft" onClick={() => go({ item: { id: `ask-${cow.id}`, icon: "person_search", tag: `Cow ${cow.id}`, status: "Sent", statusColor: "blue", title: "Asked a hand to check her", sub: "They’ll get her photo and where she was last seen." } })}><Icon name="person_search" size={18} />Ask a hand</button>
            <button className="ph-btn-soft" onClick={() => go({ item: { id: `vista-${cow.id}`, icon: "flight_takeoff", tag: "Vista 1", status: "On its way", statusColor: "blue", title: `Vista is flying to Cow ${cow.id}`, sub: `${cow.pasture}. A new video in about 6 minutes.` } })}><Icon name="flight_takeoff" size={18} />Send Vista</button>
          </div>
        </div>
        <div className="ph-card">
          <p className="head"><Icon name="directions_walk" size={18} />Movement · Vista</p>
          <p className="big" style={low ? { color: "var(--orange)" } : undefined}>{low ? (pct < 60 ? "Half her normal" : "Below her normal") : "Her normal"}</p>
          <p className="ph-row-sub">{pct}% of her usual walking · last 72 h</p>
          <div className="ph-mv"><div className="band" /><span className="lbl">her normal</span><div className="bar" style={{ width: `${Math.min(pct, 100)}%`, background: low ? "var(--orange)" : "var(--blue)" }} /></div>
        </div>
        <div className="ph-card">
          <p className="head"><Icon name="thermometer" size={18} />Temperature · scans</p>
          <p className="big">{last ? `${last.value}°F on ${last.date}` : "Not scanned yet"}</p>
          <p className="ph-row-sub">Her normal is {cow.temp.normal}°F</p>
          <div className="ph-temp"><div className="band" />{scans.map((sc, i) => (
            <span key={sc.date} style={{ left: `${8 + (i * 80) / Math.max(scans.length - 1, 1)}%` }}><i style={{ top: tTop(sc.value) }} /><em>{sc.date}</em></span>))}</div>
        </div>
      </>}
      {tab !== "Now" && <div className="ph-list">{(tab === "History" ? scans.map((sc) => ({ id: sc.date, icon: "thermometer", tag: sc.date, status: Math.abs(sc.value - cow.temp.normal) > 1 ? "High" : "Normal", statusColor: Math.abs(sc.value - cow.temp.normal) > 1 ? "orange" : "grey", title: `Scanned ${sc.value}°F`, sub: cow.pasture }))
        : tab === "Cases" ? (LEVEL_RANK[cow.level] >= 2 ? [{ id: "c", icon: "folder_open", tag: "Open", status: cow.level === "Severe" ? "Urgent" : "Needs a look", statusColor: "orange", title: cow.issue, sub: "Opened today" }] : [])
        : [{ id: "r1", icon: "badge", tag: "Tag", status: "", statusColor: "grey", title: `Cow ${cow.id}`, sub: cow.pasture }, { id: "r2", icon: "vaccines", tag: "Health", status: "", statusColor: "grey", title: `Normal temperature ${cow.temp.normal}°F`, sub: `${scans.length} scans on file` }]
      ).map((f) => <Row key={f.id} f={f as FeedItem} />)}{tab === "Cases" && LEVEL_RANK[cow.level] < 2 && <p className="ph-row-sub">No cases for her.</p>}</div>}
    </>
  );
}

function ItemPage({ f, go }: { f: FeedItem; go: (d: Dest) => void }) {
  return (
    <>
      <div className="ph-header"><Back crumb={f.tag} /><p className="ph-title">{f.title}</p>
        <p className="ph-sub"><span style={{ color: TAG_COLOR[f.statusColor] ?? "var(--grey-4)" }}>{f.status}</span>{f.status && f.sub ? " · " : ""}{f.sub}</p></div>
      {f.thumb && <div className="ph-photo ph-media"><img src={f.thumb} alt="" /></div>}
      <div className="ph-actions">
        {f.kind === "case" || f.statusColor === "orange"
          ? <button className="ph-btn-filled" onClick={() => go("vet")}><Icon name="send" size={18} />Send to the vet</button>
          : <button className="ph-btn-soft" onClick={() => go("today")}><Icon name="check" size={18} />Got it</button>}
      </div>
    </>
  );
}

function ComingPage({ herd, go }: { herd: Herd; go: (d: Dest) => void }) {
  const today = parseInt(herd.asOf.date.replace(/\D+/g, " ").trim().split(" ").pop() ?? "5", 10) || 5;
  const month = herd.asOf.date.split(",").pop()?.trim().split(" ")[0] ?? "November";
  const marks: Record<number, [string, string, Dest?]> = {};
  herd.calving.due.forEach((d) => { const n = parseInt(d.day.replace(/\D/g, ""), 10); if (n) marks[n] = ["var(--orange)", `Cow ${d.cow} due to calve`, { cow: d.cow }]; });
  const extra: [number, string, string][] = [[7, "var(--brown)", "Move herd to East pasture"], [11, "var(--blue)", `Preg check, ${herd.cases.length ? "vet visit" : "vet"}`], [18, "var(--blue)", "Vet visit"]];
  extra.forEach(([n, c, t]) => { if (!marks[n]) marks[n] = [c, t]; });
  const first = 0; // the 1st falls on Sunday in this month
  const days = Array.from({ length: 30 }, (_, i) => i + 1);
  const coming = Object.entries(marks).map(([n, v]) => [Number(n), ...v] as const).filter(([n]) => n > today).sort((a, b) => a[0] - b[0]);
  return (
    <>
      <div className="ph-header"><Back /><Title lead={`${month}.`} accent={`${herd.calving.due.length} calves due in 10 days.`} />
        <p className="ph-sub">Calving, moves, vet visits and treatments in one place</p></div>
      <div className="ph-cal">
        <p className="mono">{month}</p>
        <div className="grid">{"SMTWTFS".split("").map((d, i) => <span key={i} className="dow">{d}</span>)}
          {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
          {days.map((d) => { const m = marks[d]; return (
            <button key={d} className={`day ${d < today ? "past" : ""} ${d === today ? "now" : ""}`} onClick={() => m?.[2] && go(m[2])}>{d}{m && <i style={{ background: m[0] }} />}</button>); })}
        </div>
      </div>
      <Section title="Today">
        <div className="ph-agenda"><span className="mono-xs">5:50 AM</span><span className="done">Vista check, {herd.herdSize} of {herd.herdSize} seen</span></div>
        <div className="ph-agenda"><span className="mono-xs">1:00 PM</span><span>Vista check, all pastures</span></div>
      </Section>
      <Section title="Coming up">
        {coming.map(([n, , t, dest]) => <button key={n} className="ph-agenda ph-plain" onClick={() => dest && go(dest)}><span className="mono-xs">{month.slice(0, 3)} {n}</span><span>{t}</span></button>)}
      </Section>
    </>
  );
}

export function PhoneApp({ herd, layout, onScreen }: { herd: Herd; layout: Layout; onScreen?: (s: string) => void }) {
  const [tab, setTab] = useState<Tab>("today");
  const [stack, setStack] = useState<Exclude<Dest, Tab>[]>([]);
  const go = (d: Dest) => {
    if (typeof d === "string") { setTab(d); setStack([]); } else setStack((s) => [...s, d]);
    document.querySelector(".ph-scroll")?.scrollTo(0, 0);
  };
  const back = () => setStack((s) => s.slice(0, -1));
  const top = stack[stack.length - 1];
  const specs = layout.tabs?.[tab] ?? layout.main;
  const screen = !top ? tab : "cow" in top ? `cow-${top.cow}` : "item" in top ? `item-${top.item.id}` : top.page;
  useEffect(() => { onScreen?.(screen); }, [screen]);
  return (
    <Go.Provider value={go}><BackCtx.Provider value={back}>
    <div className="phone2" data-screen={screen}>
      <div className="ph-status"><span>9:10</span><span className="lv"><img src="./assets/wifi.svg" width={19.333} height={14.333} alt="" /><img src="./assets/battery.svg" width={29.333} height={13.667} alt="" /></span></div>
      <div className="ph-scroll">
        <div className="ph-content" key={screen}>
          {!top ? specs.map((s, i) => {
            const W = phoneRegistry[s.type];
            return W ? <W key={`${tab}-${s.type}-${i}`} herd={herd} layout={layout} spec={s} go={go} /> : null;
          }) : "cow" in top ? <CowPage herd={herd} id={top.cow} go={go} />
            : "item" in top ? <ItemPage f={top.item} go={go} /> : <ComingPage herd={herd} go={go} />}
        </div>
      </div>
      <div className="ph-backdrop" />
      <nav className="ph-nav">
        {NAV.map(([t, label]) => t === tab ? (
          <button key={t} className="ph-nav-on" onClick={() => go(t)} aria-label={label}><img src={`./assets/nav-${t}-active.svg`} width={24} height={24} alt="" />{label}</button>
        ) : (
          <button key={t} className="ph-nav-btn" onClick={() => go(t)} aria-label={label}><img src={`./assets/nav-${t}.svg`} width={24} height={24} alt="" /></button>
        ))}
      </nav>
      <button className="ph-mic" aria-label="Say what you saw" onClick={() => { const t = prompt("What did you see?"); if (t) observe(t, layout.name); }}>
        <Icon name="mic" size={28} />
      </button>
    </div>
    </BackCtx.Provider></Go.Provider>
  );
}
