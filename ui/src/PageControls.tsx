// Prototype data controls for whatever page is on screen. Each page gets the data that page shows.
import type { ReactNode } from "react";
import { Choice } from "./Choice";
import type { Case, Entry, FeedItem, Herd, Level } from "./types";
import { updateHerd } from "./useLive";

const LEVELS: [Level, string][] = [["Normal", "Fine"], ["Watch", "Watching"], ["Elevated", "Needs a look"], ["Severe", "Urgent"]];
const FEED_STATUS: [string, string][] = [["Needs you now", "orange"], ["Needs a look", "orange"], ["To check", "grey"], ["Calving soon", "blue"], ["On treatment", "blue"], ["FYI", "light"]];
const PHOTOS: [string, string][] = [["", "None"], ["cow214.png", "214"], ["cow088.png", "088"], ["cow112.png", "112"], ["cow61.png", "61"], ["cow88-limp.png", "88 limping"], ["case214-wound.png", "214 wound"], ["cow203-aerial.png", "203 from above"]];
const set = (fn: (h: Herd) => void) => updateHerd(fn);

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="pc-field"><span>{label}</span>{children}</label>;
}
/** Like Field, for a group of buttons (a label may only wrap one control). */
function Pick({ label, children }: { label: string; children: ReactNode }) {
  return <div className="pc-field"><span>{label}</span>{children}</div>;
}
function Num({ value, onChange, min = 0, max }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return <input type="number" value={value} min={min} max={max} onChange={(e) => onChange(Number(e.target.value))} />;
}
function Txt({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder?: string }) {
  return <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}
function Rows<T>({ items, render, onAdd, onRemove, addLabel }: { items: T[]; render: (t: T, i: number) => ReactNode; onAdd: () => void; onRemove: (i: number) => void; addLabel: string }) {
  return (
    <div className="pc-rows">
      {items.map((t, i) => <div key={i} className="pc-row">{render(t, i)}<button onClick={() => onRemove(i)} aria-label="Remove"><span className="icon">close</span></button></div>)}
      {items.length === 0 && <p className="mock-sub">None. The page shows its empty state.</p>}
      <button onClick={onAdd}>+ {addLabel}</button>
    </div>
  );
}

function Pastures({ herd }: { herd: Herd }) {
  return <>
    <Field label="Herd size"><Num value={herd.herdSize} onChange={(n) => set((h) => { h.herdSize = n; })} /></Field>
    {herd.pastures.map((p, i) => <Field key={p.name} label={`${p.name} pasture`}><Num value={p.count} onChange={(n) => set((h) => { h.pastures[i].count = n; })} /></Field>)}
  </>;
}

function Calving({ herd }: { herd: Herd }) {
  return <Rows items={herd.calving.due} addLabel="Cow due"
    onAdd={() => set((h) => { const last = h.calving.due.at(-1); h.calving.due.push({ cow: "500", day: "Sun 15", pos: Math.min(0.95, (last?.pos ?? 0.1) + 0.12) }); })}
    onRemove={(i) => set((h) => { h.calving.due.splice(i, 1); })}
    render={(d, i) => <>
      <Txt value={d.cow} onChange={(v) => set((h) => { h.calving.due[i].cow = v; })} placeholder="Cow" />
      <Txt value={d.day} onChange={(v) => set((h) => { h.calving.due[i].day = v; })} placeholder="Day" />
      <input type="range" min={0.02} max={0.98} step={0.01} value={d.pos} title="Where on the timeline" onChange={(e) => set((h) => { h.calving.due[i].pos = Number(e.target.value); })} />
    </>} />;
}

function feedRow(list: (h: Herd) => FeedItem[], f: FeedItem, i: number) {
  return <>
    <Txt value={f.title} onChange={(v) => set((h) => { list(h)[i].title = v; })} placeholder="Title" />
    <Choice label="Status" layout="wrap" value={f.status} options={[...new Set([...FEED_STATUS.map(([w]) => w), f.status])]} onChange={(v) => set((h) => { const s = FEED_STATUS.find(([w]) => w === v); if (s) { list(h)[i].status = s[0]; list(h)[i].statusColor = s[1]; } })} />
  </>;
}
const newFeed = (): FeedItem => ({ id: `f${Date.now()}`, icon: "info", tag: "Note", status: "FYI", statusColor: "light", title: "Something new", sub: "Added in prototype data", right: "NOW" });

