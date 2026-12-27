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

type State = { herd: Herd; layout: Layout };
let offlineHerd: Herd = structuredClone(herdSnapshot) as unknown as Herd;
const offlineListeners = new Set<() => void>();
// ?data=<name> loads a test dataset from data/stress/ (used for stress tests and screenshots).
const stressFiles = import.meta.glob("../data/stress/*.json", { eager: true, import: "default" }) as Record<string, Herd>;
export const datasetNames = Object.keys(stressFiles).map((k) => k.split("/").pop()!.replace(".json", "")).sort();
export const visionLabels = Object.keys(visionConfig.labels);
const wanted = new URLSearchParams(location.search).get("data");
const stress = wanted ? Object.entries(stressFiles).find(([k]) => k.endsWith(`/${wanted}.json`))?.[1] : undefined;
if (stress) offlineHerd = structuredClone(stress);
let offline = !!stress;
let lastHerd: Herd | null = null;

/** Subscribes to the data server. Falls back to the bundled data if there is no server. */
export function useLive(person: string) {
  const [state, setState] = useState<State | null>(null);
  const [connected, setConnected] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    if (offline) return useOffline();
    let got = false;
    const es = new EventSource(`/api/stream?person=${encodeURIComponent(person)}`);
    es.onopen = () => setConnected(true);
    es.onmessage = (e) => { got = true; setState(JSON.parse(e.data)); };
    es.onerror = () => {
      setConnected(false);
      if (!got) { es.close(); offline = true; useOffline(); }
    };
    function useOffline() {
      const l = () => tick((n) => n + 1);
      offlineListeners.add(l); l();
      return () => { offlineListeners.delete(l); };
    }
    return () => es.close();
  }, [person]);
  if (offline) {
    const layout = bundledPeople.find((p) => p.id === person) ?? bundledPeople[0];
    return { herd: offlineHerd, layout: applyRules(layout, offlineHerd, rulesFile) as Layout, connected: false, offline: true };
  }
  if (state?.herd) lastHerd = state.herd;
  return { ...state, connected, offline: false };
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

export function setScenario(mode: "fine" | "problem") {
  if (!offline) return fetch("/api/scenario", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
  const h: Herd = structuredClone(herdSnapshot) as unknown as Herd;
  if (mode === "fine") {
    h.cows.forEach((c) => { if (c.level === "Elevated" || c.level === "Severe") { c.level = "Normal"; c.issue = ""; } });
    h.activity.items = h.activity.items.filter((i) => !i.alert);
    h.activity.noteAlert = ""; h.activity.note = "Same as a usual morning.";
    h.suggestions = []; h.phoneCases.featured = null;
    h.phoneCases.openCount = h.phoneCases.rows.length;
    h.phoneCases.summary = `${h.phoneCases.rows.length} open · nothing new from Vista 1 at 5:50 AM`;
    h.entries = h.entries.filter((e) => e.level !== "Elevated" && e.level !== "Severe");
    h.cases = h.cases.filter((c) => c.level !== "Elevated" && c.level !== "Severe");
  }
  h.scenario = mode; offlineHerd = h; changed();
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
