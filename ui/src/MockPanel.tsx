// The one sidebar that runs the prototype: which screen, which data, what shows on it, and what happens next.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fakeRun, nextClock } from "../shared/simulate.js";
import type { Herd, Layout, Level, WidgetSpec } from "./types";
import { PageControls, pageName } from "./PageControls";
import { TEMPLATE, readDataset } from "./datasets";
import { NAV, worthKnowing, type Tab } from "./phone";
import { webPages } from "./components";
import { bundledPeople, datasetNames, myDatasetNames, observe, patchCow, removeMine, saveMine, sendVision, showDataset, showHerd, updateHerd, visionLabels } from "./useLive";
import visionRuns from "../data/vision-samples/runs.json";

type Det = { cow: string; label: string; confidence: number };
const LEVELS: [Level, string][] = [["Normal", "Fine"], ["Watch", "Watching"], ["Elevated", "Needs a look"], ["Severe", "Urgent"]];
const BLOCK_NAMES: Record<string, string> = {
  PhoneHeader: "Title", Greeting: "Title", FilterTabs: "Filter tabs", FeatureCow: "Big cow card", FeedList: "Feed",
  ActivityBar: "What they’re doing", CalvingWatch: "Calving watch", WorthKnowing: "Worth knowing", CaseTabs: "Case tabs",
  MightNeedCase: "Might need a case", OpenCases: "Open cases", ClosedLine: "Closed this week", PastureMap: "Pasture map",
  Layers: "Map layers", VistaLink: "Drone line", ReadingCards: "Cow readings", HerdTable: "Herd table", DronePanel: "Drone panel",
};
const screenOf = (l: Layout) => l.screenSet ?? l.id;
/** One button per screen, not per person: people who share a screen set would only see the same thing twice. */
function screensIn(layouts: Layout[]) {
  const seen = new Map<string, { id: string; name: string; person: string }>();
  for (const l of layouts) if (!seen.has(screenOf(l))) seen.set(screenOf(l), { id: screenOf(l), name: `${l.role === "vet" ? "Vet" : "Rancher"} ${l.surface}`, person: l.id });
  return [...seen.values()];
}
export type Hidden = Record<string, string[]>;
/** Choices belong to the screen, not the person: Dale and Wade share the rancher phone. */
export const areaKey = (l: Layout, area: string) => `${l.screenSet ?? l.id}/${area}`;
const pretty = (n: string) => { const s = n.replace(/^\d+-/, "").replace(/-/g, " "); return s[0].toUpperCase() + s.slice(1); };

function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return <details><summary>{title}</summary><section>{children}</section></details>;
}

interface PanelProps {
  herd: Herd; layout: Layout; layouts: Layout[]; page: string; status: string; connected: boolean;
  hidden: Hidden; setHidden: (h: Hidden) => void;
  onPerson: (id: string) => void; onPage: (to: string) => void; onClose: () => void;
}

