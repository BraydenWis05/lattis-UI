// The website: every menu item, row and button opens a page. Used by both the rancher and the vet.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Cow, Entry, Herd, Layout, Level } from "./types";
import { Icon, LEVEL_RANK, LEVEL_WORD, ListRow, Sidebar, Status, WebGo, type WebDest } from "./components";
import { HerdTable, ReadingCards, RenderWidgets } from "./widgets";
import { PastureMap } from "./phone";
import { addEvent, askHand, checkEntry, closeCase, cowOf, endTreatment, markFine, monthOf, openCase, openCases, removeEvent, sameCow, sendToVet, startTreatment, toggleLayer, treated, vetReply, type OpenCase } from "./actions";

interface P { herd: Herd; layout: Layout; go: (d: WebDest) => void }

function Page({ kicker, title, accent, sub, children }: { kicker?: string; title: string; accent?: string; sub?: string; children?: ReactNode }) {
  return <>
    <header>{kicker && <div className="t-date" style={{ marginBottom: 12 }}>{kicker}</div>}<h1 className="t-title">{title}{accent && <> <em>{accent}</em></>}</h1>{sub && <p className="t-body w-sub">{sub}</p>}</header>
    {children}
  </>;
}
function Block({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return <section><div className="section-head"><span className="t-side-head">{title}</span>{right != null && <span className="t-time">{right}</span>}</div>{children}</section>;
}
function Filters({ options, value, onChange }: { options: [string, string, number?][]; value: string; onChange: (v: string) => void }) {
  return <div className="w-tabs" role="tablist">{options.map(([k, label, n]) => <button key={k} role="tab" aria-selected={k === value} className={k === value ? "on" : ""} onClick={() => onChange(k)}>{label}{n != null && <span>{n}</span>}</button>)}</div>;
}
const Btn = ({ icon, filled, onClick, children }: { icon?: string; filled?: boolean; onClick?: () => void; children: ReactNode }) =>
  <button className={filled ? "btn-filled" : "btn-open w-btn"} onClick={onClick}>{icon && <Icon name={icon} size={18} />}{children}</button>;
const Nothing = ({ children }: { children: ReactNode }) => <p className="t-body w-none">{children}</p>;

function HerdPage({ herd }: P) {
  const [show, setShow] = useState("all"); const [q, setQ] = useState("");
  const needs = herd.cows.filter((c) => LEVEL_RANK[c.level] >= 2), watch = herd.cows.filter((c) => c.level === "Watch");
  const list = (show === "needs" ? needs : show === "watch" ? watch : herd.cows).filter((c) => !q || `${c.id} ${c.pasture} ${c.issue}`.toLowerCase().includes(q.toLowerCase().replace(/^cow\s*/, "")));
  return <Page kicker="Herd" title={`${herd.herdSize.toLocaleString("en-US")} head.`} accent={needs.length ? `${needs.length} ${needs.length === 1 ? "needs" : "need"} a look.` : undefined} sub={herd.pastures.map((p) => `${p.name} ${p.count.toLocaleString("en-US")}`).join(" · ")}>
    <div className="w-bar"><Filters value={show} onChange={setShow} options={[["all", "All on file", herd.cows.length], ["needs", "Needs a look", needs.length], ["watch", "Watch", watch.length]]} />
      <input className="w-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a cow or pasture" aria-label="Find a cow or pasture" /></div>
    {list.length ? <HerdTable herd={{ ...herd, cows: list }} /> : <Nothing>No cows match that.</Nothing>}
  </Page>;
}

function MapPage({ herd, go }: P) {
  const flagged = herd.cows.filter((c) => LEVEL_RANK[c.level] >= 2);
  return <Page kicker="Map" title={`${herd.herdSize.toLocaleString("en-US")} head in ${herd.pastures.length} ${herd.pastures.length === 1 ? "pasture" : "pastures"}.`} sub={herd.map.vista}>
    <div className="w-map"><PastureMap herd={herd} go={(d) => { if (typeof d === "object" && "cow" in d) go({ cow: d.cow }); }} /></div>
    <div className="w-bar">{herd.map.layers.map((l, i) => <label key={l.label} className="w-check"><input type="checkbox" checked={l.on} onChange={() => toggleLayer(i)} />{l.label}</label>)}</div>
    <Block title="Who to go to" right={flagged.length}>{flagged.length ? <CowRows cows={flagged} go={go} /> : <Nothing>Nobody needs you right now.</Nothing>}</Block>
  </Page>;
}

function CowRows({ cows, go }: { cows: Cow[]; go: P["go"] }) {
  return <>{cows.map((c) => <button key={c.id} className="row w-row" onClick={() => go({ cow: c.id })}><div className="row-text"><span className="t-kicker">Cow {c.id}</span><span className="t-list">{c.herdTitle ?? (c.issue || "Nothing to report")}</span><span className="t-body">{c.herdSub ?? c.pasture}</span></div><Status level={c.level} variant="dot" /></button>)}</>;
}

function CalendarPage({ herd, go }: P) {
  const m = monthOf(herd); const [day, setDay] = useState(m.today); const [text, setText] = useState("");
  const on = m.on(day);
  return <Page kicker="Calendar" title={`${m.name}.`} accent={herd.calving.due.length ? `${herd.calving.due.length} ${herd.calving.due.length === 1 ? "calf" : "calves"} due.` : undefined} sub="Calving, moves and vet visits in one place">
    <div className="w-cal">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d} className="t-label">{d}</span>)}
      {Array.from({ length: m.first }, (_, i) => <span key={`b${i}`} />)}
      {Array.from({ length: m.len }, (_, i) => i + 1).map((d) => <button key={d} className={`${d === day ? "on" : ""} ${d === m.today ? "now" : ""}`} aria-pressed={d === day} onClick={() => setDay(d)}><b>{d}</b>{m.on(d).slice(0, 2).map((x) => <span key={x.id} style={{ color: x.color }}>{x.title}</span>)}</button>)}
    </div>
    <Block title={`${m.name} ${day}${day === m.today ? " · today" : ""}`}>
      {on.map((x) => <div key={x.id} className="row w-short"><span className="t-list row-text">{x.title}</span>{x.cow && <Btn onClick={() => go({ cow: x.cow! })}>Open Cow {x.cow}</Btn>}{x.removable && <Btn onClick={() => removeEvent(x.id)}>Take off the calendar</Btn>}</div>)}
      {!on.length && <Nothing>Nothing planned.</Nothing>}
      <form className="w-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) addEvent(day, text.trim()); setText(""); }}><input className="w-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Move herd to East pasture" aria-label="What to plan" /><button className="btn-filled">Add to {m.name.slice(0, 3)} {day}</button></form>
    </Block>
    <Block title="Coming up" right={m.coming.length}>{m.coming.map((x) => <button key={x.id} className="row w-row w-short" onClick={() => (x.cow ? go({ cow: x.cow }) : setDay(x.day))}><span className="t-time" style={{ width: 60 }}>{m.short(x)}</span><span className="t-list">{x.title}</span></button>)}{!m.coming.length && <Nothing>Nothing coming up.</Nothing>}</Block>
  </Page>;
}

