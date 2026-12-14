import { useCallback, useEffect, useRef, useState } from "react";
import type { Herd, Layout, WidgetSpec } from "./types";
import { Icon, Sidebar } from "./components";
import { registry } from "./widgets";

type Slot = "main" | "rail";
type Tool = "move" | "draw" | "pin";
interface Shot { url: string; file: string; caption: string }
interface Pin { x: number; y: number; text: string; widget?: string }
interface Gen { herd: Herd; layout: Layout; scenario: string; seed: number; explore: number; reviews: number; why: string[] }

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/**
 * Review mode (?mode=review). Generates a screen from stress data, lets the reviewer drag widgets,
 * draw on it and pin notes, then saves everything to reviews/ so the generator learns from it.
 */
export default function Review() {
  const q = new URLSearchParams(location.search);
  const [role, setRole] = useState(q.get("role") ?? "rancher");
  const [surface, setSurface] = useState(q.get("surface") ?? "web");
  const [scenario, setScenario] = useState(q.get("scenario") ?? "normal");
  const [scenarios, setScenarios] = useState<Record<string, string>>({});
  const [gen, setGen] = useState<Gen | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [tool, setTool] = useState<Tool>("move");
  const [strokes, setStrokes] = useState<number[][][]>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  const [saved, setSaved] = useState<string>("");
  const [drag, setDrag] = useState<{ slot: Slot; i: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drawing = useRef<number[][] | null>(null);

  useEffect(() => { fetch("/api/review/scenarios").then((r) => r.json()).then(setScenarios).catch(() => {}); }, []);

  const load = useCallback((seed?: number) => {
    const p = new URLSearchParams({ role, surface, scenario, ...(seed ? { seed: String(seed) } : {}) });
    fetch(`/api/review/generate?${p}`).then((r) => r.json()).then((g: Gen) => {
      setGen(g); setLayout(clone(g.layout)); setStrokes([]); setPins([]); setShots([]); setRating(0); setComment(""); setSaved("");
      history.replaceState(null, "", `?mode=review&role=${role}&surface=${surface}&scenario=${g.scenario}&seed=${g.seed}`);
    });
  }, [role, surface, scenario]);
  useEffect(() => { load(Number(q.get("seed")) || undefined); }, [role, surface, scenario]); // eslint-disable-line

  // Paste a screenshot anywhere on the page (not while typing).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) { e.preventDefault(); upload(files); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  // For the pre-ship checker.
  useEffect(() => { (window as any).__review = { gen, layout }; }, [gen, layout]);

  if (!gen || !layout) return <div className="main t-body">Generating… (is <code>npm run server</code> running?)</div>;

  const move = (from: { slot: Slot; i: number }, to: Slot, at: number) => {
    const L = clone(layout);
    const [w] = L[from.slot].splice(from.i, 1);
    if (from.slot === to && from.i < at) at--;
    L[to].splice(at, 0, w);
    setLayout(L);
  };
  const remove = (slot: Slot, i: number) => { const L = clone(layout); L[slot].splice(i, 1); setLayout(L); };
  const add = (type: string) => { if (!type) return; const L = clone(layout); L.main.push({ type }); setLayout(L); };
  const rename = (slot: Slot, i: number) => {
    const w = layout[slot][i]; const t = prompt(`Title for ${w.type}`, String(w.title ?? ""));
    if (t === null) return; const L = clone(layout); L[slot][i] = { ...w, title: t || undefined }; setLayout(L);
  };

  const rel = (e: React.PointerEvent) => {
    const b = stage.current!.getBoundingClientRect();
    return [+((e.clientX - b.left) / b.width).toFixed(4), +((e.clientY - b.top) / b.height).toFixed(4)];
  };
  const widgetAt = (e: React.PointerEvent) =>
    (document.elementsFromPoint(e.clientX, e.clientY).find((el) => (el as HTMLElement).dataset?.widget) as HTMLElement | undefined)?.dataset.widget;

  const onDown = (e: React.PointerEvent) => {
    if (tool === "draw") { drawing.current = [rel(e)]; setStrokes((s) => [...s, drawing.current!]); (e.target as Element).setPointerCapture(e.pointerId); }
    if (tool === "pin") {
      const [x, y] = rel(e); const widget = widgetAt(e);
      const text = prompt(`Note${widget ? ` on ${widget}` : ""}:`);
      if (text) setPins((p) => [...p, { x, y, text, widget }]);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (tool !== "draw" || !drawing.current) return;
    drawing.current.push(rel(e)); setStrokes((s) => [...s.slice(0, -1), [...drawing.current!]]);
  };
  const onUp = () => { drawing.current = null; };

  const save = async () => {
    const r = await fetch("/api/review/save", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenario: gen.scenario, seed: gen.seed, rating, comment,
        generated: gen.layout, final: layout, strokes, notes: pins, shots,
        viewport: { w: stage.current?.offsetWidth, h: stage.current?.offsetHeight },
      }),
    }).then((r) => r.json());
    setSaved(`Saved ${r.id} · ${r.learned?.reviews ?? 0} reviews for ${role}/${surface}`);
  };

  async function upload(files: Iterable<File>) {
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(f); });
      const res = await fetch("/api/review/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl }) }).then((r) => r.json());
      if (res.url) setShots((s) => [...s, { url: res.url, file: res.file, caption: "" }]);
      else alert(res.error ?? "Upload failed");
    }
  }

  const changes = diff(gen.layout, layout);

  const column = (slot: Slot, specs: WidgetSpec[]) => (
    <div className={`rv-col ${drag ? "dragging" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); if (drag) move(drag, slot, specs.length); setDrag(null); }}>
      {specs.map((spec, i) => {
        const W = registry[spec.type];
        return (
          <div key={`${spec.type}-${i}`} className="rv-w" data-widget={spec.type}
            draggable={tool === "move"} onDragStart={() => setDrag({ slot, i })} onDragEnd={() => setDrag(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (drag) move(drag, slot, i); setDrag(null); }}>
            <div className="rv-handle">
              <Icon name="drag_indicator" size={16} /><span>{spec.type}{spec.title ? ` · “${spec.title}”` : ""}</span>
              <button onClick={() => rename(slot, i)} title="Rename"><Icon name="edit" size={14} /></button>
              <button onClick={() => remove(slot, i)} title="Remove"><Icon name="close" size={14} /></button>
            </div>
            {W ? <W herd={gen.herd} layout={layout} spec={spec} /> : <div className="t-small">Unknown widget “{spec.type}”</div>}
          </div>
        );
      })}
      {!specs.length && <div className="rv-empty">Drop widgets here</div>}
    </div>
  );

  return (
    <div className="rv">
      <div className="rv-bar">
        <b>REVIEW</b>
        <select value={role} onChange={(e) => setRole(e.target.value)}><option>rancher</option><option>vet</option></select>
        <select value={surface} onChange={(e) => setSurface(e.target.value)}><option>web</option><option>phone</option></select>
        <select value={scenario} onChange={(e) => setScenario(e.target.value)} title={scenarios[scenario]}>
          {Object.keys(scenarios).map((s) => <option key={s}>{s}</option>)}
        </select>
        <button onClick={() => load()}><Icon name="casino" size={16} /> New</button>
        <span className="rv-sep" />
        {(["move", "draw", "pin"] as Tool[]).map((t) => (
          <button key={t} className={tool === t ? "on" : ""} onClick={() => setTool(t)}>
            <Icon name={{ move: "open_with", draw: "draw", pin: "push_pin" }[t]} size={16} /> {t}
          </button>
        ))}
        <button onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length}>undo line</button>
        <select value="" onChange={(e) => add(e.target.value)}>
          <option value="">+ add widget</option>
          {Object.keys(registry).map((k) => <option key={k}>{k}</option>)}
        </select>
        <span className="rv-meta">seed {gen.seed} · explore {gen.explore} · learned from {gen.reviews}</span>
      </div>

      <div className="rv-body">
        <div className={`rv-stage-wrap s-${surface}`}>
          <div ref={stage} className={`rv-stage tool-${tool}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
            {surface === "phone" ? (
              <div className="phone"><div className="main">{column("main", layout.main)}</div></div>
            ) : (
              <div className={`web ${layout.rail.length || drag ? "" : "no-rail"}`} style={{ minHeight: 900 }}>
                <Sidebar layout={layout} />
                <main className="main">{column("main", layout.main)}</main>
                {(layout.rail.length > 0 || drag) && <aside className="right-rail">{column("rail", layout.rail)}</aside>}
              </div>
            )}
            <svg className="rv-ink" viewBox="0 0 1 1" preserveAspectRatio="none">
              {strokes.map((s, i) => <polyline key={i} points={s.map((p) => p.join(",")).join(" ")} />)}
            </svg>
            {pins.map((p, i) => (
              <div key={i} className="rv-pin" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} title={p.text}>{i + 1}</div>
            ))}
          </div>
        </div>

        <aside className="rv-panel">
          <div className="t-side-head">{scenarios[gen.scenario]}</div>
          <div>
            <div className="t-label">RATE THIS SCREEN</div>
            <div className="rv-stars">{[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={n <= rating ? "on" : ""} onClick={() => setRating(n)}>{n}</button>
            ))}</div>
          </div>
          <textarea placeholder="What's wrong with it? What should it do with this data?" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div>
            <div className="t-label">CHANGES ({changes.length})</div>
            {changes.map((c, i) => <div key={i} className="t-small">• {c}</div>)}
          </div>
          {pins.length > 0 && <div>
            <div className="t-label">NOTES</div>
            {pins.map((p, i) => <div key={i} className="t-small">{i + 1}. {p.widget ? `[${p.widget}] ` : ""}{p.text}
              <button className="rv-x" onClick={() => setPins(pins.filter((_, k) => k !== i))}>×</button></div>)}
          </div>}
          <div className="rv-drop" onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}>
            <div className="t-label">SCREENSHOTS ({shots.length})</div>
            <label className="btn-open rv-upload">
              <Icon name="add_photo_alternate" size={16} /> Upload
              <input type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
            </label>
            <div className="t-small">or drop / paste an image here</div>
            {shots.map((sh, i) => (
              <div key={sh.url} className="rv-shot">
                <a href={sh.url} target="_blank" rel="noreferrer"><img src={sh.url} alt={sh.caption || `Screenshot ${i + 1}`} /></a>
                <input placeholder="What does this show?" value={sh.caption}
                  onChange={(e) => setShots(shots.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)))} />
                <button className="rv-x" onClick={() => setShots(shots.filter((_, k) => k !== i))} title="Remove">×</button>
              </div>
            ))}
          </div>
          {gen.why.length > 0 && <details><summary className="t-label">WHY IT CHOSE THIS</summary>
            {gen.why.map((w) => <div key={w} className="t-small">{w}</div>)}</details>}
          <button className="btn-filled" onClick={save} disabled={!rating}>Save review</button>
          <button className="btn-open" onClick={() => { save().then(() => load()); }} disabled={!rating}>Save and next</button>
          {saved && <div className="t-small">{saved}</div>}
        </aside>
      </div>
    </div>
  );
}

function diff(a: Layout, b: Layout) {
  const out: string[] = [];
  const where = (L: Layout) => new Map([...L.main.map((w, i) => [w.type, `main ${i + 1}`] as const), ...L.rail.map((w, i) => [w.type, `rail ${i + 1}`] as const)]);
  const A = where(a), B = where(b);
  for (const [t, p] of A) if (!B.has(t)) out.push(`removed ${t}`); else if (B.get(t) !== p) out.push(`moved ${t}: ${p} → ${B.get(t)}`);
  for (const [t, p] of B) if (!A.has(t)) out.push(`added ${t} at ${p}`);
  return out;
}