export function MockPanel({ herd, layout, layouts, page, status, connected, hidden, setHidden, onPerson, onPage, onClose }: PanelProps) {
  // Website pages reuse the data controls of the matching phone page.
  const cowPage = page.match(/cow-.+$/)?.[0];
  const dataPage = layout.surface === "phone" ? page : cowPage && page.startsWith("herd/") ? cowPage : page === "herd" ? "herd" : page === "map" ? "map" : page === "calendar" ? "coming" : `web-${layout.role}`;
  const screens = screensIn(layouts);
  const [dropping, setDropping] = useState(false);
  const [message, setMessage] = useState<{ bad?: boolean; lines: string[] } | null>(null);
  const addFile = async (file?: File) => {
    if (!file) return;
    try {
      const { name, herd: next, notes } = readDataset(file.name, await file.text());
      if (myDatasetNames().includes(name) && !confirm(`Replace your dataset "${name}"?`)) return;
      const kept = saveMine(name, next);
      await showHerd({ ...next, dataset: kept ? `my:${name}` : undefined });
      setMessage({ lines: [`Added ${name}: ${next.cows.length} cows.`, ...notes, ...(kept ? [] : ["It's too big to keep in this browser, so it goes away on reload."])] });
    } catch (e) { setMessage({ bad: true, lines: [e instanceof Error ? e.message : "That file can't be read."] }); }
  };

  return (
    <aside className={`mock ${dropping ? "dropping" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)}
      onDrop={(e) => { e.preventDefault(); setDropping(false); addFile(e.dataTransfer.files[0]); }}>
      <div className="mock-head"><b>Controls</b><span className="live"><span className={`live-dot ${connected ? "" : "off"}`} />{status}</span><button onClick={onClose} aria-label="Collapse" title="Collapse"><span className="icon">keyboard_double_arrow_right</span></button></div>

      <section>
        <h4>Screen</h4>
        <div className="mock-screens">
          {screens.map((s) => <button key={s.id} className={s.id === screenOf(layout) ? "on" : ""} aria-pressed={s.id === screenOf(layout)} onClick={() => { if (s.id !== screenOf(layout)) onPerson(s.person); }}>{s.name}</button>)}
        </div>
        {layout.surface === "phone" && <div className="mock-pages">
          {NAV.map(([t, label]) => <button key={t} className={page === t ? "on" : ""} aria-pressed={page === t} onClick={() => onPage(t)}>{label}</button>)}
        </div>}
        {layout.surface === "web" && <select value={webPages(layout).find((w) => page.split("/")[0] === w.toLowerCase()) ?? "Settings"} onChange={(e) => onPage(e.target.value)} aria-label="Page">
          {[...webPages(layout), "Settings"].map((w) => <option key={w}>{w}</option>)}
        </select>}
      </section>

      <DatasetPicker herd={herd} message={message} setMessage={setMessage} addFile={addFile} />
      <Blocks herd={herd} layout={layout} page={page} hidden={hidden} setHidden={setHidden} />

      <Fold title={`Edit ${pageName(page)}`}><PageControls herd={herd} page={dataPage} /></Fold>
      <Fold title="Edit cows"><Cows herd={herd} /></Fold>
      <Fold title="Make something happen"><Happen key={herd.dataset ?? ""} herd={herd} layout={layout} /></Fold>
    </aside>
  );
}

function DatasetPicker({ herd, message, setMessage, addFile }: { herd: Herd; message: { bad?: boolean; lines: string[] } | null; setMessage: (m: { bad?: boolean; lines: string[] } | null) => void; addFile: (f?: File) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const current = herd.dataset ?? "";
  const mine = current.startsWith("my:") ? current.slice(3) : null;
  const names = myDatasetNames();
  const pick = (key: string) => { setMessage(null); showDataset(key); };
  const save = () => {
    const name = prompt("Name this dataset", mine ?? "My herd")?.trim();
    if (!name) return;
    if (name !== mine && names.includes(name) && !confirm(`Replace your dataset "${name}"?`)) return;
    if (!saveMine(name, herd)) return setMessage({ bad: true, lines: ["There's no room left in this browser. Remove a dataset first."] });
    showDataset(`my:${name}`); setMessage({ lines: [`Saved ${name}.`] });
  };
  const remove = () => {
    if (!mine || !confirm(`Remove "${mine}" from this browser?`)) return;
    removeMine(mine); showDataset(""); setMessage({ lines: [`Removed ${mine}.`] });
  };
  return (
    <section>
      <h4>Dataset</h4>
      <select value={current} onChange={(e) => pick(e.target.value)} aria-label="Dataset">
        <option value="">Kessler Ranch (default)</option>
        {mine && !names.includes(mine) && <option value={current}>{mine}</option>}
        {names.length > 0 && <optgroup label="Yours">{names.map((n) => <option key={n} value={`my:${n}`}>{n}</option>)}</optgroup>}
        <optgroup label="Test herds">{datasetNames.map((n) => <option key={n} value={n}>{pretty(n)}</option>)}</optgroup>
      </select>
      <p className="mock-sub">{herd.herdSize.toLocaleString("en-US")} head · {herd.cows.length} cows on file</p>
      <input ref={file} type="file" accept=".csv,.tsv,.txt,.json" hidden onChange={(e) => { addFile(e.target.files?.[0]); e.target.value = ""; }} />
      <button className="go" onClick={() => file.current?.click()}><span className="icon">upload_file</span>Add a dataset</button>
      {message ? message.lines.map((l) => <p key={l} className={message.bad ? "mock-say" : "mock-sub"} role="status">{l}</p>)
        : <p className="mock-sub">CSV or JSON, one row per cow. You can also drop the file here.</p>}
      <div className="mock-chips">
        <button onClick={() => pick(current)}>Undo edits</button>
        <button onClick={save}>Save a copy</button>
        <button onClick={() => download(`${mine ?? (current || "kessler-ranch")}.json`, JSON.stringify(herd, null, 2), "application/json")}>Download</button>
        <button onClick={() => download("lattis-cows.csv", TEMPLATE, "text/csv")}>Get a CSV to fill in</button>
        {mine && <button onClick={remove}>Remove</button>}
      </div>
    </section>
  );
}

/** Turn blocks on this page on and off. */
function Blocks({ herd, layout, page, hidden, setHidden }: { herd: Herd; layout: Layout; page: string; hidden: Hidden; setHidden: (h: Hidden) => void }) {
  const areas = layout.surface === "web" ? (page === "today" ? ["main", "rail"] : []) : layout.tabs && page in layout.tabs ? [page] : [];
  if (!areas.length) return <section><h4>Showing on this page</h4><p className="mock-sub">{layout.surface === "web" ? "Open Today to choose its blocks." : `${pageName(page)} is a detail page. Pick Today, Herd, Vet or Map to choose its blocks.`}</p></section>;
  const listOf = (l: Layout | undefined, a: string): WidgetSpec[] => (a === "main" || a === "rail" ? l?.[a] : l?.tabs?.[a as Tab]) ?? [];
  const home = bundledPeople.find((p) => p.id === layout.id);
  const off = (a: string) => hidden[areaKey(layout, a)] ?? [];
  const anyOff = areas.some((a) => off(a).length > 0);
  const empty = (s: WidgetSpec) => (s.type === "MightNeedCase" && !herd.suggestions.length) || (s.type === "ActivityBar" && !herd.activity.items.length) || (s.type === "WorthKnowing" && !worthKnowing(herd, s).length);
  const toggle = (a: string, type: string) => setHidden({ ...hidden, [areaKey(layout, a)]: off(a).includes(type) ? off(a).filter((t) => t !== type) : [...off(a), type] });
  const applied = (layout as Layout & { rulesApplied?: string[] }).rulesApplied ?? [];
  return (
    <section>
      <div className="mock-title"><h4>Showing on {pageName(page)}</h4>{anyOff && <button onClick={() => setHidden({ ...hidden, ...Object.fromEntries(areas.map((a) => [areaKey(layout, a), []])) })}>Show all</button>}</div>
      {areas.flatMap((a) => [
        ...listOf(layout, a).map((s) => (
          <label key={a + s.type} className="mock-block"><input type="checkbox" checked={!off(a).includes(s.type)} onChange={() => toggle(a, s.type)} />
            <span>{String(s.title ?? BLOCK_NAMES[s.type] ?? s.type)}</span>{empty(s) && <small>nothing to show</small>}</label>
        )),
        // A layout rule can take a block out for this herd; say so instead of letting it vanish from the list.
        ...listOf(home, a).filter((s) => !listOf(layout, a).some((x) => x.type === s.type)).map((s) => (
          <div key={a + s.type} className="mock-block off"><input type="checkbox" checked={false} disabled readOnly aria-label={BLOCK_NAMES[s.type] ?? s.type} /><span>{BLOCK_NAMES[s.type] ?? s.type}</span><small>off by a layout rule</small></div>
        )),
      ])}
      {applied.length > 0 && <p className="mock-sub">Layout rules on now: {applied.join("; ")}.</p>}
    </section>
  );
}

function Cows({ herd }: { herd: Herd }) {
  const [find, setFind] = useState("");
  const q = find.replace(/cow/i, "").trim();
  const all = [...herd.cows].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })).filter((c) => !q || c.id.toLowerCase().includes(q.toLowerCase()));
  const add = () => { updateHerd((h) => { h.cows.push({ id: q, pasture: `${h.pastures[0]?.name ?? "Home"} pasture`, level: "Normal", issue: "", temp: { normal: 101.5, scans: [] }, movement: { today: 100, normal: 100 } }); }); };
  return <>
    <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find or add a cow number" aria-label="Find or add a cow number" />
    {q && !herd.cows.some((c) => c.id === q) && <button onClick={add}>+ Add Cow {q}</button>}
    <div className="mock-cows">
      {all.slice(0, 40).map((c) => (
        <div key={c.id} className="mock-cow">
          <span>Cow {c.id}</span>
          <select value={c.level} aria-label={`Cow ${c.id} status`} onChange={(e) => { const fine = e.target.value === "Normal"; const words = fine ? "" : c.issue || "Flagged by hand"; patchCow(c.id, { level: e.target.value as Level, issue: words, herdTitle: words || undefined, headline: words || undefined }); }}>
            {LEVELS.map(([l, w]) => <option key={l} value={l}>{w}</option>)}
          </select>
          <label title="Movement vs her normal"><input type="range" min={0} max={150} step={5} value={c.movement.today} onChange={(e) => patchCow(c.id, { movement: { ...c.movement, today: Number(e.target.value) } })} />{c.movement.today}%</label>
          <button aria-label={`Remove Cow ${c.id}`} onClick={() => updateHerd((h) => { h.cows = h.cows.filter((x) => x.id !== c.id); })}><span className="icon">close</span></button>
        </div>
      ))}
    </div>
    {all.length > 40 && <p className="mock-sub">Showing 40 of {all.length}. Type a number to find the rest.</p>}
  </>;
}

/** Say something, or let the fake vision model send passes. */
function Happen({ herd, layout }: { herd: Herd; layout: Layout }) {
  const [note, setNote] = useState("");
  const [source, setSource] = useState("Vista 1");
  const [time, setTime] = useState("6:40 AM");
  const [dets, setDets] = useState<Det[]>([{ cow: herd.cows[0]?.id ?? "214", label: "isolated", confidence: 0.8 }]);
  const [log, setLog] = useState<string[]>([]);
  // Auto: a fake model sends a pass on a timer. Manual: you send passes and edit cows yourself.
  const [mode, setMode] = useState<"manual" | "auto">("manual");
  const [playing, setPlaying] = useState(true);
  const [every, setEvery] = useState(4);
  const [busy, setBusy] = useState(1);
  const [feed, setFeed] = useState<{ time: string; source: string; lines: string[] }[]>([]);
  const sim = useRef({ herd, labels: {} as Record<string, string>, clock: herd.vision?.time ?? "5:50 AM" });
  sim.current.herd = herd;
  useEffect(() => {
    if (mode !== "auto" || !playing) return;
    const tick = () => {
      const s = sim.current;
      s.clock = nextClock(s.clock, 20);
      const { run, labels } = fakeRun(s.herd, { lastLabels: s.labels, time: s.clock, chance: busy });
      const changed = run.detections.filter((d) => d.cow && d.label !== s.labels[d.cow]);
      s.labels = labels;
      sendVision(run);
      const lines = changed.filter((d) => !["grazing", "walking", "at_water", "lying_down"].includes(d.label) || ["down", "not_moving", "calving", "isolated", "limping", "coughing", "off_feed"].includes(s.labels[d.cow!] ?? ""))
        .map((d) => `Cow ${d.cow}: ${d.label.replace(/_/g, " ")} (${Math.round(d.confidence * 100)}%)`);
      setFeed((f) => [{ time: run.time, source: run.source, lines: lines.length ? lines : ["Nothing new"] }, ...f].slice(0, 30));
    };
    tick();
    const id = setInterval(tick, every * 1000);
    return () => clearInterval(id);
  }, [mode, playing, every, busy]);

  const setDet = (i: number, d: Partial<Det>) => setDets(dets.map((x, j) => (j === i ? { ...x, ...d } : x)));
  const run = (r: { source?: string; time?: string; detections: Det[] | unknown[] }) => {
    sendVision(r);
    setLog([`${r.time ?? ""} ${r.source ?? ""}: ${r.detections.length} detection${r.detections.length === 1 ? "" : "s"}`, ...log].slice(0, 6));
  };
  const v = herd.vision;

  return (
    <>
      <form className="mock-row" onSubmit={(e) => { e.preventDefault(); if (note.trim()) observe(note, layout.name); setNote(""); }}>
        <input placeholder='"214 is limping"' value={note} onChange={(e) => setNote(e.target.value)} aria-label="Say what you saw" />
        <button className="go" style={{ flex: "none" }}>Send note</button>
      </form>
      <h4>Fake vision model</h4>
      <div className="mock-mode" role="tablist">
        <button role="tab" aria-selected={mode === "manual"} className={mode === "manual" ? "on" : ""} onClick={() => setMode("manual")}>Manual</button>
        <button role="tab" aria-selected={mode === "auto"} className={mode === "auto" ? "on" : ""} onClick={() => setMode("auto")}>Auto</button>
      </div>

      {mode === "auto" && <>
        <div className="mock-row">
          <button className="go" onClick={() => setPlaying(!playing)}><span className="icon">{playing ? "pause" : "play_arrow"}</span>{playing ? "Pause" : "Play"}</button>
          <select value={every} onChange={(e) => setEvery(Number(e.target.value))} aria-label="How often">
            <option value={2}>Pass every 2 s</option><option value={4}>Every 4 s</option><option value={10}>Every 10 s</option><option value={30}>Every 30 s</option>
          </select>
        </div>
        <label className="mock-slider">How eventful<input type="range" min={0} max={3} step={0.5} value={busy} onChange={(e) => setBusy(Number(e.target.value))} /><span>{busy === 0 ? "nothing happens" : busy < 1 ? "quiet" : busy === 1 ? "normal" : busy <= 2 ? "busy" : "chaos"}</span></label>
        <p className="mock-sub">Each pass is 20 minutes of ranch time. Problems start, get better or worse; calves come.</p>
        <div className="mock-feed">
          {feed.length === 0 && <p className="mock-sub">Waiting for the first pass…</p>}
          {feed.map((f, i) => (
            <div key={i}><b>{f.time} · {f.source}</b>{f.lines.map((l, j) => <span key={j} className={/down|not moving|calving/.test(l) ? "hot" : /isolated|limping|coughing|off feed/.test(l) ? "warm" : ""}>{l}</span>)}</div>
          ))}
        </div>
      </>}

      {mode === "manual" && <>
        <div className="mock-row">
          <select value={source} onChange={(e) => setSource(e.target.value)}><option>Vista 1</option><option>Vista 2</option><option>Barn camera</option></select>
          <input value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time of the pass" />
        </div>
        {dets.map((d, i) => (
          <div key={i} className="mock-det">
            <input list="mock-cows" value={d.cow} onChange={(e) => setDet(i, { cow: e.target.value })} aria-label="Cow" />
            <select value={d.label} onChange={(e) => setDet(i, { label: e.target.value })} aria-label="What the model saw">
              {visionLabels.map((l) => <option key={l} value={l}>{l.replace(/_/g, " ")}</option>)}
            </select>
            <label title="Confidence"><input type="range" min={0} max={1} step={0.05} value={d.confidence} onChange={(e) => setDet(i, { confidence: Number(e.target.value) })} />{Math.round(d.confidence * 100)}%</label>
            <button onClick={() => setDets(dets.filter((_, j) => j !== i))} aria-label="Remove"><span className="icon">close</span></button>
          </div>
        ))}
        <datalist id="mock-cows">{herd.cows.map((c) => <option key={c.id} value={c.id} />)}</datalist>
        <div className="mock-row">
          <button onClick={() => setDets([...dets, { cow: "", label: "grazing", confidence: 0.9 }])}>+ Detection</button>
          <button className="go" onClick={() => run({ source, time, detections: dets })}>Run model</button>
        </div>
        <p className="mock-sub">Presets</p>
        <div className="mock-chips">{Object.entries(visionRuns).map(([k, r]) => <button key={k} onClick={() => run(r.run)}>{r.label.replace("Model: ", "")}</button>)}</div>
        {v && <p className="mock-sub">Last run used {v.used}, skipped {v.skipped} (low confidence) · saw {v.seen?.join(", ").replace(/_/g, " ")}</p>}
        {log.length > 0 && <ul className="mock-log">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      </>}

    </>
  );
}
