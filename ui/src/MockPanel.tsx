// Side panel for driving the prototype with fake data: pick a dataset, edit cows, and run a mock vision model.
import { useEffect, useRef, useState } from "react";
import { fakeRun, nextClock } from "../shared/simulate.js";
import type { Herd, Layout, Level } from "./types";
import { PageControls, pageName } from "./PageControls";
import { datasetNames, patchCow, sendVision, visionLabels } from "./useLive";
import visionRuns from "../data/vision-samples/runs.json";

type Det = { cow: string; label: string; confidence: number };
const LEVELS: [Level, string][] = [["Normal", "Fine"], ["Watch", "Watching"], ["Elevated", "Needs a look"], ["Severe", "Urgent"]];

export function MockPanel({ herd, layout, person, page, onClose }: { herd: Herd; layout: Layout; person: string; page: string; onClose: () => void }) {
  const current = new URLSearchParams(location.search).get("data") ?? "";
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
  const loadDataset = (name: string) => {
    const q = new URLSearchParams({ person, ...(name ? { data: name } : {}), mock: "1" });
    location.search = q.toString();
  };
  const v = herd.vision;
  const applied = (layout as Layout & { rulesApplied?: string[] }).rulesApplied ?? [];
  const cows = [...herd.cows].sort((a, b) => Number(a.id) - Number(b.id)).slice(0, 40);

  return (
    <aside className="mock">
      <div className="mock-head"><b><span className="icon">science</span>Prototype data</b><button onClick={onClose} aria-label="Collapse" title="Collapse"><span className="icon">keyboard_double_arrow_right</span></button></div>

      <section>
        <h4>Fake dataset</h4>
        <select value={current} onChange={(e) => loadDataset(e.target.value)}>
          <option value="">Live data (server, or the default set)</option>
          {datasetNames.map((n) => <option key={n} value={n}>{n.replace(/^\d+-/, "").replace(/-/g, " ")}</option>)}
        </select>
        <p className="mock-sub">{herd.herdSize.toLocaleString("en-US")} head · {herd.cows.length} cows on file</p>
      </section>

      <section className="pc">
        <h4>This page · {pageName(page)}</h4>
        <PageControls herd={herd} page={page} />
      </section>

      <div className="mock-mode" role="tablist">
        <button role="tab" aria-selected={mode === "manual"} className={mode === "manual" ? "on" : ""} onClick={() => setMode("manual")}>Manual</button>
        <button role="tab" aria-selected={mode === "auto"} className={mode === "auto" ? "on" : ""} onClick={() => setMode("auto")}>Auto</button>
      </div>

      {mode === "auto" && <section>
        <h4>Fake vision model · auto</h4>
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
      </section>}

      {mode === "manual" && <><section>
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

      </>}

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
