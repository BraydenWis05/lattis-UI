import { useEffect, useState } from "react";
import type { Herd, Layout } from "./types";
import herdSnapshot from "../data/herd.json";
import rulesFile from "../data/rules.json";
import visionConfig from "../data/vision.json";
import { applyRules } from "../shared/rules.js";
import { applyVision } from "../shared/vision.js";

// Bundled copies of every person's layout, used when no data server is running (e.g. a hosted preview).
const peopleFiles = import.meta.glob("../data/people/*.json", { eager: true, import: "default" }) as Record<string, PersonFile>;
const screenFiles = import.meta.glob("../data/screens/*.json", { eager: true, import: "default" }) as Record<string, Layout>;
type PersonFile = { id: string; name: string; fullName: string; accountLine: string; screens: string; overrides?: Partial<Layout> };
const screens = Object.fromEntries(Object.values(screenFiles).map((s) => [s.id, s]));
export const bundledPeople: Layout[] = Object.values(peopleFiles).map(({ overrides = {}, ...who }) => ({ ...screens[who.screens], ...who, ...overrides, screenSet: who.screens } as Layout));

type State = { herd: Herd; layouts: Layout[] };
let offlineHerd: Herd = structuredClone(herdSnapshot) as unknown as Herd;
const offlineListeners = new Set<() => void>();

// Built-in test datasets live in data/stress/; ones people add are kept in this browser.
const stressFiles = import.meta.glob("../data/stress/*.json", { eager: true, import: "default" }) as Record<string, Herd>;
const builtIn: Record<string, Herd> = Object.fromEntries(Object.entries(stressFiles).map(([k, h]) => [k.split("/").pop()!.replace(".json", ""), h]));
export const datasetNames = Object.keys(builtIn).sort();
const MINE = "lattis-datasets";
function readMine(): Record<string, Herd> {
  try { return JSON.parse(localStorage.getItem(MINE) ?? "{}"); } catch { return {}; }
}
export const myDatasetNames = () => Object.keys(readMine()).sort();
/** Keeps a dataset in this browser. False when there is no room for it. */
export function saveMine(name: string, herd: Herd) {
  try { localStorage.setItem(MINE, JSON.stringify({ ...readMine(), [name]: { ...herd, dataset: `my:${name}` } })); return true; } catch { return false; }
}
export function removeMine(name: string) {
  const all = readMine(); delete all[name];
  localStorage.setItem(MINE, JSON.stringify(all));
}
/** "" is the default ranch, "my:<name>" an added one, anything else a file in data/stress. */
function findDataset(key: string): Herd | undefined {
  const h = !key ? (herdSnapshot as unknown as Herd) : key.startsWith("my:") ? readMine()[key.slice(3)] : builtIn[key];
  return h && { ...structuredClone(h), dataset: key };
}
export const visionLabels = Object.keys(visionConfig.labels);

// ?data=<name> opens straight on a dataset, without the server (used for stress tests and screenshots).
const wanted = new URLSearchParams(location.search).get("data");
const linked = wanted ? findDataset(wanted) : undefined;
if (linked) offlineHerd = linked;
let offline = !!linked;
let lastHerd: Herd | null = null;

/** Subscribes to the data server: one herd, and every person's layout for it. Falls back to the bundled data if there is no server. */
export function useLive() {
  const [state, setState] = useState<State | null>(null);
  const [connected, setConnected] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    offlineListeners.add(l);
    const stop = () => { offlineListeners.delete(l); };
    if (offline) return stop;
    let got = false;
    const es = new EventSource("/api/stream");
    es.onopen = () => setConnected(true);
    es.onmessage = (e) => { got = true; setState(JSON.parse(e.data)); };
    es.onerror = () => {
      setConnected(false);
      if (!got) { es.close(); offline = true; l(); }
    };
    return () => { es.close(); stop(); };
  }, []);
  if (offline) return { herd: offlineHerd, layouts: bundledPeople.map((p) => applyRules(p, offlineHerd, rulesFile) as Layout), connected: false, offline: true };
  if (state?.herd) lastHerd = state.herd;
  return { herd: state?.herd, layouts: state?.layouts ?? [], connected, offline: false };
}

/** Swaps the whole herd on every screen. */
export function showHerd(h: Herd) {
  if (!offline) return fetch("/api/herd/replace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(h) });
  offlineHerd = h; changed();
  // Without a server the address remembers the dataset, so a reload or a shared link opens the same one.
  const q = new URLSearchParams(location.search);
  if (h.dataset) q.set("data", h.dataset); else q.delete("data");
  history.replaceState(null, "", `${location.pathname}?${q}`);
  return Promise.resolve();
}
export function showDataset(key: string) {
  const h = findDataset(key);
  return h ? showHerd(h) : Promise.resolve();
}

function changed() { offlineHerd = { ...offlineHerd }; offlineListeners.forEach((l) => l()); }

export function observe(text: string, by: string) {
  if (!offline) return fetch("/api/observe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, by }) });
  const cowId = (text.match(/\b(\d{2,4})\b/) || [])[1];
  const cow = offlineHerd.cows.find((c) => c.id === cowId);
  const severe = /down|bleeding|not breathing|can't get up|cannot get up/i.test(text);
  const level = severe ? "Severe" : "Elevated";
  if (cow) { cow.level = level; cow.issue = text; }
  offlineHerd.entries.unshift({ id: `e${Date.now()}`, icon: "mic", kicker: `SAID BY ${by.toUpperCase()}`, tag: cow ? `Cow ${cow.id}` : "Note",
    statusText: severe ? "Urgent" : "Needs a look", title: text, sub: "Filed from a voice note",
    time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), level, audience: ["rancher", "vet"] });
  changed();
  return Promise.resolve();
}

/** Sends one vision-model run. Offline (hosted preview) it is applied in the page. */
export function sendVision(run: { source?: string; time?: string; detections: unknown[] }) {
  if (!offline) return fetch("/api/vision", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(run) });
  offlineHerd = applyVision(offlineHerd, run, visionConfig) as Herd; changed();
  return Promise.resolve();
}

/** Mock mode: edit one cow in the fake dataset (no server involved). */
export function patchCow(id: string, changes: Partial<Herd["cows"][number]>) {
  if (!offline) return fetch("/api/herd/patch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cowId: id, ...changes }) });
  offlineHerd = { ...offlineHerd, cows: offlineHerd.cows.map((c) => (c.id === id ? { ...c, ...changes } : c)) }; changed();
  return Promise.resolve();
}

/** Prototype data: change anything in the fake herd. Offline it changes in the page; with a server it replaces the server's herd. */
export function updateHerd(fn: (h: Herd) => void) {
  const base = offline ? offlineHerd : lastHerd;
  if (!base) return Promise.resolve();
  const h = structuredClone(base); fn(h);
  if (!offline) return fetch("/api/herd/replace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(h) });
  offlineHerd = h; changed();
  return Promise.resolve();
}
