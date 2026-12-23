// Builds 10 test datasets in data/stress/ from data/herd.json, each pushing the UI a different way.
const fs = require("fs"), path = require("path");
const base = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/herd.json"), "utf8"));
const clone = () => structuredClone(base);
const out = {};
const fine = (h) => {
  h.cows.forEach((c) => { if (c.level === "Elevated" || c.level === "Severe") { c.level = "Normal"; c.issue = ""; } });
  h.activity.items = h.activity.items.filter((i) => !i.alert); h.activity.noteAlert = ""; h.activity.note = "Same as a usual morning.";
  h.suggestions = []; h.phoneCases.featured = null; return h;
};
const mkCow = (id, level, issue, extra = {}) => ({ id, pasture: "North pasture", level, issue, temp: { normal: 101.5, scans: [{ date: "Nov 2", value: 101.4 }] }, movement: { today: 100, normal: 100 }, ...extra });

// 1 baseline
out["01-baseline"] = clone();
// 2 all fine
out["02-all-fine"] = fine(clone());
// 3 one urgent (Severe)
{ const h = clone(); const c = h.cows.find((c) => c.id === "214"); c.level = "Severe"; c.issue = "Down and not getting up"; c.headline = "Down by the creek, not getting up"; out["03-one-urgent"] = h; }
// 4 many problems
{ const h = clone(); ["087","301","088","112"].forEach((id, i) => { const c = h.cows.find((c) => c.id === id); if (c) { c.level = i % 2 ? "Severe" : "Elevated"; c.issue = ["Coughing","Off feed","Pacing, early labor","Breathing hard"][i]; c.photo = c.photo ?? "./assets/img/cow088.png"; } });
  for (let i = 0; i < 8; i++) h.cows.push(mkCow(String(400 + i), i % 3 ? "Elevated" : "Severe", "Standing apart from the herd", { photo: "./assets/img/cow61.png", movement: { today: 40, normal: 100 } }));
  out["04-many-problems"] = h; }
// 5 huge herd
{ const h = clone(); h.herdSize = 5240; h.pastures = [{ name: "North", count: 2104 }, { name: "East", count: 1890 }, { name: "South", count: 1246 }];
  for (let i = 0; i < 300; i++) h.cows.push(mkCow(String(1000 + i), "Normal", ""));
  h.activity.items.forEach((a) => (a.count *= 29)); out["05-huge-herd"] = h; }
// 6 tiny herd
{ const h = clone(); h.herdSize = 3; h.pastures = [{ name: "North", count: 3 }]; h.cows = h.cows.slice(0, 3); h.calving.due = h.calving.due.slice(0, 1); out["06-tiny-herd"] = h; }
// 7 long text
{ const h = clone(); const c = h.cows.find((c) => c.id === "214");
  c.headline = "Standing well apart from the rest of the herd near the far creek crossing and favoring her left hind leg badly";
  c.detail = "Temperature up 2.4°F since yesterday evening, moving about a third of her usual, last seen 5:52 AM by the creek crossing in the North pasture next to the broken water tank.";
  c.issue = c.headline; h.ranch = "Hollis & Daughters Cattle Company of the Upper Rio Grande Valley";
  h.phoneFeed.forEach((f) => { f.title += " and a lot more words that keep going past one line"; f.sub += ", with more detail than anyone needs to see"; }); out["07-long-text"] = h; }
// 8 missing photos and data
{ const h = clone(); h.cows.forEach((c) => { delete c.photo; delete c.headline; delete c.detail; }); h.phoneFeed.forEach((f) => delete f.thumb);
  h.phoneCases.featured = null; h.suggestions = []; out["08-no-photos"] = h; }
// 9 empty lists
{ const h = fine(clone()); h.phoneFeed = []; h.calving.due = []; h.phoneCases.rows = []; h.phoneCases.openCount = 0; h.phoneCases.closedThisWeek = 0; h.cases = []; h.entries = []; out["09-empty-lists"] = h; }
// 10 calving rush
{ const h = clone(); h.calving.due = [["088","Fri 6",0.06,true],["141","Sat 7",0.13],["568","Sun 8",0.2],["203","Mon 9",0.27],["311","Mon 9",0.28],["412","Tue 10",0.35],["077","Wed 11",0.42],["150","Thu 12",0.49]].map(([cow,day,pos,next]) => ({ cow, day, pos, ...(next ? { next } : {}) }));
  h.calving.window = "Nov 19"; out["10-calving-rush"] = h; }

for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(__dirname, `../data/stress/${k}.json`), JSON.stringify(v, null, 2));
console.log(Object.keys(out).join("\n"));
