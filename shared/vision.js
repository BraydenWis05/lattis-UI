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
      if (rule.movement != null) cow.movement = { ...cow.movement, today: Math.round((rule.movement / 100) * (cow.movement?.normal ?? 100)) };
      cow.herdTitle = rule.words || undefined;
      cow.herdSub = rule.words ? `${run.source ?? "Camera"} ${run.time ?? ""} · ${Math.round((d.confidence ?? 1) * 100)}% sure` : undefined;
      cow.source = rule.level === "Normal" ? undefined : "vision";
      if (rule.calving) cow.tag = "Calving now";
    }
  }
  // Activity bar: replace counts the model reported, keep the rest.
  if (Object.keys(counts).length && h.activity) {
    // The herd-level detections are a sample: scale them to the whole herd. Cow-level problems count as themselves.
    const sample = Object.values(counts).reduce((a, b) => a + b, 0);
    const flaggedApart = h.cows.filter((c) => c.source === "vision" && /apart|labor/i.test(c.issue)).length;
    for (const item of h.activity.items) if (item.label in counts && !item.alert) item.count = Math.round((counts[item.label] / sample) * (h.herdSize - flaggedApart));
    const alert = h.activity.items.find((i) => i.alert);
    if (flaggedApart && !alert) h.activity.items.push({ label: "Apart from the herd", count: flaggedApart, color: "var(--orange)", alert: true });
    else if (alert) { alert.count = flaggedApart; if (!flaggedApart) h.activity.items = h.activity.items.filter((i) => !i.alert); }
  }
  syncFromCows(h, run);
  h.asOf = { ...h.asOf, update: `Updated ${run.time ?? "just now"} after the ${run.source ?? "camera"} pass` };
  h.vision = { source: run.source, time: run.time, seen: [...new Set(seen)], used: seen.length, skipped: skipped.length };
  return h;
}

// Every cow the model flagged shows up everywhere a person would look: the Today feed, the website
// feeds, "Might need a case", and (if urgent) an open case for the vet. Cleared cows are taken out again.
const RANK2 = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };
function syncFromCows(h, run) {
  const flagged = h.cows.filter((c) => c.source === "vision" && RANK2[c.level] >= 2);
  const ids = new Set(flagged.map((c) => c.id));
  const gen = (id) => String(id).startsWith("v-");
  const cowOf = (id) => String(id).split("-").pop();
  const keep = (x) => !gen(x.id) || ids.has(cowOf(x.id));
  h.phoneFeed = (h.phoneFeed ?? []).filter(keep);
  h.entries = (h.entries ?? []).filter(keep);
  h.suggestions = (h.suggestions ?? []).filter(keep);
  h.cases = (h.cases ?? []).filter((c) => !gen(c.id) || flagged.some((f) => f.id === cowOf(c.id) && f.level === "Severe"));
  for (const c of flagged) {
    const urgent = c.level === "Severe";
    const word = urgent ? "Urgent" : "Needs a look";
    const where = `${c.pasture} · ${run.source ?? "camera"} ${run.time ?? ""}`.trim();
    const feed = { id: `v-feed-${c.id}`, thumb: c.photo, icon: "flight", tag: `Cow ${c.id}`, status: urgent ? "Needs you now" : "Needs a look", statusColor: "orange", title: c.headline ?? c.issue, sub: where, right: run.time };
    upsertTop(h.phoneFeed, feed);
    upsertTop(h.entries, { id: `v-entry-${c.id}`, icon: "flight", kicker: `${(run.source ?? "CAMERA").toUpperCase()} · VISION`, tag: `Cow ${c.id}`, statusText: word, title: c.headline ?? c.issue, sub: where, time: run.time ?? "", level: c.level, audience: ["rancher", "vet"] });
    if (!urgent) upsertTop(h.suggestions, { id: `v-sugg-${c.id}`, photo: c.photo ?? "./assets/img/cow203-aerial.png", source: run.source ?? "Vista", title: `Cow ${c.id}`, alert: c.issue, detail: where });
    else h.suggestions = h.suggestions.filter((x) => x.id !== `v-sugg-${c.id}`);
    if (urgent) upsertTop(h.cases, { id: `v-case-${c.id}`, ranch: h.ranch ?? "Your ranch", cow: c.id, title: c.issue, level: "Severe", opened: run.time ?? "Today", next: "Opened by the vision model" });
  }
  if (h.phoneCases) {
    h.phoneCases.rows = (h.phoneCases.rows ?? []).filter(keep);
    for (const c of flagged.filter((f) => f.level === "Severe")) upsertTop(h.phoneCases.rows, { id: `v-row-${c.id}`, thumb: c.photo, icon: "emergency", tag: `Cow ${c.id}`, status: "Urgent", statusColor: "orange", title: c.issue, sub: "Opened by the vision model", right: run.time });
    h.phoneCases.openCount = h.phoneCases.rows.length + (h.phoneCases.featured ? 1 : 0);
  }
  // Calving: a cow in labor jumps to the front of the calving watch.
  for (const c of h.cows.filter((x) => x.tag === "Calving now" && x.source === "vision")) {
    const d = h.calving?.due?.find((x) => x.cow === c.id);
    if (d) { d.day = "Now"; d.pos = 0.04; d.next = true; h.calving.due.sort((a, b) => a.pos - b.pos); }
  }
}
function upsertTop(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list.splice(i, 1);
  list.unshift(item);
}
