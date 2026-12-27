// Applies data/rules.json to a person's layout, based on the current herd. Pure.
const RANK = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };
const dayNum = (s) => Number(String(s).match(/\d+/)?.[0] ?? NaN);

export function matches(when, herd) {
  const worst = Math.max(0, ...herd.cows.map((c) => RANK[c.level] ?? 0));
  if (when.anyLevel && worst < RANK[when.anyLevel]) return false;
  if (when.allFine && worst >= 2) return false;
  if (when.visionSaw && !(herd.vision?.seen ?? []).includes(when.visionSaw)) return false;
  if (when.calvingWithinDays != null) {
    const today = dayNum(herd.asOf?.date);
    const soon = (herd.calving?.due ?? []).some((d) => dayNum(d.day) - today <= when.calvingWithinDays);
    if (!soon) return false;
  }
  return true;
}

export function applyRules(layout, herd, rules) {
  const out = structuredClone(layout);
  const applied = [];
  for (const r of rules?.rules ?? []) {
    if (r.screens && !r.screens.includes(out.screenSet ?? out.id)) continue;
    if (!matches(r.when ?? {}, herd)) continue;
    for (const a of r.do ?? []) {
      const list = a.tab ? out.tabs?.[a.tab] : out[a.area ?? "main"];
      if (!list) continue;
      const type = a.moveToTop ?? a.hide;
      const i = list.findIndex((w) => w.type === type);
      if (i < 0) continue;
      const [w] = list.splice(i, 1);
      // Keep the screen header on top: "top" means right under it.
      if (a.moveToTop) list.splice(list[0]?.type === "PhoneHeader" || list[0]?.type === "Greeting" ? 1 : 0, 0, w);
    }
    applied.push(r.name);
  }
  out.rulesApplied = applied;
  return out;
}
