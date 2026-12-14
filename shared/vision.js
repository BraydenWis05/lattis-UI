// Turns one run of the vision model into herd changes. Pure: takes the herd, returns a new herd.
// A run: { source, time, image?, detections: [{ cow?, pasture?, label, confidence, image?, note? }] }
const RANK = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };

export function applyVision(herd, run, config) {
  const h = structuredClone(herd);
  const min = config.minConfidence ?? 0.6;
  const seen = [], skipped = [];
  const counts = {};
  for (const d of run.detections ?? []) {
    const rule = config.labels[d.label];
    if (!rule || (d.confidence ?? 1) < min) { skipped.push(d); continue; }
    seen.push(d.label);
    if (rule.activity) counts[rule.activity] = (counts[rule.activity] ?? 0) + 1;
    if (!d.cow) continue;
    let cow = h.cows.find((c) => c.id === String(d.cow));
    if (!cow) { cow = { id: String(d.cow), pasture: d.pasture ?? "Unknown pasture", level: "Normal", issue: "", temp: { normal: 101.5, scans: [] }, movement: { today: 100, normal: 100 } }; h.cows.push(cow); }
    if (d.pasture) cow.pasture = d.pasture;
    if (d.image) cow.photo = d.image;
    // A worse reading wins; a calm reading clears a problem the model raised earlier.
    if (RANK[rule.level] > RANK[cow.level] || (rule.level === "Normal" && cow.source === "vision")) {
      cow.level = rule.level;
      cow.issue = rule.words ?? "";
      cow.headline = rule.words ? `${rule.words}${d.note ? `, ${d.note}` : ""}` : undefined;
      cow.detail = `Seen by ${run.source ?? "the camera"} at ${run.time ?? "just now"}${d.pasture ? `, ${d.pasture}` : ""}. ${Math.round((d.confidence ?? 1) * 100)}% sure.`;
      cow.photoChip = `COW ${cow.id} · ${(run.source ?? "CAMERA").toUpperCase()} · ${run.time ?? ""}`.trim();
      cow.herdTitle = rule.words || undefined;
      cow.herdSub = rule.words ? `${run.source ?? "Camera"} ${run.time ?? ""} · ${Math.round((d.confidence ?? 1) * 100)}% sure` : undefined;
      cow.source = rule.level === "Normal" ? undefined : "vision";
      if (rule.calving) cow.tag = "Calving now";
    }
  }
  // Activity bar: replace counts the model reported, keep the rest.
  if (Object.keys(counts).length && h.activity) {
    for (const item of h.activity.items) if (item.label in counts) item.count = counts[item.label];
    const apart = counts["Apart from the herd"];
    if (apart && !h.activity.items.some((i) => i.alert)) h.activity.items.push({ label: "Apart from the herd", count: apart, color: "var(--orange)", alert: true });
  }
  h.asOf = { ...h.asOf, update: `Updated ${run.time ?? "just now"} after the ${run.source ?? "camera"} pass` };
  h.vision = { source: run.source, time: run.time, seen: [...new Set(seen)], used: seen.length, skipped: skipped.length };
  return h;
}
