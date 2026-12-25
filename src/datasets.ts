// Turns a file someone adds (a cow spreadsheet saved as CSV, or a whole herd as JSON) into a Herd every screen can draw.
import type { Case, Cow, Entry, FeedItem, Herd, Level } from "./types";
import herdSnapshot from "../data/herd.json";

const base = herdSnapshot as unknown as Herd;
const DAY = 86400000;
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);

export const TEMPLATE = [
  "cow,pasture,status,issue,movement,temp,normal temp,due,sent to vet",
  "214,North,Needs a look,Limping on the left hind,38,102.9,101.5,,no",
  "112,North,Watch,\"On LA-200, day 2 of 3\",82,101.8,101.3,,yes",
  "301,South,Normal,,97,101.3,101.4,,no",
].join("\n");

const LEVEL_WORDS: Record<string, Level> = {
  normal: "Normal", fine: "Normal", ok: "Normal", healthy: "Normal", good: "Normal",
  watch: "Watch", watching: "Watch",
  elevated: "Elevated", needsalook: "Elevated", needslook: "Elevated", look: "Elevated", sick: "Elevated",
  severe: "Severe", urgent: "Severe",
};
const squash = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const COLUMNS: Record<string, string[]> = {
  id: ["cow", "id", "cowid", "tag", "tagnumber", "eartag", "number", "animal", "animalid"],
  pasture: ["pasture", "location", "field", "paddock"],
  level: ["status", "level", "health"],
  issue: ["issue", "problem", "note", "notes", "whatswrong", "reason"],
  movement: ["movement", "activity", "movementpercent", "moving"],
  temp: ["temp", "temperature", "lasttemp", "tempf"],
  normal: ["normaltemp", "hernormaltemp", "normaltemperature"],
  due: ["due", "duedate", "calving", "calvingdate"],
  vet: ["senttovet", "vet", "withvet"],
};

/** CSV with quoted fields; the separator can be a comma, semicolon or tab. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const head = src.split(/\r?\n/, 1)[0];
  const sep = [",", ";", "\t"].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  row.push(cell.trim()); rows.push(row);
  return rows.filter((r) => r.some(Boolean));
}

const num = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.-]/g, "")); return Number.isFinite(n) ? n : undefined; };
function parseDay(s: string) {
  const iso = s.match(/^(\d{4})-(\d\d?)-(\d\d?)/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const now = new Date();
  const hasYear = /\d{4}|\d+\/\d+\/\d+/.test(s);
  const d = new Date(hasYear ? s : /\//.test(s) ? `${s}/${now.getFullYear()}` : `${s} ${now.getFullYear()}`);
  if (isNaN(+d)) return null;
  // "Jan 4" written in December means next January.
  if (!hasYear && +d < +now - 180 * DAY) d.setFullYear(d.getFullYear() + 1);
  return d;
}

/** Same keys and types as `defaults`; extra plain values are kept, anything a screen couldn't draw is dropped. */
function shape<T extends object>(x: unknown, defaults: T): T {
  const out: Obj = { ...(defaults as Obj) };
  if (!isObj(x)) return out as T;
  for (const [k, v] of Object.entries(x)) {
    const d = (defaults as Obj)[k];
    if (typeof d === "number") out[k] = num(v) ?? d;
    else if (typeof d === "string") { if (v != null && typeof v !== "object") out[k] = String(v); }
    else if (typeof d === "boolean") out[k] = !!v;
    else if (d === undefined && ["string", "number", "boolean"].includes(typeof v)) out[k] = v;
  }
  return out as T;
}
const list = <T extends object>(x: unknown, make: (i: number) => T): T[] => (Array.isArray(x) ? x.filter(isObj).map((v, i) => shape(v, make(i))) : []);

