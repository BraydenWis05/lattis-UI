// Stress data for review mode. Same shape as data/herd.json, pushed to the edges
// the real drone + vision counter will hit. Deterministic per seed so a review can be replayed.
export const SCENARIOS = {
  normal: "Ordinary morning, a couple of cows to look at",
  crisis: "Many cows elevated or severe at once",
  quiet: "Nothing needs anyone",
  "big-herd": "1,200 head, long tables",
  "drone-miss": "Vision counter came up short, cows unaccounted for",
  "long-text": "Long names, long notes, long pastures",
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const PASTURES = ["North pasture", "South pasture", "Creek bottom", "East section", "Calving lot"];
const ISSUES = ["Limping on the left hind", "Off feed", "Coughing", "Lying down a lot", "Swollen jaw", "Pinkeye"];
const LONG = "Was standing apart from the group near the far water tank and would not come up to the feeder when called";

export function makeHerd(base, scenario = "normal", seed = 1) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const herdSize = scenario === "big-herd" ? 1200 : base.herdSize;
  const nCows = scenario === "big-herd" ? 60 : 8 + Math.floor(r() * 6);
  const levelFor = () => {
    const x = r();
    if (scenario === "quiet") return "Normal";
    if (scenario === "crisis") return x < 0.35 ? "Severe" : x < 0.75 ? "Elevated" : "Watch";
    return x < 0.05 ? "Severe" : x < 0.18 ? "Elevated" : x < 0.35 ? "Watch" : "Normal";
  };
  const long = scenario === "long-text";
  const cows = Array.from({ length: nCows }, (_, i) => {
    const level = levelFor();
    const normal = 101.5;
    return {
      id: String(100 + Math.floor(r() * 900) + i),
      pasture: long ? `${pick(PASTURES)} beyond the old windmill road` : pick(PASTURES),
      level,
      issue: level === "Normal" ? "" : long ? LONG : pick(ISSUES),
      temp: { normal, scans: [0, 1, 2].map((k) => ({ date: ["Apr 14", "Oct 2", "Nov 2"][k], value: +(normal + (r() - 0.4) * (level === "Severe" ? 4 : 1.5)).toFixed(1) })) },
      movement: { today: level === "Normal" ? 80 + Math.floor(r() * 40) : Math.floor(r() * 70), normal: 100 },
    };
  });
  const sick = cows.filter((c) => c.level !== "Normal");
  const entries = sick.map((c, i) => ({
    id: `s${seed}-${i}`, icon: c.level === "Severe" ? "emergency" : "directions_walk",
    kicker: long ? "SEEN BY DRONE 1 ON THE SECOND PASS OVER THE CREEK BOTTOM" : "SEEN BY DRONE 1",
    tag: `Cow #${c.id}`, statusText: c.level === "Severe" ? "Urgent" : "Needs a look",
    title: c.issue, sub: `${c.pasture} · from the morning flight`, time: "5:50 AM",
    level: c.level, audience: ["rancher", "vet"],
  }));
  const seen = scenario === "drone-miss" ? herdSize - (3 + Math.floor(r() * 12)) : herdSize;
  if (seen < herdSize) {
    entries.unshift({
      id: `s${seed}-count`, icon: "visibility_off", kicker: "VISION COUNT", tag: "Herd",
      statusText: "Needs a look", title: `${herdSize - seen} not seen on the morning count`,
      sub: "Drone 1 · check the creek bottom and tree line", time: "5:50 AM",
      level: "Elevated", audience: ["rancher"],
    });
  }
  const cases = sick.filter((c) => c.level === "Severe" || c.level === "Elevated").map((c, i) => ({
    id: `k${seed}-${i}`, ranch: long ? `${base.ranch} and Sons Cattle Company` : base.ranch, cow: c.id,
    title: c.issue, level: c.level, opened: "Dec 12", next: c.level === "Severe" ? "Visit today" : "Recheck Thursday",
  }));
  return {
    ...base, herdSize, cows, entries, cases,
    lastFlight: { time: "5:50 AM", seen, battery: `${20 + Math.floor(r() * 70)}%`, drone: "Drone 1" },
    scenario, seed,
  };
}