function CaseRows({ cases, go }: { cases: OpenCase[]; go: P["go"] }) {
  return <>{cases.map((c) => <button key={c.id} className="row w-row" onClick={() => go({ caseId: c.id, cow: c.cow, ranch: c.ranch })}><div className="row-text"><span className="t-kicker">{c.ranch.toUpperCase()} · COW {c.cow}</span><span className="t-list">{c.title}</span><span className="t-body">{c.note}</span></div><Status level={c.level} variant="dot" /></button>)}</>;
}
const visible = (herd: Herd, layout: Layout) => openCases(herd).filter((c) => layout.role === "all" || (layout.role === "vet" ? c.withVet && herd.cases.some((x) => x.id === c.id) : c.ranch === herd.ranch));

function CasesPage({ herd, layout, go, ranch }: P & { ranch?: string }) {
  const [show, setShow] = useState("open");
  const vet = layout.role === "vet";
  const cases = visible(herd, layout).filter((c) => !ranch || c.ranch === ranch);
  const closed = (herd.closed ?? []).filter((c) => (ranch ? c.ranch === ranch : layout.role !== "rancher" || c.ranch === herd.ranch));
  const list = show === "vet" ? cases.filter((c) => c.withVet) : show === "home" ? cases.filter((c) => !c.withVet) : show === "urgent" ? cases.filter((c) => c.level === "Severe") : cases;
  return <Page kicker={ranch ? "Ranchers" : vet ? "Cases" : "Care"} title={ranch ?? `${cases.length} open ${cases.length === 1 ? "case" : "cases"}.`} sub={vet ? "Only what ranchers have sent you." : "Dr. Ruiz only sees a case after you send it."}>
    <Filters value={show} onChange={setShow} options={[["open", "Open", cases.length], ...(vet ? [["urgent", "Urgent", cases.filter((c) => c.level === "Severe").length]] : [["vet", "With Dr. Ruiz", cases.filter((c) => c.withVet).length], ["home", "At home", cases.filter((c) => !c.withVet).length]]) as [string, string, number][], ["closed", "Closed", closed.length]]} />
    <section>{show === "closed" ? closed.map((c) => <div key={c.id} className="row w-short"><div className="row-text"><span className="t-kicker">{c.ranch.toUpperCase()} · COW {c.cow}</span><span className="t-list">{c.title}</span></div><span className="t-time">{c.next}</span></div>) : <CaseRows cases={list} go={go} />}
      {(show === "closed" ? closed : list).length === 0 && <Nothing>{show === "closed" ? "Nothing closed since this dataset was opened." : "Nothing here."}</Nothing>}</section>
  </Page>;
}