function readCows(raw: Obj[], notes: string[]): Cow[] {
  const cows = new Map<string, Cow>();
  let noId = 0, twice = 0; const oddLevels = new Set<string>();
  for (const r of raw) {
    const id = String(r.id ?? r.cow ?? "").replace(/^\s*(cow|#)\s*/i, "").trim();
    if (!id) { noId++; continue; }
    if (cows.has(id)) { twice++; continue; }
    const level = LEVEL_WORDS[squash(r.level ?? r.status)] ?? (squash(r.level ?? r.status) ? (oddLevels.add(String(r.level ?? r.status)), "Watch") : "Normal");
    const t = isObj(r.temp) ? r.temp : {}, m = isObj(r.movement) ? r.movement : {};
    const pasture = String(r.pasture ?? "").trim() || "Home";
    const issue = String(r.issue ?? "").trim();
    cows.set(id, {
      ...shape(r, { pasture: "", issue: "" }),
      id, level, pasture: /pasture|corral|barn|pen|lot/i.test(pasture) ? pasture : `${pasture} pasture`,
      issue: issue || (level === "Normal" ? "" : "Flagged in your data"),
      temp: { normal: num(t.normal) ?? 101.5, scans: list(t.scans, () => ({ date: "", value: 101.5 })) },
      movement: { today: num(m.today) ?? 100, normal: num(m.normal) || 100 },
    } as Cow);
  }
  if (noId) notes.push(`Skipped ${noId} ${noId === 1 ? "row" : "rows"} with no cow number.`);
  if (twice) notes.push(`Skipped ${twice} repeated cow ${twice === 1 ? "number" : "numbers"}.`);
  if (oddLevels.size) notes.push(`Didn't know the status ${[...oddLevels].slice(0, 3).map((s) => `"${s}"`).join(", ")}, so those cows are on Watch.`);
  return [...cows.values()];
}

/** Everything that isn't in the file is worked out from the cows or left empty, never borrowed from the sample ranch. */
function herdFromCows(name: string, cows: Cow[], sent: Set<string>, due: Herd["calving"]["due"]): Herd {
  const now = new Date();
  const count = new Map<string, number>();
  cows.forEach((c) => { const p = c.pasture.replace(/ pasture$/i, ""); count.set(p, (count.get(p) ?? 0) + 1); });
  const rank = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };
  const flagged = cows.filter((c) => rank[c.level] >= 2).sort((a, b) => rank[b.level] - rank[a.level]);
  const withVet = cows.filter((c) => sent.has(c.id));
  const word = (c: Cow) => (c.level === "Severe" ? "Urgent" : c.level === "Elevated" ? "Needs a look" : c.level);
  const row = (c: Cow): FeedItem => ({ id: `own-${c.id}`, cow: c.id, icon: "edit_note", tag: `Cow ${c.id}`, status: word(c), statusColor: rank[c.level] >= 2 ? "orange" : "grey", title: c.issue || "Sent to the vet", sub: c.pasture, kind: "look" });
  const entry = (c: Cow): Entry => ({ id: `own-${c.id}`, icon: "edit_note", kicker: "FROM YOUR FILE", tag: `Cow ${c.id}`, statusText: word(c), title: c.issue || "Sent to the vet", sub: c.pasture, time: "", level: c.level, audience: sent.has(c.id) ? ["rancher", "vet"] : ["rancher"] });
  const cases: Case[] = withVet.map((c) => ({ id: `own-${c.id}`, ranch: name, cow: c.id, title: c.issue || "Sent to the vet", level: c.level, opened: "Today", next: "Waiting on the vet" }));
  return {
    ranch: name, herdSize: cows.length,
    asOf: { date: now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), update: `From ${name}`, vista: "From your file" },
    pastures: [...count].map(([n, c]) => ({ name: n, count: c })),
    activity: { items: [], note: "", noteAlert: "" },
    calving: { source: due.length ? "FROM YOUR FILE" : "", window: new Date(+now + 14 * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric" }), due },
    // The worst cow already has the big card on Today, so the feed lists the others.
    phoneFeed: flagged.slice(1).map(row), featured: flagged[0]?.id ?? cows[0].id, suggestions: [],
    phoneCases: { summary: "", tabs: structuredClone(base.phoneCases.tabs), featured: null, rows: withVet.map((c) => ({ ...row(c), sub: "Sent to the vet" })), openCount: withVet.length, closedThisWeek: 0 },
    map: { vista: "Vista 1", layers: structuredClone(base.map.layers) },
    lastFlight: { time: "No pass yet", seen: 0, battery: "Not connected", drone: "Vista 1" },
    cows, entries: flagged.concat(withVet.filter((c) => !flagged.includes(c))).map(entry), cases,
  };
}

function fromCsv(name: string, text: string, notes: string[]): Herd {
  const [head, ...rows] = parseCsv(text);
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, (head ?? []).findIndex((h) => names.includes(squash(h)))]));
  if (at.id < 0) throw new Error('No cow column found. Name one column "cow".');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const sent = new Set<string>(), due: Herd["calving"]["due"] = []; let badDates = 0;
  const cows = readCows(rows.map((r) => {
    const get = (k: string) => (at[k] >= 0 ? r[at[k]] ?? "" : "");
    const temp = num(get("temp"));
    return { id: get("id"), pasture: get("pasture"), level: get("level"), issue: get("issue"), movement: { today: num(get("movement")) }, temp: { normal: num(get("normal")), scans: temp == null ? [] : [{ date: "Today", value: temp }] }, _due: get("due"), _vet: get("vet") };
  }), notes);
  for (const c of cows as (Cow & { _due?: string; _vet?: string })[]) {
    if (/^(y|yes|true|1|x)$/i.test(c._vet ?? "")) sent.add(c.id);
    if (c._due) {
      const d = parseDay(c._due);
      const days = d ? Math.round((+d - +today) / DAY) : NaN;
      if (!d) badDates++;
      else if (days >= 0 && days <= 14) due.push({ cow: c.id, day: `${d.toLocaleDateString("en-US", { weekday: "short" })} ${d.getDate()}`, pos: Math.min(0.98, Math.max(0.02, days / 14)) });
    }
    delete c._due; delete c._vet;
  }
  if (badDates) notes.push(`Couldn't read ${badDates} due ${badDates === 1 ? "date" : "dates"}.`);
  if (!cows.length) throw new Error("No cows found in that file.");
  due.sort((a, b) => a.pos - b.pos); if (due[0]) due[0].next = true;
  return herdFromCows(name, cows, sent, due);
}

