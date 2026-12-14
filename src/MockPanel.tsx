// Side panel for driving the prototype with fake data: pick a dataset, edit cows, and run a mock vision model.
import { useState } from "react";
import type { Herd, Layout, Level } from "./types";
import { datasetNames, patchCow, sendVision, visionLabels } from "./useLive";
import visionRuns from "../data/vision-samples/runs.json";

type Det = { cow: string; label: string; confidence: number };
const LEVELS: [Level, string][] = [["Normal", "Fine"], ["Watch", "Watching"], ["Elevated", "Needs a look"], ["Severe", "Urgent"]];

export function MockPanel({ herd, layout, person, onClose }: { herd: Herd; layout: Layout; person: string; onClose: () => void }) {
  const current = new URLSearchParams(location.search).get("data") ?? "";
  const [source, setSource] = useState("Vista 1");
  const [time, setTime] = useState("6:40 AM");
  const [dets, setDets] = useState<Det[]>([{ cow: herd.cows[0]?.id ?? "214", label: "isolated", confidence: 0.8 }]);
  const [log, setLog] = useState<string[]>([]);
  const setDet = (i: number, d: Partial<Det>) => setDets(dets.map((x, j) => (j === i ? { ...x, ...d } : x)));
  const run = (r: { source?: string; time?: string; detections: Det[] | unknown[] }) => {
    sendVision(r);
    setLog([`${r.time ?? ""} ${r.source ?? ""}: ${r.detections.length} detection${r.detections.length === 1 ? "" : "s"}`, ...log].slice(0, 6));
  };
  const loadDataset = (name: string) => {
    const q = new URLSearchParams({ person, ...(name ? { data: name } : {}), mock: "1" });
    location.search = q.toString();
  };
  const v = herd.vision;
  const applied = (layout as Layout & { rulesApplied?: string[] }).rulesApplied ?? [];
  const cows = [...herd.cows].sort((a, b) => Number(a.id) - Number(b.id)).slice(0, 40);

  return (
    <aside className="mock">
      <div className="mock-head"><b>Mock controls</b><button onClick={onClose} aria-label="Close mock controls"><span className="icon">close</span></button></div>

      <section>
        <h4>Fake dataset</h4>
        <select value={current} onChange={(e) => loadDataset(e.target.value)}>
          <option value="">Live data (server, or the default set)</option>
          {datasetNames.map((n) => <option key={n} value={n}>{n.replace(/^\d+-/, "").replace(/-/g, " ")}</option>)}
        </select>
        <p className="mock-sub">{herd.herdSize.toLocaleString("en-US")} head · {herd.cows.length} cows on file</p>
      </section>

      <section>
        <h4>Fake vision model</h4>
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
      </section>

      <section>
        <h4>Layout rules on now</h4>
        {applied.length ? <ul className="mock-log">{applied.map((a) => <li key={a}>{a}</li>)}</ul> : <p className="mock-sub">None. Screens show their default order.</p>}
      </section>

      <section>
        <h4>Cows</h4>
        <div className="mock-cows">
          {cows.map((c) => (
            <div key={c.id} className="mock-cow">
              <span>Cow {c.id}</span>
              <select value={c.level} onChange={(e) => { const fine = e.target.value === "Normal"; const words = fine ? "" : c.issue || "Flagged in mock controls"; patchCow(c.id, { level: e.target.value as Level, issue: words, herdTitle: words || undefined, headline: words || undefined }); }}>
                {LEVELS.map(([l, w]) => <option key={l} value={l}>{w}</option>)}
              </select>
              <label title="Movement vs her normal"><input type="range" min={0} max={150} step={5} value={c.movement.today} onChange={(e) => patchCow(c.id, { movement: { ...c.movement, today: Number(e.target.value) } })} />{c.movement.today}%</label>
            </div>
          ))}
        </div>
        {herd.cows.length > 40 && <p className="mock-sub">Showing 40 of {herd.cows.length}.</p>}
      </section>
    </aside>
  );
}
