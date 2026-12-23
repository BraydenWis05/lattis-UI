// A fake vision model. Each call makes one realistic pass over the herd: most cows look normal,
// now and then one starts having a problem, problems get better or worse, and a calf may come.
// Pure apart from the random numbers, so the same code can drive the server or the browser.
const BAD = ["isolated", "limping", "coughing", "off_feed"];
const WORSE = { isolated: "not_moving", limping: "down", off_feed: "not_moving", coughing: "off_feed" };
const CALM = ["grazing", "grazing", "grazing", "lying_down", "walking", "at_water"];
const pick = (a, r) => a[Math.floor(r() * a.length)];

export function nextClock(time = "5:50 AM", minutes = 20) {
  const m = String(time).match(/(\d+):(\d+)\s*(AM|PM)/i);
  let t = m ? ((+m[1] % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + +m[2] : 350;
  t = (t + minutes) % 1440;
  const h = Math.floor(t / 60), mm = String(t % 60).padStart(2, "0");
  return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

export function fakeRun(herd, { lastLabels = {}, time, rng = Math.random, chance = 1 } = {}) {
  const detections = [];
  const labels = { ...lastLabels };
  for (const c of herd.cows) {
    const was = labels[c.id];
    let label;
    if (was && WORSE[was] !== undefined && BAD.includes(was)) {
      const r = rng();
      label = r < 0.25 * chance ? "grazing" : r < 0.4 * chance ? WORSE[was] : was; // gets better, worse, or stays
    } else if (was === "down" || was === "not_moving") {
      label = rng() < 0.15 ? "lying_down" : was; // someone got to her, or not yet
    } else if (was === "calving") {
      label = rng() < 0.35 ? "lying_down" : "calving";
    } else {
      const r = rng();
      const due = (herd.calving?.due ?? []).some((d) => d.cow === c.id);
      label = due && r < 0.06 * chance ? "calving" : r < 0.07 * chance ? pick(BAD, rng) : pick(CALM, rng);
    }
    labels[c.id] = label;
    // Only send cows that changed or have a problem, like a model that reports exceptions plus a sample.
    if (label !== was || !CALM.includes(label)) detections.push({ cow: c.id, label, confidence: +(0.62 + rng() * 0.36).toFixed(2) });
  }
  // A few herd-level counts so the activity bar moves.
  for (let i = 0; i < 6; i++) detections.push({ label: pick(CALM, rng), confidence: 0.9 });
  return { run: { source: rng() < 0.8 ? "Vista 1" : "Vista 2", time, detections }, labels };
}
