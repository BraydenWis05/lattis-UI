// Reads every saved review in reviews/ and turns it into what the generator uses next time:
// for each role+surface, how often each widget was kept, removed or added, where it ended up,
// and its average position. Also collects the written notes so a person (or Claude) can read them.
// Run by hand: `npm run learn`. The server also runs it after every save.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REVIEWS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "reviews");

export function loadReviews() {
  if (!fs.existsSync(REVIEWS)) return [];
  return fs.readdirSync(REVIEWS).filter((f) => /^r-.*\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(REVIEWS, f), "utf8")));
}

export function learn() {
  const reviews = loadReviews();
  const groups = {};
  for (const rv of reviews) {
    const key = `${rv.final.role}/${rv.final.surface}`;
    const g = (groups[key] ??= { reviews: 0, ratings: [], widgets: {}, notes: [] });
    g.reviews++;
    if (rv.rating) g.ratings.push(rv.rating);
    const before = new Set([...rv.generated.main, ...rv.generated.rail].map((w) => w.type));
    const after = [...rv.final.main.map((w, i) => ({ w, slot: "main", i, n: rv.final.main.length })),
      ...rv.final.rail.map((w, i) => ({ w, slot: "rail", i, n: rv.final.rail.length }))];
    const afterTypes = new Set(after.map((a) => a.w.type));
    for (const t of before) {
      const s = (g.widgets[t] ??= stat());
      s.shown++; if (afterTypes.has(t)) s.kept++; else s.removed++;
    }
    for (const a of after) {
      const s = (g.widgets[a.w.type] ??= stat());
      if (!before.has(a.w.type)) s.added++;
      s[a.slot]++;
      s.posSum += a.n > 1 ? a.i / (a.n - 1) : 0; s.posN++;
      if (a.w.title) s.titles[a.w.title] = (s.titles[a.w.title] ?? 0) + 1;
    }
    for (const n of rv.notes ?? []) if (n.text) g.notes.push({ scenario: rv.scenario, widget: n.widget ?? null, text: n.text });
    for (const sh of rv.shots ?? []) g.notes.push({ scenario: rv.scenario, widget: null, text: `[screenshot ${sh.file}] ${sh.caption ?? ""}`.trim() });
    if (rv.comment) g.notes.push({ scenario: rv.scenario, widget: null, text: rv.comment });
  }
  for (const g of Object.values(groups)) {
    g.avgRating = g.ratings.length ? +(g.ratings.reduce((a, b) => a + b, 0) / g.ratings.length).toFixed(2) : null;
    for (const s of Object.values(g.widgets)) {
      // Chance the person wants it: kept or added, over times it could have been there. +1/+2 smoothing.
      s.want = +((s.kept + s.added + 1) / (s.shown + s.added + 2)).toFixed(2);
      s.railShare = s.main + s.rail ? +(s.rail / (s.main + s.rail)).toFixed(2) : null;
      s.pos = s.posN ? +(s.posSum / s.posN).toFixed(2) : null;
      s.title = Object.entries(s.titles).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    }
  }
  const out = { updated: new Date().toISOString(), reviews: reviews.length, groups };
  fs.mkdirSync(REVIEWS, { recursive: true });
  fs.writeFileSync(path.join(REVIEWS, "learned.json"), JSON.stringify(out, null, 2));
  return out;
}

function stat() { return { shown: 0, kept: 0, removed: 0, added: 0, main: 0, rail: 0, posSum: 0, posN: 0, titles: {} }; }

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const o = learn();
  console.log(`${o.reviews} reviews`);
  for (const [k, g] of Object.entries(o.groups)) {
    console.log(`\n${k}  (${g.reviews} reviews, avg ${g.avgRating ?? "-"}/5)`);
    for (const [t, s] of Object.entries(g.widgets).sort((a, b) => b[1].want - a[1].want))
      console.log(`  ${t.padEnd(14)} want ${s.want}  rail ${s.railShare ?? "-"}  pos ${s.pos ?? "-"}`);
    for (const n of g.notes.slice(-10)) console.log(`  note [${n.scenario}${n.widget ? " · " + n.widget : ""}] ${n.text}`);
  }
}
