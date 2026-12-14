// Generates a person's layout from the widget registry, the stress data and what reviews taught.
// Before any review it guesses from simple priors and explores; as reviews come in it leans on them.
import fs from "node:fs";
import path from "node:path";
import { REVIEWS } from "./learn.js";

export const WIDGETS = ["Greeting", "DroneCount", "AttentionList", "ReadingCards", "HerdTable", "CaseList", "DronePanel"];

// Starting guesses: [chance to include, prefers rail 0..1, position 0..1]
const PRIOR = {
  rancher: { Greeting: [1, 0, 0], DroneCount: [0.8, 0.5, 0.2], AttentionList: [0.95, 0, 0.3], ReadingCards: [0.6, 0.2, 0.6], HerdTable: [0.5, 0, 0.9], CaseList: [0.5, 0.8, 0.8], DronePanel: [0.5, 0.9, 0.3] },
  vet: { Greeting: [1, 0, 0], DroneCount: [0.2, 0.8, 0.5], AttentionList: [0.7, 0, 0.6], ReadingCards: [0.6, 0.7, 0.5], HerdTable: [0.2, 0, 0.9], CaseList: [0.95, 0, 0.3], DronePanel: [0.2, 0.9, 0.8] },
};
const TITLES = { AttentionList: ["Needs you", "Today", "Live from the herds"], CaseList: ["Coming up", "Open cases"] };

function learned() {
  try { return JSON.parse(fs.readFileSync(path.join(REVIEWS, "learned.json"), "utf8")); } catch { return { groups: {} }; }
}

export function generate({ role, surface, herd, seed }) {
  let s = seed >>> 0 || 1;
  const r = () => ((s = (s * 22695477 + 1) >>> 0) / 2 ** 32);
  const g = learned().groups[`${role}/${surface}`];
  const reviews = g?.reviews ?? 0;
  const explore = Math.max(0.08, 0.5 / (1 + reviews / 3)); // less random as reviews accumulate
  const why = [];
  const picked = [];
  for (const type of WIDGETS) {
    const [p0, rail0, pos0] = PRIOR[role][type];
    const L = g?.widgets[type];
    const want = L ? (L.want * reviews + p0 * 2) / (reviews + 2) : p0;
    const include = type === "Greeting" || r() < want * (1 - explore) + explore * 0.5;
    if (!include) continue;
    const railP = L?.railShare ?? rail0;
    const slot = surface === "phone" || type === "Greeting" ? "main" : r() < railP * (1 - explore) + explore * 0.5 ? "rail" : "main";
    const pos = type === "Greeting" ? -1 : (L?.pos ?? pos0) + (r() - 0.5) * explore;
    const spec = { type };
    const t = L?.title ?? (TITLES[type] && TITLES[type][Math.floor(r() * TITLES[type].length)]);
    if (t) spec.title = t;
    if (type === "ReadingCards") {
      const worst = [...herd.cows].sort((a, b) => rank(b.level) - rank(a.level))[0];
      if (worst) spec.cow = worst.id;
    }
    picked.push({ spec, slot, pos });
    if (L) why.push(`${type}: kept ${L.kept}/${L.shown}, added ${L.added}x → want ${want.toFixed(2)}`);
  }
  const by = (slot) => picked.filter((p) => p.slot === slot).sort((a, b) => a.pos - b.pos).map((p) => p.spec);
  return {
    layout: {
      id: "review", name: role === "vet" ? "Dr. Review" : "Reviewer", fullName: role === "vet" ? "Dr. Review" : "Reviewer",
      role, surface, accountLine: `${herd.ranch} · review`, nav: surface === "phone" ? "phone" : role,
      main: by("main"), rail: by("rail"),
    },
    explore: +explore.toFixed(2), reviews, why,
  };
}

const rank = (l) => ({ Normal: 0, Watch: 1, Elevated: 2, Severe: 3 })[l] ?? 0;