export function PageControls({ herd, page }: { herd: Herd; page: string }) {
  if (page === "today") return <>
    <Field label="Date line"><Txt value={herd.asOf.date} onChange={(v) => set((h) => { h.asOf.date = v; })} /></Field>
    <Field label="Updated line"><Txt value={herd.asOf.update} onChange={(v) => set((h) => { h.asOf.update = v; })} /></Field>
    <p className="pc-label">Feed</p>
    <Rows items={herd.phoneFeed} addLabel="Feed item" onAdd={() => set((h) => { h.phoneFeed.push(newFeed()); })}
      onRemove={(i) => set((h) => { h.phoneFeed.splice(i, 1); })} render={(f, i) => feedRow((h) => h.phoneFeed, f, i)} />
    <p className="mock-sub">The big card at the top is the worst cow. Change it in the Cows or Events tab.</p>
  </>;

  if (page === "herd") return <>
    <Pastures herd={herd} />
    <p className="pc-label">What they're doing</p>
    {herd.activity.items.map((a, i) => <Field key={a.label} label={a.label}><Num value={a.count} onChange={(n) => set((h) => { h.activity.items[i].count = n; })} /></Field>)}
    <Field label="Note"><Txt value={herd.activity.note} onChange={(v) => set((h) => { h.activity.note = v; })} /></Field>
    <p className="pc-label">Calving watch</p>
    <Calving herd={herd} />
  </>;

  if (page === "vet") return <>
    <label className="pc-check"><input type="checkbox" checked={!!herd.phoneCases.featured} onChange={(e) => set((h) => {
      h.phoneCases.featured = e.target.checked ? { cow: "214", photo: "./assets/img/case214-wound.png", pill: "Right now", updated: "UPDATED 6:02 AM", title: "Cow 214, left hind", sub: "Swelling above the hoof. Not sent to the vet yet.", state: "Not sent to Dr. Ruiz yet" } : null;
    })} />Big case card at the top</label>
    {herd.phoneCases.featured && <Field label="Card title"><Txt value={herd.phoneCases.featured.title} onChange={(v) => set((h) => { h.phoneCases.featured!.title = v; })} /></Field>}
    <p className="pc-label">Open cases</p>
    <Rows items={herd.phoneCases.rows} addLabel="Case" onAdd={() => set((h) => { h.phoneCases.rows.push({ ...newFeed(), icon: "stethoscope", tag: "Cow 000", status: "On treatment", statusColor: "blue", title: "New case" }); h.phoneCases.openCount = h.phoneCases.rows.length; })}
      onRemove={(i) => set((h) => { h.phoneCases.rows.splice(i, 1); h.phoneCases.openCount = h.phoneCases.rows.length; })} render={(f, i) => feedRow((h) => h.phoneCases.rows, f, i)} />
    <Field label="Closed this week"><Num value={herd.phoneCases.closedThisWeek} onChange={(n) => set((h) => { h.phoneCases.closedThisWeek = n; })} /></Field>
    <p className="mock-sub">The summary line and tab counts are worked out from these cases.</p>
  </>;

  if (page === "map") return <>
    <Pastures herd={herd} />
    <Field label="Drone line"><Txt value={herd.map.vista} onChange={(v) => set((h) => { h.map.vista = v; })} /></Field>
    <p className="mock-sub">The highlighted cow on the map is the worst one. Change her in the Cows tab.</p>
  </>;

  if (page === "coming") return <>
    <Field label="Date line (sets today on the calendar)"><Txt value={herd.asOf.date} onChange={(v) => set((h) => { h.asOf.date = v; })} /></Field>
    <p className="pc-label">Calves due</p>
    <Calving herd={herd} />
  </>;

  if (page.startsWith("cow-")) {
    const id = page.slice(4);
    const i = herd.cows.findIndex((c) => c.id === id);
    if (i < 0) return <>
      <p className="mock-sub">Cow {id} has no record yet, so her page is the quiet version.</p>
      <button onClick={() => set((h) => { h.cows.push({ id, pasture: "North pasture", level: "Normal", issue: "", temp: { normal: 101.5, scans: [] }, movement: { today: 100, normal: 100 } }); })}>+ Give her a record</button>
    </>;
    const c = herd.cows[i];
    const cow = (fn: (x: Herd["cows"][number]) => void) => set((h) => fn(h.cows[i]));
    return <>
      <Pick label="Status"><Choice label="Status" value={c.level} options={LEVELS} onChange={(v) => cow((x) => { x.level = v as Level; })} /></Pick>
      <Field label="What's wrong"><Txt value={c.headline ?? c.issue} onChange={(v) => cow((x) => { x.issue = v; x.headline = v; x.herdTitle = v; })} /></Field>
      <Pick label="Pasture"><Choice label="Pasture" layout="wrap" value={c.pasture} options={[...new Set([...herd.pastures.map((p) => `${p.name} pasture`), c.pasture])].map((p): [string, string] => [p, p.replace(/ pasture$/, "")])} onChange={(v) => cow((x) => { x.pasture = v; })} /></Pick>
      <Pick label="Photo"><Choice label="Photo" layout="wrap" value={(c.photo ?? "").split("/").pop() ?? ""} options={PHOTOS} onChange={(v) => cow((x) => { x.photo = v ? `./assets/img/${v}` : undefined; })} /></Pick>
      <Field label={`Movement today: ${c.movement.today}% of normal`}><input type="range" min={0} max={150} step={5} value={c.movement.today} onChange={(e) => cow((x) => { x.movement.today = Number(e.target.value); })} /></Field>
      <Field label="Her normal temperature °F"><Num value={c.temp.normal} min={95} max={110} onChange={(n) => cow((x) => { x.temp.normal = n; })} /></Field>
      <p className="pc-label">Temperature scans</p>
      <Rows items={c.temp.scans} addLabel="Scan" onAdd={() => cow((x) => { x.temp.scans.push({ date: "Today", value: 102.9 }); })} onRemove={(j) => cow((x) => { x.temp.scans.splice(j, 1); })}
        render={(sc, j) => <>
          <Txt value={sc.date} onChange={(v) => cow((x) => { x.temp.scans[j].date = v; })} />
          <input type="number" step={0.1} value={sc.value} onChange={(e) => cow((x) => { x.temp.scans[j].value = Number(e.target.value); })} />
        </>} />
    </>;
  }

  if (page === "web-rancher") return <>
    <p className="pc-label">Needs you (feed)</p>
    <Rows items={herd.entries} addLabel="Entry"
      onAdd={() => set((h) => { h.entries.unshift({ id: `e${Date.now()}`, icon: "info", kicker: "PROTOTYPE", tag: "Note", statusText: "Needs a look", title: "Something new", sub: "Added in prototype data", time: "NOW", level: "Elevated", audience: ["rancher", "vet"] } as Entry); })}
      onRemove={(i) => set((h) => { h.entries.splice(i, 1); })}
      render={(e, i) => <>
        <Txt value={e.title} onChange={(v) => set((h) => { h.entries[i].title = v; })} />
        <Choice label="Status" value={e.level} options={LEVELS} onChange={(v) => set((h) => { h.entries[i].level = v as Level; h.entries[i].statusText = LEVELS.find(([l]) => l === v)![1]; })} />
      </>} />
    <p className="pc-label">Coming up</p>
    <CaseRows herd={herd} />
  </>;

  if (page === "web-vet") return <>
    <p className="pc-label">Open cases across ranchers</p>
    <CaseRows herd={herd} />
  </>;

  return <p className="mock-sub">This page shows something tapped on another page. Go back to change its data.</p>;
}