function fromJson(name: string, text: string, notes: string[]): Herd {
  let j: unknown;
  try { j = JSON.parse(text); } catch { throw new Error("That JSON file has a mistake in it and can't be read."); }
  const src: Obj = Array.isArray(j) ? { cows: j } : isObj(j) ? j : {};
  if (!Array.isArray(src.cows)) throw new Error('That JSON needs a list called "cows".');
  const cows = readCows(src.cows.filter(isObj), notes);
  if (!cows.length) throw new Error("No cows found in that file.");
  const h = herdFromCows(typeof src.ranch === "string" ? src.ranch : name, cows, new Set(), []);
  const feed = (i: number): FeedItem => ({ id: `f${i}`, tag: "Note", status: "FYI", statusColor: "light", title: "", sub: "" });
  const sub = (k: string) => (isObj(src[k]) ? (src[k] as Obj) : undefined);
  h.herdSize = num(src.herdSize) ?? h.herdSize;
  h.asOf = shape(src.asOf, h.asOf); h.lastFlight = shape(src.lastFlight, h.lastFlight);
  if (Array.isArray(src.pastures) && src.pastures.length) h.pastures = list(src.pastures, () => ({ name: "Home", count: 0 }));
  if (sub("activity")) h.activity = { ...shape(src.activity, { note: "", noteAlert: "" }), items: list(sub("activity")!.items, () => ({ label: "", count: 0, color: "var(--grey-6)" })) };
  if (sub("calving")) h.calving = { ...shape(src.calving, { source: "", window: h.calving.window }), due: list(sub("calving")!.due, () => ({ cow: "", day: "", pos: 0.5 })) };
  if (Array.isArray(src.phoneFeed)) h.phoneFeed = list(src.phoneFeed, feed);
  if (Array.isArray(src.suggestions)) h.suggestions = list(src.suggestions, (i) => ({ id: `s${i}`, photo: "", source: "", title: "", alert: "", detail: "" }));
  if (Array.isArray(src.entries)) h.entries = src.entries.filter(isObj).map((e, i) => ({
    ...shape(e, { id: `e${i}`, icon: "info", kicker: "", tag: "", statusText: "", title: "", sub: "", time: "" }),
    level: LEVEL_WORDS[squash(e.level)] ?? "Normal", audience: Array.isArray(e.audience) ? e.audience.map(String) : ["rancher"] }));
  if (Array.isArray(src.cases)) h.cases = src.cases.filter(isObj).map((c, i) => ({
    ...shape(c, { id: `c${i}`, ranch: h.ranch, cow: "", title: "", opened: "", next: "" }), level: LEVEL_WORDS[squash(c.level)] ?? "Normal" }));
  const pc = sub("phoneCases");
  if (pc) {
    const rows = list(pc.rows, feed);
    const featured = isObj(pc.featured) ? shape(pc.featured, { cow: "", photo: "", pill: "", updated: "", title: "", sub: "", state: "" }) : null;
    h.phoneCases = { ...h.phoneCases, rows, featured, openCount: rows.length + (featured ? 1 : 0), closedThisWeek: num(pc.closedThisWeek) ?? 0 };
  }
  if (Array.isArray(src.events)) h.events = list(src.events, (i) => ({ id: `ev${i}`, day: 0, title: "" }));
  const level = (x: Obj): Level => LEVEL_WORDS[squash(x.level)] ?? "Normal";
  if (Array.isArray(src.checked)) h.checked = src.checked.filter(isObj).map((e, i) => ({ ...shape(e, { id: `k${i}`, icon: "info", kicker: "", tag: "", statusText: "", title: "", sub: "", time: "" }), level: level(e), audience: Array.isArray(e.audience) ? e.audience.map(String) : ["rancher"] }));
  if (Array.isArray(src.closed)) h.closed = src.closed.filter(isObj).map((c, i) => ({ ...shape(c, { id: `x${i}`, ranch: h.ranch, cow: "", title: "", opened: "", next: "" }), level: level(c) }));
  if (sub("map")) { const layers = list(sub("map")!.layers, () => ({ label: "", dot: "", on: true })); h.map = { vista: shape(src.map, { vista: h.map.vista }).vista, layers: layers.length ? layers : h.map.layers }; }
  return h;
}

export function readDataset(fileName: string, text: string): { name: string; herd: Herd; notes: string[] } {
  const name = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "My herd";
  if (/\.(xlsx?|numbers)$/i.test(fileName)) throw new Error("Save the spreadsheet as CSV first, then add that file.");
  const notes: string[] = [];
  const herd = /^\s*[[{]/.test(text) ? fromJson(name, text, notes) : fromCsv(name, text, notes);
  return { name, herd, notes };
}