function CasePage({ herd, layout, go, cow, ranch }: P & { cow: string; ranch: string }) {
  const [text, setText] = useState(""); const [sent, setSent] = useState("");
  const c = visible(herd, layout).find((x) => x.ranch === ranch && sameCow(x.cow, cow));
  const animal = ranch === herd.ranch ? herd.cows.find((x) => sameCow(x.id, cow)) : undefined;
  const canAnswer = layout.role !== "rancher" && herd.cases.some((x) => x.id === c?.id);
  if (!c) return <Page kicker={ranch} title={`Cow ${cow}.`} sub="This case is closed."><div className="w-bar"><Btn onClick={() => go("Cases")}>See open cases</Btn></div></Page>;
  return <Page kicker={`${ranch} · Cow ${c.cow}`} title={`${c.title}.`} sub={c.note}>
    <div className="w-bar"><Status level={c.level} variant="tint" label={LEVEL_WORD[c.level]} />
      {layout.role !== "vet" && !c.withVet && <Btn filled icon="send" onClick={() => sendToVet(c.cow)}>Send to Dr. Ruiz</Btn>}
      {animal && <Btn icon="monitor_heart" onClick={() => go({ cow: animal.id })}>Open Cow {animal.id}</Btn>}
      <Btn icon="inventory_2" onClick={() => closeCase(c.cow, ranch)}>Close this case</Btn></div>
    {canAnswer && <Block title={layout.role === "vet" ? "Write back" : "Dr. Ruiz’s answer"}><form className="w-form" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; vetReply(c.id, text.trim(), layout.role === "vet" ? layout.name : "Dr. Ruiz"); setSent(text.trim()); setText(""); }}><input className="w-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Keep her penned, I’ll be out at 11:20 AM" aria-label="Write back to the rancher" /><button className="btn-filled">Send to {ranch}</button></form>{sent && <Nothing>Sent: “{sent}”</Nothing>}</Block>}
    {animal ? <ReadingCards herd={{ ...herd, cows: [animal] }} spec={{ type: "ReadingCards", cow: animal.id }} /> : <Nothing>No readings shared for this cow.</Nothing>}
  </Page>;
}

