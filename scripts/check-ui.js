// Pre-ship check: renders generated screens for every role, surface and stress scenario in a real
// browser and fails on anything a reviewer would catch first. Screenshots go to reviews/shots/.
// Usage: npm run check            (starts its own server + vite)
//        npm run check -- --seeds 5
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const seeds = Number(process.argv[process.argv.indexOf("--seeds") + 1]) || 2;
const out = path.resolve("reviews/shots");
fs.mkdirSync(out, { recursive: true });

const procs = [spawn("node", ["server/index.js"], { stdio: "ignore" }), spawn("npx", ["vite", "--port", "5179", "--strictPort"], { stdio: "ignore" })];
const stop = () => procs.forEach((p) => p.kill());
process.on("exit", stop);

async function waitFor(url) {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(`not up: ${url}`);
}
await waitFor("http://localhost:4000/api/review/scenarios");
await waitFor("http://localhost:5179/");
const scenarios = Object.keys(await (await fetch("http://localhost:4000/api/review/scenarios")).json());

const browser = await chromium.launch();
const results = [];
for (const role of ["rancher", "vet"]) for (const surface of ["web", "phone"]) for (const scenario of scenarios) for (let s = 1; s <= seeds; s++) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  const name = `${role}-${surface}-${scenario}-${s}`;
  await page.goto(`http://localhost:5179/?mode=review&role=${role}&surface=${surface}&scenario=${scenario}&seed=${s * 7919}`);
  await page.waitForSelector(".rv-w", { timeout: 20000 }).catch(() => errors.push("nothing rendered"));
  const problems = await page.evaluate((surface) => {
    const p = [];
    const { layout } = window.__review ?? {};
    if (!layout) return ["no layout"];
    if (layout.main[0]?.type !== "Greeting") p.push("Greeting is not first");
    if (surface === "phone" && layout.rail.length) p.push("phone layout has a rail");
    const types = [...layout.main, ...layout.rail].map((w) => w.type);
    if (new Set(types).size !== types.length) p.push("same widget twice");
    if (!types.some((t) => ["AttentionList", "CaseList"].includes(t))) p.push("nothing tells the person what needs them");
    for (const w of document.querySelectorAll(".rv-w")) {
      const t = w.dataset.widget;
      if (w.textContent.includes("Unknown widget")) p.push(`${t}: unknown widget`);
      if (w.scrollWidth > w.clientWidth + 2) p.push(`${t}: overflows sideways by ${w.scrollWidth - w.clientWidth}px`);
      if (w.getBoundingClientRect().height > 4000) p.push(`${t}: ${Math.round(w.getBoundingClientRect().height)}px tall, needs paging`);
    }
    const phone = document.querySelector(".phone");
    if (phone && phone.scrollWidth > phone.clientWidth + 2) p.push("phone: page scrolls sideways");
    return p;
  }, surface);
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  results.push({ name, problems: [...problems, ...errors.map((e) => `console: ${e}`)] });
  await page.close();
}
await browser.close();

const bad = results.filter((r) => r.problems.length);
fs.writeFileSync(path.resolve("reviews/check-report.json"), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
for (const r of bad) console.log(`✗ ${r.name}\n    ${r.problems.join("\n    ")}`);
console.log(`\n${results.length - bad.length}/${results.length} screens passed · shots in reviews/shots/`);
stop();
process.exit(bad.length ? 1 : 0);