function CaseRows({ herd }: { herd: Herd }) {
  return <Rows items={herd.cases} addLabel="Case"
    onAdd={() => set((h) => { h.cases.push({ id: `c${Date.now()}`, ranch: "Hollis Cattle Co.", cow: "000", title: "New case", level: "Elevated", opened: "Today", next: "Call producer" } as Case); })}
    onRemove={(i) => set((h) => { h.cases.splice(i, 1); })}
    render={(c, i) => <>
      <Txt value={c.cow} onChange={(v) => set((h) => { h.cases[i].cow = v; })} placeholder="Cow" />
      <Txt value={c.title} onChange={(v) => set((h) => { h.cases[i].title = v; })} />
      <Choice label="Status" value={c.level} options={LEVELS} onChange={(v) => set((h) => { h.cases[i].level = v as Level; })} />
    </>} />;
}

export function pageName(page: string) {
  const cow = page.match(/cow-(.+)$/)?.[1];
  if (cow) return page.startsWith("cases/") ? `Cow ${cow}'s case` : `Cow ${cow}`;
  if (page === "records/entry") return "Entry";
  if (page === "ranchers/cases") return "One ranch";
  if (page.startsWith("item-")) return "Tapped item";
  return ({ today: "Today", herd: "Herd", vet: "Vet", map: "Map", coming: "Coming up", "web-rancher": "Rancher website", "web-vet": "Vet website" } as Record<string, string>)[page] ?? page[0].toUpperCase() + page.slice(1);
}