function CowPage({ herd, layout, go, id }: P & { id: string }) {
  const [asked, setAsked] = useState(false);
  const c = herd.cows.find((x) => sameCow(x.id, id));
  const due = herd.calving.due.find((d) => sameCow(d.cow, id));
  const kase = visible(herd, layout).find((x) => x.ranch === herd.ranch && sameCow(x.cow, id));
  const rancher = layout.role !== "vet";
  if (!c) return <Page kicker="Herd" title={`Cow ${id}.`} sub={due ? `Due to calve ${due.day}. Nothing else needs you.` : "No readings on file for her yet."} />;
  const flagged = LEVEL_RANK[c.level] >= 2;
  return <Page kicker={`Herd · ${c.pasture}`} title={`Cow ${c.id}.`} sub={[c.headline ?? c.issue, c.detail, due && `Due to calve ${due.day}`].filter(Boolean).join(" · ") || "Nothing out of the ordinary."}>
    <div className="w-bar"><Status level={c.level} variant="tint" />
      {kase ? <Btn filled icon="folder_open" onClick={() => go({ caseId: kase.id, cow: kase.cow, ranch: kase.ranch })}>Open her case</Btn> : rancher && <Btn filled icon="folder_open" onClick={() => openCase(c.id)}>Start a case</Btn>}
      {rancher && !kase?.withVet && <Btn icon="send" onClick={() => sendToVet(c.id)}>Send to Dr. Ruiz</Btn>}
      {rancher && flagged && <Btn icon="check" onClick={() => markFine(c.id)}>She’s fine</Btn>}
      {rancher && <Btn icon="person_search" onClick={() => { askHand(c, layout.name); setAsked(true); }}>{asked ? "Asked a hand" : "Ask a hand to check"}</Btn>}
      {rancher && <Btn icon="map" onClick={() => go("Map")}>See her on the map</Btn>}</div>
    {c.photo && <img className="w-photo" src={c.photo} alt={`Cow ${c.id}`} />}
    <ReadingCards herd={{ ...herd, cows: [c] }} spec={{ type: "ReadingCards", cow: c.id, here: true }} />
    <Block title="Temperature scans" right={c.temp.scans.length}>{c.temp.scans.map((s, i) => <div key={i} className="panel-row"><span className="t-label">{s.date}</span><span style={Math.abs(s.value - c.temp.normal) > 1 ? { color: "var(--orange)" } : undefined}>{s.value}°F, her normal is {c.temp.normal}°F</span></div>)}{!c.temp.scans.length && <Nothing>Not scanned yet.</Nothing>}</Block>
  </Page>;
}

function EntryPage({ herd, layout, go, id }: P & { id: string }) {
  const open = herd.entries.find((x) => x.id === id);
  const e = open ?? herd.checked?.find((x) => x.id === id);
  if (!e) return <Page kicker="Records" title="Already taken care of." ><div className="w-bar"><Btn onClick={() => go("Today")}>Back to Today</Btn></div></Page>;
  const cow = cowOf(herd, e);
  return <Page kicker={`${e.kicker}${e.time ? ` · ${e.time}` : ""}`} title={/[.?!]$/.test(e.title) ? e.title : `${e.title}.`} sub={e.sub}>
    <div className="w-bar"><Status level={e.level} variant="tint" label={open ? e.statusText : "Checked"} />
      {cow && <Btn filled={!!open} onClick={() => go({ cow })}>Open Cow {cow}</Btn>}
      {open && layout.role !== "vet" && <Btn icon="check" onClick={() => { checkEntry(e.id); go("back"); }}>Mark as checked</Btn>}</div>
  </Page>;
}

function TreatmentsPage({ herd, go }: P) {
  const [cow, setCow] = useState(""), [what, setWhat] = useState(""), [until, setUntil] = useState("");
  const list = treated(herd);
  return <Page kicker="Care" title={list.length ? `${list.length} on treatment.` : "Nobody on treatment."} sub="Cows here can’t be sold until the date shown.">
    <section>{list.map((c) => <div key={c.id} className="row w-short"><button className="row-text w-plain" onClick={() => go({ cow: c.id })}><span className="t-kicker">Cow {c.id}</span><span className="t-list">{c.herdTitle}</span><span className="t-body">{c.herdSub}</span></button><Btn onClick={() => endTreatment(c.id)}>Finish treatment</Btn></div>)}</section>
    <Block title="Start a treatment"><form className="w-form" onSubmit={(e) => { e.preventDefault(); const id = cow.replace(/cow/i, "").trim(); if (!id || !what.trim()) return; startTreatment(id, what.trim(), until.trim()); setCow(""); setWhat(""); setUntil(""); }}>
      <input className="w-input" style={{ flex: "0 1 110px" }} required value={cow} onChange={(e) => setCow(e.target.value)} placeholder="Cow" aria-label="Cow" list="w-cows" /><datalist id="w-cows">{herd.cows.slice(0, 200).map((c) => <option key={c.id} value={c.id} />)}</datalist>
      <input className="w-input" required value={what} onChange={(e) => setWhat(e.target.value)} placeholder="LA-200, day 1 of 3" aria-label="Treatment" />
      <input className="w-input" style={{ flex: "0 1 170px" }} value={until} onChange={(e) => setUntil(e.target.value)} placeholder="Can’t sell until" aria-label="Can’t sell until" /><button className="btn-filled">Start treatment</button></form></Block>
  </Page>;
}

