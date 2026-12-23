// Pretends to be the vision model: posts a sample run to the data server.
// npm run vision -- cow-down     (or calving, isolated, all-clear)
import fs from "node:fs";
const runs = JSON.parse(fs.readFileSync(new URL("../data/vision-samples/runs.json", import.meta.url)));
const name = process.argv[2] ?? "cow-down";
if (!runs[name]) { console.log("Pick one of:", Object.keys(runs).join(", ")); process.exit(1); }
const res = await fetch(`http://localhost:${process.env.PORT ?? 4000}/api/vision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(runs[name].run) });
console.log(res.status, await res.text());