function RecordsPage({ herd, layout, go }: P) {
  const mine = (e: Entry) => layout.role === "all" || e.audience.includes(layout.role);
  const open = herd.entries.filter(mine), done = (herd.checked ?? []).filter(mine);
  return <Page kicker="Records" title={open.length ? `${open.length} to check.` : "All checked."} sub="What hands, Vista and the vet have sent in.">
    <Block title="To check" right={open.length}>{open.map((e) => <ListRow key={e.id} e={e} />)}{!open.length && <Nothing>Nothing waiting.</Nothing>}</Block>
    {done.length > 0 && <Block title="Checked" right={done.length}>{done.map((e) => <button key={e.id} className="row w-row w-short" onClick={() => go({ entry: e.id })}><span className="t-list row-text">{e.title}</span><span className="t-time">{e.time}</span></button>)}</Block>}
  </Page>;
}

function ReportsPage({ herd, layout, go }: P) {
  const vet = layout.role === "vet"; const cases = visible(herd, layout);
  const by = (l: Level) => (vet ? cases : herd.cows).filter((c) => c.level === l).length;
  const save = () => {
    const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+@-]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = vet ? [["ranch", "cow", "case", "status", "next"], ...cases.map((c) => [c.ranch, c.cow, c.title, LEVEL_WORD[c.level], c.note])]
      : [["cow", "pasture", "status", "issue", "movement", "normal temp"], ...herd.cows.map((c) => [c.id, c.pasture, LEVEL_WORD[c.level], c.issue, Math.round((c.movement.today / c.movement.normal) * 100), c.temp.normal])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" })); a.download = vet ? "lattis-cases.csv" : "lattis-herd.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const total = Math.max(1, vet ? cases.length : herd.cows.length);
  return <Page kicker={`Reports · ${herd.asOf.date}`} title={vet ? "Your cases." : "The herd so far."} sub={vet ? `${cases.length} open across your ranchers` : `${herd.cows.length} of ${herd.herdSize.toLocaleString("en-US")} head have readings on file`}>
    <Block title={vet ? "Cases by status" : "Cows by status"}>{(["Severe", "Elevated", "Watch", "Normal"] as Level[]).map((l) => <button key={l} className="row w-row w-short" onClick={() => go(vet ? "Cases" : "Herd")}><span style={{ width: 110 }}><Status level={l} /></span><span className="w-meter"><i style={{ width: `${(by(l) / total) * 100}%` }} /></span><span className="t-time">{by(l)}</span></button>)}</Block>
    {!vet && <Block title="Head by pasture" right={herd.herdSize.toLocaleString("en-US")}>{herd.pastures.map((p) => <button key={p.name} className="row w-row w-short" onClick={() => go("Map")}><span style={{ width: 110 }}>{p.name}</span><span className="w-meter"><i style={{ width: `${(p.count / Math.max(1, herd.herdSize)) * 100}%` }} /></span><span className="t-time">{p.count.toLocaleString("en-US")}</span></button>)}</Block>}
    <div className="w-bar"><Btn filled icon="download" onClick={save}>Download as a spreadsheet</Btn></div>
  </Page>;
}

function RanchersPage({ herd, layout, go }: P) {
  const cases = visible(herd, layout); const names = [...new Set([herd.ranch, ...cases.map((c) => c.ranch)])];
  return <Page kicker="Ranchers" title={`${names.length} ${names.length === 1 ? "ranch" : "ranches"}.`} sub="Open one to see its cases.">
    <section>{names.map((n) => { const mine = cases.filter((c) => c.ranch === n); return <button key={n} className="row w-row w-short" onClick={() => go({ ranch: n })}><div className="row-text"><span className="t-list">{n}</span><span className="t-body">{mine.length ? mine.map((c) => `Cow ${c.cow}`).join(", ") : "No open cases"}</span></div><span className="t-time">{mine.length} OPEN</span></button>; })}</section>
  </Page>;
}

const PREFS: [string, string][] = [["night", "Between 10 PM and 5 AM, only Urgent can wake me"], ["daily", "Send a morning summary after the first Vista pass"], ["watch", "Tell me when a cow goes on Watch"]];
function SettingsPage({ layout }: P) {
  const key = `lattis-prefs-${layout.id}`;
  const [on, setOn] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(key) ?? '["night","daily"]'); } catch { return ["night", "daily"]; } });
  const flip = (k: string) => { const next = on.includes(k) ? on.filter((x) => x !== k) : [...on, k]; setOn(next); localStorage.setItem(key, JSON.stringify(next)); };
  return <Page kicker="Settings" title={`${layout.fullName}.`} sub={layout.accountLine}>
    <Block title="Messages">{PREFS.map(([k, label]) => <label key={k} className="row w-row w-short"><span className="row-text t-list">{label}</span><input type="checkbox" className="w-box" checked={on.includes(k)} onChange={() => flip(k)} /></label>)}</Block>
  </Page>;
}

const pathOf = (d: WebDest) => (typeof d === "string" ? d.toLowerCase() : "caseId" in d ? `cases/cow-${d.cow}` : "cow" in d ? `herd/cow-${d.cow}` : "entry" in d ? "records/entry" : "ranchers/cases");
/** `jump` lets the controls sidebar change pages; a new object each time. */
export function WebApp({ herd, layout, jump, onPage }: { herd: Herd; layout: Layout; jump?: { to: string }; onPage: (path: string) => void }) {
  const [stack, setStack] = useState<WebDest[]>(["Today"]);
  const main = useRef<HTMLElement>(null);
  const top = stack[stack.length - 1]; const path = pathOf(top);
  const go = (d: WebDest) => setStack((s) => (d === "back" ? (s.length > 1 ? s.slice(0, -1) : ["Today"]) : typeof d === "string" ? [d] : [...s, d]));
  useEffect(() => { onPage(path); main.current?.closest(".browser-body")?.scrollTo(0, 0); }, [path]);
  useEffect(() => { if (jump) { const cow = jump.to.match(/^cow-(.+)/)?.[1]; if (cow) setStack(["Herd", { cow }]); else go(jump.to); } }, [jump]);
  const p = { herd, layout, go };
  const base = stack[0] as string;
  const today = top === "Today";
  const cases = visible(herd, layout).length, records = herd.entries.filter((e) => layout.role === "all" || e.audience.includes(layout.role)).length;
  const page = typeof top !== "string" ? ("caseId" in top ? <CasePage key={path} {...p} cow={top.cow} ranch={top.ranch} /> : "cow" in top ? <CowPage key={path} {...p} id={top.cow} /> : "entry" in top ? <EntryPage {...p} id={top.entry} /> : <CasesPage key={top.ranch} {...p} ranch={top.ranch} />)
    : top === "Herd" ? <HerdPage {...p} /> : top === "Map" ? <MapPage {...p} /> : top === "Calendar" ? <CalendarPage key={herd.asOf.date} {...p} /> : top === "Cases" ? <CasesPage key="cases" {...p} /> : top === "Treatments" ? <TreatmentsPage {...p} />
    : top === "Records" ? <RecordsPage {...p} /> : top === "Reports" ? <ReportsPage {...p} /> : top === "Ranchers" ? <RanchersPage {...p} /> : top === "Settings" ? <SettingsPage {...p} /> : <RenderWidgets specs={layout.main} herd={herd} layout={layout} />;
  return (
    <WebGo.Provider value={go}>
      <div className={`web ${today && layout.rail.length ? "" : "no-rail"}`} data-page={path}>
        <Sidebar layout={layout} active={base} onGo={go} counts={{ Cases: cases ? `${cases} OPEN` : "", Records: records ? `${records} NEW` : "" }} />
        <main className="main" ref={main}>{stack.length > 1 && <button className="btn-open w-back" onClick={() => go("back")}><Icon name="arrow_back" />Back</button>}{page}</main>
        {today && layout.rail.length > 0 && <aside className="right-rail"><RenderWidgets specs={layout.rail} herd={herd} layout={layout} /></aside>}
      </div>
    </WebGo.Provider>
  );
}
